import Link from "next/link";
import { ChevronLeft, ChevronRight, ShieldAlert, TrendingUp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import type { PlaybookPreset } from "@/lib/strategies/playbook-presets";
import type { PlaybookDetailTelemetry, PlaybookRuleStat } from "@/lib/strategies/playbook-guides-types";
import { cn } from "@/lib/utils";

export function PlaybookChecklistTabContent({
    preset,
    ruleStatsByTitle,
}: {
    preset: PlaybookPreset;
    ruleStatsByTitle: Record<string, PlaybookRuleStat>;
}) {
    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
                    <ShieldAlert size={17} className="text-amber-600 dark:text-gold shrink-0" />
                    <span>{`Trading Checklist (${preset.ruleItems.length} Rules)`}</span>
                </h2>
                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    Included automatically when you clone this strategy
                </span>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-white/5">
                {preset.ruleItems.map((rule, idx) => {
                    const stat = ruleStatsByTitle[rule.title.trim().toLowerCase()];
                    return (
                        <div key={idx} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                <span className="text-[11px] tabular-nums font-black text-amber-600 dark:text-gold mt-0.5">{`0${idx + 1}`}</span>
                                <p className="text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-200 leading-snug">{rule.title}</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                {stat && stat.complianceRate !== null && (
                                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold tabular-nums bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                        {`${stat.complianceRate}% (${stat.gradedCount})`}
                                    </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400">{rule.category}</span>
                                <span className="px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase bg-amber-500/10 text-amber-700 dark:text-gold">{rule.severity}</span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function formatTradePrice(symbol: string, price: number | null) {
    if (price === null) return "Open";
    const isTwoDecimal = symbol.includes("XAU") || symbol.includes("US30") || symbol.includes("JPY");
    return price.toFixed(isTwoDecimal ? 2 : 4);
}

function formatTradeDate(iso: string) {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric", timeZone: "UTC" });
}

export function PlaybookTelemetryTabContent({ telemetry }: { telemetry: PlaybookDetailTelemetry }) {
    const avgPnl = telemetry.totalTrades > 0 ? telemetry.totalPnL / telemetry.totalTrades : null;
    const isScrollable = telemetry.recentTrades.length >= 6;
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
                    <TrendingUp size={17} className="text-emerald-500 shrink-0" /><span>My Trade Results</span>
                </h2>
                <Link href="/dashboard/journal" className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg text-xs font-bold" })}>Open Trading Journal</Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">Linked Trades</p>
                    <p className="text-lg font-black text-gray-900 dark:text-white mt-0.5">{telemetry.totalTrades}</p>
                </div>
                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">Win Rate</p>
                    <p className="text-lg font-black text-gray-900 dark:text-white mt-0.5">{telemetry.totalTrades > 0 ? `${telemetry.winRate.toFixed(0)}%` : "—"}</p>
                </div>
                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">Net P&amp;L (USD)</p>
                    <p className={cn("text-lg font-black mt-0.5", telemetry.totalPnL >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>
                        {telemetry.totalTrades > 0 ? `${telemetry.totalPnL >= 0 ? "+" : "-"}$${Math.abs(telemetry.totalPnL).toFixed(2)}` : "—"}
                    </p>
                </div>
                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">Avg P&amp;L / Trade</p>
                    <p className={cn("text-lg font-black mt-0.5", avgPnl === null ? "text-gray-900 dark:text-white" : avgPnl >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>
                        {avgPnl !== null ? `${avgPnl >= 0 ? "+" : "-"}$${Math.abs(avgPnl).toFixed(2)}` : "—"}
                    </p>
                </div>
            </div>
            {telemetry.recentTrades.length > 0 ? (
                <div className={cn("overflow-x-auto rounded-xl border border-gray-200/80 dark:border-white/10", isScrollable && "max-h-[216px] overflow-y-auto custom-scrollbar")}>
                    <table className="w-full text-xs tabular-nums">
                        <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-[#151925] text-gray-500 uppercase text-[10px]">
                            <tr className="h-8"><th className="text-left px-3 py-2">Date</th><th className="text-left px-3 py-2">Symbol</th><th className="text-left px-3 py-2">Side</th><th className="text-left px-3 py-2">Entry → Exit</th><th className="text-right px-3 py-2">Net P&amp;L</th></tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                            {telemetry.recentTrades.map((t) => (
                                <tr key={t.id} className="h-9">
                                    <td className="px-3 py-2 text-gray-500 dark:text-gray-400 whitespace-nowrap">{formatTradeDate(t.dateIso)}</td>
                                    <td className="px-3 py-2 font-bold text-gray-900 dark:text-white">{t.symbol}</td>
                                    <td className="px-3 py-2"><span className={cn("px-1.5 py-0.5 rounded-lg text-[10px] font-bold uppercase", t.type.toUpperCase() === "BUY" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-red-500/10 text-red-500")}>{t.type}</span></td>
                                    <td className="px-3 py-2 text-gray-600 dark:text-gray-300 whitespace-nowrap">{`${formatTradePrice(t.symbol, t.entryPrice)} → ${formatTradePrice(t.symbol, t.exitPrice)}`}</td>
                                    <td className={cn("px-3 py-2 text-right font-bold whitespace-nowrap", t.netPnl >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>{`${t.netPnl >= 0 ? "+" : "-"}$${Math.abs(t.netPnl).toFixed(2)}`}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="text-xs text-gray-500 dark:text-gray-400">No closed trades tagged with this strategy yet. Clone this strategy and tag your closed trades in the Journal to track win rate and net P&amp;L.</p>
            )}
        </div>
    );
}

export function PlaybookPrevNextFooter({
    prevPreset,
    nextPreset,
}: {
    prevPreset?: { id: string; name: string } | null;
    nextPreset?: { id: string; name: string } | null;
}) {
    return (
        <nav aria-label="Strategy navigation" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {prevPreset ? (
                <Link href={`/dashboard/strategies/templates/${prevPreset.id}`} className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-3.5 hover:border-amber-500/40 transition-colors flex items-center gap-2">
                    <ChevronLeft size={16} className="text-gray-400 shrink-0" />
                    <div className="min-w-0"><p className="text-[10px] font-bold uppercase text-gray-400">Previous Strategy</p><p className="text-xs font-bold text-gray-900 dark:text-white truncate">{prevPreset.name}</p></div>
                </Link>
            ) : <div className="hidden sm:block" />}
            {nextPreset ? (
                <Link href={`/dashboard/strategies/templates/${nextPreset.id}`} className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-3.5 hover:border-amber-500/40 transition-colors flex items-center justify-end gap-2 text-right">
                    <div className="min-w-0"><p className="text-[10px] font-bold uppercase text-gray-400">Next Strategy</p><p className="text-xs font-bold text-gray-900 dark:text-white truncate">{nextPreset.name}</p></div>
                    <ChevronRight size={16} className="text-gray-400 shrink-0" />
                </Link>
            ) : <div className="hidden sm:block" />}
        </nav>
    );
}
