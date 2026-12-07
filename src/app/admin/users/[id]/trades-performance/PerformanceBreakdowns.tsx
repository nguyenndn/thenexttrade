"use client";

import { Activity, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
    PerformanceKpis,
    SymbolBreakdownItem,
    SyncSourceBreakdownItem,
} from "@/lib/admin/users/user-performance.types";
import { formatHoldDuration, formatUsdSigned } from "./formatters";
import { MatrixCard } from "./PerformancePrimitives";

interface PerformanceBreakdownsProps {
    topSymbols: SymbolBreakdownItem[];
    syncSources: SyncSourceBreakdownItem[];
    kpis: PerformanceKpis;
}

export function PerformanceBreakdowns({
    topSymbols,
    syncSources,
    kpis,
}: PerformanceBreakdownsProps) {
    const sellPct = Math.max(0, 100 - kpis.buyPct);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 p-4 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                    <BarChart3 size={15} className="text-amber-500" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
                        Top Symbols
                    </h3>
                </div>

                {topSymbols.length === 0 ? (
                    <p className="text-xs text-gray-500 py-6 text-center">No closed symbol activity in this period.</p>
                ) : (
                    <div className="space-y-1.5">
                        {topSymbols.slice(0, 5).map((item) => (
                            <div
                                key={item.symbol}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-gray-100 dark:border-white/5 text-xs"
                            >
                                <span className="flex items-center gap-2 min-w-0">
                                    <span className="font-bold text-gray-900 dark:text-white truncate">{item.symbol}</span>
                                    <span className="text-[11px] text-gray-500 tabular-nums whitespace-nowrap">
                                        {item.trades} trades · {item.winRate.toFixed(0)}% WR
                                    </span>
                                </span>
                                <span
                                    className={cn(
                                        "font-bold tabular-nums whitespace-nowrap",
                                        item.netPnlUsd > 0
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : item.netPnlUsd < 0
                                              ? "text-rose-600 dark:text-rose-400"
                                              : "text-gray-500"
                                    )}
                                >
                                    {formatUsdSigned(item.netPnlUsd)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Activity size={15} className="text-cyan-500" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
                            Sync &amp; Risk Hygiene
                        </h3>
                    </div>
                    {kpis.hasCentAccounts && (
                        <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
                            Cent Normalized
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                    {syncSources.length === 0 ? (
                        <span className="text-xs text-gray-500">No sync source records.</span>
                    ) : (
                        syncSources.map((src) => (
                            <span
                                key={src.source}
                                className="inline-flex items-center h-7 px-2.5 text-[11px] font-semibold rounded-sm border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.03] text-gray-700 dark:text-gray-200 whitespace-nowrap tabular-nums"
                            >
                                {src.label}: {src.trades} ({src.pct.toFixed(0)}%)
                            </span>
                        ))
                    )}
                </div>

                <MatrixCard
                    cells={[
                        { label: "EA Bot (Magic > 0)", value: `${kpis.eaTradePct.toFixed(0)}%` },
                        {
                            label: "SL Coverage",
                            value: (
                                <span className={kpis.slCoveragePct < 50 ? "text-amber-600 dark:text-amber-400" : undefined}>
                                    {kpis.slCoveragePct.toFixed(0)}%
                                </span>
                            ),
                        },
                        { label: "Buy / Sell Bias", value: `${kpis.buyPct.toFixed(0)}% / ${sellPct.toFixed(0)}%` },
                        { label: "Avg Hold Time", value: formatHoldDuration(kpis.avgHoldMinutes) },
                    ]}
                />
            </div>
        </div>
    );
}
