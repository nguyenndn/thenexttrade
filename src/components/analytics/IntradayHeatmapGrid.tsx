"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { HeatmapCell } from "@/lib/analytics/psychology-engine.server";
import { formatDashboardCurrency } from "@/lib/utils/cent-account";
import {
    buildJournalDrilldownUrl,
    dayIndexToDrilldownDay,
} from "@/lib/journal/drilldown-filters";
import {
    formatCellCompactPnl,
    getHeatmapCellStyle,
    HEATMAP_DAYS,
    HEATMAP_HOURS,
    type HeatmapMetricMode,
} from "./heatmap-helpers";

interface IntradayHeatmapGridProps {
    dataMap: Map<string, HeatmapCell>;
    mode: HeatmapMetricMode;
    maxAbsPnl: number;
    currency: string;
}

export function IntradayHeatmapGrid({
    dataMap,
    mode,
    maxAbsPnl,
    currency,
}: IntradayHeatmapGridProps) {
    const searchParams = useSearchParams();

    return (
        <div className="overflow-x-auto pb-2 custom-scrollbar">
            <div className="min-w-[820px] space-y-1.5 text-xs">
                <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    <div />
                    <div className="col-span-8 text-center rounded-md bg-gray-50 dark:bg-white/[0.03] py-0.5">
                        Asian (00–07)
                    </div>
                    <div className="col-span-5 text-center rounded-md bg-primary/[0.06] text-primary py-0.5">
                        London (08–12)
                    </div>
                    <div className="col-span-4 text-center rounded-md bg-primary/10 text-primary py-0.5">
                        LDN/NY (13–16)
                    </div>
                    <div className="col-span-5 text-center rounded-md bg-primary/[0.06] text-primary py-0.5">
                        New York (17–21)
                    </div>
                    <div className="col-span-2 text-center rounded-md bg-gray-50 dark:bg-white/[0.03] py-0.5">
                        22–23
                    </div>
                </div>

                <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] font-bold tabular-nums text-gray-500 text-center">
                    <div className="text-left uppercase tracking-wider">Day</div>
                    {HEATMAP_HOURS.map((h) => (
                        <Link
                            key={h}
                            href={buildJournalDrilldownUrl({ hour: h }, searchParams)}
                            aria-label={`Filter journal trades at ${String(h).padStart(2, "0")}:00 UTC`}
                            className="rounded hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer py-0.5"
                        >
                            {h}h
                        </Link>
                    ))}
                </div>

                {HEATMAP_DAYS.map((day) => {
                    const daySlug = dayIndexToDrilldownDay(day.id);
                    return (
                        <div
                            key={day.id}
                            className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 items-center"
                        >
                            <Link
                                href={buildJournalDrilldownUrl({ day: daySlug }, searchParams)}
                                aria-label={`Filter journal trades for ${day.name}`}
                                className="font-bold text-gray-700 dark:text-gray-300 hover:text-primary transition-colors text-xs cursor-pointer"
                            >
                                {day.name}
                            </Link>
                            {HEATMAP_HOURS.map((hour) => {
                                const cell = dataMap.get(`${day.id}:${hour}`);
                                const hasTrades = Boolean(cell && cell.tradeCount > 0);
                                const cellStyle = getHeatmapCellStyle(cell, mode, maxAbsPnl);
                                const hourStr = `${String(hour).padStart(2, "0")}:00`;
                                const title =
                                    cell && hasTrades
                                        ? `${day.name} ${hourStr} — ${formatDashboardCurrency(cell.pnl, currency, { signDisplay: "always" })} (${cell.winRate}% WR · ${cell.tradeCount} trades)`
                                        : `${day.name} ${hourStr} — No trades`;

                                if (cell && hasTrades && daySlug) {
                                    return (
                                        <Link
                                            key={hour}
                                            href={buildJournalDrilldownUrl({ day: daySlug, hour }, searchParams)}
                                            title={title}
                                            aria-label={`View ${day.name} ${hourStr} trades in journal (${cell.tradeCount} trades, ${cell.winRate}% win rate)`}
                                            className={`h-7 rounded-lg border flex items-center justify-center text-[10px] tabular-nums transition-all hover:scale-105 hover:ring-1 hover:ring-primary/50 cursor-pointer px-0.5 truncate ${cellStyle}`}
                                        >
                                            {mode === "pnl"
                                                ? formatCellCompactPnl(cell.pnl, currency)
                                                : `${cell.winRate}%`}
                                        </Link>
                                    );
                                }

                                return (
                                    <div
                                        key={hour}
                                        title={title}
                                        className={`h-7 rounded-lg border flex items-center justify-center text-[10px] tabular-nums cursor-default px-0.5 truncate ${cellStyle}`}
                                    />
                                );
                            })}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
