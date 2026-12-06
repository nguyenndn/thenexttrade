"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Clock } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import type { HeatmapCell } from "@/lib/analytics/psychology-engine.server";
import {
    buildJournalDrilldownUrl,
    dayIndexToDrilldownDay,
} from "@/lib/journal/drilldown-filters";
import { IntradayHeatmapGrid } from "./IntradayHeatmapGrid";
import { formatCompactCurrency } from "./utils/chartHelpers";
import {
    findExtremes,
    HEATMAP_DAYS,
    type HeatmapMetricMode,
} from "./heatmap-helpers";

interface IntradayHeatmapChartProps {
    data: HeatmapCell[];
    currency?: string;
}

export function IntradayHeatmapChart({
    data,
    currency = "USD",
}: IntradayHeatmapChartProps) {
    const searchParams = useSearchParams();
    const [mode, setMode] = useState<HeatmapMetricMode>("pnl");

    const { dataMap, maxAbsPnl, best, worst } = useMemo(() => {
        const map = new Map<string, HeatmapCell>();
        let maxAbs = 1;
        for (const item of data) {
            map.set(`${item.dayOfWeek}:${item.hour}`, item);
            if (Math.abs(item.pnl) > maxAbs) maxAbs = Math.abs(item.pnl);
        }
        const extremes = findExtremes(data);
        return { dataMap: map, maxAbsPnl: maxAbs, ...extremes };
    }, [data]);

    const dayLabel = (dayOfWeek: number) =>
        HEATMAP_DAYS.find((d) => d.id === dayOfWeek)?.name ?? "";

    const buildCellUrl = (cell: HeatmapCell) =>
        buildJournalDrilldownUrl(
            { day: dayIndexToDrilldownDay(cell.dayOfWeek), hour: cell.hour },
            searchParams
        );

    return (
        <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-[#1E2028] border border-dashboard dark:border-white/[0.08] shadow-sm space-y-4 text-gray-700 dark:text-white overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                        <Clock size={18} />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-gray-700 dark:text-white">
                            24-Hour Intraday & Day-of-Week Heatmap
                        </h3>
                        <p className="text-xs text-gray-500">
                            {mode === "pnl"
                                ? "Realized Net P&L by entry hour · Click any cell to inspect trades"
                                : "Win rate % weighted by realized profitability · Click any cell to inspect trades"}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                    {best && (
                        <Link
                            href={buildCellUrl(best)}
                            aria-label={`View best heatmap slot ${dayLabel(best.dayOfWeek)} ${best.hour}:00 in journal`}
                            className="px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-xs tabular-nums font-bold text-primary cursor-pointer hover:bg-primary/20 transition-colors"
                        >
                            Best: {dayLabel(best.dayOfWeek)} {best.hour}h (
                            {formatCompactCurrency(best.pnl, currency)})
                        </Link>
                    )}
                    {worst && (
                        <Link
                            href={buildCellUrl(worst)}
                            aria-label={`View leak heatmap slot ${dayLabel(worst.dayOfWeek)} ${worst.hour}:00 in journal`}
                            className="px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-xs tabular-nums font-bold text-red-500 cursor-pointer hover:bg-red-500/20 transition-colors"
                        >
                            Leak: {dayLabel(worst.dayOfWeek)} {worst.hour}h (
                            {formatCompactCurrency(worst.pnl, currency)})
                        </Link>
                    )}

                    <Tabs
                        value={mode}
                        onValueChange={(val) => {
                            if (val === "pnl" || val === "winRate") {
                                setMode(val);
                            }
                        }}
                        tabsId="intraday-heatmap-mode"
                        className="w-auto"
                    >
                        <TabsList className="p-0.5">
                            <TabsTrigger
                                value="pnl"
                                className="px-2.5 sm:px-3 py-1 text-xs"
                            >
                                Net P&amp;L
                            </TabsTrigger>
                            <TabsTrigger
                                value="winRate"
                                className="px-2.5 sm:px-3 py-1 text-xs"
                            >
                                Win Rate %
                            </TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>
            </div>

            <IntradayHeatmapGrid
                dataMap={dataMap}
                mode={mode}
                maxAbsPnl={maxAbsPnl}
                currency={currency}
            />
        </div>
    );
}
