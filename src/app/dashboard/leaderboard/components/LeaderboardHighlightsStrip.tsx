"use client";

import { Activity, Globe, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LeaderboardHighlights } from "@/lib/leaderboard/leaderboard-highlights";
import { CountryFlagIcon } from "./CountryFlagIcon";

export interface LeaderboardHighlightsStripProps {
    highlights: LeaderboardHighlights;
    isFinal?: boolean;
    isTradingMode: boolean;
}

const MICRO_LABEL = "text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500";

export function LeaderboardHighlightsStrip({
    highlights,
    isFinal = false,
    isTradingMode,
}: LeaderboardHighlightsStripProps) {
    const {
        profitableCount,
        totalTraders,
        podiumCutoffText,
        podiumCutoffValue,
        podiumSpotsOpen,
        totalVerifiedTrades,
        topCountryCode,
        topCountryName,
        topCountryCount,
        distinctCountriesCount,
    } = highlights;

    const profitPct = totalTraders > 0
        ? Math.min(100, Math.max(0, Math.round((profitableCount / totalTraders) * 100)))
        : 0;
    const negativeCount = Math.max(0, totalTraders - profitableCount);

    const cutoffDisplay = podiumCutoffText ?? (podiumSpotsOpen > 0 ? "Open" : "—");
    const cutoffColor = podiumCutoffText
        ? podiumCutoffValue !== null && podiumCutoffValue > 0
            ? "text-emerald-600 dark:text-emerald-400"
            : podiumCutoffValue !== null && podiumCutoffValue < 0
              ? "text-red-500 dark:text-red-400"
              : "text-gray-900 dark:text-white"
        : podiumSpotsOpen > 0
          ? "text-amber-600 dark:text-amber-400"
          : "text-gray-400 dark:text-gray-500";
    const cutoffSub = podiumCutoffText
        ? isFinal
            ? "final Top 3 podium cut-off"
            : "needed for Top 3 podium"
        : podiumSpotsOpen > 0
          ? `${podiumSpotsOpen === 1 ? "1 podium spot" : `${podiumSpotsOpen} podium spots`} still open`
          : "Top 3 threshold hidden";

    const thirdLabel = topCountryName ? "Leading Nation" : isTradingMode ? "Verified Volume" : "Active Field";
    const thirdValue = topCountryName ?? (isTradingMode ? totalVerifiedTrades.toLocaleString() : totalTraders.toLocaleString());
    const thirdSub = topCountryName
        ? `${topCountryCount} ${topCountryCount === 1 ? "trader" : "traders"} · ${distinctCountriesCount} ${distinctCountriesCount === 1 ? "country" : "countries"}`
        : isTradingMode
          ? "verified live trades logged"
          : "active ranked participants";

    return (
        <div className="rounded-xl border border-dashboard bg-white dark:bg-[#151925] shadow-sm overflow-hidden">
            <div className="px-4 sm:px-5 py-2 border-b border-dashboard bg-gray-50/70 dark:bg-white/[0.025] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    <Activity size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>Board Snapshot</span>
                </div>
                {isTradingMode && totalVerifiedTrades > 0 && (
                    <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                        {totalVerifiedTrades.toLocaleString()} verified trades
                    </span>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-dashboard">
                <div className="min-w-0 px-4 sm:px-5 py-3.5">
                    <div className="flex items-baseline justify-between gap-2">
                        <p className="text-lg font-black text-gray-900 dark:text-white tabular-nums leading-tight truncate">
                            {profitableCount.toLocaleString()} / {totalTraders.toLocaleString()}
                        </p>
                        <span className="rounded-sm bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 text-[11px] font-bold tabular-nums shrink-0">
                            {profitPct}%
                        </span>
                    </div>
                    <div className="h-1.5 w-full rounded-sm bg-gray-100 dark:bg-white/[0.06] overflow-hidden mt-2">
                        <div
                            className="h-full rounded-sm bg-emerald-500 transition-all"
                            data-profit-ratio-bar="true"
                            style={{ width: `${profitPct}%` }}
                        />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                        <span>{isFinal ? "closed in profit" : "in profit"}</span>
                        {negativeCount > 0 && <span>{negativeCount.toLocaleString()} negative</span>}
                    </div>
                </div>

                <div className="min-w-0 px-4 sm:px-5 py-3.5 flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-gold flex items-center justify-center shrink-0">
                        <Trophy size={16} aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className={MICRO_LABEL}>Podium Cut-off</p>
                        <p className={cn("text-lg font-black tabular-nums leading-tight truncate", cutoffColor)}>
                            {cutoffDisplay}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{cutoffSub}</p>
                    </div>
                </div>

                <div className="min-w-0 px-4 sm:px-5 py-3.5 flex items-center gap-3">
                    <div className="h-9 w-11 rounded-lg border border-dashboard bg-gray-50/80 dark:bg-white/[0.04] flex items-center justify-center shrink-0">
                        {topCountryName ? (
                            <CountryFlagIcon code={topCountryCode} countryName={topCountryName} size="md" />
                        ) : (
                            <Globe size={16} className="text-gray-400 dark:text-gray-500" aria-hidden="true" />
                        )}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className={MICRO_LABEL}>{thirdLabel}</p>
                        <p className="text-lg font-black text-gray-900 dark:text-white truncate leading-tight tabular-nums">
                            {thirdValue}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate tabular-nums">{thirdSub}</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
