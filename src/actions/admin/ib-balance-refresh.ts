"use server";

import path from "path";
import { prisma } from "@/lib/prisma";
import { verifyAdminSession } from "@/lib/auth-cache";
import { captureCapitalSnapshot } from "@/lib/admin/ib/capital.server";
import { getInvestorPasswordForAccount } from "@/lib/credentials/investor-password.server";
import { detectBroker } from "@/lib/ea/broker-detection";
import { isInternalError, toPublicErrorMessage } from "@/lib/errors/public-error";
import { resolveCloudSyncAccountType } from "@/lib/sync/cloud-sync-account-type";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { isCentCurrencyOrServer } from "@/lib/trading-account-lock.server";
import { normalizeCurrencyCode } from "@/lib/utils/cent-account";

const MAX_DB_ERROR_MESSAGE_LEN = 480;

export interface EligibleRealAccountItem {
    id: string;
    accountNumber: string;
    broker: string | null;
    server: string;
}

export type ListRealAccountsForBalanceRefreshResult =
    | {
          ok: true;
          accounts: EligibleRealAccountItem[];
          totalEligible: number;
          skippedFreshEa: number;
      }
    | {
          ok: false;
          error: string;
      };

export type RefreshSingleRealAccountBalanceResult =
    | {
          ok: true;
          accountId: string;
          accountNumber: string;
          balance: number;
          equity: number;
          currency: string;
          resolvedAccountType: "REAL" | "DEMO";
      }
    | {
          ok: false;
          error: string;
          accountId?: string;
          accountNumber?: string | null;
      };

interface CloudSyncVerifyEnvelope {
    balance?: number | string | null;
    equity?: number | string | null;
    currency?: string | null;
    server?: string | null;
    broker?: string | null;
    leverage?: string | number | null;
    accountTradeMode?: string | number | null;
    accountTradeModeSource?: string | null;
}

interface CloudSyncVerifyResponse {
    success?: boolean;
    errorCode?: string | null;
    error?: string | null;
    syncEnvelope?: CloudSyncVerifyEnvelope | null;
}

interface CloudSyncServiceLike {
    step2GetHistoryAndSync: (params: {
        serverName: string;
        login: string;
        password: string;
        period: null;
        from: string;
        to: string;
        limit: number;
        autoPush: boolean;
        verifyOnly: boolean;
    }) => Promise<CloudSyncVerifyResponse>;
}

function getApkCloudSyncService(): CloudSyncServiceLike {
    const runtimeLoader = new Function(
        "entryPath",
        "const mod = process.getBuiltinModule ? process.getBuiltinModule('module') : require('module'); return mod.createRequire(entryPath)(entryPath);"
    ) as (entryPath: string) => {
        CloudSyncService: { getInstance: () => CloudSyncServiceLike };
    };
    const rootDir = process["cwd"]();
    const modulePath = [rootDir, "mt5-cloud-sync", "index.js"].join(path.sep);
    const { CloudSyncService } = runtimeLoader(modulePath);
    return CloudSyncService.getInstance();
}

function sanitizeCloudSyncError(raw: unknown, fallback: string): string {
    const text =
        typeof raw === "string"
            ? raw.trim()
            : raw instanceof Error
              ? raw.message.trim()
              : "";
    if (!text) return fallback;

    if (/timed out|ETIMEDOUT|SIGTERM/i.test(text)) {
        return "The MT5 server did not respond in time. Please try again in a few minutes.";
    }

    if (isInternalError(raw)) {
        return fallback;
    }

    return toPublicErrorMessage(raw, fallback).slice(0, MAX_DB_ERROR_MESSAGE_LEN);
}

function describeCloudSyncFailure(
    errorCode: unknown,
    rawMessage: unknown,
    serverName: string
): string {
    const code = String(errorCode || "");
    if (code === "AUTH_FAILED") {
        return `Unable to log in to ${serverName}. Please verify the account number, password and server name.`;
    }
    if (code === "TERMINAL_NOT_READY") {
        return `MT5 server ${serverName} did not finish synchronizing this account. Please try again in a few minutes.`;
    }
    if (code === "HISTORY_TIMEOUT") {
        return `MT5 server ${serverName} was too slow to return account details. Please try again in a few minutes.`;
    }
    return sanitizeCloudSyncError(
        rawMessage,
        "Failed to authenticate or check live balance from MT5 server."
    );
}

function isNonRealAccount(account: {
    accountType?: string | null;
    server?: string | null;
    broker?: string | null;
}): boolean {
    const typeUpper = (account.accountType || "").trim().toUpperCase();
    return (
        isDemoTradingAccount(account) ||
        typeUpper === "DEMO" ||
        typeUpper === "CONTEST"
    );
}

export type BalanceRefreshJobStatus =
    | "IDLE"
    | "RUNNING"
    | "STOPPING"
    | "COMPLETED"
    | "STOPPED"
    | "FAILED";

export interface BalanceRefreshJobSnapshot {
    runId: string | null;
    status: BalanceRefreshJobStatus;
    total: number;
    checked: number;
    ok: number;
    err: number;
    totalEligible: number;
    skippedFreshEa: number;
    startedAt: string | null;
    completedAt: string | null;
    error: string | null;
}

export type GetBalanceRefreshJobStatusResult =
    | { ok: true; job: BalanceRefreshJobSnapshot }
    | { ok: false; error: string };

export type StartBalanceRefreshBackgroundJobResult =
    | {
          ok: true;
          alreadyRunning: boolean;
          job: BalanceRefreshJobSnapshot;
      }
    | { ok: false; error: string };

export type StopBalanceRefreshBackgroundJobResult =
    | { ok: true; job: BalanceRefreshJobSnapshot }
    | { ok: false; error: string };

interface AdminIbBalanceRefreshJobState {
    cancelRequested: boolean;
    snapshot: BalanceRefreshJobSnapshot;
}

const BALANCE_REFRESH_CONCURRENCY = 2;

const globalForBalanceRefresh = globalThis as typeof globalThis & {
    __adminIbBalanceRefreshJob?: AdminIbBalanceRefreshJobState;
};

function createIdleSnapshot(): BalanceRefreshJobSnapshot {
    return {
        runId: null,
        status: "IDLE",
        total: 0,
        checked: 0,
        ok: 0,
        err: 0,
        totalEligible: 0,
        skippedFreshEa: 0,
        startedAt: null,
        completedAt: null,
        error: null,
    };
}

function getJobState(): AdminIbBalanceRefreshJobState {
    if (!globalForBalanceRefresh.__adminIbBalanceRefreshJob) {
        globalForBalanceRefresh.__adminIbBalanceRefreshJob = {
            cancelRequested: false,
            snapshot: createIdleSnapshot(),
        };
    }
    return globalForBalanceRefresh.__adminIbBalanceRefreshJob;
}

function cloneSnapshot(
    snapshot: BalanceRefreshJobSnapshot
): BalanceRefreshJobSnapshot {
    return { ...snapshot };
}

export async function resetBalanceRefreshJobForTest(): Promise<void> {
    if (globalForBalanceRefresh.__adminIbBalanceRefreshJob) {
        globalForBalanceRefresh.__adminIbBalanceRefreshJob.cancelRequested = true;
    }
    globalForBalanceRefresh.__adminIbBalanceRefreshJob = {
        cancelRequested: false,
        snapshot: createIdleSnapshot(),
    };
}

async function queryRealAccountsForBalanceRefresh(options?: {
    skipFreshEaMinutes?: number;
}): Promise<{
    accounts: EligibleRealAccountItem[];
    totalEligible: number;
    skippedFreshEa: number;
}> {
    const rawMinutes = options?.skipFreshEaMinutes ?? 30;
    const skipFreshEaMinutes =
        typeof rawMinutes === "number" &&
        Number.isFinite(rawMinutes) &&
        rawMinutes >= 0
            ? rawMinutes
            : 30;

    const candidates = await prisma.tradingAccount.findMany({
        where: {
            credential: { isNot: null },
            accountNumber: { not: null },
            server: { not: null },
        },
        select: {
            id: true,
            accountNumber: true,
            broker: true,
            server: true,
            accountType: true,
            syncSource: true,
            lastHeartbeat: true,
        },
        orderBy: { lastSync: "asc" },
    });

    const nowMs = Date.now();
    const freshThresholdMs = skipFreshEaMinutes * 60_000;
    const accounts: EligibleRealAccountItem[] = [];
    let totalEligible = 0;
    let skippedFreshEa = 0;

    for (const acc of candidates) {
        const accountNumber = acc.accountNumber?.trim();
        const server = acc.server?.trim();
        if (!accountNumber || !server) continue;
        if (isNonRealAccount(acc)) continue;

        totalEligible += 1;

        const heartbeatMs = acc.lastHeartbeat
            ? new Date(acc.lastHeartbeat).getTime()
            : NaN;
        const isFreshEa =
            acc.syncSource !== "CLOUD_WORKER" &&
            Number.isFinite(heartbeatMs) &&
            nowMs - heartbeatMs < freshThresholdMs;

        if (isFreshEa) {
            skippedFreshEa += 1;
            continue;
        }

        accounts.push({
            id: acc.id,
            accountNumber,
            broker: acc.broker,
            server,
        });
    }

    return {
        accounts,
        totalEligible,
        skippedFreshEa,
    };
}

export async function listRealAccountsForBalanceRefresh(options?: {
    skipFreshEaMinutes?: number;
}): Promise<ListRealAccountsForBalanceRefreshResult> {
    const session = await verifyAdminSession();
    if (!session.ok) {
        return { ok: false, error: "Unauthorized" };
    }

    const result = await queryRealAccountsForBalanceRefresh(options);
    return {
        ok: true,
        ...result,
    };
}

async function executeSingleRealAccountBalanceRefresh(
    accountId: string
): Promise<RefreshSingleRealAccountBalanceResult> {
    const account = await prisma.tradingAccount.findUnique({
        where: { id: accountId },
        select: {
            id: true,
            userId: true,
            accountNumber: true,
            server: true,
            broker: true,
            currency: true,
            accountType: true,
        },
    });

    if (!account) {
        return { ok: false, accountId, error: "Trading account not found." };
    }

    const accountNumber = account.accountNumber?.trim();
    const serverName = account.server?.trim();

    if (!accountNumber || !serverName) {
        return {
            ok: false,
            accountId: account.id,
            accountNumber: account.accountNumber,
            error: "Account number or server is missing.",
        };
    }

    if (isNonRealAccount(account)) {
        return {
            ok: false,
            accountId: account.id,
            accountNumber,
            error: "Demo and contest accounts are excluded from live capital refresh.",
        };
    }

    const pw = await getInvestorPasswordForAccount(account.id);
    if (!pw.ok) {
        return {
            ok: false,
            accountId: account.id,
            accountNumber,
            error:
                pw.reason === "NO_CREDENTIALS"
                    ? "No saved investor password for this account."
                    : "Failed to decrypt saved investor password.",
        };
    }

    const now = new Date();
    const jobId =
        "verify_adm_" +
        Date.now() +
        "_" +
        Math.random().toString(36).slice(2, 7);

    await prisma.mt5ImportJob.create({
        data: {
            id: jobId,
            userId: account.userId,
            accountId: account.id,
            mode: "VERIFY_ONLY",
            status: "PROCESSING",
            progressPercent: 25,
            message: "Admin live balance check...",
            rangeFrom: now,
            rangeTo: now,
        },
    });

    let syncResult: CloudSyncVerifyResponse | null = null;
    try {
        const cloudSync = getApkCloudSyncService();
        syncResult = await cloudSync.step2GetHistoryAndSync({
            serverName,
            login: accountNumber,
            password: pw.password,
            period: null,
            from: now.toISOString(),
            to: now.toISOString(),
            limit: 1,
            autoPush: false,
            verifyOnly: true,
        });
    } catch (err) {
        const errMsg = sanitizeCloudSyncError(
            err,
            "Failed to connect to MT5 cloud sync service."
        );
        await prisma.mt5ImportJob.update({
            where: { id: jobId },
            data: {
                status: "FAILED",
                errorCode: "SYNC_EXCEPTION",
                errorMessage: errMsg,
                completedAt: new Date(),
            },
        });
        return {
            ok: false,
            accountId: account.id,
            accountNumber,
            error: errMsg,
        };
    }

    if (!syncResult || !syncResult.success) {
        const failureCode = String(
            syncResult?.errorCode || "AUTH_OR_SYNC_FAILED"
        );
        const errMsg = describeCloudSyncFailure(
            failureCode,
            syncResult?.error,
            serverName
        );
        await prisma.mt5ImportJob.update({
            where: { id: jobId },
            data: {
                status: "FAILED",
                errorCode: failureCode,
                errorMessage: errMsg,
                completedAt: new Date(),
            },
        });
        return {
            ok: false,
            accountId: account.id,
            accountNumber,
            error: errMsg,
        };
    }

    const envelope = syncResult.syncEnvelope;
    const rawCurrency = String(
        envelope?.currency || account.currency || "USD"
    );
    const resolvedServer = String(envelope?.server || serverName);
    const resolvedBrokerRaw = String(envelope?.broker || account.broker || "");
    const parsedBalance = Number(envelope?.balance ?? 0);
    const balance = Number.isFinite(parsedBalance) ? parsedBalance : 0;
    const parsedEquity = Number(envelope?.equity ?? balance);
    const equity = Number.isFinite(parsedEquity) ? parsedEquity : balance;
    const leverage = envelope?.leverage;
    const accountTradeMode = envelope?.accountTradeMode;
    const accountTradeModeSource = envelope?.accountTradeModeSource;

    const detectedBroker = detectBroker(resolvedServer, resolvedBrokerRaw);
    const resolvedAccountType = resolveCloudSyncAccountType({
        accountTradeMode,
        accountTradeModeSource,
        server: resolvedServer,
        broker: detectedBroker || resolvedBrokerRaw,
    });

    const resolvedCurrency = normalizeCurrencyCode(
        rawCurrency,
        resolvedServer,
        []
    );
    const wasCentAccount = isCentCurrencyOrServer(
        account.currency,
        resolvedServer
    );
    const finalCurrency =
        wasCentAccount &&
        !isCentCurrencyOrServer(resolvedCurrency, resolvedServer)
            ? normalizeCurrencyCode(account.currency, resolvedServer, [])
            : resolvedCurrency;

    const completedAt = new Date();

    await prisma.tradingAccount.update({
        where: { id: account.id },
        data: {
            balance,
            equity,
            currency: finalCurrency,
            server: resolvedServer,
            ...(detectedBroker || resolvedBrokerRaw
                ? { broker: detectedBroker || resolvedBrokerRaw }
                : {}),
            ...(leverage ? { leverage: String(leverage).slice(0, 10) } : {}),
            accountType: resolvedAccountType,
            status: "CONNECTED",
            lastSync: completedAt,
            lastHeartbeat: completedAt,
        },
    });

    await captureCapitalSnapshot({
        tradingAccountId: account.id,
        balance,
        equity,
        currency: finalCurrency,
        source: "ADMIN_VERIFY_BALANCE",
    });

    await prisma.mt5ImportJob.update({
        where: { id: jobId },
        data: {
            status: "COMPLETED",
            progressPercent: 100,
            dealsReceived: 0,
            message: "Admin VERIFY_ONLY balance updated.",
            completedAt,
        },
    });

    return {
        ok: true,
        accountId: account.id,
        accountNumber,
        balance,
        equity,
        currency: finalCurrency,
        resolvedAccountType,
    };
}

export async function refreshSingleRealAccountBalance(
    accountId: string
): Promise<RefreshSingleRealAccountBalanceResult> {
    const session = await verifyAdminSession();
    if (!session.ok) {
        return { ok: false, error: "Unauthorized" };
    }

    return executeSingleRealAccountBalanceRefresh(accountId);
}

async function runBalanceRefreshWorkers(
    state: AdminIbBalanceRefreshJobState,
    runId: string,
    accounts: EligibleRealAccountItem[]
): Promise<void> {
    let cursor = 0;

    const worker = async () => {
        while (!state.cancelRequested && state.snapshot.runId === runId) {
            const index = cursor++;
            if (index >= accounts.length) break;
            const acc = accounts[index];
            let succeeded = false;

            try {
                const res = await executeSingleRealAccountBalanceRefresh(acc.id);
                succeeded = res.ok;
            } catch {
                succeeded = false;
            }

            if (state.snapshot.runId !== runId) return;

            state.snapshot.checked += 1;
            if (succeeded) {
                state.snapshot.ok += 1;
            } else {
                state.snapshot.err += 1;
            }
        }
    };

    try {
        await Promise.all(
            Array.from(
                { length: Math.min(BALANCE_REFRESH_CONCURRENCY, accounts.length) },
                () => worker()
            )
        );

        if (state.snapshot.runId !== runId) return;

        state.snapshot.status = state.cancelRequested ? "STOPPED" : "COMPLETED";
        state.snapshot.completedAt = new Date().toISOString();
    } catch (err) {
        if (state.snapshot.runId !== runId) return;
        state.snapshot.status = "FAILED";
        state.snapshot.completedAt = new Date().toISOString();
        state.snapshot.error = toPublicErrorMessage(
            err,
            "Background balance refresh failed."
        );
    }
}

export async function getBalanceRefreshJobStatus(): Promise<GetBalanceRefreshJobStatusResult> {
    const session = await verifyAdminSession();
    if (!session.ok) {
        return { ok: false, error: "Unauthorized" };
    }

    return {
        ok: true,
        job: cloneSnapshot(getJobState().snapshot),
    };
}

function isJobActiveStatus(status: BalanceRefreshJobStatus): boolean {
    return status === "RUNNING" || status === "STOPPING";
}

export async function startBalanceRefreshBackgroundJob(options?: {
    skipFreshEaMinutes?: number;
}): Promise<StartBalanceRefreshBackgroundJobResult> {
    const session = await verifyAdminSession();
    if (!session.ok) {
        return { ok: false, error: "Unauthorized" };
    }

    const state = getJobState();
    if (isJobActiveStatus(state.snapshot.status)) {
        return {
            ok: true,
            alreadyRunning: true,
            job: cloneSnapshot(state.snapshot),
        };
    }

    let queryResult: Awaited<
        ReturnType<typeof queryRealAccountsForBalanceRefresh>
    >;
    try {
        queryResult = await queryRealAccountsForBalanceRefresh(options);
    } catch (err) {
        const message = toPublicErrorMessage(
            err,
            "Failed to load Real accounts."
        );
        const nowIso = new Date().toISOString();
        state.cancelRequested = false;
        state.snapshot = {
            ...createIdleSnapshot(),
            status: "FAILED",
            completedAt: nowIso,
            error: message,
        };
        return { ok: false, error: message };
    }

    if (isJobActiveStatus(state.snapshot.status)) {
        return {
            ok: true,
            alreadyRunning: true,
            job: cloneSnapshot(state.snapshot),
        };
    }

    const { accounts, totalEligible, skippedFreshEa } = queryResult;
    const runId = `balref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    if (accounts.length === 0) {
        state.cancelRequested = false;
        state.snapshot = {
            runId,
            status: "COMPLETED",
            total: 0,
            checked: 0,
            ok: 0,
            err: 0,
            totalEligible,
            skippedFreshEa,
            startedAt: nowIso,
            completedAt: nowIso,
            error: null,
        };
        return {
            ok: true,
            alreadyRunning: false,
            job: cloneSnapshot(state.snapshot),
        };
    }

    state.cancelRequested = false;
    state.snapshot = {
        runId,
        status: "RUNNING",
        total: accounts.length,
        checked: 0,
        ok: 0,
        err: 0,
        totalEligible,
        skippedFreshEa,
        startedAt: nowIso,
        completedAt: null,
        error: null,
    };

    void runBalanceRefreshWorkers(state, runId, accounts);

    return {
        ok: true,
        alreadyRunning: false,
        job: cloneSnapshot(state.snapshot),
    };
}

export async function stopBalanceRefreshBackgroundJob(): Promise<StopBalanceRefreshBackgroundJobResult> {
    const session = await verifyAdminSession();
    if (!session.ok) {
        return { ok: false, error: "Unauthorized" };
    }

    const state = getJobState();
    if (state.snapshot.status === "RUNNING") {
        state.cancelRequested = true;
        state.snapshot.status = "STOPPING";
    }

    return {
        ok: true,
        job: cloneSnapshot(state.snapshot),
    };
}
