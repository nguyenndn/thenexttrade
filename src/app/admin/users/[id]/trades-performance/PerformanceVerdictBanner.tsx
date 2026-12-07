"use client";

import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
    PerformanceKpis,
    PerformanceScope,
    TraderVerdict,
    TraderVerdictTier,
} from "@/lib/admin/users/user-performance.types";
import { formatLots, formatUsdAbs, formatUsdSigned, getWinRateColorClass } from "./formatters";

interface PerformanceVerdictBannerProps {
    verdict: TraderVerdict;
    kpis: PerformanceKpis;
    fallbackToDemo: boolean;
    effectiveScope: PerformanceScope;
}

const VERDICT_META: Record<TraderVerdictTier, { badge: string; border: string; Icon: typeof TrendingUp }> = {
    STRONG: { badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30", border: "border-emerald-500/25", Icon: TrendingUp },
    SOLID: { badge: "bg-teal-500/15 text-teal-700 dark:text-teal-400 border-teal-500/30", border: "border-teal-500/25", Icon: CheckCircle2 },
    MIXED: { badge: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30", border: "border-amber-500/25", Icon: AlertTriangle },
    HIGH_RISK: { badge: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30", border: "border-rose-500/30", Icon: ShieldAlert },
    INSUFFICIENT_DATA: { badge: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-400/30", border: "border-gray-200 dark:border-white/10", Icon: HelpCircle },
};

function signedColor(val: number, neutral = "text-gray-500") {
    if (val > 0) return "text-emerald-600 dark:text-emerald-400";
    if (val < 0) return "text-rose-600 dark:text-rose-400";
    return neutral;
}

export function PerformanceVerdictBanner({
    verdict,
    kpis,
    fallbackToDemo,
    effectiveScope,
}: PerformanceVerdictBannerProps) {
    const { badge, border, Icon: VerdictIcon } = VERDICT_META[verdict.tier];
    const pfDisplay = kpis.isProfitFactorInfinite
        ? "∞"
        : kpis.profitFactor !== null
          ? kpis.profitFactor.toFixed(2)
          : "—";

    const kpiCards = [
        {
            label: "Win Rate",
            value: `${kpis.winRate.toFixed(1)}%`,
            valueClass: getWinRateColorClass(verdict.tier, kpis.profitFactor, kpis.isProfitFactorInfinite),
            sub: `${kpis.wins}W / ${kpis.losses}L / ${kpis.breakevens}BE`,
            subClass: "text-gray-500",
        },
        {
            label: "Profit Factor",
            value: pfDisplay,
            valueClass: "text-gray-900 dark:text-white",
            sub: `GP ${formatUsdAbs(kpis.grossProfitUsd)} · GL ${formatUsdAbs(kpis.grossLossUsd)}`,
            subClass: "text-gray-500",
        },
        {
            label: "Net P&L (USD)",
            value: formatUsdSigned(kpis.netPnlUsd),
            valueClass: signedColor(kpis.netPnlUsd, "text-gray-700 dark:text-gray-200"),
            sub: `Incl. comm & swap${kpis.hasCentAccounts ? " · Cent ÷100" : ""}`,
            subClass: "text-gray-500",
        },
        {
            label: "Expectancy & Payoff",
            value: `${formatUsdSigned(kpis.expectancyUsd)} / trade`,
            valueClass: "text-gray-900 dark:text-white",
            sub: `${kpis.payoffRatio !== null ? `${kpis.payoffRatio.toFixed(2)}x` : "—"} · ${formatUsdAbs(kpis.avgWinUsd)} / ${formatUsdAbs(kpis.avgLossUsd)}`,
            subClass: "text-gray-500",
        },
        {
            label: "Volume & Open Exposure",
            value: `${formatLots(kpis.totalLotsStd)} Std`,
            valueClass: "text-gray-900 dark:text-white",
            sub: `${kpis.openTrades} open · Floating ${formatUsdSigned(kpis.floatingPnlUsd)}`,
            subClass: cn(kpis.floatingPnlUsd !== 0 && "font-semibold", signedColor(kpis.floatingPnlUsd)),
        },
    ];

    return (
        <div className="space-y-3">
            {(fallbackToDemo || effectiveScope === "demo") && (
                <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle size={15} className="shrink-0" />
                    <span className="px-1.5 py-0.5 rounded-sm bg-amber-500/20 font-bold uppercase tracking-wider text-[10px]">DEMO DATA</span>
                    <span>
                        {fallbackToDemo
                            ? "No Real accounts found. Showing Demo account trades automatically — exclude from live IB/VIP assessment."
                            : "Viewing Demo account trades. Switch to Real scope for live capital evaluation."}
                    </span>
                </div>
            )}

            <div className={cn("rounded-xl bg-white dark:bg-[#1E2028] border p-4 shadow-sm space-y-2.5", border)}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border text-xs font-bold whitespace-nowrap", badge)}>
                            <VerdictIcon size={13} />
                            {verdict.label}
                        </span>
                        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{verdict.headline}</p>
                    </div>
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 tabular-nums whitespace-nowrap">
                        {kpis.closedTrades.toLocaleString()} closed trades
                    </span>
                </div>

                {(verdict.flags.length > 0 || verdict.reasons.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        {verdict.flags.map((flag) => (
                            <span key={flag} className="px-2 py-0.5 rounded-sm text-[11px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20">
                                {flag}
                            </span>
                        ))}
                        {verdict.reasons.map((reason) => (
                            <span key={reason} className="px-2 py-0.5 rounded-sm text-[11px] font-medium bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-white/10">
                                {reason}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                {kpiCards.map((card, idx) => (
                    <div
                        key={card.label}
                        className={cn(
                            "rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 p-3.5 shadow-sm",
                            idx === 4 && "col-span-2 md:col-span-1"
                        )}
                    >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{card.label}</p>
                        <p className={cn("text-lg font-black mt-1 tabular-nums truncate", card.valueClass)}>{card.value}</p>
                        <p className={cn("text-[11px] mt-1 tabular-nums truncate", card.subClass)}>{card.sub}</p>
                    </div>
                ))}
            </div>
        </div>
    );
}
