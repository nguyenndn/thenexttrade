"use server";

import path from "path";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, verifyAdminSession } from "@/lib/auth-cache";
import { revalidatePath } from "next/cache";
import { detectBroker } from "@/lib/ea/broker-detection";
import {
    isCentAccount,
    isCentSymbol,
    normalizeCurrencyCode,
    normalizeLotSize,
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

const brokerSearchRateLimiter = rateLimit({
    interval: 60_000,
    uniqueTokenPerInterval: 500,
});

const passwordRevealRateLimiter = rateLimit({
    interval: 60_000,
    uniqueTokenPerInterval: 500,
});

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

    const account = await prisma.tradingAccount.findFirst({
        where: { id: accountId, userId: user.id },
        select: {
            id: true,
            accountNumber: true,
            server: true,
            broker: true,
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

    const trimmedPassword = investorPassword?.trim();
    if (!trimmedPassword && !account.credential) {
        return { success: false, error: "INVESTOR PASSWORD ( Password also accept ) is required." };
    }

    const trimmedServer = server?.trim() || "";
    const trimmedBroker = broker?.trim() || "";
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

        if (trimmedPassword) {
            const encryptedPassword = encryptPassword(trimmedPassword);
            await prisma.tradingAccountCredential.upsert({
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

        await prisma.tradingAccount.update({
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
    } = params;

    try {
        await prisma.mt5ImportJob.update({
            where: { id: jobId },
            data: {
                status: "PROCESSING",
                progressPercent: 25,
                message: "Connecting & loading trade history...",
            },
        });

        const cloudSync = getApkCloudSyncService();

        // Cold account (no cached `.dat` base): the first sync legitimately needs a larger budget.
        let isFirstSync = false;
        try {
            isFirstSync = !(await cloudSync.hasWarmTradeCache({
                serverName,
                login: accountNumber,
            }));
        } catch {
            isFirstSync = false;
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

        // Step 1 & Step 2: Login + Load Trade History in [fromDate, toDate] aligned to live MT5 Broker Server Clock
        const runSyncAttempt = () =>
            cloudSync.step2GetHistoryAndSync({
                serverName,
                login: accountNumber,
                password,
                period,
                from: fromDate.toISOString(),
                to: toDate.toISOString(),
                limit: 500000,
                autoPush: false,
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

        const rawTrades: RawEATrade[] = Array.isArray(syncResult.syncEnvelope?.trades)
            ? syncResult.syncEnvelope.trades
            : [];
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
        const wasCentAccount = isCentCurrencyOrServer(
            existingCurrency,
            serverName
        );
        const resolvedCurrency = normalizeCurrencyCode(
            currency,
            server,
            eligibleTrades.map((t) => t.symbol)
        );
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

        const detectedBroker = detectBroker(server, broker);
        const resolvedAccountType = resolveCloudSyncAccountType({
            accountTradeMode,
            accountTradeModeSource,
            server,
            broker: detectedBroker || broker,
        });
        const received = eligibleTrades.length;

        let inserted = 0;
        let closed = 0;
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

        const skipped = Math.max(0, received - inserted - closed);
        const summaryMessage = `Synced ${received} trades (${inserted} new, ${closed} updated, ${skipped} already synced).`;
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
                    eaVersion: "2.4.0",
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
                    eaVersion: "2.4.0",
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

        try {
            revalidatePath("/dashboard/accounts");
            revalidatePath("/dashboard");
            revalidatePath("/dashboard/journal");
            revalidatePath("/dashboard/analytics");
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
    customRange?: { from?: string | null; to?: string | null }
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

    const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const job = await prisma.mt5ImportJob.create({
        data: {
            id: jobId,
            userId: user.id,
            accountId: account.id,
            mode: isAll ? "FULL_HISTORY" : "INCREMENTAL",
            rangeFrom: fromDate,
            rangeTo: toDate,
            status: "PENDING",
            progressPercent: 10,
            message: "Queued for MT5 Cloud Sync...",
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
    });

    const initialMsg =
        queuePosition > 0
            ? `Queued for sync (#${queuePosition} in queue)...`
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

export async function cancelCloudSyncJob(accountId: string, reason?: string) {
    const user = await getAuthUser();
    if (!user) {
        return { success: false, error: "Unauthorized" };
    }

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
            errorCode: reason ? "JOB_TIMEOUT" : "USER_CANCELLED",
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
