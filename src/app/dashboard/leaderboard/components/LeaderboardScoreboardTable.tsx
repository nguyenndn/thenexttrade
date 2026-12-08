"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import type { LeaderboardEntry, LeaderboardSortBy, LeaderboardType } from "../actions";
import { computePerformanceBarPercent, formatEntryPrimaryMetric, getEntryMetricNumber, getTraderMonogram } from "@/lib/leaderboard/leaderboard-highlights";
import { CountryFlagIcon } from "./CountryFlagIcon";

export interface LeaderboardScoreboardTableProps {
    entries: LeaderboardEntry[];
    allEntriesCount: number;
    currentUserId?: string | null;
    myEntry?: LeaderboardEntry | null;
    onUserClick?: (entry: LeaderboardEntry) => void;
    type: LeaderboardType;
    sortBy: LeaderboardSortBy;
    isFinal?: boolean;
}

const DEFAULT_ROWS = 7;

export function LeaderboardScoreboardTable({
    entries, allEntriesCount, currentUserId, myEntry, onUserClick, type, sortBy, isFinal = false,
}: LeaderboardScoreboardTableProps) {
    const [expanded, setExpanded] = useState(false);
    const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
    const isTrading = type === "trading" || type === "sprint";
    const visible = expanded ? entries : entries.slice(0, DEFAULT_ROWS);
    const hasMore = entries.length > DEFAULT_ROWS;

    const headerTitle = entries.length === 0 ? "Field Standings" : expanded || entries.length <= DEFAULT_ROWS ? `Standings #4–#${3 + entries.length}` : "Standings #4–#10";
    const metricHeader = isTrading
        ? sortBy === "return" ? "Return" : sortBy === "currency" ? "Net P&L" : "Win Rate"
        : type === "streak" ? "Streak" : type === "academy" ? "Lessons" : "Edge";

    let maxPos = 0;
    let maxNeg = 0;
    for (const item of myEntry ? [...entries, myEntry] : entries) {
        const v = getEntryMetricNumber(item, sortBy, type);
        if (v != null && v > maxPos) maxPos = v;
        if (v != null && v < 0 && Math.abs(v) > maxNeg) maxNeg = Math.abs(v);
    }

    const showPinned = Boolean(myEntry && currentUserId && !visible.some((e) => e.userId === currentUserId));
    const metricCls = (v: number | null) =>
        v === null ? "text-gray-400 dark:text-gray-500" : v > 0 ? "text-emerald-600 dark:text-emerald-400" : v < 0 ? "text-red-500" : "text-gray-800 dark:text-white";

    const renderRow = (entry: LeaderboardEntry, isMe: boolean) => {
        const val = getEntryMetricNumber(entry, sortBy, type);
        const metric = formatEntryPrimaryMetric(entry, sortBy, type);
        const bar = computePerformanceBarPercent(val, maxPos, maxNeg);
        const sub = isTrading ? (entry.winRate != null ? `${entry.totalTrades} trades · ${entry.winRate.toFixed(1)}% WR` : `${entry.totalTrades} trades`) : `Lv.${entry.level}`;

        return (
            <tr key={entry.userId} role="button" tabIndex={0} onClick={() => onUserClick?.(entry)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onUserClick?.(entry); } }} className={cn("cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40", isMe ? "bg-primary/5" : "hover:bg-gray-50 dark:hover:bg-white/[0.02]")}>
                <td className="w-12 text-center py-3 px-2.5 text-xs font-bold text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap">{entry.rank}</td>
                <td className="py-3 px-2.5 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 overflow-hidden bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200">
                            {entry.avatar && !failedAvatars[entry.userId]
                                ? <img src={entry.avatar} alt={entry.name} onError={() => setFailedAvatars((prev) => ({ ...prev, [entry.userId]: true }))} className="w-full h-full object-cover" />
                                : getTraderMonogram(entry.name)}
                        </div>
                        <div className="min-w-0">
                            <p className={cn("text-sm font-bold truncate max-w-[140px] sm:max-w-[220px]", isMe ? "text-primary" : "text-gray-900 dark:text-white")}>
                                {entry.name}{isMe && <span className="ml-1 text-xs font-semibold text-gray-500 dark:text-gray-400">(You)</span>}
                            </p>
                            <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 truncate tabular-nums">
                                {entry.countryCode && <span className="md:hidden inline-flex items-center gap-1 shrink-0"><CountryFlagIcon code={entry.countryCode} countryName={entry.countryName} size="xs" /><span>{entry.countryName || entry.countryCode}</span><span aria-hidden="true">·</span></span>}
                                <span className="truncate">{sub}</span>
                            </div>
                        </div>
                    </div>
                </td>
                <td className="hidden md:table-cell py-3 px-2.5 whitespace-nowrap">
                    {entry.countryCode
                        ? <div className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-200"><CountryFlagIcon code={entry.countryCode} countryName={entry.countryName} size="sm" /><span>{entry.countryName || entry.countryCode}</span></div>
                        : <span className="text-xs text-gray-400 dark:text-gray-500">—</span>}
                </td>
                <td className="hidden sm:table-cell py-3 px-2.5 w-32 md:w-40">
                    <div className="h-2 w-full rounded-sm bg-gray-100 dark:bg-white/5 overflow-hidden">
                        {bar.widthPct > 0 && (
                            <div data-performance-bar="true" className={cn("h-full [clip-path:polygon(0_0,100%_0,calc(100%-4px)_100%,0_100%)] transition-all", bar.isPositive ? "bg-emerald-500 dark:bg-emerald-400" : "bg-red-500")} style={{ width: `${bar.widthPct}%` }} />
                        )}
                    </div>
                </td>
                <td className="py-3 px-3 sm:pr-5 text-right whitespace-nowrap">
                    <span className={cn("text-sm font-extrabold tabular-nums", metricCls(val))}>{metric}</span>
                </td>
            </tr>
        );
    };

    return (
        <div className="rounded-xl border border-dashboard bg-white dark:bg-[#151925] shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-dashboard">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white tabular-nums">{headerTitle}</h3>
                {isFinal ? (
                    <span className="rounded-sm border border-dashboard bg-gray-100 dark:bg-white/5 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">FINAL</span>
                ) : (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                        LIVE
                    </span>
                )}
            </div>

            {entries.length === 0 && !showPinned ? (
                <div className="px-5 py-10 text-center text-sm text-gray-500 dark:text-gray-400">No additional ranked traders yet.</div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-gray-50/80 dark:bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-dashboard">
                            <tr>
                                <th className="w-12 text-center py-2.5 px-2.5">#</th>
                                <th className="py-2.5 px-2.5">Trader</th>
                                <th className="hidden md:table-cell py-2.5 px-2.5">Country</th>
                                <th className="hidden sm:table-cell py-2.5 px-2.5 w-32 md:w-40">Progress</th>
                                <th className="py-2.5 px-3 sm:pr-5 text-right">{metricHeader}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-dashboard">
                            {visible.map((e) => renderRow(e, e.userId === currentUserId))}
                            {showPinned && myEntry && (
                                <>
                                    <tr><td colSpan={5} className="py-1.5 px-4"><div className="border-t border-dashed border-dashboard" /></td></tr>
                                    {renderRow(myEntry, true)}
                                </>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {hasMore && (
                <div className="border-t border-dashboard px-4 py-2.5 flex justify-center">
                    <Button variant="ghost" size="sm" onClick={() => setExpanded((p) => !p)} className="text-xs font-semibold tabular-nums">
                        {expanded ? "Collapse to Top 10" : `View Full Board (${allEntriesCount})`}
                    </Button>
                </div>
            )}
        </div>
    );
}
