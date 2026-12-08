import { getCountryName, normalizeCountryCode } from "@/lib/country-utils";
import type {
    LeaderboardEntry,
    LeaderboardSortBy,
    LeaderboardType,
} from "./leaderboard-preload.server";

export interface LeaderboardHighlights {
    totalTraders: number;
    profitableCount: number;
    podiumCutoffText: string | null;
    podiumCutoffValue: number | null;
    podiumSpotsOpen: number;
    totalVerifiedTrades: number;
    topCountryCode: string | null;
    topCountryName: string | null;
    topCountryCount: number;
    distinctCountriesCount: number;
}

export function getTraderMonogram(name: string): string {
    const normalized = (name || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[đĐ]/g, "D")
        .trim();

    if (!normalized) return "TRD";

    const words = normalized
        .split(/\s+/)
        .map((word) => word.replace(/[^a-zA-Z0-9]/g, ""))
        .filter(Boolean);

    if (words.length >= 3) {
        return `${words[0][0]}${words[1][0]}${words[2][0]}`.toUpperCase();
    }

    const compact = normalized.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    if (!compact) return "TRD";
    return compact.slice(0, 3);
}

export function getEntryMetricNumber(
    entry: LeaderboardEntry,
    sortBy: LeaderboardSortBy,
    type: LeaderboardType
): number | null {
    if (entry.label === "Hidden") {
        return null;
    }

    if (type === "trading" || type === "sprint") {
        if (sortBy === "return") {
            return typeof entry.returnPct === "number" &&
                Number.isFinite(entry.returnPct)
                ? entry.returnPct
                : null;
        }
        if (sortBy === "currency") {
            return typeof entry.pnl === "number" && Number.isFinite(entry.pnl)
                ? entry.pnl
                : null;
        }
        return typeof entry.winRate === "number" &&
            Number.isFinite(entry.winRate)
            ? entry.winRate
            : null;
    }

    return typeof entry.value === "number" && Number.isFinite(entry.value)
        ? entry.value
        : null;
}

export function formatEntryPrimaryMetric(
    entry: LeaderboardEntry,
    sortBy: LeaderboardSortBy,
    type: LeaderboardType
): string {
    if (entry.label === "Hidden") {
        return "Hidden";
    }

    if (type === "trading" || type === "sprint") {
        if (sortBy === "return") {
            if (
                typeof entry.returnPct !== "number" ||
                !Number.isFinite(entry.returnPct)
            ) {
                return "—";
            }
            const sign =
                entry.returnPct > 0 ? "+" : entry.returnPct < 0 ? "-" : "";
            return `${sign}${Math.abs(entry.returnPct).toFixed(1)}%`;
        }

        if (sortBy === "currency") {
            if (typeof entry.pnl !== "number" || !Number.isFinite(entry.pnl)) {
                return "Hidden";
            }
            const formatted = Math.abs(entry.pnl).toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            });
            if (entry.pnl > 0) return `+$${formatted}`;
            if (entry.pnl < 0) return `-$${formatted}`;
            return `$${formatted}`;
        }

        if (
            typeof entry.winRate !== "number" ||
            !Number.isFinite(entry.winRate)
        ) {
            return "—";
        }
        return `${entry.winRate.toFixed(1)}%`;
    }

    const safeVal = Number.isFinite(entry.value) ? Math.round(entry.value) : 0;

    if (type === "streak") {
        return `${safeVal.toLocaleString("en-US")} ${safeVal === 1 ? "day" : "days"}`;
    }

    if (type === "academy") {
        return `${safeVal.toLocaleString("en-US")} ${safeVal === 1 ? "lesson" : "lessons"}`;
    }

    return `${safeVal.toLocaleString("en-US")} ${entry.label || "Edge"}`;
}

export function computeLeaderboardHighlights(
    entries: LeaderboardEntry[],
    sortBy: LeaderboardSortBy,
    type: LeaderboardType
): LeaderboardHighlights {
    const totalTraders = entries.length;
    const isTradingMode = type === "trading" || type === "sprint";

    const profitableCount = entries.filter((entry) =>
        isTradingMode
            ? (entry.returnPct ?? entry.pnl ?? 0) > 0
            : (entry.value ?? 0) > 0
    ).length;

    const podiumSpotsOpen = Math.max(0, 3 - entries.length);
    const thirdEntry = entries[2] ?? null;
    const podiumCutoffValue = thirdEntry
        ? getEntryMetricNumber(thirdEntry, sortBy, type)
        : null;
    const podiumCutoffText =
        thirdEntry && podiumCutoffValue !== null
            ? formatEntryPrimaryMetric(thirdEntry, sortBy, type)
            : null;

    const totalVerifiedTrades = entries.reduce(
        (sum, entry) =>
            sum + (Number.isFinite(entry.totalTrades) ? entry.totalTrades : 0),
        0
    );

    const countryCounts = new Map<
        string,
        { code: string; name: string; count: number }
    >();
    for (const entry of entries) {
        const code = normalizeCountryCode(entry.countryCode);
        if (!code) continue;
        const name = entry.countryName?.trim() || getCountryName(code);
        const existing = countryCounts.get(code);
        if (existing) {
            existing.count += 1;
        } else {
            countryCounts.set(code, { code, name, count: 1 });
        }
    }

    let topCountryCode: string | null = null;
    let topCountryName: string | null = null;
    let topCountryCount = 0;
    for (const item of countryCounts.values()) {
        if (item.count > topCountryCount) {
            topCountryCode = item.code;
            topCountryName = item.name;
            topCountryCount = item.count;
        }
    }

    return {
        totalTraders,
        profitableCount,
        podiumCutoffText,
        podiumCutoffValue,
        podiumSpotsOpen,
        totalVerifiedTrades,
        topCountryCode,
        topCountryName,
        topCountryCount,
        distinctCountriesCount: countryCounts.size,
    };
}

export function computePerformanceBarPercent(
    value: number | null,
    maxPositive: number,
    maxAbsNegative: number
): { widthPct: number; isPositive: boolean } {
    if (value === null || !Number.isFinite(value) || value === 0) {
        return { widthPct: 0, isPositive: true };
    }

    if (value > 0) {
        if (!Number.isFinite(maxPositive) || maxPositive <= 0) {
            return { widthPct: 100, isPositive: true };
        }
        const rawPct = (value / maxPositive) * 100;
        return {
            widthPct: Math.min(100, Math.max(8, Number(rawPct.toFixed(1)))),
            isPositive: true,
        };
    }

    const absVal = Math.abs(value);
    if (!Number.isFinite(maxAbsNegative) || maxAbsNegative <= 0) {
        return { widthPct: 100, isPositive: false };
    }
    const rawPct = (absVal / maxAbsNegative) * 100;
    return {
        widthPct: Math.min(100, Math.max(8, Number(rawPct.toFixed(1)))),
        isPositive: false,
    };
}
