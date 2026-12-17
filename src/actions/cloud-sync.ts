"use server";

import path from "path";
import { after } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthUser, verifyAdminSession } from "@/lib/auth-cache";
import { revalidatePath } from "next/cache";
import { detectBroker } from "@/lib/ea/broker-detection";
import {
    isCentAccount,
    isCentSymbol,
    normalizeCurrencyCode,
    normalizeLotSize,
    resolveEffectiveCurrencyCode,
} from "@/lib/utils/cent-account";
import { classifyTradeResult } from "@/lib/utils/trade-classification";
import { EATrade, RawEATrade, parseEATrade } from "@/lib/ea/utils";
import { resolveCloudSyncAccountType } from "@/lib/sync/cloud-sync-account-type";
import { decryptPassword, encryptPassword } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import { isInternalError, toPublicErrorMessage } from "@/lib/errors/public-error";
import {
    extractBrokerAdjustmentsFromDeals,
    syncAccountAdjustments,
    type RawBrokerAdjustment,
} from "@/lib/broker-adjustments";
import { normalizeBrokerKey } from "@/lib/trading-account-identity";
import {
    isCentCurrencyOrServer,
    isTradingAccountIdentityLocked,
} from "@/lib/trading-account-lock.server";
import { getUserProAccess, hasVerifiedPartnerPro } from "@/lib/pro-access";
import { generateApiKey, generateSyncApiKey } from "@/lib/utils/api-key";
import { POPULAR_MT5_SERVERS } from "@/lib/constants/mt5-servers";
import {
    notifyAdminsOfExnessAutoApprove,
    notifyAdminsOfNewAccount,
} from "@/lib/admin/admin-notification.server";
import { captureCapitalSnapshot } from "@/lib/admin/ib/capital.server";
import { tryAutoApproveExnessRealAccount } from "@/lib/ea/exness-auto-approve.server";
import {
    autoApproveVerifiedDemoAccount,
    checkDemoAccountEligibility,
} from "@/lib/ea/demo-auto-approve.server";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";

const brokerSearchRateLimiter = rateLimit({
    interval: 60_000,
    uniqueTokenPerInterval: 500,
});

const passwordRevealRateLimiter = rateLimit({
    interval: 60_000,
    uniqueTokenPerInterval: 500,
});

const addAndVerifyRateLimiter = rateLimit({
    interval: 10 * 60 * 1000,
    uniqueTokenPerInterval: 500,
});

export type SmartConnectPartnerBroker =
    | "EXNESS"
    | "VANTAGE"
    | "VTMARKETS"
    | "ULTIMAMARKETS";

export type SmartConnectProOutcome =
    | "DEMO_AUTO_APPROVED"
    | "EXNESS_AUTO_APPROVED"
    | "EXNESS_NOT_UNDER_IB"
    | "PARTNER_MANUAL_VERIFY_AVAILABLE"
    | "EXTERNAL_FREE";

const SMART_CONNECT_PARTNER_BROKERS = new Set<SmartConnectPartnerBroker>([
    "EXNESS",
    "VANTAGE",
    "VTMARKETS",
    "ULTIMAMARKETS",
]);

function resolveSmartConnectPartnerBroker(
    rawBrokerOrServer: string | null | undefined
): SmartConnectPartnerBroker | null {
    const normalized = normalizeBrokerKey(rawBrokerOrServer);
    return SMART_CONNECT_PARTNER_BROKERS.has(
        normalized as SmartConnectPartnerBroker
    )
        ? (normalized as SmartConnectPartnerBroker)
        : null;
}

export interface AddAndVerifyTradingAccountInput {
    name?: string;
    platform?: string;
    broker?: string | null;
    server: string;
    accountNumber: string;
    investorPassword: string;
    color?: string;
}

export type AddAndVerifyTradingAccountResult =
    | {
          success: true;
          account: {
              id: string;
              name: string;
              accountNumber: string | null;
              server: string | null;
              broker: string | null;
              accountType: string | null;
          };
          verifiedAccountType: "DEMO" | "REAL";
          demoAutoApproved: boolean;
          demoApprovalNote?: string;
          syncedTradesCount?: number;
          balance?: number;
          equity?: number;
          currency?: string;
          partnerBroker?: SmartConnectPartnerBroker | null;
          proAutoApproved?: boolean;
          proOutcome?: SmartConnectProOutcome;
      }
    | {
          success: false;
          error: string;
          code?:
              | "AUTH_FAILED"
              | "DEMO_COOLDOWN"
              | "DEMO_LIMIT_REACHED"
              | "QUOTA_EXCEEDED"
              | "DUPLICATE_ACCOUNT"
              | "RATE_LIMIT"
              | "SYNC_FAILED";
          retryAfterMinutes?: number;
      };

export interface VerifyPartnerProCredentialsInput {
    accountNumber: string;
    server: string;
    investorPassword: string;
    broker?: string;
}

export type VerifyPartnerProCredentialsResult =
    | {
          success: true;
          verifiedAccountType: "REAL";
          resolvedServer: string;
          detectedBroker: string | null;
      }
    | {
          success: false;
          error: string;
          code?:
              | "AUTH_FAILED"
              | "DEMO_NOT_ALLOWED"
              | "RATE_LIMIT"
              | "SYNC_FAILED";
      };

const MAX_DB_ERROR_MESSAGE_LEN = 480;
const MAX_DB_STATUS_MESSAGE_LEN = 290;
const DB_TICKET_QUERY_BATCH_SIZE = 2000;
const DB_CREATE_BATCH_SIZE = 2000;
const DB_UPDATE_BATCH_SIZE = 100;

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

// Failures that are usually caused by a cold trade cache or a slow broker server:
// a single automatic retry reuses the partially primed .dat cache and normally succeeds.
const RETRYABLE_CLOUD_SYNC_ERROR_CODES = new Set([
    "HISTORY_TIMEOUT",
    "TERMINAL_NOT_READY",
    "RUNNER_FAILED",
]);

const CLOUD_SYNC_RETRY_DELAY_MS = 2000;

function isRetryableCloudSyncFailure(errorCode: unknown): boolean {
    return RETRYABLE_CLOUD_SYNC_ERROR_CODES.has(String(errorCode || ""));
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
        return `MT5 server ${serverName} was too slow to return trade history. Please try again in a few minutes.`;
    }
    return sanitizeCloudSyncError(
        rawMessage,
        "Failed to authenticate or load trade history from MT5 server."
    );
}

function resolveSavedPassword(
    cred?: { encryptedPassword?: string | null; keyVersion?: string | null } | null
): string {
    if (!cred?.encryptedPassword) return "";
    if (cred.keyVersion === "v1") {
        try {
            return decryptPassword(cred.encryptedPassword);
        } catch {
            return "";
        }
    }
    if (cred.keyVersion === "plain" || !cred.keyVersion) {
        if (process.env.NODE_ENV === "production") {
            return "";
        }
        return cred.encryptedPassword;
    }
    try {
        return decryptPassword(cred.encryptedPassword);
    } catch {
        return "";
    }
}

function getApkCloudSyncService() {
    // Load self-contained APK Cloud Sync Service from <repo>/mt5-cloud-sync at runtime
    // using Function constructor so Turbopack does not statically rewrite process.cwd() to /ROOT
    const runtimeLoader = new Function(
        "entryPath",
        "const mod = process.getBuiltinModule ? process.getBuiltinModule('module') : require('module'); return mod.createRequire(entryPath)(entryPath);"
    ) as (entryPath: string) => {
        CloudSyncService: { getInstance: () => any };
    };
    const rootDir = process["cwd"]();
    const modulePath = [rootDir, "mt5-cloud-sync", "index.js"].join(path.sep);
    const { CloudSyncService } = runtimeLoader(modulePath);
    return CloudSyncService.getInstance();
}

const saveCloudSyncCredentialsSchema = z.object({
    accountId: z.string().trim().min(1).max(100),
    investorPassword: z.string().max(200).optional(),
    server: z.string().max(100).optional(),
    broker: z.string().max(100).optional(),
});

async function acquireUserQuotaLock(
    tx: { $executeRaw?: Prisma.TransactionClient["$executeRaw"] },
    userId: string
): Promise<void> {
    if (typeof tx.$executeRaw === "function") {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota:${userId}`}))`;
    }
}

export async function saveCloudSyncCredentials(
    accountId: string,
    investorPassword?: string,
    server?: string,
    broker?: string
) {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }

    const parsed = saveCloudSyncCredentialsSchema.safeParse({
        accountId,
        investorPassword,
        server,
        broker,
    });
    if (!parsed.success) {
        return {
            success: false,
            error:
                parsed.error.issues[0]?.message ||
                "Invalid credential parameters.",
        };
    }

    const validAccountId = parsed.data.accountId;

    const account = await prisma.tradingAccount.findFirst({
        where: { id: validAccountId, userId: user.id },
        select: {
            id: true,
            accountNumber: true,
            server: true,
            broker: true,
            accountType: true,
            currency: true,
            ibAttribution: true,
            totalTrades: true,
            proEntitlement: {
                select: { status: true, expiresAt: true },
            },
            _count: {
                select: { journalEntries: true },
            },
            credential: true,
        },
    });

    if (!account) {
        return { success: false, error: "Account not found or access denied." };
    }

    const trimmedPassword = parsed.data.investorPassword?.trim();
    if (!trimmedPassword && !account.credential) {
        return { success: false, error: "INVESTOR PASSWORD ( Password also accept ) is required." };
    }

    const trimmedServer = parsed.data.server?.trim() || "";
    const trimmedBroker = parsed.data.broker?.trim() || "";
    const effectiveServer = trimmedServer || account.server;
    if (!effectiveServer) {
        return {
            success: false,
            error: "Broker server is required. Please select or enter your broker server.",
        };
    }

    const detectedBroker =
        trimmedBroker ||
        (effectiveServer ? detectBroker(effectiveServer, "") : null);

    try {
        const approvedLicense = account.accountNumber?.trim()
            ? await prisma.eALicense.findFirst({
                  where: {
                      userId: user.id,
                      accountNumber: account.accountNumber.trim(),
                      status: "APPROVED",
                  },
                  select: { id: true },
              })
            : null;

        const identityLocked = isTradingAccountIdentityLocked({
            ibAttribution: account.ibAttribution,
            proEntitlement: account.proEntitlement,
            hasApprovedLicense: Boolean(approvedLicense),
            totalTrades: account.totalTrades,
            journalEntriesCount: account._count.journalEntries,
        });

        const existingServer = account.server?.trim() || "";
        const serverChanged = Boolean(
            trimmedServer && trimmedServer !== existingServer
        );
        const existingBrokerKey = normalizeBrokerKey(account.broker);
        const nextBrokerKey = normalizeBrokerKey(detectedBroker);
        const brokerChanged = Boolean(
            nextBrokerKey &&
                (trimmedBroker
                    ? nextBrokerKey !== existingBrokerKey
                    : existingBrokerKey && nextBrokerKey !== existingBrokerKey)
        );

        if (identityLocked && (serverChanged || brokerChanged)) {
            return {
                success: false,
                error: "Server and broker are locked for this verified or synced account.",
            };
        }

        if (
            trimmedServer &&
            trimmedServer !== existingServer &&
            isCentCurrencyOrServer(account.currency, account.server) &&
            !isCentCurrencyOrServer(null, trimmedServer)
        ) {
            return {
                success: false,
                error: "Cent accounts cannot be converted to standard servers.",
            };
        }

        const nextServer =
            trimmedServer && (!identityLocked || !existingServer)
                ? trimmedServer
                : account.server;
        const nextBroker =
            detectedBroker && (!identityLocked || !account.broker)
                ? detectedBroker
                : account.broker;
        const wasDemo = isDemoTradingAccount({
            accountType: account.accountType,
            server: account.server,
            broker: account.broker,
        });
        const willBeDemo = isDemoTradingAccount({
            accountType: account.accountType,
            server: nextServer,
            broker: nextBroker,
        });

        const demoLimitErr = await prisma.$transaction(async (tx) => {
            if (!wasDemo && willBeDemo) {
                await acquireUserQuotaLock(tx, user.id);
                const demoCount = await tx.tradingAccount.count({
                    where: {
                        userId: user.id,
                        id: { not: account.id },
                        OR: [
                            { accountType: { equals: "DEMO", mode: "insensitive" } },
                            { accountType: { equals: "CONTEST", mode: "insensitive" } },
                            { server: { contains: "demo", mode: "insensitive" } },
                            { server: { contains: "trial", mode: "insensitive" } },
                            { server: { contains: "contest", mode: "insensitive" } },
                            { server: { contains: "evaluation", mode: "insensitive" } },
                        ],
                    },
                });
                if (demoCount >= 3) {
                    return "You can have up to 3 active Demo accounts at a time. Remove an existing Demo account before adding a new one.";
                }
            }

            if (trimmedPassword) {
                const encryptedPassword = encryptPassword(trimmedPassword);
                await tx.tradingAccountCredential.upsert({
                    where: { accountId: account.id },
                    create: {
                        accountId: account.id,
                        encryptedPassword,
                        keyVersion: "v1",
                    },
                    update: {
                        encryptedPassword,
                        keyVersion: "v1",
                        updatedAt: new Date(),
                    },
                });
            }

            await tx.tradingAccount.update({
                where: { id: account.id },
                data: {
                    syncSource: "CLOUD_WORKER",
                    ...(trimmedServer && (!identityLocked || !existingServer)
                        ? { server: trimmedServer }
                        : {}),
                    ...(detectedBroker && (!identityLocked || !account.broker)
                        ? { broker: detectedBroker }
                        : {}),
                },
            });

            return null;
        });

        if (demoLimitErr) {
            return { success: false, error: demoLimitErr };
        }

        revalidatePath("/dashboard/accounts");
        return { success: true };
    } catch (err: unknown) {
        console.error("[CloudSync] saveCloudSyncCredentials error:", err);
        return {
            success: false,
            error: toPublicErrorMessage(err, "Failed to save credentials."),
        };
    }
}

interface ApkCloudSyncJobParams {
    jobId: string;
    userId: string;
    accountId: string;
    accountNumber: string;
    serverName: string;
    password: string;
    period: string;
    fromDate: Date;
    toDate: Date;
    platform: string;
    syncOpenTrades: boolean;
    existingCurrency?: string | null;
    existingBroker?: string | null;
    shouldAutoApproveDemo?: boolean;
    jobKind?: "sync" | "verify";
}

const MAX_SYNC_WORKERS = Math.max(
    1,
    parseInt(process.env.MT5_SYNC_CONCURRENCY || "4", 10) || 4
);

interface QueuedCloudSyncItem {
    params: ApkCloudSyncJobParams;
    resolveDone: () => void;
}

interface CloudSyncQueueState {
    queue: QueuedCloudSyncItem[];
    activeJobIds: Set<string>;
    completionPromises: Map<string, Promise<void>>;
}

function getCloudSyncQueueState(): CloudSyncQueueState {
    const g = globalThis as unknown as {
        __mt5CloudSyncQueuePool?: CloudSyncQueueState;
    };
    if (!g.__mt5CloudSyncQueuePool || !g.__mt5CloudSyncQueuePool.completionPromises) {
        g.__mt5CloudSyncQueuePool = {
            queue: [],
            activeJobIds: new Set<string>(),
            completionPromises: new Map<string, Promise<void>>(),
        };
    }
    return g.__mt5CloudSyncQueuePool;
}

/**
 * Returns:
 * - `0` if currently running on one of the 4 active worker lanes
 * - `1..N` if waiting in queue behind the 4 active worker lanes
 * - `-1` if not found in queue or active workers
 */
function getJobQueuePosition(jobId: string): number {
    const state = getCloudSyncQueueState();
    if (state.activeJobIds.has(jobId)) return 0;
    const idx = state.queue.findIndex((item) => item.params.jobId === jobId);
    if (idx === -1) return -1;
    return idx + 1;
}

function pumpCloudSyncWorkers(): void {
    const state = getCloudSyncQueueState();
    while (state.activeJobIds.size < MAX_SYNC_WORKERS && state.queue.length > 0) {
        const nextItem = state.queue.shift();
        if (!nextItem) break;

        const { params: nextTask, resolveDone } = nextItem;
        state.activeJobIds.add(nextTask.jobId);

        void (async () => {
            try {
                // Skip if user cancelled while waiting in queue
                const dbJob = await prisma.mt5ImportJob
                    .findUnique({
                        where: { id: nextTask.jobId },
                        select: { status: true },
                    })
                    .catch(() => null);
                if (!dbJob || dbJob.status !== "PENDING") {
                    return;
                }
                await executeApkCloudSyncJob(nextTask);
            } finally {
                state.activeJobIds.delete(nextTask.jobId);
                state.completionPromises.delete(nextTask.jobId);
                resolveDone();
                pumpCloudSyncWorkers();
            }
        })();
    }
}

function scheduleCloudSyncExecution(jobId: string): void {
    const state = getCloudSyncQueueState();
    const completion = state.completionPromises.get(jobId);
    try {
        after(async () => {
            pumpCloudSyncWorkers();
            if (completion) {
                await completion;
            }
        });
    } catch {
        // Fallback when invoked outside a Next.js request scope (e.g., CLI or tests)
        setTimeout(() => {
            pumpCloudSyncWorkers();
        }, 0);
    }
}

function enqueueCloudSyncJob(params: ApkCloudSyncJobParams): number {
    const state = getCloudSyncQueueState();
    const hasFreeLane =
        state.activeJobIds.size < MAX_SYNC_WORKERS && state.queue.length === 0;

    let resolveDone!: () => void;
    const completion = new Promise<void>((resolve) => {
        resolveDone = resolve;
    });

    state.completionPromises.set(params.jobId, completion);
    state.queue.push({ params, resolveDone });

    const waitingPosition = hasFreeLane ? 0 : state.queue.length;
    scheduleCloudSyncExecution(params.jobId);
    return waitingPosition;
}

async function executeApkCloudSyncJob(params: ApkCloudSyncJobParams) {
    const {
        jobId,
        userId,
        accountId,
        accountNumber,
        serverName,
        password,
        period,
        fromDate,
        toDate,
        platform,
        syncOpenTrades,
        existingCurrency,
        existingBroker,
        shouldAutoApproveDemo = true,
        jobKind = "sync",
    } = params;
    const isVerifyOnly = jobKind === "verify";

    try {
        await prisma.mt5ImportJob.update({
            where: { id: jobId },
            data: {
                status: "PROCESSING",
                progressPercent: 25,
                message: isVerifyOnly
                    ? "Connecting & verifying MT5 account..."
                    : "Connecting & loading trade history...",
            },
        });

        const cloudSync = getApkCloudSyncService();

        // Cold account (no cached `.dat` base): the first sync legitimately needs a larger budget.
        let isFirstSync = false;
        if (!isVerifyOnly) {
            try {
                isFirstSync = !(await cloudSync.hasWarmTradeCache({
                    serverName,
                    login: accountNumber,
                }));
            } catch {
                isFirstSync = false;
            }
        }

        if (isFirstSync) {
            await prisma.mt5ImportJob
                .update({
                    where: { id: jobId },
                    data: {
                        message:
                            "First-time sync: preparing trade history base (may take a few minutes)...",
                    },
                })
                .catch(() => {});
        }

        // Step 1 & Step 2: Login + Verify Account (or Load Trade History in [fromDate, toDate]) aligned to live MT5 Broker Server Clock
        const runSyncAttempt = () =>
            cloudSync.step2GetHistoryAndSync({
                serverName,
                login: accountNumber,
                password,
                period: isVerifyOnly ? null : period,
                from: fromDate.toISOString(),
                to: toDate.toISOString(),
                limit: isVerifyOnly ? 1 : 500000,
                autoPush: false,
                verifyOnly: isVerifyOnly,
            });

        let syncResult = await runSyncAttempt();

        // One automatic retry for transient failures (cold cache / slow broker server).
        // First syncs already ran with the enlarged budget, so retrying them would just double the wait.
        if (
            !isFirstSync &&
            !syncResult?.success &&
            isRetryableCloudSyncFailure(syncResult?.errorCode)
        ) {
            console.warn(
                `[CloudSync] Job ${jobId} attempt 1 failed (${syncResult?.errorCode}); retrying once.`
            );
            await prisma.mt5ImportJob
                .update({
                    where: { id: jobId },
                    data: {
                        progressPercent: 30,
                        message: "MT5 server was slow. Retrying sync (2/2)...",
                    },
                })
                .catch(() => {});
            await new Promise((resolve) =>
                setTimeout(resolve, CLOUD_SYNC_RETRY_DELAY_MS)
            );
            syncResult = await runSyncAttempt();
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
                success: false as const,
                status: "FAILED" as const,
                error: errMsg,
            };
        }

        const currency = String(
            syncResult.syncEnvelope?.currency || existingCurrency || "USD"
        );
        const server = String(syncResult.syncEnvelope?.server || serverName);
        const broker = String(
            syncResult.syncEnvelope?.broker || existingBroker || ""
        );
        const balance = Number(syncResult.syncEnvelope?.balance ?? 0);
        const equity = Number(syncResult.syncEnvelope?.equity ?? balance);
        const leverage = syncResult.syncEnvelope?.leverage;
        const accountTradeMode = syncResult.syncEnvelope?.accountTradeMode;
        const accountTradeModeSource =
            syncResult.syncEnvelope?.accountTradeModeSource;
        const wasCentAccount = isCentCurrencyOrServer(
            existingCurrency,
            serverName
        );
        const detectedBroker = detectBroker(server, broker);
        const resolvedAccountType = resolveCloudSyncAccountType({
            accountTradeMode,
            accountTradeModeSource,
            server,
            broker: detectedBroker || broker,
        });

        let received = 0;
        let inserted = 0;
        let closed = 0;
        let skipped = 0;
        let summaryMessage = "MT5 account verified!";

        if (isVerifyOnly) {
            const resolvedCurrency = resolveEffectiveCurrencyCode({
                currency,
                server,
                broker: detectedBroker || broker,
                leverage,
                balance,
                equity,
                accountType: resolvedAccountType,
                sampleSymbols: [],
            });
            const finalCurrency =
                wasCentAccount && !isCentCurrencyOrServer(resolvedCurrency, server)
                    ? existingCurrency || resolvedCurrency
                    : resolvedCurrency;

            await prisma.$transaction([
                prisma.tradingAccount.update({
                    where: { id: accountId },
                    data: {
                        status: "CONNECTED",
                        syncSource: "CLOUD_WORKER",
                        lastHeartbeat: new Date(),
                        lastSync: new Date(),
                        currency: finalCurrency,
                        server,
                        ...(detectedBroker || broker
                            ? { broker: detectedBroker || broker }
                            : {}),
                        ...(leverage ? { leverage: String(leverage) } : {}),
                        accountType: resolvedAccountType,
                        ...(Number.isFinite(balance) ? { balance } : {}),
                        ...(Number.isFinite(equity) ? { equity } : {}),
                    },
                }),
                prisma.mt5ImportJob.update({
                    where: { id: jobId },
                    data: {
                        status: "COMPLETED",
                        progressPercent: 100,
                        dealsReceived: 0,
                        rangeFrom: fromDate,
                        rangeTo: toDate,
                        message: "MT5 account verified!",
                        completedAt: new Date(),
                    },
                }),
            ]);
        } else {
        const rawTrades: RawEATrade[] = Array.isArray(syncResult.syncEnvelope?.trades)
            ? syncResult.syncEnvelope.trades
            : [];

        const parsedTrades: EATrade[] = [];
        for (const rawTrade of rawTrades) {
            try {
                // Keep broker epoch seconds intact (gmtOffset = 0), matching /api/worker/jobs/submit and /api/sync/trades
                parsedTrades.push(
                    parseEATrade(rawTrade, platform || "MT5", 0)
                );
            } catch {
                // Skip malformed trade entry
            }
        }

        // Deduplicate by ticket (prefer closed trade over open snapshot)
        const dedupedByTicket = new Map<string, EATrade>();
        for (const trade of parsedTrades) {
            const prev = dedupedByTicket.get(trade.ticket);
            if (!prev || trade.closeTime !== null || prev.closeTime === null) {
                dedupedByTicket.set(trade.ticket, trade);
            }
        }
        const uniqueTrades = Array.from(dedupedByTicket.values());
        const eligibleTrades = syncOpenTrades
            ? uniqueTrades
            : uniqueTrades.filter((t) => t.closeTime !== null);

        const tickets = eligibleTrades.map((t) => t.ticket);
        const resolvedCurrency = resolveEffectiveCurrencyCode({
            currency,
            server,
            broker: detectedBroker || broker,
            leverage,
            balance,
            equity,
            accountType: resolvedAccountType,
            sampleSymbols: eligibleTrades.map((t) => t.symbol),
        });
        const finalCurrency =
            wasCentAccount && !isCentCurrencyOrServer(resolvedCurrency, server)
                ? existingCurrency || resolvedCurrency
                : resolvedCurrency;
        const isCent = isCentAccount({ currency: finalCurrency, server });
        const normalizedLotFor = (trade: EATrade) =>
            normalizeLotSize(
                trade.volume,
                isCent || isCentSymbol(trade.symbol)
            );

        // Chunked lookup (2,000 tickets per batch) so 100k–500k+ trade accounts never hit PostgreSQL's 32,767/65,535 bind parameter limit
        const existingEntries: Array<{
            externalTicket: string | null;
            status: string;
            pnl: number | null;
            commission: number | null;
            swap: number | null;
            stopLoss: number | null;
            takeProfit: number | null;
            entryDate: Date;
            entryPrice: number;
            exitDate: Date | null;
            exitPrice: number | null;
            lotSize: number;
        }> = [];

        for (let i = 0; i < tickets.length; i += DB_TICKET_QUERY_BATCH_SIZE) {
            const ticketBatch = tickets.slice(i, i + DB_TICKET_QUERY_BATCH_SIZE);
            const rows = await prisma.journalEntry.findMany({
                where: {
                    accountId,
                    externalTicket: { in: ticketBatch },
                },
                select: {
                    externalTicket: true,
                    status: true,
                    pnl: true,
                    commission: true,
                    swap: true,
                    stopLoss: true,
                    takeProfit: true,
                    entryDate: true,
                    entryPrice: true,
                    exitDate: true,
                    exitPrice: true,
                    lotSize: true,
                },
            });
            existingEntries.push(...rows);
        }

        const existingByTicket = new Map(
            existingEntries.map((e) => [e.externalTicket, e])
        );

        const newTrades = eligibleTrades.filter(
            (t) => !existingByTicket.has(t.ticket)
        );
        const closingTrades = eligibleTrades.filter((t) => {
            const existing = existingByTicket.get(t.ticket);
            if (!existing || t.closeTime === null) return false;
            if (existing.status === "OPEN") return true;
            const prevExitMs = existing.exitDate ? new Date(existing.exitDate).getTime() : 0;
            const nextExitMs = t.closeTime.getTime();
            const prevPnl = Number(existing.pnl ?? 0);
            const nextPnl = Number(t.profit ?? 0);
            return (
                Math.abs(prevExitMs - nextExitMs) > 1000 ||
                Math.abs(prevPnl - nextPnl) > 0.005
            );
        });

        received = eligibleTrades.length;

        const totalMutations = newTrades.length + closingTrades.length;

        // Chunked batch inserts (2,000 rows per batch — immune to Prisma's 5s interactive transaction timeout)
        for (let offset = 0; offset < newTrades.length; offset += DB_CREATE_BATCH_SIZE) {
            const batchTrades = newTrades.slice(offset, offset + DB_CREATE_BATCH_SIZE);
            const insertData = batchTrades.map((trade) => {
                const isClosed = trade.closeTime !== null;
                return {
                    userId,
                    accountId,
                    symbol: trade.symbol,
                    type: trade.type,
                    entryDate: trade.openTime,
                    entryPrice: trade.openPrice,
                    exitDate: isClosed ? trade.closeTime : null,
                    exitPrice: isClosed ? trade.closePrice : null,
                    stopLoss: trade.stopLoss || null,
                    takeProfit: trade.takeProfit || null,
                    lotSize: normalizedLotFor(trade),
                    pnl: isClosed ? trade.profit : 0,
                    commission: trade.commission,
                    swap: trade.swap,
                    status: isClosed ? ("CLOSED" as const) : ("OPEN" as const),
                    result: isClosed
                        ? classifyTradeResult({
                              pnl:
                                  (trade.profit || 0) +
                                  (trade.commission || 0) +
                                  (trade.swap || 0),
                          })
                        : null,
                    externalTicket: trade.ticket,
                    syncSource: "EA_SYNC",
                    syncedAt: new Date(),
                };
            });

            const res = await prisma.journalEntry.createMany({
                data: insertData,
                skipDuplicates: true,
            });
            inserted += res.count;

            if (newTrades.length > DB_CREATE_BATCH_SIZE) {
                const processedSoFar = Math.min(newTrades.length, offset + batchTrades.length);
                const pct = Math.min(
                    92,
                    40 + Math.round((processedSoFar / Math.max(1, totalMutations)) * 50)
                );
                await prisma.mt5ImportJob
                    .update({
                        where: { id: jobId },
                        data: {
                            progressPercent: pct,
                            message: `Importing ${processedSoFar.toLocaleString()} / ${newTrades.length.toLocaleString()} trades...`,
                        },
                    })
                    .catch(() => {});
            }
        }

        // Chunked batch updates for newly closed / reconciled positions
        for (let offset = 0; offset < closingTrades.length; offset += DB_UPDATE_BATCH_SIZE) {
            const updateSlice = closingTrades.slice(offset, offset + DB_UPDATE_BATCH_SIZE);
            const updateResults = await prisma.$transaction(
                updateSlice.map((trade) =>
                    prisma.journalEntry.updateMany({
                        where: {
                            accountId,
                            externalTicket: trade.ticket,
                        },
                        data: {
                            status: "CLOSED",
                            exitDate: trade.closeTime,
                            exitPrice: trade.closePrice,
                            entryDate: trade.openTime,
                            entryPrice: trade.openPrice,
                            lotSize: normalizedLotFor(trade),
                            stopLoss: trade.stopLoss || null,
                            takeProfit: trade.takeProfit || null,
                            pnl: trade.profit,
                            commission: trade.commission,
                            swap: trade.swap,
                            result: classifyTradeResult({
                                pnl:
                                    (trade.profit || 0) +
                                    (trade.commission || 0) +
                                    (trade.swap || 0),
                            }),
                            syncedAt: new Date(),
                        },
                    })
                )
            );
            for (const upd of updateResults) {
                closed += upd.count;
            }
        }

        const rawAdjustments: RawBrokerAdjustment[] = Array.isArray(
            syncResult.syncEnvelope?.adjustments
        )
            ? syncResult.syncEnvelope.adjustments
            : Array.isArray(syncResult.adjustments)
              ? syncResult.adjustments
              : extractBrokerAdjustmentsFromDeals(
                    Array.isArray(syncResult.deals) ? syncResult.deals : []
                );
        await syncAccountAdjustments({
            userId,
            accountId,
            adjustments: rawAdjustments,
            syncSource: "CLOUD_WORKER",
        });

        skipped = Math.max(0, received - inserted - closed);
        summaryMessage = `Synced ${received} trades (${inserted} new, ${closed} updated, ${skipped} already synced).`;
        const exactTotalTrades = await prisma.journalEntry.count({
            where: { accountId },
        });

        const resolvedRangeFrom =
            syncResult.from && !Number.isNaN(new Date(syncResult.from).getTime())
                ? new Date(syncResult.from)
                : fromDate;
        const resolvedRangeTo =
            syncResult.to && !Number.isNaN(new Date(syncResult.to).getTime())
                ? new Date(syncResult.to)
                : toDate;

        await prisma.$transaction([
            prisma.syncHistory.create({
                data: {
                    tradingAccountId: accountId,
                    tradesReceived: received,
                    tradesImported: inserted + closed,
                    tradesSkipped: skipped,
                    eaVersion: null,
                    clientTime: new Date(),
                },
            }),
            prisma.tradingAccount.update({
                where: { id: accountId },
                data: {
                    status: "CONNECTED",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: new Date(),
                    lastSync: new Date(),
                    totalTrades: exactTotalTrades,
                    currency: finalCurrency,
                    server,
                    ...(detectedBroker || broker
                        ? { broker: detectedBroker || broker }
                        : {}),
                    ...(leverage ? { leverage: String(leverage) } : {}),
                    accountType: resolvedAccountType,
                    ...(Number.isFinite(balance) ? { balance } : {}),
                    ...(Number.isFinite(equity) ? { equity } : {}),
                },
            }),
            prisma.mt5ImportJob.update({
                where: { id: jobId },
                data: {
                    status: "COMPLETED",
                    progressPercent: 100,
                    dealsReceived: received,
                    rangeFrom: resolvedRangeFrom,
                    rangeTo: resolvedRangeTo,
                    message: summaryMessage.slice(0, MAX_DB_STATUS_MESSAGE_LEN),
                    completedAt: new Date(),
                },
            }),
        ]);
        }

        let autoApprovedDemo = false;
        const isDemoResolved =
            resolvedAccountType === "DEMO" ||
            isDemoTradingAccount({
                accountType: resolvedAccountType,
                server,
                broker: detectedBroker || broker,
            });
        if (resolvedAccountType === "DEMO" && shouldAutoApproveDemo) {
            try {
                const dbUser = await prisma.user.findUnique({
                    where: { id: userId },
                    select: { name: true, email: true },
                });
                const demoApproval = await autoApproveVerifiedDemoAccount({
                    userId,
                    userName: dbUser?.name,
                    userEmail: dbUser?.email,
                    tradingAccountId: accountId,
                    accountNumber,
                    broker: detectedBroker || broker || "MT5 Demo",
                    server,
                });
                autoApprovedDemo = Boolean(demoApproval.success);
                if (demoApproval.success && !demoApproval.alreadyApproved) {
                    await prisma.mt5ImportJob
                        .update({
                            where: { id: jobId },
                            data: {
                                message:
                                    "Demo account verified & EA access approved!",
                            },
                        })
                        .catch(() => {});
                } else if (!demoApproval.success && demoApproval.error) {
                    await prisma.mt5ImportJob
                        .update({
                            where: { id: jobId },
                            data: {
                                message: `Account synced. ${demoApproval.error}`.slice(
                                    0,
                                    MAX_DB_STATUS_MESSAGE_LEN
                                ),
                            },
                        })
                        .catch(() => {});
                }
            } catch (demoApproveErr) {
                console.warn(
                    `[CloudSync] Non-fatal Demo auto-approve failed for job ${jobId}:`,
                    demoApproveErr
                );
            }
        }

        let autoApprovedExness = false;
        const isExness =
            resolveSmartConnectPartnerBroker(
                detectedBroker || broker || server
            ) === "EXNESS";
        if (!isDemoResolved && isExness) {
            try {
                const [dbUser, pendingVip] = await Promise.all([
                    prisma.user.findUnique({
                        where: { id: userId },
                        select: { name: true, email: true },
                    }),
                    typeof prisma.vipRequest?.findFirst === "function"
                        ? prisma.vipRequest
                              .findFirst({
                                  where: {
                                      userId,
                                      status: "PENDING",
                                      OR: [
                                          { tradingAccountId: accountId },
                                          { accountNumber },
                                      ],
                                  },
                                  orderBy: { createdAt: "desc" },
                                  select: { id: true },
                              })
                              .catch(() => null)
                        : Promise.resolve(null),
                ]);

                const exnessRes = await tryAutoApproveExnessRealAccount({
                    userId,
                    accountNumber,
                    broker: "EXNESS",
                    server,
                    accountType: "REAL",
                    email: dbUser?.email,
                    fullName: dbUser?.name,
                    tradingAccountId: accountId,
                    vipRequestId: pendingVip?.id ?? null,
                    mt5OwnershipVerified: true,
                });

                if (exnessRes.outcome === "APPROVED") {
                    autoApprovedExness = true;
                    await notifyAdminsOfExnessAutoApprove({
                        userId,
                        accountNumber,
                        broker: "EXNESS",
                        accountType:
                            exnessRes.verification?.clientAccountType || "REAL",
                        userEmail: dbUser?.email,
                        userName: dbUser?.name || null,
                        partnerCode:
                            exnessRes.verification?.partnerCode ?? null,
                        clientUid: exnessRes.verification?.clientUid ?? null,
                        volumeLots: exnessRes.verification?.volumeLots ?? null,
                        rewardAmount: exnessRes.verification?.rewardUsd ?? null,
                        licenseId: exnessRes.licenseId,
                        vipRequestId: exnessRes.vipRequestId ?? null,
                        sourceFlow: "vip_request",
                    }).catch(() => {});

                    await prisma.mt5ImportJob
                        .update({
                            where: { id: jobId },
                            data: {
                                message:
                                    "Exness Real account verified & Partner Pro auto-approved!",
                            },
                        })
                        .catch(() => {});
                }
            } catch (exnessApproveErr) {
                console.warn(
                    `[CloudSync] Non-fatal Exness auto-approve failed for job ${jobId}:`,
                    exnessApproveErr
                );
            }
        }

        try {
            revalidatePath("/dashboard/accounts");
            revalidatePath("/dashboard");
            revalidatePath("/dashboard/journal");
            revalidatePath("/dashboard/analytics");
            if (autoApprovedDemo || autoApprovedExness) {
                revalidatePath("/dashboard/trading-systems");
            }
            if (autoApprovedExness) {
                revalidatePath("/dashboard/pro");
                revalidatePath("/admin/ib");
                revalidatePath("/admin/ib/pipeline");
                revalidatePath("/admin/ib/traders");
                revalidatePath("/admin/trading-systems");
                revalidatePath("/admin/trading-systems/accounts");
            }
        } catch {
            // Ignore if executed outside Next.js request/after context
        }

        return {
            success: true as const,
            status: "COMPLETED" as const,
            received,
            inserted,
            closed,
            skipped,
            message: summaryMessage,
        };
    } catch (err: unknown) {
        console.error("[CloudSync] Job execution error:", err);
        const errMsg = sanitizeCloudSyncError(
            err,
            "Unexpected error while executing MT5 Cloud Sync."
        );
        await prisma.mt5ImportJob
            .update({
                where: { id: jobId },
                data: {
                    status: "FAILED",
                    errorCode: "SYNC_EXECUTION_ERROR",
                    errorMessage: errMsg,
                    completedAt: new Date(),
                },
            })
            .catch(() => {});
        return {
            success: false as const,
            status: "FAILED" as const,
            error: errMsg,
        };
    }
}

export async function triggerCloudSync(
    accountId: string,
    period: string | number = "30",
    customRange?: { from?: string | null; to?: string | null },
    options?: { jobKind?: "sync" | "verify" }
) {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }

    const account = await prisma.tradingAccount.findFirst({
        where: { id: accountId, userId: user.id },
        include: { credential: true },
    });

    if (!account) {
        return { success: false, error: "Account not found" };
    }

    const resolvedPassword = resolveSavedPassword(account.credential);
    if (!account.credential || !resolvedPassword) {
        return {
            success: false,
            error: "Please configure your INVESTOR PASSWORD ( Password also accept ) before syncing.",
            needsCredentials: true,
        };
    }

    // Check existing pending / running job
    const activeJob = await prisma.mt5ImportJob.findFirst({
        where: {
            accountId: account.id,
            status: { in: ["PENDING", "PROCESSING"] },
        },
        orderBy: { createdAt: "desc" },
    });

    if (activeJob) {
        const qPos = getJobQueuePosition(activeJob.id);
        const ageMs = Date.now() - new Date(activeJob.createdAt).getTime();
        const isPending = activeJob.status === "PENDING";
        const STALE_THRESHOLD_MS = 600 * 1000;
        if (qPos === -1 && ageMs > STALE_THRESHOLD_MS) {
            await prisma.mt5ImportJob.update({
                where: { id: activeJob.id },
                data: {
                    status: "FAILED",
                    errorCode: "JOB_TIMEOUT",
                    errorMessage:
                        "Unable to sync trade history. Please try again or request sync support.",
                    completedAt: new Date(),
                },
            });
        } else {
            return {
                success: true,
                jobId: activeJob.id,
                status: activeJob.status,
                queuePosition: qPos > 0 ? qPos : undefined,
                message: isPending
                    ? qPos > 1
                        ? `Queued for sync (#${qPos} in queue)...`
                        : "Sync request already in queue. Starting shortly..."
                    : "Sync request is currently being processed by worker.",
            };
        }
    }

    const now = new Date();
    const endOfTodayUtc = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate(),
            23,
            59,
            59,
            999
        )
    );
    let fromDate: Date;
    let toDate: Date = endOfTodayUtc;
    const isCustom = String(period) === "custom";
    const isAll = String(period) === "all";

    if (isCustom) {
        if (customRange?.from) {
            fromDate = new Date(`${customRange.from}T00:00:00.000Z`);
        } else {
            fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        }
        if (customRange?.to) {
            toDate = new Date(`${customRange.to}T23:59:59.999Z`);
        }
    } else if (isAll) {
        fromDate = new Date(Date.UTC(2015, 0, 1, 0, 0, 0, 0));
    } else if (String(period) === "1") {
        // "Today": start of today in UTC (00:00:00.000Z) through end of today (23:59:59.999Z)
        fromDate = new Date(
            Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth(),
                now.getUTCDate(),
                0,
                0,
                0,
                0
            )
        );
    } else {
        const days = Math.max(1, parseInt(String(period), 10) || 30);
        fromDate = new Date(
            Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth(),
                now.getUTCDate() - days,
                0,
                0,
                0,
                0
            )
        );
    }

    const isVerifyJob = options?.jobKind === "verify";
    const jobId = `${isVerifyJob ? "verify" : "job"}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const job = await prisma.mt5ImportJob.create({
        data: {
            id: jobId,
            userId: user.id,
            accountId: account.id,
            mode: isVerifyJob ? "VERIFY_ONLY" : isAll ? "FULL_HISTORY" : "INCREMENTAL",
            rangeFrom: fromDate,
            rangeTo: toDate,
            status: "PENDING",
            progressPercent: 10,
            message: isVerifyJob
                ? "Queued for MT5 verification..."
                : "Queued for MT5 Cloud Sync...",
        },
    });

    // Enqueue into the 4-lane background worker pool (CONCURRENCY = 4, non-blocking)
    const queuePosition = enqueueCloudSyncJob({
        jobId: job.id,
        userId: user.id,
        accountId: account.id,
        accountNumber: String(account.accountNumber || "").trim(),
        serverName: String(account.server || "STARTRADERFinancial-Demo").trim(),
        password: resolvedPassword,
        period: String(period),
        fromDate,
        toDate,
        platform: account.platform || "MT5",
        syncOpenTrades: account.syncOpenTrades !== false,
        existingCurrency: account.currency,
        existingBroker: account.broker,
        shouldAutoApproveDemo: isVerifyJob || !account.lastSync,
        jobKind: isVerifyJob ? "verify" : "sync",
    });

    const initialMsg =
        queuePosition > 0
            ? `Queued for ${isVerifyJob ? "verification" : "sync"} (#${queuePosition} in queue)...`
            : isVerifyJob
              ? "Starting MT5 verification..."
              : "Starting MT5 Cloud Sync...";

    if (queuePosition > 0) {
        await prisma.mt5ImportJob
            .update({
                where: { id: job.id },
                data: { message: initialMsg },
            })
            .catch(() => { });
    }

    return {
        success: true,
        jobId: job.id,
        status: "PENDING",
        queuePosition,
        message: initialMsg,
    };
}

export async function getCloudSyncStatus(accountId: string) {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }

    const account = await prisma.tradingAccount.findFirst({
        where: { id: accountId, userId: user.id },
        select: {
            id: true,
            syncSource: true,
            lastSync: true,
            currency: true,
            server: true,
            broker: true,
            balance: true,
            equity: true,
            credential: {
                select: {
                    updatedAt: true,
                    encryptedPassword: true,
                    keyVersion: true,
                },
            },
            mt5ImportJobs: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: {
                    id: true,
                    status: true,
                    message: true,
                    progressPercent: true,
                    dealsReceived: true,
                    errorMessage: true,
                    errorCode: true,
                    createdAt: true,
                    completedAt: true,
                },
            },
        },
    });

    if (!account) {
        return { success: false, error: "Account not found" };
    }

    let latestJob = account.mt5ImportJobs[0] || null;

    if (latestJob && (latestJob.status === "PENDING" || latestJob.status === "PROCESSING")) {
        const qPos = getJobQueuePosition(latestJob.id);
        const ageMs = Date.now() - new Date(latestJob.createdAt).getTime();
        const STALE_THRESHOLD_MS = 600 * 1000;

        if (latestJob.status === "PENDING" && qPos >= 0) {
            latestJob = {
                ...latestJob,
                message:
                    qPos > 0
                        ? `Waiting in queue (#${qPos})...`
                        : "Starting MT5 Cloud Sync...",
            };
        } else if (qPos === -1 && ageMs > STALE_THRESHOLD_MS) {
            const timeoutReason =
                "Unable to sync trade history. Please try again or request sync support.";

            await prisma.mt5ImportJob.update({
                where: { id: latestJob.id },
                data: {
                    status: "FAILED",
                    errorCode: "JOB_TIMEOUT",
                    errorMessage: timeoutReason,
                    completedAt: new Date(),
                },
            });
            latestJob = {
                ...latestJob,
                status: "FAILED",
                errorCode: "JOB_TIMEOUT",
                errorMessage: timeoutReason,
            };
        }
    }

    const hasSavedPassword = Boolean(account.credential?.encryptedPassword);

    return {
        success: true,
        hasCredentials: hasSavedPassword,
        hasSavedPassword,
        syncSource: account.syncSource,
        lastSync: account.lastSync,
        currency: normalizeCurrencyCode(account.currency, account.server),
        server: account.server,
        broker: account.broker,
        balance: account.balance,
        equity: account.equity,
        latestJob,
    };
}

export async function revealTradingAccountPassword(accountId: string): Promise<{
    success: boolean;
    password?: string;
    error?: string;
}> {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }
    if (user.isImpersonated) {
        return {
            success: false,
            error: "Action not permitted during impersonation.",
        };
    }

    const trimmedAccountId = String(accountId || "").trim();
    if (!trimmedAccountId) {
        return { success: false, error: "Invalid account ID." };
    }

    try {
        await passwordRevealRateLimiter.check(
            20,
            `mt5_password_reveal:${user.id}`
        );
    } catch {
        return {
            success: false,
            error: "Too many requests. Please wait a moment.",
        };
    }

    const [account, requesterProfile] = await Promise.all([
        prisma.tradingAccount.findUnique({
            where: { id: trimmedAccountId },
            select: {
                id: true,
                userId: true,
                credential: {
                    select: {
                        encryptedPassword: true,
                        keyVersion: true,
                    },
                },
            },
        }),
        prisma.profile.findUnique({
            where: { userId: user.id },
            select: { role: true },
        }),
    ]);

    if (!account) {
        return { success: false, error: "Account not found." };
    }

    const isOwner = account.userId === user.id;
    const isAdmin = requesterProfile?.role === "ADMIN";

    if (!isOwner && !isAdmin) {
        return { success: false, error: "Forbidden." };
    }

    let auditedAdminId: string | null = null;
    if (!isOwner && isAdmin) {
        const adminCheck = await verifyAdminSession();
        if (!adminCheck.ok) {
            return { success: false, error: "Forbidden." };
        }
        auditedAdminId = adminCheck.id;
    }

    if (!account.credential?.encryptedPassword) {
        return {
            success: false,
            error: "No saved MT5 password for this account.",
        };
    }

    const decrypted = resolveSavedPassword(account.credential);
    if (!decrypted) {
        return {
            success: false,
            error: "Saved password could not be decrypted. Please re-enter it.",
        };
    }

    if (auditedAdminId) {
        await prisma.auditLog.create({
            data: {
                adminId: auditedAdminId,
                action: "ADMIN_REVEAL_MT5_PASSWORD",
                targetType: "TradingAccount",
                targetId: account.id,
                details: { ownerUserId: account.userId },
            },
        });
    }

    return {
        success: true,
        password: decrypted,
    };
}

export async function cancelCloudSyncJob(
    accountId: string,
    reasonOrOptions?: string | { reason?: string; userCancelled?: boolean },
    maybeOptions?: { userCancelled?: boolean }
) {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }

    const reason =
        typeof reasonOrOptions === "string"
            ? reasonOrOptions
            : reasonOrOptions?.reason;
    const explicitUserCancelled =
        typeof reasonOrOptions === "object" && reasonOrOptions !== null
            ? reasonOrOptions.userCancelled
            : maybeOptions?.userCancelled;
    const isUserCancelled =
        explicitUserCancelled === true ||
        (explicitUserCancelled === undefined && !reason);

    const activeJobs = await prisma.mt5ImportJob.findMany({
        where: {
            accountId,
            userId: user.id,
            status: { in: ["PENDING", "PROCESSING"] },
        },
        select: { id: true },
    });

    if (activeJobs.length === 0) {
        return { success: true, message: "No active sync job to cancel." };
    }

    // Drop any pending queued jobs for this account immediately
    const qState = getCloudSyncQueueState();
    const droppedItems = qState.queue.filter(
        (item) => item.params.accountId === accountId
    );
    qState.queue = qState.queue.filter(
        (item) => item.params.accountId !== accountId
    );
    for (const item of droppedItems) {
        qState.completionPromises.delete(item.params.jobId);
        item.resolveDone();
    }

    await prisma.mt5ImportJob.updateMany({
        where: {
            id: { in: activeJobs.map((j) => j.id) },
        },
        data: {
            status: "FAILED",
            errorCode: isUserCancelled ? "USER_CANCELLED" : "JOB_TIMEOUT",
            errorMessage: reason || "Sync cancelled by user.",
            completedAt: new Date(),
        },
    });

    revalidatePath("/dashboard/accounts");
    return { success: true, message: "Sync job cancelled." };
}

export async function searchMt5BrokersAndServers(
    query: string = "",
    region: string = "VN"
) {
    const user = await getAuthUser();
    if (!user) {
        return {
            success: false,
            error: "Unauthorized",
            brokers: [],
            servers: [],
        };
    }

    try {
        await brokerSearchRateLimiter.check(
            30,
            `mt5_broker_search_action:${user.id}`
        );
    } catch {
        return {
            success: false,
            error: "Too many search requests. Please wait a moment.",
            brokers: [],
            servers: [],
        };
    }

    try {
        const cloudSync = getApkCloudSyncService();
        const res = await cloudSync.searchBrokersAndServers(
            String(query || "").trim().slice(0, 64),
            region
        );
        return {
            success: true,
            query: res.query,
            brokers: res.brokers || [],
            servers: res.servers || [],
        };
    } catch (err: unknown) {
        console.error("[CloudSync] searchMt5BrokersAndServers error:", err);
        return {
            success: false,
            error: toPublicErrorMessage(
                err,
                "Failed to search MT5 brokers and servers."
            ),
            brokers: [],
            servers: [],
        };
    }
}

export async function addAndVerifyTradingAccount(
    input: AddAndVerifyTradingAccountInput
): Promise<AddAndVerifyTradingAccountResult> {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }
    if (user.isImpersonated) {
        return {
            success: false,
            error: "Action not permitted during impersonation.",
        };
    }

    try {
        await addAndVerifyRateLimiter.check(5, `mt5_add_verify:${user.id}`);
    } catch {
        return {
            success: false,
            code: "RATE_LIMIT",
            error: "Too many account verification attempts. Please wait a few minutes before trying again.",
        };
    }

    const rawName = String(input.name ?? "").trim();
    const accountNumber = String(input.accountNumber || "").trim();
    const server = String(input.server || "").trim();
    const investorPassword = String(input.investorPassword || "").trim();
    const platform = String(input.platform || "MT5").trim() || "MT5";
    const inputBroker = String(input.broker || "").trim();
    const color =
        String(input.color || "hsl(var(--primary))").trim() ||
        "hsl(var(--primary))";

    if (rawName.length > 50) {
        return {
            success: false,
            error: "Account name must be 50 characters or fewer.",
        };
    }
    if (!accountNumber || accountNumber.length > 20) {
        return {
            success: false,
            error: "A valid MT5 account number is required.",
        };
    }
    if (!server || server.length > 100) {
        return {
            success: false,
            error: "Broker server name is required.",
        };
    }
    if (!investorPassword) {
        return {
            success: false,
            error: "Investor Password is required to verify your MT5 account.",
        };
    }

    // Fallback before login when name is omitted/blank; refined with detectedBroker on save
    const initialAccountName =
        rawName ||
        `${inputBroker || "MT5"} #${accountNumber.slice(-4)}`.slice(0, 50);

    // Enforce Free tier quota (up to 3 connected accounts unless Partner Pro)
    const existingCount = await prisma.tradingAccount.count({
        where: { userId: user.id },
    });
    if (existingCount >= 3) {
        const proAccess = await getUserProAccess(user.id);
        if (!hasVerifiedPartnerPro(proAccess)) {
            const isPotentialPartnerReal =
                !isDemoTradingAccount({
                    server,
                    broker: inputBroker || undefined,
                }) &&
                resolveSmartConnectPartnerBroker(inputBroker || server) !== null;
            return {
                success: false,
                code: "QUOTA_EXCEEDED",
                error: isPotentialPartnerReal
                    ? "Free plan supports up to 3 accounts. Remove 1 Demo or unused account first (or submit your existing account for Partner Pro) to add this Live Partner account."
                    : "Free tier is limited to 3 connected accounts. Upgrade to Partner Pro for unlimited accounts.",
            };
        }
    }

    // Reject duplicate account numbers within the same user
    const existingDuplicate = await prisma.tradingAccount.findFirst({
        where: {
            userId: user.id,
            accountNumber,
        },
        select: { id: true },
    });
    if (existingDuplicate) {
        return {
            success: false,
            code: "DUPLICATE_ACCOUNT",
            error: `An account with number ${accountNumber} already exists.`,
        };
    }

    // Fast pre-check when server/broker already indicates a Demo account so users
    // hit max-3 / 30-min cooldown immediately without waiting for MT5 login.
    if (
        isDemoTradingAccount({
            server,
            broker: inputBroker || undefined,
        })
    ) {
        const earlyEligibility = await checkDemoAccountEligibility(user.id);
        if (!earlyEligibility.allowed) {
            return {
                success: false,
                code: earlyEligibility.code,
                error: earlyEligibility.error,
                ...(earlyEligibility.retryAfterMinutes !== undefined
                    ? { retryAfterMinutes: earlyEligibility.retryAfterMinutes }
                    : {}),
            };
        }
    }

    const now = new Date();
    const endOfTodayUtc = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate(),
            23,
            59,
            59,
            999
        )
    );
    const fromDate = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate() - 30,
            0,
            0,
            0,
            0
        )
    );

    // Step 1: Verify MT5 credentials directly against broker server before persisting anything
    let syncResult: {
        success?: boolean;
        errorCode?: string;
        error?: unknown;
        syncEnvelope?: {
            trades?: RawEATrade[];
            adjustments?: RawBrokerAdjustment[];
            currency?: string;
            server?: string;
            broker?: string;
            balance?: number;
            equity?: number;
            leverage?: string | number;
            accountTradeMode?: string | number | null;
            accountTradeModeSource?: string | null;
        };
        adjustments?: RawBrokerAdjustment[];
        deals?: Record<string, unknown>[];
    } | null = null;

    try {
        const cloudSync = getApkCloudSyncService();
        let isFirstSync = false;
        try {
            isFirstSync = !(await cloudSync.hasWarmTradeCache({
                serverName: server,
                login: accountNumber,
            }));
        } catch {
            isFirstSync = false;
        }

        const runAttempt = () =>
            cloudSync.step2GetHistoryAndSync({
                serverName: server,
                login: accountNumber,
                password: investorPassword,
                period: "30",
                from: fromDate.toISOString(),
                to: endOfTodayUtc.toISOString(),
                limit: 500000,
                autoPush: false,
            });

        syncResult = await runAttempt();

        if (
            !isFirstSync &&
            !syncResult?.success &&
            isRetryableCloudSyncFailure(syncResult?.errorCode)
        ) {
            await new Promise((resolve) =>
                setTimeout(resolve, CLOUD_SYNC_RETRY_DELAY_MS)
            );
            syncResult = await runAttempt();
        }
    } catch (err: unknown) {
        console.error("[CloudSync] addAndVerifyTradingAccount verify error:", err);
        return {
            success: false,
            code: "SYNC_FAILED",
            error: sanitizeCloudSyncError(
                err,
                "Failed to authenticate with the MT5 broker server. Please try again."
            ),
        };
    }

    if (!syncResult || !syncResult.success) {
        const failureCode = String(
            syncResult?.errorCode || "AUTH_OR_SYNC_FAILED"
        );
        return {
            success: false,
            code: failureCode === "AUTH_FAILED" ? "AUTH_FAILED" : "SYNC_FAILED",
            error: describeCloudSyncFailure(
                failureCode,
                syncResult?.error,
                server
            ),
        };
    }

    // Step 2: Classify broker-verified account type (DEMO vs REAL)
    const envelope = syncResult.syncEnvelope || {};
    const resolvedServer = String(envelope.server || server).trim() || server;
    const envelopeBroker = String(envelope.broker || "").trim();
    const matchedPopular = POPULAR_MT5_SERVERS.find(
        (s) => s.name.toLowerCase() === resolvedServer.toLowerCase()
    );
    const detectedBroker =
        detectBroker(resolvedServer, envelopeBroker) ||
        envelopeBroker ||
        inputBroker ||
        matchedPopular?.broker ||
        null;

    const verifiedAccountType = resolveCloudSyncAccountType({
        accountTradeMode: envelope.accountTradeMode,
        accountTradeModeSource: envelope.accountTradeModeSource,
        server: resolvedServer,
        broker: detectedBroker || inputBroker || undefined,
    });

    // Step 3: Enforce Demo max-3 quota & 30-min durable cooldown BEFORE persisting any DB record
    if (verifiedAccountType === "DEMO") {
        const eligibility = await checkDemoAccountEligibility(user.id);
        if (!eligibility.allowed) {
            return {
                success: false,
                code: eligibility.code,
                error: eligibility.error,
                ...(eligibility.retryAfterMinutes !== undefined
                    ? { retryAfterMinutes: eligibility.retryAfterMinutes }
                    : {}),
            };
        }

        const effectiveDemoBroker = detectedBroker || "MT5 Demo";
        const otherUserLicense = await prisma.eALicense.findFirst({
            where: {
                broker: { equals: effectiveDemoBroker, mode: "insensitive" },
                accountNumber,
                userId: { not: user.id },
            },
            select: { id: true },
        });
        if (otherUserLicense) {
            return {
                success: false,
                code: "DUPLICATE_ACCOUNT",
                error: `Account #${accountNumber} (${effectiveDemoBroker}) is already registered by another user.`,
            };
        }
    }

    // Step 4: Parse trades & normalize currency/balance before persistence
    const rawTrades: RawEATrade[] = Array.isArray(envelope.trades)
        ? envelope.trades
        : [];
    const parsedTrades: EATrade[] = [];
    for (const rawTrade of rawTrades) {
        try {
            parsedTrades.push(parseEATrade(rawTrade, platform, 0));
        } catch {
            // Skip malformed trade entry
        }
    }
    const dedupedByTicket = new Map<string, EATrade>();
    for (const trade of parsedTrades) {
        const prev = dedupedByTicket.get(trade.ticket);
        if (!prev || trade.closeTime !== null || prev.closeTime === null) {
            dedupedByTicket.set(trade.ticket, trade);
        }
    }
    const eligibleTrades = Array.from(dedupedByTicket.values()).filter(
        (t) => t.closeTime !== null
    );

    const rawCurrency = String(envelope.currency || "USD");
    const balance = Number(envelope.balance ?? 0);
    const equity = Number(envelope.equity ?? balance);
    const leverage = envelope.leverage ? String(envelope.leverage) : null;
    const resolvedCurrency = resolveEffectiveCurrencyCode({
        currency: rawCurrency,
        server: resolvedServer,
        broker: detectedBroker || envelopeBroker || inputBroker || null,
        leverage,
        balance,
        equity,
        accountType: verifiedAccountType,
        sampleSymbols: eligibleTrades.map((t) => t.symbol),
    });
    const isCent = isCentAccount({
        currency: resolvedCurrency,
        server: resolvedServer,
    });
    const syncTime = new Date();

    let createdAccount: {
        id: string;
        name: string;
        accountNumber: string | null;
        server: string | null;
        broker: string | null;
        accountType: string | null;
    };

    try {
        const encryptedPassword = encryptPassword(investorPassword);
        const legacyApiKey = generateApiKey();
        const savedAccountName =
            rawName ||
            `${detectedBroker || inputBroker || "MT5"} #${accountNumber.slice(-4)}`.slice(
                0,
                50
            ) ||
            initialAccountName;

        const txOutcome = await prisma.$transaction(async (tx) => {
            await acquireUserQuotaLock(tx, user.id);

            const txCount = await tx.tradingAccount.count({
                where: { userId: user.id },
            });
            if (txCount >= 3) {
                const proAccess = await getUserProAccess(user.id);
                if (!hasVerifiedPartnerPro(proAccess)) {
                    const isVerifiedPartnerReal =
                        verifiedAccountType !== "DEMO" &&
                        resolveSmartConnectPartnerBroker(
                            detectedBroker || resolvedServer
                        ) !== null;
                    return {
                        errorResult: {
                            success: false as const,
                            code: "QUOTA_EXCEEDED" as const,
                            error: isVerifiedPartnerReal
                                ? "Free plan supports up to 3 accounts. Remove 1 Demo or unused account first (or submit your existing account for Partner Pro) to add this Live Partner account."
                                : "Free tier is limited to 3 connected accounts. Upgrade to Partner Pro for unlimited accounts.",
                        },
                    };
                }
            }

            const txDuplicate = await tx.tradingAccount.findFirst({
                where: {
                    userId: user.id,
                    accountNumber,
                },
                select: { id: true },
            });
            if (txDuplicate) {
                return {
                    errorResult: {
                        success: false as const,
                        code: "DUPLICATE_ACCOUNT" as const,
                        error: `An account with number ${accountNumber} already exists.`,
                    },
                };
            }

            if (verifiedAccountType === "DEMO") {
                const txDemoCount = await tx.tradingAccount.count({
                    where: {
                        userId: user.id,
                        OR: [
                            { accountType: { equals: "DEMO", mode: "insensitive" } },
                            { accountType: { equals: "CONTEST", mode: "insensitive" } },
                            { server: { contains: "demo", mode: "insensitive" } },
                            { server: { contains: "trial", mode: "insensitive" } },
                            { server: { contains: "contest", mode: "insensitive" } },
                            { server: { contains: "evaluation", mode: "insensitive" } },
                        ],
                    },
                });
                if (txDemoCount >= 3) {
                    return {
                        errorResult: {
                            success: false as const,
                            code: "DEMO_LIMIT_REACHED" as const,
                            error: "You can have up to 3 active Demo accounts at a time. Remove an existing Demo account before adding a new one.",
                        },
                    };
                }
            }

            // Auto-generate user-level syncApiKey if missing
            const existingUser = await tx.user.findUnique({
                where: { id: user.id },
                select: { syncApiKey: true },
            });
            if (!existingUser?.syncApiKey) {
                await tx.user.update({
                    where: { id: user.id },
                    data: {
                        syncApiKey: generateSyncApiKey(),
                        syncApiKeyCreatedAt: syncTime,
                    },
                });
            }

            const created = await tx.tradingAccount.create({
                data: {
                    userId: user.id,
                    name: savedAccountName,
                    broker: detectedBroker,
                    server: resolvedServer,
                    accountNumber,
                    balance: Number.isFinite(balance) ? balance : 0,
                    equity: Number.isFinite(equity)
                        ? equity
                        : Number.isFinite(balance)
                          ? balance
                          : 0,
                    currency: resolvedCurrency,
                    leverage,
                    platform,
                    isDefault: false,
                    apiKey: legacyApiKey,
                    color,
                    syncSource: "CLOUD_WORKER",
                    status: "CONNECTED",
                    lastSync: syncTime,
                    lastHeartbeat: syncTime,
                    accountType: verifiedAccountType,
                    credential: {
                        create: {
                            encryptedPassword,
                            keyVersion: "v1",
                        },
                    },
                },
                select: {
                    id: true,
                    name: true,
                    accountNumber: true,
                    server: true,
                    broker: true,
                    accountType: true,
                },
            });

            return { createdAccount: created };
        });

        if ("errorResult" in txOutcome && txOutcome.errorResult) {
            return txOutcome.errorResult;
        }
        createdAccount = txOutcome.createdAccount;
    } catch (err: unknown) {
        console.error(
            "[CloudSync] addAndVerifyTradingAccount create error:",
            err
        );
        return {
            success: false,
            code: "SYNC_FAILED",
            error: toPublicErrorMessage(
                err,
                "Failed to save verified trading account."
            ),
        };
    }

    // Step 5: Ingest trades & broker adjustments for the newly verified account
    let syncedTradesCount = 0;
    try {
        for (
            let offset = 0;
            offset < eligibleTrades.length;
            offset += DB_CREATE_BATCH_SIZE
        ) {
            const batchTrades = eligibleTrades.slice(
                offset,
                offset + DB_CREATE_BATCH_SIZE
            );
            const insertData = batchTrades.map((trade) => ({
                userId: user.id,
                accountId: createdAccount.id,
                symbol: trade.symbol,
                type: trade.type,
                entryDate: trade.openTime,
                entryPrice: trade.openPrice,
                exitDate: trade.closeTime,
                exitPrice: trade.closePrice,
                stopLoss: trade.stopLoss || null,
                takeProfit: trade.takeProfit || null,
                lotSize: normalizeLotSize(
                    trade.volume,
                    isCent || isCentSymbol(trade.symbol)
                ),
                pnl: trade.profit,
                commission: trade.commission,
                swap: trade.swap,
                status: "CLOSED" as const,
                result: classifyTradeResult({
                    pnl:
                        (trade.profit || 0) +
                        (trade.commission || 0) +
                        (trade.swap || 0),
                }),
                externalTicket: trade.ticket,
                syncSource: "EA_SYNC",
                syncedAt: syncTime,
            }));

            const res = await prisma.journalEntry.createMany({
                data: insertData,
                skipDuplicates: true,
            });
            syncedTradesCount += res.count;
        }

        const rawAdjustments: RawBrokerAdjustment[] = Array.isArray(
            envelope.adjustments
        )
            ? envelope.adjustments
            : Array.isArray(syncResult.adjustments)
              ? syncResult.adjustments
              : extractBrokerAdjustmentsFromDeals(
                    Array.isArray(syncResult.deals) ? syncResult.deals : []
                );
        await syncAccountAdjustments({
            userId: user.id,
            accountId: createdAccount.id,
            adjustments: rawAdjustments,
            syncSource: "CLOUD_WORKER",
        });

        await prisma.$transaction([
            prisma.syncHistory.create({
                data: {
                    tradingAccountId: createdAccount.id,
                    tradesReceived: eligibleTrades.length,
                    tradesImported: syncedTradesCount,
                    tradesSkipped: Math.max(
                        0,
                        eligibleTrades.length - syncedTradesCount
                    ),
                    eaVersion: null,
                    clientTime: syncTime,
                },
            }),
            prisma.tradingAccount.update({
                where: { id: createdAccount.id },
                data: {
                    totalTrades: syncedTradesCount,
                },
            }),
        ]);
    } catch (ingestErr) {
        console.error(
            "[CloudSync] addAndVerifyTradingAccount trade ingest non-fatal error:",
            ingestErr
        );
    }

    const safeBalance = Number.isFinite(balance) ? balance : 0;
    const safeEquity = Number.isFinite(equity) ? equity : safeBalance;

    // Step 6: Instant Demo Auto-Approval or Real Partner Pro Auto-Detection
    let demoAutoApproved = false;
    let demoApprovalNote: string | undefined;
    let partnerBroker: SmartConnectPartnerBroker | null = null;
    let proAutoApproved = false;
    let proOutcome: SmartConnectProOutcome = "EXTERNAL_FREE";

    if (verifiedAccountType === "DEMO") {
        proOutcome = "DEMO_AUTO_APPROVED";
        proAutoApproved = false;
        partnerBroker = null;

        const approvalRes = await autoApproveVerifiedDemoAccount({
            userId: user.id,
            userName: user.name,
            userEmail: user.email,
            tradingAccountId: createdAccount.id,
            accountNumber,
            broker: detectedBroker || "MT5 Demo",
            server: resolvedServer,
        });

        if (approvalRes.success) {
            demoAutoApproved = true;
            demoApprovalNote = approvalRes.note;
        } else if (
            approvalRes.code === "DEMO_COOLDOWN" ||
            approvalRes.code === "DEMO_LIMIT_REACHED"
        ) {
            // Race-condition guard: roll back the just-created account so cooldown/limit cannot be bypassed
            await prisma
                .$transaction([
                    prisma.journalEntry.deleteMany({
                        where: { accountId: createdAccount.id },
                    }),
                    prisma.tradingAccount.delete({
                        where: { id: createdAccount.id },
                    }),
                ])
                .catch(() => {});
            return {
                success: false,
                code: approvalRes.code,
                error: approvalRes.error,
                ...(approvalRes.retryAfterMinutes !== undefined
                    ? { retryAfterMinutes: approvalRes.retryAfterMinutes }
                    : {}),
            };
        } else {
            demoApprovalNote = approvalRes.error;
        }
    } else {
        await captureCapitalSnapshot({
            tradingAccountId: createdAccount.id,
            balance: safeBalance,
            equity: safeEquity,
            currency: resolvedCurrency,
            source: "CLOUD_VERIFY",
        }).catch(() => {});

        partnerBroker = resolveSmartConnectPartnerBroker(
            detectedBroker || resolvedServer
        );

        if (partnerBroker === "EXNESS") {
            try {
                const exnessRes = await tryAutoApproveExnessRealAccount({
                    userId: user.id,
                    accountNumber,
                    broker: "EXNESS",
                    server: resolvedServer,
                    accountType: "REAL",
                    email: user.email,
                    fullName: user.name,
                    tradingAccountId: createdAccount.id,
                    mt5OwnershipVerified: true,
                });

                if (exnessRes.outcome === "APPROVED") {
                    await notifyAdminsOfExnessAutoApprove({
                        userId: user.id,
                        accountNumber,
                        broker: "EXNESS",
                        accountType:
                            exnessRes.verification?.clientAccountType || "REAL",
                        userEmail: user.email,
                        userName: user.name || null,
                        partnerCode: exnessRes.verification?.partnerCode ?? null,
                        clientUid: exnessRes.verification?.clientUid ?? null,
                        volumeLots: exnessRes.verification?.volumeLots ?? null,
                        rewardAmount: exnessRes.verification?.rewardUsd ?? null,
                        licenseId: exnessRes.licenseId,
                        vipRequestId: exnessRes.vipRequestId ?? null,
                        sourceFlow: "vip_request",
                    }).catch(() => {});

                    proAutoApproved = true;
                    proOutcome = "EXNESS_AUTO_APPROVED";
                } else if (exnessRes.outcome === "NOT_FOUND") {
                    proAutoApproved = false;
                    proOutcome = "EXNESS_NOT_UNDER_IB";
                } else {
                    proAutoApproved = false;
                    proOutcome = "PARTNER_MANUAL_VERIFY_AVAILABLE";
                }
            } catch (exnessErr) {
                console.warn(
                    "[CloudSync] Non-fatal Exness Smart Connect check failed:",
                    exnessErr
                );
                proAutoApproved = false;
                proOutcome = "PARTNER_MANUAL_VERIFY_AVAILABLE";
            }
        } else if (
            partnerBroker === "VANTAGE" ||
            partnerBroker === "VTMARKETS" ||
            partnerBroker === "ULTIMAMARKETS"
        ) {
            proAutoApproved = false;
            proOutcome = "PARTNER_MANUAL_VERIFY_AVAILABLE";
        } else {
            proAutoApproved = false;
            proOutcome = "EXTERNAL_FREE";
        }
    }

    await notifyAdminsOfNewAccount({
        accountId: createdAccount.id,
        userId: user.id,
        broker: detectedBroker,
        accountNumber,
        server: resolvedServer,
        userEmail: user.email,
        userName: user.name,
    }).catch(() => {});

    try {
        revalidatePath("/dashboard/accounts");
        revalidatePath("/dashboard");
        revalidatePath("/dashboard/journal");
        revalidatePath("/dashboard/analytics");
        if (demoAutoApproved || proAutoApproved) {
            revalidatePath("/dashboard/trading-systems");
        }
        if (proAutoApproved) {
            revalidatePath("/dashboard/pro");
            revalidatePath("/admin/ib");
            revalidatePath("/admin/trading-systems");
        }
    } catch {
        // Safe no-op outside Next.js request context
    }

    return {
        success: true,
        account: createdAccount,
        verifiedAccountType,
        demoAutoApproved,
        ...(demoApprovalNote ? { demoApprovalNote } : {}),
        syncedTradesCount,
        balance: safeBalance,
        equity: safeEquity,
        currency: resolvedCurrency,
        partnerBroker,
        proAutoApproved,
        proOutcome,
    };
}

export async function verifyPartnerProMt5Credentials(
    input: VerifyPartnerProCredentialsInput
): Promise<VerifyPartnerProCredentialsResult> {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }
    if (user.isImpersonated) {
        return {
            success: false,
            error: "Action not permitted during impersonation.",
        };
    }

    try {
        await addAndVerifyRateLimiter.check(5, `mt5_add_verify:${user.id}`);
    } catch {
        return {
            success: false,
            code: "RATE_LIMIT",
            error: "Too many account verification attempts. Please wait a few minutes before trying again.",
        };
    }

    const accountNumber = String(input.accountNumber || "").trim();
    const server = String(input.server || "").trim();
    const investorPassword = String(input.investorPassword || "").trim();
    const inputBroker = String(input.broker || "").trim();

    if (!accountNumber || accountNumber.length > 20) {
        return {
            success: false,
            error: "A valid MT5 account number is required.",
        };
    }
    if (!server || server.length > 100) {
        return {
            success: false,
            error: "Broker server name is required.",
        };
    }
    if (!investorPassword) {
        return {
            success: false,
            error: "INVESTOR PASSWORD ( Password also accept ) is required.",
        };
    }

    if (isDemoTradingAccount({ server })) {
        return {
            success: false,
            code: "DEMO_NOT_ALLOWED",
            error: "Demo accounts are not eligible for Partner Pro. Please use Free Account to verify your Demo account for instant EA approval.",
        };
    }

    const now = new Date();
    const endOfTodayUtc = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate(),
            23,
            59,
            59,
            999
        )
    );
    const fromDate = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate() - 7,
            0,
            0,
            0,
            0
        )
    );

    let syncResult: {
        success?: boolean;
        errorCode?: string;
        error?: unknown;
        syncEnvelope?: {
            server?: string;
            broker?: string;
            accountTradeMode?: string | number | null;
            accountTradeModeSource?: string | null;
        };
    } | null = null;

    try {
        const cloudSync = getApkCloudSyncService();
        let isFirstSync = false;
        try {
            isFirstSync = !(await cloudSync.hasWarmTradeCache({
                serverName: server,
                login: accountNumber,
            }));
        } catch {
            isFirstSync = false;
        }

        const runAttempt = () =>
            cloudSync.step2GetHistoryAndSync({
                serverName: server,
                login: accountNumber,
                password: investorPassword,
                period: "7",
                from: fromDate.toISOString(),
                to: endOfTodayUtc.toISOString(),
                limit: 500000,
                autoPush: false,
            });

        syncResult = await runAttempt();

        if (
            !isFirstSync &&
            !syncResult?.success &&
            isRetryableCloudSyncFailure(syncResult?.errorCode)
        ) {
            await new Promise((resolve) =>
                setTimeout(resolve, CLOUD_SYNC_RETRY_DELAY_MS)
            );
            syncResult = await runAttempt();
        }
    } catch (err: unknown) {
        console.error("[CloudSync] verifyPartnerProMt5Credentials error:", err);
        return {
            success: false,
            code: "SYNC_FAILED",
            error: sanitizeCloudSyncError(
                err,
                "Failed to authenticate with the MT5 broker server. Please try again."
            ),
        };
    }

    if (!syncResult || !syncResult.success) {
        const failureCode = String(
            syncResult?.errorCode || "AUTH_OR_SYNC_FAILED"
        );
        return {
            success: false,
            code: failureCode === "AUTH_FAILED" ? "AUTH_FAILED" : "SYNC_FAILED",
            error: describeCloudSyncFailure(
                failureCode,
                syncResult?.error,
                server
            ),
        };
    }

    const envelope = syncResult.syncEnvelope || {};
    const resolvedServer = String(envelope.server || server).trim() || server;
    const envelopeBroker = String(envelope.broker || "").trim();
    const matchedPopular = POPULAR_MT5_SERVERS.find(
        (s) => s.name.toLowerCase() === resolvedServer.toLowerCase()
    );
    const detectedBroker =
        detectBroker(resolvedServer, envelopeBroker) ||
        envelopeBroker ||
        inputBroker ||
        matchedPopular?.broker ||
        null;

    const verifiedAccountType = resolveCloudSyncAccountType({
        accountTradeMode: envelope.accountTradeMode,
        accountTradeModeSource: envelope.accountTradeModeSource,
        server: resolvedServer,
        broker: detectedBroker || inputBroker || undefined,
    });

    if (verifiedAccountType === "DEMO") {
        return {
            success: false,
            code: "DEMO_NOT_ALLOWED",
            error: "This MT5 login is a Demo account. Partner Pro requires a Live (Real) account under our IB. Please use Free Account to verify your Demo account for instant EA approval.",
        };
    }

    return {
        success: true,
        verifiedAccountType: "REAL",
        resolvedServer,
        detectedBroker,
    };
}

export interface VerifyTradingAccountResult {
    success: boolean;
    jobId?: string;
    status?: string;
    queuePosition?: number;
    message?: string;
    error?: string;
    code?: string;
    needsCredentials?: boolean;
    retryAfterMinutes?: number;
}

/**
 * Queues a non-blocking MT5 verification + 7-day sync job for an existing
 * TradingAccount. When the background worker finishes, verified Demo accounts
 * are automatically approved for EA access (subject to 3-Demo cap & 30m cooldown).
 */
export async function verifyTradingAccount(
    accountId: string
): Promise<VerifyTradingAccountResult> {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }
    if (user.isImpersonated) {
        return {
            success: false,
            error: "Action not permitted during impersonation.",
        };
    }

    try {
        await addAndVerifyRateLimiter.check(10, `mt5_verify:${user.id}`);
    } catch {
        return {
            success: false,
            code: "RATE_LIMIT",
            error: "Too many verification attempts. Please wait a few minutes before trying again.",
        };
    }

    const account = await prisma.tradingAccount.findFirst({
        where: { id: accountId, userId: user.id },
        include: { credential: true },
    });

    if (!account) {
        return { success: false, error: "Account not found." };
    }

    const cleanAcct = account.accountNumber?.trim() || "";
    const cleanServer = account.server?.trim() || "";
    const resolvedPassword = resolveSavedPassword(account.credential);

    if (!cleanAcct || !cleanServer || !account.credential || !resolvedPassword) {
        return {
            success: false,
            needsCredentials: true,
            error: "Please save your MT5 account number, server, and Investor Password before verifying.",
        };
    }

    if (isDemoTradingAccount(account)) {
        const eligibility = await checkDemoAccountEligibility(user.id, {
            excludeTradingAccountId: account.id,
        });
        if (!eligibility.allowed) {
            return {
                success: false,
                code: eligibility.code,
                error: eligibility.error,
                ...(eligibility.retryAfterMinutes !== undefined
                    ? { retryAfterMinutes: eligibility.retryAfterMinutes }
                    : {}),
            };
        }
    }

    return triggerCloudSync(account.id, "7", undefined, { jobKind: "verify" });
}
