"use client";

import { cn } from "@/lib/utils";
import { LeaderboardRow } from "./LeaderboardRow";
import type { LeaderboardEntry, LeaderboardType } from "../actions";

interface LeaderboardTableProps {
    entries: LeaderboardEntry[];
    currentUserId?: string | null;
    myEntry?: LeaderboardEntry | null;
    onUserClick?: (entry: LeaderboardEntry) => void;
    type: LeaderboardType;
    sortBy?: "percentage" | "currency";
}

// Tab-specific column headers
function getHeaders(
    type: LeaderboardType,
    sortBy: "percentage" | "currency" = "currency"
) {
    switch (type) {
        case "xp":
            return [
                { label: "Level", className: "hidden md:table-cell" },
                { label: "Edge Earned", className: "hidden sm:table-cell" },
                { label: "Study Time", className: "hidden lg:table-cell" },
                { label: "Lessons", className: "hidden lg:table-cell" },
            ];
        case "streak":
            return [
                { label: "Streak", className: "" },
                { label: "Edge", className: "hidden sm:table-cell" },
            ];
        case "academy":
            return [
                { label: "Lessons", className: "" },
                { label: "Study Time", className: "hidden sm:table-cell" },
                { label: "Edge", className: "hidden md:table-cell" },
            ];
        case "sprint":
        case "trading":
            return [
                {
                    label: "Net PnL",
                    className:
                        sortBy === "currency"
                            ? "table-cell"
                            : "hidden sm:table-cell",
                },
                {
                    label: "Win Rate",
                    className:
                        sortBy === "percentage"
                            ? "table-cell"
                            : "hidden sm:table-cell",
                },
                { label: "Trades", className: "hidden md:table-cell" },
            ];
        default:
            return [];
    }
}

// Get colSpan for separator row
function getColSpan(
    type: LeaderboardType,
    sortBy: "percentage" | "currency" = "currency"
) {
    return 3 + getHeaders(type, sortBy).length; // rank + user + dynamic cols + percentile
}

export function LeaderboardTable({
    entries,
    currentUserId,
    myEntry,
    onUserClick,
    type,
    sortBy = "currency",
}: LeaderboardTableProps) {
    const isUserInTop = entries.some((e) => e.userId === currentUserId);
    const headers = getHeaders(type, sortBy);

    if (entries.length === 0 && !myEntry) {
        return (
            <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard shadow-sm p-12 text-center">
                <div className="inline-flex items-center justify-center p-3 rounded-lg bg-gold/10 text-amber-600 dark:text-gold mb-4 ring-4 ring-gold/5">
                    <svg
                        className="w-8 h-8"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                        />
                    </svg>
                </div>
                <h3 className="text-lg font-bold text-gray-700 dark:text-white mb-2">
                    No rankings yet
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm">
                    Be the first to claim the top spot! Start learning, trading,
                    and building your streak.
                </p>
            </div>
        );
    }

    return (
        <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard dark:border-white/[0.08] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-gray-50/80 dark:bg-[#151925] text-[11px] uppercase text-gray-500 font-bold tracking-wider">
                        <tr>
                            <th className="w-14 text-center py-3 px-2.5 sm:px-3 whitespace-nowrap">Rank</th>
                            <th className="py-3 px-2.5 sm:px-3 whitespace-nowrap">User</th>
                            {headers.map((h) => (
                                <th
                                    key={h.label}
                                    className={cn("py-3 px-2.5 sm:px-3 whitespace-nowrap", h.className)}
                                >
                                    {h.label}
                                </th>
                            ))}
                            <th className="hidden sm:table-cell py-3 px-2.5 sm:px-3 text-right whitespace-nowrap">%</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-dashboard">
                        {entries.map((entry) => (
                            <LeaderboardRow
                                key={entry.userId}
                                entry={entry}
                                isCurrentUser={entry.userId === currentUserId}
                                onClick={() => onUserClick?.(entry)}
                                type={type}
                                sortBy={sortBy}
                            />
                        ))}

                        {!isUserInTop && currentUserId && myEntry && (
                            <>
                                <tr>
                                    <td
                                        colSpan={getColSpan(type, sortBy)}
                                        className="py-2 px-6"
                                    >
                                        <div className="border-t-2 border-dashed border-dashboard" />
                                    </td>
                                </tr>
                                <LeaderboardRow
                                    entry={myEntry}
                                    isCurrentUser={true}
                                    onClick={() => onUserClick?.(myEntry)}
                                    type={type}
                                    sortBy={sortBy}
                                />
                            </>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
