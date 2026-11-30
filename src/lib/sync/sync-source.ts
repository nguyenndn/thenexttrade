import { isInternalError } from "@/lib/errors/public-error";

export type CanonicalSyncSource =
    | "CLOUD_SYNC"
    | "EA_SYNC"
    | "APP"
    | "MANUAL"
    | "WINDOWS_IMPORT"
    | "UNKNOWN";

export function normalizeSyncSource(
    value: string | null | undefined
): CanonicalSyncSource {
    if (!value) return "UNKNOWN";
    const val = value.toUpperCase().trim();
    if (
        val === "CLOUD_WORKER" ||
        val === "CLOUD_SYNC" ||
        val === "CLOUD"
    ) {
        return "CLOUD_SYNC";
    }
    if (val === "EA" || val === "EA_SYNC" || val === "EA_HISTORY") {
        return "EA_SYNC";
    }
    if (
        val === "APP" ||
        val === "TNT_CONNECT" ||
        val === "TNT" ||
        val === "CONNECT"
    ) {
        return "APP";
    }
    if (val === "MANUAL") {
        return "MANUAL";
    }
    if (val === "WINDOWS_IMPORT" || val === "VPS_SYNC" || val === "VPS") {
        return "WINDOWS_IMPORT";
    }
    return "UNKNOWN";
}

export function getSyncSourceLabel(source: CanonicalSyncSource): string {
    switch (source) {
        case "CLOUD_SYNC":
            return "Cloud Sync";
        case "EA_SYNC":
        case "APP":
        case "WINDOWS_IMPORT":
            return "Trade Manager";
        case "MANUAL":
            return "Manual Entry";
        default:
            return "Unknown";
    }
}

export function isAutoSyncSource(source: CanonicalSyncSource): boolean {
    return (
        source === "CLOUD_SYNC" ||
        source === "EA_SYNC" ||
        source === "APP" ||
        source === "WINDOWS_IMPORT"
    );
}

/**
 * Resolves the human-readable sync status/source label for an account row.
 * Prevents unsynced accounts (whose DB `syncSource` defaults to `"EA"`)
 * from being mislabeled as active `"Trade Manager"` connections.
 */
export function getAccountEffectiveSyncLabel(account: {
    syncSource?: string | null;
    lastSync?: Date | string | null;
    lastHeartbeat?: Date | string | null;
    appLastHeartbeat?: Date | string | null;
    eaVersion?: string | null;
}): string {
    const norm = normalizeSyncSource(account.syncSource);
    if (norm === "MANUAL") return "Manual Entry";

    const hasSignal = Boolean(
        account.lastSync || account.lastHeartbeat || account.appLastHeartbeat
    );
    if (!hasSignal) return "Waiting Sync";

    if (
        norm === "CLOUD_SYNC" ||
        (norm === "UNKNOWN" && account.lastSync && !account.lastHeartbeat && !account.eaVersion)
    ) {
        return "Cloud Sync";
    }

    return getSyncSourceLabel(norm);
}

export function formatSyncErrorMessage(
    job:
        | {
              errorCode?: string | null;
              errorMessage?: string | null;
              message?: string | null;
          }
        | null
        | undefined
): string {
    if (!job) return "Sync failed. Please try again.";

    if (job.errorCode === "JOB_TIMEOUT") {
        return "Unable to sync trade history. Please try again or request sync support.";
    }

    if (
        job.errorCode === "INVALID_CREDENTIALS" ||
        job.errorCode === "AUTH_FAILED"
    ) {
        return "Invalid server or investor password. Please verify your credentials.";
    }

    if (job.errorCode === "USER_CANCELLED") {
        return "Sync was cancelled.";
    }

    const rawMsg = (job.errorMessage || job.message || "").trim();

    // Server-specific slow-response messages are already user-safe — show them as-is.
    if (
        (job.errorCode === "HISTORY_TIMEOUT" ||
            job.errorCode === "TERMINAL_NOT_READY") &&
        rawMsg &&
        !isInternalError(rawMsg)
    ) {
        return rawMsg;
    }

    if (!rawMsg || isInternalError(rawMsg)) {
        return "Unable to sync trade history. Please try again or request sync support.";
    }

    const lower = rawMsg.toLowerCase();
    // Sanitize any internal worker or system queue jargon from existing DB rows
    if (
        lower.includes("worker") ||
        lower.includes("timed out") ||
        lower.includes("timeout") ||
        lower.includes("stalled") ||
        lower.includes("pick up request") ||
        lower.includes("prisma") ||
        lower.includes("invocation") ||
        lower.includes("column")
    ) {
        return "Unable to sync trade history. Please try again or request sync support.";
    }

    if (
        lower.includes("password") ||
        lower.includes("credentials") ||
        lower.includes("auth")
    ) {
        return "Invalid server or investor password. Please verify your credentials.";
    }

    return rawMsg.slice(0, 240);
}
