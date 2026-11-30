import { prisma } from "@/lib/prisma";
import { LicenseGitHubSyncJobStatus, Prisma } from "@prisma/client";
import {
    syncLicensesToGitHubBackup,
    type GitHubSyncResult,
} from "@/lib/ea/github-license-sync.server";
import {
    executeGsnSheetOperation,
    isGsnSheetSyncConfigured,
    syncAllLicensesToGsnSheet,
    type GsnSheetOperation,
    type GsnSheetSyncResult,
} from "@/lib/ea/gsn-sheet-license-sync.server";

const RETRY_BASE_MS = 5 * 60 * 1000;
const RETRY_MAX_MS = 6 * 60 * 60 * 1000;
const SKIPPED_RETRY_MS = 60 * 60 * 1000;
const MAX_ATTEMPTS = 12;
const PROCESSING_TIMEOUT_MS = 15 * 60 * 1000;

export interface LicenseGitHubSyncOutcome {
    githubSynced: boolean;
    githubSkipped: boolean;
    githubError?: string;
    sheetSynced?: boolean;
    sheetSkipped?: boolean;
    sheetError?: string;
    syncJobId?: string;
}

interface OutboxSyncPayload {
    removedAccountNumber?: string;
    removedBroker?: string;
    removedAccounts?: Array<{ accountNumber: string; broker?: string }>;
    sheetOp?: GsnSheetOperation;
    sheetOps?: GsnSheetOperation[];
    syncAllSheet?: boolean;
    githubDone?: boolean;
    sheetDone?: boolean;
}

export interface LicenseGitHubSyncJobSummary {
    processed: number;
    completed: number;
    retried: number;
    skipped: number;
    failed: number;
}

function computeBackoffMs(attempts: number): number {
    const exponential = RETRY_BASE_MS * Math.pow(2, Math.max(0, attempts - 1));
    return Math.min(exponential, RETRY_MAX_MS);
}

export async function enqueueLicenseGitHubSyncJob(params: {
    eventKey: string;
    payload?: Prisma.InputJsonValue;
    lastError?: string;
    nextAttemptAt?: Date;
}): Promise<{ id: string } | null> {
    try {
        return await prisma.licenseGitHubSyncJob.upsert({
            where: { eventKey: params.eventKey },
            create: {
                eventKey: params.eventKey,
                ...(params.payload !== undefined
                    ? { payload: params.payload }
                    : {}),
                status: LicenseGitHubSyncJobStatus.PENDING,
                lastError: params.lastError,
                nextAttemptAt: params.nextAttemptAt ?? new Date(),
            },
            update: {
                status: LicenseGitHubSyncJobStatus.PENDING,
                lastError: params.lastError,
                nextAttemptAt: params.nextAttemptAt ?? new Date(),
                completedAt: null,
                ...(params.payload !== undefined
                    ? { payload: params.payload }
                    : {}),
            },
            select: { id: true },
        });
    } catch (error) {
        console.error("enqueueLicenseGitHubSyncJob error:", error);
        return null;
    }
}

async function runSheetSyncForOutbox(params: {
    sheetOp?: GsnSheetOperation;
    sheetOps?: GsnSheetOperation[];
    removedAccountNumber?: string;
    syncAllSheet?: boolean;
}): Promise<GsnSheetSyncResult> {
    if (!isGsnSheetSyncConfigured()) {
        return {
            success: false,
            synced: false,
            skipped: true,
            error: "GSN_SHEET_WEBHOOK_URL is not configured.",
        };
    }

    if (params.sheetOp) {
        return executeGsnSheetOperation(params.sheetOp);
    }

    if (params.sheetOps && params.sheetOps.length > 0) {
        let lastResult: GsnSheetSyncResult = { success: true, synced: true };
        for (const op of params.sheetOps) {
            const res = await executeGsnSheetOperation(op);
            if (!res.success || !res.synced) {
                return res;
            }
            lastResult = res;
        }
        return lastResult;
    }

    if (params.syncAllSheet || params.removedAccountNumber) {
        return syncAllLicensesToGsnSheet({
            removedAccountNumber: params.removedAccountNumber,
        });
    }

    return { success: false, synced: false, skipped: true };
}

/**
 * Runs both the GitHub backup sync and Google Sheet webhook sync. When either
 * configured target fails, a durable retry job is queued so nothing drifts out of sync.
 */
export async function syncLicenseBackupOrQueue(params: {
    eventKey: string;
    removedAccountNumber?: string;
    removedBroker?: string;
    removedAccounts?: Array<{ accountNumber: string; broker?: string }>;
    sheetOp?: GsnSheetOperation;
    sheetOps?: GsnSheetOperation[];
    syncAllSheet?: boolean;
}): Promise<LicenseGitHubSyncOutcome> {
    const removal =
        params.removedAccountNumber || params.removedAccounts?.length
            ? {
                  ...(params.removedAccountNumber
                      ? { removedAccountNumber: params.removedAccountNumber }
                      : {}),
                  ...(params.removedBroker
                      ? { removedBroker: params.removedBroker }
                      : {}),
                  ...(params.removedAccounts?.length
                      ? { removedAccounts: params.removedAccounts }
                      : {}),
              }
            : undefined;

    const [githubResult, sheetResult] = await Promise.all([
        syncLicensesToGitHubBackup(removal),
        runSheetSyncForOutbox({
            sheetOp: params.sheetOp,
            sheetOps: params.sheetOps,
            removedAccountNumber: params.removedAccountNumber,
            syncAllSheet: params.syncAllSheet,
        }),
    ]);

    const githubDone = Boolean(githubResult.success && githubResult.synced);
    const sheetDone = Boolean(sheetResult.success && sheetResult.synced);
    const sheetNeedsRetry =
        isGsnSheetSyncConfigured() &&
        !sheetDone &&
        Boolean(params.sheetOp || params.sheetOps?.length || params.syncAllSheet || params.removedAccountNumber);

    if (githubDone && !sheetNeedsRetry) {
        return {
            githubSynced: true,
            githubSkipped: false,
            sheetSynced: sheetDone,
            sheetSkipped: Boolean(sheetResult.skipped),
            ...(sheetResult.error && !sheetDone && !sheetResult.skipped
                ? { sheetError: sheetResult.error }
                : {}),
        };
    }

    const errors: string[] = [];
    if (!githubDone) {
        errors.push(githubResult.error || "GitHub backup sync failed");
    }
    if (sheetNeedsRetry) {
        errors.push(sheetResult.error || "Google Sheet sync failed");
    }

    const outboxPayload: OutboxSyncPayload = {
        ...(removal ?? {}),
        ...(params.sheetOp ? { sheetOp: params.sheetOp } : {}),
        ...(params.sheetOps?.length ? { sheetOps: params.sheetOps } : {}),
        ...(params.syncAllSheet ? { syncAllSheet: true } : {}),
        githubDone,
        sheetDone: !sheetNeedsRetry,
    };

    const job = await enqueueLicenseGitHubSyncJob({
        eventKey: params.eventKey,
        payload: outboxPayload as unknown as Prisma.InputJsonValue,
        lastError: errors.join(" | "),
        nextAttemptAt: new Date(Date.now() + RETRY_BASE_MS),
    });

    return {
        githubSynced: githubDone,
        githubSkipped: !githubDone && Boolean(githubResult.skipped),
        ...(!githubDone
            ? { githubError: githubResult.error || "GitHub backup sync failed" }
            : {}),
        sheetSynced: sheetDone,
        sheetSkipped: Boolean(sheetResult.skipped),
        ...(sheetNeedsRetry
            ? { sheetError: sheetResult.error || "Google Sheet sync failed" }
            : {}),
        syncJobId: job?.id,
    };
}

/**
 * Processes queued GitHub and Google Sheet sync retries. Safe to run from a cron route.
 */
export async function processLicenseGitHubSyncJobs(
    limit = 10
): Promise<LicenseGitHubSyncJobSummary> {
    const summary: LicenseGitHubSyncJobSummary = {
        processed: 0,
        completed: 0,
        retried: 0,
        skipped: 0,
        failed: 0,
    };

    const now = new Date();

    // Recover jobs stuck in PROCESSING after a crash/timeout.
    await prisma.licenseGitHubSyncJob.updateMany({
        where: {
            status: LicenseGitHubSyncJobStatus.PROCESSING,
            updatedAt: { lt: new Date(now.getTime() - PROCESSING_TIMEOUT_MS) },
        },
        data: {
            status: LicenseGitHubSyncJobStatus.PENDING,
            nextAttemptAt: now,
            lastError: "Processing timed out; requeued.",
        },
    });

    const jobs = await prisma.licenseGitHubSyncJob.findMany({
        where: {
            status: LicenseGitHubSyncJobStatus.PENDING,
            nextAttemptAt: { lte: now },
        },
        orderBy: { nextAttemptAt: "asc" },
        take: limit,
    });

    for (const job of jobs) {
        const claim = await prisma.licenseGitHubSyncJob.updateMany({
            where: {
                id: job.id,
                status: LicenseGitHubSyncJobStatus.PENDING,
            },
            data: { status: LicenseGitHubSyncJobStatus.PROCESSING },
        });

        if (claim.count === 0) continue;
        summary.processed++;

        const payload = (job.payload as OutboxSyncPayload | null) ?? null;
        const removedAccountNumber =
            payload?.removedAccountNumber?.trim() || undefined;
        const removedBroker = payload?.removedBroker?.trim() || undefined;
        const removedAccounts = payload?.removedAccounts?.length
            ? payload.removedAccounts
            : undefined;

        const needGithub = payload?.githubDone !== true;
        const hasSheetWork = Boolean(
            payload?.sheetOp ||
            payload?.sheetOps?.length ||
            payload?.syncAllSheet ||
            payload?.sheetDone === false
        );
        const needSheet =
            hasSheetWork && payload?.sheetDone !== true && isGsnSheetSyncConfigured();

        const [githubResult, sheetResult] = await Promise.all([
            needGithub
                ? syncLicensesToGitHubBackup(
                    removedAccountNumber || removedAccounts
                        ? {
                            ...(removedAccountNumber ? { removedAccountNumber } : {}),
                            ...(removedBroker ? { removedBroker } : {}),
                            ...(removedAccounts ? { removedAccounts } : {}),
                        }
                        : undefined
                )
                : Promise.resolve<GitHubSyncResult>({
                    success: true,
                    synced: true,
                    skipped: false,
                }),
            needSheet
                ? runSheetSyncForOutbox({
                    sheetOp: payload?.sheetOp,
                    sheetOps: payload?.sheetOps,
                    removedAccountNumber,
                    syncAllSheet: payload?.syncAllSheet,
                })
                : Promise.resolve<GsnSheetSyncResult>({
                    success: true,
                    synced: true,
                    skipped: !hasSheetWork,
                }),
        ]);

        const githubOk = Boolean(githubResult.success && githubResult.synced);
        const sheetOk = !needSheet || Boolean(sheetResult.success && sheetResult.synced);

        if (githubOk && sheetOk) {
            await prisma.licenseGitHubSyncJob.update({
                where: { id: job.id },
                data: {
                    status: LicenseGitHubSyncJobStatus.COMPLETED,
                    completedAt: new Date(),
                    lastError: null,
                },
            });
            summary.completed++;
            continue;
        }

        const errParts: string[] = [];
        if (!githubOk) errParts.push(githubResult.error || "GitHub backup sync failed");
        if (!sheetOk) errParts.push(sheetResult.error || "Google Sheet sync failed");
        const error = errParts.join(" | ");

        const onlySkipped =
            (!githubOk ? Boolean(githubResult.skipped) : true) &&
            (!sheetOk ? Boolean(sheetResult.skipped) : true);

        const updatedPayload: OutboxSyncPayload = {
            ...(payload ?? {}),
            githubDone: githubOk,
            sheetDone: sheetOk,
        };

        if (onlySkipped) {
            // Missing configuration is not a failed attempt: keep the job
            // queued and try again once the token/webhook is configured.
            await prisma.licenseGitHubSyncJob.update({
                where: { id: job.id },
                data: {
                    status: LicenseGitHubSyncJobStatus.PENDING,
                    payload: updatedPayload as unknown as Prisma.InputJsonValue,
                    lastError: error,
                    nextAttemptAt: new Date(Date.now() + SKIPPED_RETRY_MS),
                },
            });
            summary.skipped++;
            continue;
        }

        const attempts = job.attempts + 1;
        const isExhausted = attempts >= MAX_ATTEMPTS;

        await prisma.licenseGitHubSyncJob.update({
            where: { id: job.id },
            data: {
                status: isExhausted
                    ? LicenseGitHubSyncJobStatus.FAILED
                    : LicenseGitHubSyncJobStatus.PENDING,
                payload: updatedPayload as unknown as Prisma.InputJsonValue,
                attempts,
                lastError: error,
                nextAttemptAt: new Date(Date.now() + computeBackoffMs(attempts)),
            },
        });

        if (isExhausted) {
            summary.failed++;
        } else {
            summary.retried++;
        }
    }

    return summary;
}
