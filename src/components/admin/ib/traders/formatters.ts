import type { ProductUsageState, ProductAccessState } from "@/lib/admin/ib/ib-monitor.types";
import {
    convertToUsdEquivalent,
    isCentAccount,
    normalizeCurrencyCode,
} from "@/lib/utils/cent-account";

function formatUsdEquivalentSuffix(
    amount: number,
    currency: string,
    server?: string | null
): string {
    const usdEq = convertToUsdEquivalent(amount, currency, server);
    const usdFormatted = usdEq.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return `(~$${usdFormatted})`;
}

/**
 * Formats a trading account balance cleanly: prefixes `$` only for USD,
 * renders Cent currencies with their USD equivalent (e.g. `101,677 USC (~$1,016.77)`),
 * and renders other non-USD currencies with their currency suffix.
 */
export function formatAccountBalance(
    balance: number,
    currency: string,
    server?: string | null
): string {
    const rawTrimmed = (currency || "").trim();
    const hasKnownCurrency = Boolean(
        rawTrimmed && rawTrimmed.toUpperCase() !== "UNKNOWN"
    );
    const isCent = isCentAccount({
        currency: hasKnownCurrency ? rawTrimmed : null,
        server,
    });
    const code =
        hasKnownCurrency || isCent
            ? normalizeCurrencyCode(
                  hasKnownCurrency ? rawTrimmed : null,
                  server
              )
            : "UNKNOWN";

    const formatted = balance.toLocaleString("en-US", {
        minimumFractionDigits: code === "USD" ? 2 : 0,
        maximumFractionDigits: 2,
    });

    if (code === "USD") return `$${formatted}`;
    if (code === "UNKNOWN") return formatted;
    if (isCent) {
        return `${formatted} ${code} ${formatUsdEquivalentSuffix(balance, code, server)}`;
    }
    return `${formatted} ${code}`;
}

function formatCapitalEntry(
    currency: string,
    value: number,
    maxFractionDigits: number
): string {
    const code = (currency || "UNKNOWN").toUpperCase();
    if (code === "USD") {
        return `$${value.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;
    }
    const amount = value.toLocaleString("en-US", {
        maximumFractionDigits: maxFractionDigits,
    });
    if (code === "UNKNOWN") return amount;
    if (isCentAccount(code)) {
        return `${amount} ${code} ${formatUsdEquivalentSuffix(value, code)}`;
    }
    return `${amount} ${code}`;
}

/**
 * Formats aggregated reported capital across one or more currencies.
 */
export function formatCapitalByCurrency(byCurrency: Record<string, number>): string {
    const entries = Object.entries(byCurrency || {}).filter(([, value]) =>
        Number.isFinite(value)
    );
    if (entries.length === 0) return "$0.00";

    const usd = byCurrency["USD"];
    const others = entries.filter(([currency]) => currency !== "USD");

    if (usd !== undefined && others.length > 0) {
        const usdPart = formatCapitalEntry("USD", usd, 2);
        const otherPart = others
            .map(([currency, value]) => formatCapitalEntry(currency, value, 0))
            .join(", ");
        return `${usdPart} (+${otherPart})`;
    }

    return entries
        .map(([currency, value]) => formatCapitalEntry(currency, value, 2))
        .join(" · ");
}

export function getShortProductLabel(slug: string, name: string): string {
    switch (slug) {
        case "goldscalperninja":
            return "GSN";
        case "trade-manager":
            return "Trade Mgr";
        case "shadow-matrix":
            return "Shadow";
        case "snr-system":
            return "SNR";
        default:
            return name;
    }
}

export function formatUsageStateLabel(state: ProductUsageState): string {
    switch (state) {
        case "ACTIVE":
            return "Active";
        case "RECENTLY_USED":
            return "Used";
        case "DOWNLOADED":
            return "Downloaded";
        case "UNKNOWN_LEGACY":
            return "Legacy";
        default:
            return "Not Used";
    }
}

export function formatAccessStateLabel(state: ProductAccessState): string {
    switch (state) {
        case "GRANTED":
            return "Granted";
        case "LEGACY_PRO_FALLBACK":
            return "Legacy Pro";
        case "EXPIRED":
            return "Expired";
        case "REVOKED":
            return "Revoked";
        default:
            return "No Access";
    }
}
