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

export interface BalanceRefreshJobState {
    cancelRequested: boolean;
    snapshot: BalanceRefreshJobSnapshot;
}

export const globalForBalanceRefresh = globalThis as typeof globalThis & {
    __adminIbBalanceRefreshJob?: BalanceRefreshJobState;
};

export function createIdleSnapshot(): BalanceRefreshJobSnapshot {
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

export function getJobState(): BalanceRefreshJobState {
    if (!globalForBalanceRefresh.__adminIbBalanceRefreshJob) {
        globalForBalanceRefresh.__adminIbBalanceRefreshJob = {
            cancelRequested: false,
            snapshot: createIdleSnapshot(),
        };
    }
    return globalForBalanceRefresh.__adminIbBalanceRefreshJob;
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
