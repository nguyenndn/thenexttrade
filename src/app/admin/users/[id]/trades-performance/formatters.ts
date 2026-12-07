import { format, formatDistanceToNow } from "date-fns";
import { formatDashboardCurrency } from "@/lib/utils/cent-account";
import type {
    AdminUserTradesQueryParams,
    TraderVerdictTier,
} from "@/lib/admin/users/user-performance.types";

export function formatUsdSigned(amount: number): string {
    const safe = Number.isFinite(amount) ? amount : 0;
    const sign = safe > 0 ? "+" : safe < 0 ? "-" : "";
    const abs = Math.abs(safe).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return `${sign}$${abs}`;
}

export function formatUsdAbs(amount: number): string {
    const safe = Number.isFinite(amount) ? Math.abs(amount) : 0;
    return `$${safe.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

export function formatNativeSigned(amount: number, currency: string): string {
    return formatDashboardCurrency(amount, currency, {
        signDisplay: "always",
        fractionDigits: 2,
    });
}

export function formatLots(lots: number): string {
    const safe = Number.isFinite(lots) ? lots : 0;
    if (safe > 0 && safe < 0.01) return safe.toFixed(4);
    return safe.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

export function formatPrice(price: number | null | undefined): string {
    if (price === null || price === undefined || !Number.isFinite(price)) {
        return "—";
    }
    return Number(price.toFixed(5)).toString();
}

export function formatHoldDuration(minutes: number | null): string {
    if (minutes === null || !Number.isFinite(minutes)) return "—";
    if (minutes < 1) return "<1m";
    if (minutes < 60) return `${Math.round(minutes)}m`;
    const hours = Math.floor(minutes / 60);
    const remMins = Math.round(minutes % 60);
    if (hours < 24) return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function formatSyncLabel(source: string): string {
    switch (source.toUpperCase()) {
        case "CLOUD_SYNC":
        case "CLOUD_WORKER":
            return "Cloud Sync";
        case "EA_SYNC":
        case "EA":
            return "EA Sync";
        case "APP":
            return "Trade Manager";
        case "WINDOWS_IMPORT":
            return "VPS / Import";
        case "MANUAL":
            return "Manual";
        default:
            return "Unknown";
    }
}

export function formatShortDate(iso: string | null): string {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return format(d, "MMM d, HH:mm");
}

export function formatFullDate(iso: string | null): string {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return format(d, "MMM d, yyyy HH:mm:ss");
}

export function formatRelativeTime(iso: string | null): string {
    if (!iso) return "Never";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Unknown";
    return formatDistanceToNow(d, { addSuffix: true });
}

export function getWinRateColorClass(
    tier: TraderVerdictTier,
    profitFactor: number | null,
    isProfitFactorInfinite: boolean
): string {
    if (tier === "INSUFFICIENT_DATA") return "text-slate-600 dark:text-slate-300";
    if (tier === "HIGH_RISK") return "text-rose-600 dark:text-rose-400";
    if (tier === "STRONG") return "text-emerald-600 dark:text-emerald-400";
    if (tier === "SOLID") return "text-teal-600 dark:text-teal-400";
    if (isProfitFactorInfinite || (profitFactor !== null && profitFactor >= 1.15)) {
        return "text-teal-600 dark:text-teal-400";
    }
    return "text-amber-600 dark:text-amber-400";
}

export function buildTradesQueryString(params: AdminUserTradesQueryParams): string {
    const qs = new URLSearchParams();
    if (params.scope) qs.set("scope", params.scope);
    if (params.accountId) qs.set("accountId", params.accountId);
    if (params.period) qs.set("period", params.period);
    if (params.status) qs.set("status", params.status);
    if (params.result) qs.set("result", params.result);
    if (params.type) qs.set("type", params.type);
    if (params.symbol) qs.set("symbol", params.symbol);
    if (params.syncSource) qs.set("syncSource", params.syncSource);
    if (params.sl && params.sl !== "all") qs.set("sl", params.sl);
    if (params.search?.trim()) qs.set("search", params.search.trim());
    if (params.page && params.page > 1) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.summaryOnly) qs.set("summaryOnly", "1");
    return qs.toString();
}
