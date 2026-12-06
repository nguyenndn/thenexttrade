"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Calendar, ChevronRight } from "lucide-react";
import { formatDashboardCurrency } from "@/lib/utils/cent-account";
import {
    buildJournalDrilldownUrl,
    dayIndexToDrilldownDay,
} from "@/lib/journal/drilldown-filters";

interface DayData {
    day: string;
    dayIndex: number;
    pnl: number;
    tradeCount: number;
    winRate: number;
}

interface DayOfWeekCardProps {
    data: DayData[];
    currency?: string;
}

const WEEKDAYS = [
    { day: "Monday", short: "Mon", dayIndex: 1 },
    { day: "Tuesday", short: "Tue", dayIndex: 2 },
    { day: "Wednesday", short: "Wed", dayIndex: 3 },
    { day: "Thursday", short: "Thu", dayIndex: 4 },
    { day: "Friday", short: "Fri", dayIndex: 5 },
] as const;

export function DayOfWeekCard({ data, currency = "USD" }: DayOfWeekCardProps) {
    const searchParams = useSearchParams();
    const allDays = WEEKDAYS.map((w) => {
        const found = data.find((td) => td.dayIndex === w.dayIndex);
        return found ? { ...found, short: w.short } : { ...w, pnl: 0, tradeCount: 0, winRate: 0 };
    });

    const bestDay = allDays.reduce((best, d) => (d.pnl > best.pnl ? d : best), allDays[0]);
    const worstDay = allDays.reduce((worst, d) => (d.pnl < worst.pnl ? d : worst), allDays[0]);
    const maxAbsPnl = Math.max(...allDays.map((d) => Math.abs(d.pnl)), 1);
    const hasTrades = allDays.some((d) => d.tradeCount > 0);

    return (
        <div className="flex flex-col h-full w-full overflow-hidden">
            <div className="px-3.5 sm:px-5 pt-5 pb-3 shrink-0">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 sm:gap-3">
                        <div className="p-2 bg-gold/10 rounded-lg text-amber-600 dark:text-gold">
                            <Calendar size={20} />
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-700 dark:text-white text-sm">Day of Week</h3>
                            <p className="hidden sm:block text-xs text-gray-500">P&L by Trading Day</p>
                        </div>
                    </div>
                    {hasTrades && (
                        <div className="flex gap-4">
                            <div className="text-right">
                                <p className="text-[10px] text-gray-400 uppercase font-bold">Best</p>
                                <p className="text-xs font-black text-primary">{bestDay.short}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] text-gray-400 uppercase font-bold">Worst</p>
                                <p className="text-xs font-black text-red-500">{worstDay.short}</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex-1 flex flex-col px-3.5 sm:px-5 pb-5 min-h-0 overflow-y-auto custom-scrollbar">
                {!hasTrades ? (
                    <div className="flex items-center justify-center flex-1">
                        <p className="text-sm text-gray-400">No data available</p>
                    </div>
                ) : (
                    <div className="flex flex-col flex-1 gap-2 justify-between">
                        {allDays.map((d) => {
                            const isBest = bestDay.dayIndex === d.dayIndex && d.tradeCount > 0;
                            const isWorst = worstDay.dayIndex === d.dayIndex && d.pnl < 0 && d.tradeCount > 0;
                            const barWidth = maxAbsPnl > 0 ? (Math.abs(d.pnl) / maxAbsPnl) * 100 : 0;
                            const daySlug = dayIndexToDrilldownDay(d.dayIndex);
                            const rowTone = isBest
                                ? "bg-gradient-to-r from-primary/5 to-emerald-500/5 border border-primary/20"
                                : isWorst
                                  ? "bg-gradient-to-r from-red-500/5 to-orange-500/5 border border-red-500/20"
                                  : "bg-gray-50 dark:bg-white/[0.03] border border-transparent";
                            const content = (
                                <>
                                    <span className="text-xs font-bold text-gray-700 dark:text-gray-200 w-8 shrink-0">{d.short}</span>
                                    <div className="flex-1 h-2 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all duration-500 ${d.pnl >= 0 ? "bg-primary" : "bg-red-400"}`}
                                            style={{ width: `${Math.max(barWidth, d.tradeCount > 0 ? 3 : 0)}%` }}
                                        />
                                    </div>
                                    <span className={`text-xs font-black tabular-nums min-w-[65px] text-right ${d.pnl >= 0 ? "text-primary" : "text-red-500"}`}>
                                        {d.tradeCount === 0
                                            ? "--"
                                            : formatDashboardCurrency(d.pnl, currency, { signDisplay: "always", fractionDigits: 0 })}
                                    </span>
                                    <span className="text-[11px] text-gray-500 font-semibold tabular-nums min-w-[70px] text-right shrink-0">
                                        {d.tradeCount > 0 ? `${d.tradeCount}t · ${d.winRate.toFixed(0)}%` : "--"}
                                    </span>
                                    {d.tradeCount > 0 && (
                                        <ChevronRight size={13} className="text-gray-400 group-hover:text-primary transition-colors shrink-0" />
                                    )}
                                </>
                            );

                            if (d.tradeCount > 0 && daySlug) {
                                const href = buildJournalDrilldownUrl({ day: daySlug }, searchParams);
                                return (
                                    <Link
                                        key={d.dayIndex}
                                        href={href}
                                        aria-label={`View ${d.day} trades in journal (${d.tradeCount} trades, ${d.winRate.toFixed(0)}% win rate)`}
                                        className={`group flex items-center gap-2 sm:gap-3 px-3 py-2.5 rounded-lg transition-all flex-1 cursor-pointer hover:border-primary/40 hover:bg-primary/[0.06] dark:hover:bg-white/[0.06] ${rowTone}`}
                                    >
                                        {content}
                                    </Link>
                                );
                            }

                            return (
                                <div key={d.dayIndex} className={`flex items-center gap-2 sm:gap-3 px-3 py-2.5 rounded-lg transition-all flex-1 ${rowTone}`}>
                                    {content}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
