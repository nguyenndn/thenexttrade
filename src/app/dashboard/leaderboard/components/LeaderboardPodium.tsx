"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LeaderboardEntry, LeaderboardSortBy, LeaderboardType } from "../actions";
import { formatEntryPrimaryMetric, getEntryMetricNumber, getTraderMonogram } from "@/lib/leaderboard/leaderboard-highlights";
import { CountryFlagIcon } from "./CountryFlagIcon";
import { LaurelRankSvg, PODIUM_STEP_STYLES, PodiumCrownSvg } from "./PodiumEmblems";

export interface LeaderboardPodiumProps {
    entries: LeaderboardEntry[];
    currentUserId?: string | null;
    onUserClick?: (entry: LeaderboardEntry) => void;
    type: LeaderboardType;
    sortBy: LeaderboardSortBy;
    isFinal?: boolean;
    disclaimerText: string;
}

export function LeaderboardPodium({
    entries,
    currentUserId,
    onUserClick,
    type,
    sortBy,
    isFinal = false,
    disclaimerText,
}: LeaderboardPodiumProps) {
    const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
    const isTrading = type === "trading" || type === "sprint";
    const slots = [
        { rank: 2 as const, entry: entries[1] ?? null },
        { rank: 1 as const, entry: entries[0] ?? null },
        { rank: 3 as const, entry: entries[2] ?? null },
    ];

    return (
        <div className="rounded-xl border border-dashboard bg-white dark:bg-[#151925] shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-dashboard">
                <div className="flex items-center gap-2">
                    <Trophy size={15} className="text-amber-500 dark:text-gold shrink-0" aria-hidden="true" />
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">Podium Leaders</h3>
                </div>
                {isFinal ? (
                    <span className="rounded-sm border border-dashboard bg-gray-100 dark:bg-white/5 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">FINAL</span>
                ) : (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />LIVE
                    </span>
                )}
            </div>

            {entries.length === 0 ? (
                <div className="px-5 py-10 text-center">
                    <div className="mx-auto mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-gold">
                        <Trophy size={18} aria-hidden="true" />
                    </div>
                    <p className="text-sm font-bold text-gray-800 dark:text-white">No podium leaders yet</p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Qualified traders will appear here once closed trades are verified.</p>
                </div>
            ) : (
                <div className="relative bg-[radial-gradient(ellipse_at_50%_18%,rgba(245,158,11,0.13),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_50%_18%,rgba(245,158,11,0.12),transparent_60%)] px-3 sm:px-5 pt-6 pb-5">
                    <div className="grid grid-cols-3 items-end gap-1.5 sm:gap-2">
                        {slots.map(({ rank, entry }) => {
                            const s = PODIUM_STEP_STYLES[rank];
                            if (!entry) {
                                return (
                                    <div key={`empty-${rank}`} data-podium-rank={rank} className="flex flex-col items-center justify-end min-w-0">
                                        <div className="h-3.5 sm:h-4 w-full [clip-path:polygon(7%_0%,93%_0%,100%_100%,0%_100%)] border border-dashed border-dashboard bg-gray-100/60 dark:bg-white/[0.04]" />
                                        <div className={cn("w-full border border-t-0 border-dashed border-dashboard bg-gray-50/40 dark:bg-white/[0.02] px-2 py-3 flex flex-col items-center justify-center text-center", s.h)}>
                                            <span className="text-xs font-extrabold text-gray-400 dark:text-gray-500 tabular-nums">#{rank}</span>
                                            <span className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">Open spot</span>
                                        </div>
                                    </div>
                                );
                            }
                            const isMe = entry.userId === currentUserId;
                            const val = getEntryMetricNumber(entry, sortBy, type);
                            const metric = formatEntryPrimaryMetric(entry, sortBy, type);
                            const sub = isTrading
                                ? sortBy === "percentage" || entry.winRate == null
                                    ? `${entry.totalTrades} trades`
                                    : `${entry.winRate.toFixed(1)}% WR`
                                : `Lv.${entry.level}`;
                            const metricCls =
                                val === null ? "text-gray-400 dark:text-gray-500"
                                : val < 0 ? "text-red-500 dark:text-red-400"
                                : "text-gray-900 dark:text-white";
                            return (
                                <div
                                    key={entry.userId}
                                    data-podium-rank={rank}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => onUserClick?.(entry)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onUserClick?.(entry); }
                                    }}
                                    className="group flex flex-col items-center min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-lg"
                                >
                                    {rank === 1 && <PodiumCrownSvg className="w-8 h-6 -mb-1 relative z-10 drop-shadow-xs" />}
                                    <div className="w-14 h-[60px] sm:w-16 sm:h-[66px] rounded-lg border border-gray-200/90 dark:border-white/15 bg-white dark:bg-[#1B2131] shadow-[0_10px_20px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_10px_22px_-8px_rgba(0,0,0,0.65)] overflow-hidden shrink-0 flex flex-col transition-transform duration-200 group-hover:-translate-y-0.5">
                                        {entry.avatar && !failedAvatars[entry.userId] ? (
                                            <img src={entry.avatar} alt={entry.name} onError={() => setFailedAvatars((prev) => ({ ...prev, [entry.userId]: true }))} className="w-full h-full object-cover" />
                                        ) : (
                                            <>
                                                <span className="h-4 px-1.5 bg-[#0F766E] dark:bg-emerald-700 flex items-center justify-between">
                                                    <span className="text-[7px] font-black tracking-wider text-white/95 uppercase">TNT</span>
                                                    {entry.countryCode ? <CountryFlagIcon code={entry.countryCode} countryName={entry.countryName} size="xs" /> : <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" aria-hidden="true" />}
                                                </span>
                                                <span className="flex-1 flex items-center justify-center text-gray-900 dark:text-white text-base sm:text-lg font-black tracking-tight tabular-nums">{getTraderMonogram(entry.name)}</span>
                                            </>
                                        )}
                                    </div>
                                    <div className="mt-2 flex items-center justify-center gap-1.5 max-w-full">
                                        <CountryFlagIcon code={entry.countryCode} countryName={entry.countryName} size="sm" />
                                        <p className={cn("truncate text-xs font-bold", isMe ? "text-primary" : "text-gray-900 dark:text-white")}>
                                            {entry.name}{isMe ? " (You)" : ""}
                                        </p>
                                    </div>
                                    {entry.countryName && <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate max-w-full">{entry.countryName}</p>}
                                    <div className="w-full mt-2.5 flex flex-col">
                                        <div data-podium-lid={rank} className={cn("h-3.5 sm:h-4 w-full [clip-path:polygon(7%_0%,93%_0%,100%_100%,0%_100%)]", s.lid)} />
                                        <div className={cn("w-full border border-t-0 px-1.5 sm:px-2 py-3 flex flex-col items-center justify-center text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]", s.h, s.face)}>
                                            <LaurelRankSvg rank={rank} />
                                            <p className={cn("mt-1.5 text-sm sm:text-base font-black tabular-nums truncate max-w-full", metricCls)}>{metric}</p>
                                            <p className="mt-0.5 text-[10px] text-gray-500 dark:text-gray-400 tabular-nums truncate max-w-full">{sub}</p>
                                        </div>
                                        <div className={cn("h-2.5 w-[90%] mx-auto -mt-0.5 rounded-full blur-sm pointer-events-none", s.shadow)} aria-hidden="true" />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="px-4 py-2.5 border-t border-dashboard text-[11px] text-gray-500 dark:text-gray-400">{disclaimerText}</div>
        </div>
    );
}
