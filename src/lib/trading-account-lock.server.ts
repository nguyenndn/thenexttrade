import { isCentAccount } from "@/lib/utils/cent-account";

const EXPLICIT_CENT_CODES = new Set([
    "USC",
    "USCENT",
    "USDCENT",
    "EUC",
    "EURCENT",
    "GBC",
    "GBPCENT",
]);

export interface TradingAccountLockStateInput {
    ibAttribution?: string | null;
    proEntitlement?: {
        status?: string | null;
        expiresAt?: Date | string | null;
    } | null;
    hasApprovedLicense?: boolean;
    totalTrades?: number | null;
    journalEntriesCount?: number | null;
}

/**
 * Once a trading account has synced trades or received IB / Pro / License verification,
 * its identity fields (accountNumber, broker, server, currency) are immutable to prevent
 * account-rotation fraud or license laundering.
 */
export function isTradingAccountIdentityLocked(
    input: TradingAccountLockStateInput
): boolean {
    const normalizedAttr = (input.ibAttribution || "UNVERIFIED")
        .trim()
        .toUpperCase();
    const isAttributionVerified =
        normalizedAttr !== "" &&
        normalizedAttr !== "UNVERIFIED" &&
        normalizedAttr !== "UNKNOWN";

    if (isAttributionVerified || input.hasApprovedLicense) {
        return true;
    }

    const entStatus = (input.proEntitlement?.status || "").trim().toUpperCase();
    if (entStatus === "ACTIVE" || entStatus === "GRACE") {
        if (!input.proEntitlement?.expiresAt) {
            return true;
        }
        const expiresMs = new Date(input.proEntitlement.expiresAt).getTime();
        if (Number.isFinite(expiresMs) && expiresMs > Date.now()) {
            return true;
        }
    }

    if ((input.totalTrades ?? 0) > 0 || (input.journalEntriesCount ?? 0) > 0) {
        return true;
    }

    return false;
}

/**
 * Returns true if the account currency or server denotes a Cent account (1/100 USD scale).
 */
export function isCentCurrencyOrServer(
    currency?: string | null,
    server?: string | null
): boolean {
    const cur = (currency || "").trim().toUpperCase();
    if (EXPLICIT_CENT_CODES.has(cur)) {
        return true;
    }
    return isCentAccount({ currency, server });
}
