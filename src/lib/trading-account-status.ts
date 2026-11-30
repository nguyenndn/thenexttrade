import { normalizeSyncSource } from "@/lib/sync/sync-source";

export interface AccountTelemetryAndApprovalInput {
    lastSync?: string | Date | null;
    lastHeartbeat?: string | Date | null;
    appLastHeartbeat?: string | Date | null;
    syncSource?: string | null;
    vipStatus?: string | null;
    proStatus?: string | null;
    proEntitlement?: { status?: string | null } | null;
    vipRequests?: Array<{ status?: string | null }> | null;
    eligibility?: { status?: string | null } | null;
}

/**
 * Returns true only once an account has received real MT5 telemetry
 * (or is configured for manual trade logging).
 */
export function hasAccountSyncedTelemetry(
    account: AccountTelemetryAndApprovalInput
): boolean {
    return Boolean(
        account.lastSync ||
            account.lastHeartbeat ||
            account.appLastHeartbeat ||
            normalizeSyncSource(account.syncSource) === "MANUAL"
    );
}

/**
 * Returns true when an account has a pending Partner Pro / VIP request
 * and does not yet hold a direct account-level active/grace ProEntitlement.
 */
export function isAccountPendingApproval(
    account: AccountTelemetryAndApprovalInput
): boolean {
    const hasDirectActivePro =
        account.proEntitlement !== undefined
            ? account.proEntitlement?.status === "ACTIVE" ||
              account.proEntitlement?.status === "GRACE"
            : account.proStatus === "ACTIVE" ||
              account.proStatus === "GRACE";

    if (hasDirectActivePro) return false;

    const latestVipStatus =
        account.vipStatus ?? account.vipRequests?.[0]?.status ?? null;

    return (
        latestVipStatus === "PENDING" ||
        account.eligibility?.status === "PENDING_REVIEW" ||
        account.eligibility?.status === "PENDING"
    );
}

/**
 * Only verified (not pending Admin review) AND MT5-synced accounts contribute
 * to Total Balance aggregates so self-reported balances cannot inflate totals.
 */
export function isAccountIncludedInTotalBalance(
    account: AccountTelemetryAndApprovalInput
): boolean {
    return (
        !isAccountPendingApproval(account) &&
        hasAccountSyncedTelemetry(account)
    );
}
