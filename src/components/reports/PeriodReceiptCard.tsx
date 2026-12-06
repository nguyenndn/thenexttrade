"use client";

import type { ReactNode } from "react";
import { Activity, Award, BarChart3, ShieldCheck, Target, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDashboardCurrency } from "@/lib/utils/cent-account";

export type PeriodReceiptAspect = "4:5" | "9:16";
export type ReceiptPeriodKind = "week" | "month";

export interface PeriodReceiptData {
    periodType: ReceiptPeriodKind;
    periodLabel: string;
    dateRangeLabel?: string;
    netPnL: number;
    profitPercent?: number | null;
    currency?: string;
    winRate: number;
    profitFactor: number;
    totalTrades: number;
    winCount?: number;
    lossCount?: number;
    expectancy: number;
    expectancyR?: number | null;
    bestSetup?: string | null;
    disciplineStatus?: string | null;
}

export interface PeriodReceiptCardProps { data: PeriodReceiptData; aspectRatio: PeriodReceiptAspect; showMoney: boolean; className?: string; }

const stripDollar = (text: string): string => text.replace(/\$/g, "");
const fmtPct = (v: number): string => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
const fmtR = (v: number): string => `${v >= 0 ? "+" : ""}${v.toFixed(2)}R`;

function MetricCell({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub?: string }) {
    return (
        <div className="p-3">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{icon}{label}</div>
            <p className="mt-1 text-base font-black text-white tabular-nums">
                {value}{sub && <span className="ml-1 text-[11px] font-semibold text-slate-400">{sub}</span>}
            </p>
        </div>
    );
}

export function PeriodReceiptCard({ data, aspectRatio, showMoney, className }: PeriodReceiptCardProps) {
    const isStory = aspectRatio === "9:16";
    const isPositive = data.netPnL >= 0;
    const currency = data.currency || "USD";
    const safeText = (text: string) => (showMoney ? text : stripDollar(text));
    const hasPercent = typeof data.profitPercent === "number" && Number.isFinite(data.profitPercent);
    const hasExpectancyR = typeof data.expectancyR === "number" && Number.isFinite(data.expectancyR);

    const heroDisplay = showMoney
        ? formatDashboardCurrency(data.netPnL, currency, { signDisplay: "always" })
        : hasPercent && data.profitPercent != null ? fmtPct(data.profitPercent) : "Hidden";

    const expectancyDisplay = showMoney
        ? formatDashboardCurrency(data.expectancy, currency, { signDisplay: "always" })
        : hasExpectancyR && data.expectancyR != null ? fmtR(data.expectancyR) : "Hidden";

    const pfDisplay = Number.isFinite(data.profitFactor) ? data.profitFactor.toFixed(2) : "∞";
    const tradesSub = typeof data.winCount === "number" && typeof data.lossCount === "number" ? `(${data.winCount}W/${data.lossCount}L)` : undefined;
    const expSub = showMoney && hasExpectancyR && data.expectancyR != null ? `(${fmtR(data.expectancyR)})` : undefined;

    return (
        <div
            data-aspect={aspectRatio}
            data-period={data.periodType}
            className={cn(
                "relative mx-auto flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#0B0E14] text-white shadow-2xl select-none",
                isStory ? "aspect-[9/16] w-full max-w-[300px] p-5" : "aspect-[4/5] w-full max-w-[360px] p-5",
                className
            )}
        >
            <div className={cn("pointer-events-none absolute inset-x-0 top-0 h-1", isPositive ? "bg-emerald-500" : "bg-red-500")} />
            <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: "linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)", backgroundSize: "28px 28px" }} />
            <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <img src="/images/logo_thenexttrade_brain.png" alt="TheNextTrade" width={24} height={24} className="h-6 w-6 shrink-0 object-contain" />
                    <span className="text-sm font-black tracking-tight text-white whitespace-nowrap">TheNext<span className="text-amber-400">Trade</span></span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    <ShieldCheck size={11} />{data.periodType === "week" ? "Weekly Receipt" : "Monthly Receipt"}
                </span>
            </div>

            <div className={cn("relative z-10 flex flex-col my-auto", isStory ? "gap-5" : "gap-3.5")}>
                <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 truncate">{safeText(data.periodLabel)}</p>
                    {data.dateRangeLabel && <p className="text-[11px] font-medium text-slate-400 tabular-nums mt-0.5">{safeText(data.dateRangeLabel)}</p>}
                </div>
                <div className="rounded-xl border border-white/10 bg-[#151925]/95 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {showMoney ? "Net P&L" : hasPercent ? "Period Return" : "Net P&L"}
                        </span>
                        {isPositive ? <TrendingUp size={15} className="text-emerald-400" /> : <TrendingDown size={15} className="text-red-400" />}
                    </div>
                    <p className={cn("text-3xl font-black tracking-tight tabular-nums", !showMoney && !hasPercent ? "text-slate-200" : isPositive ? "text-emerald-400" : "text-red-400")}>
                        {heroDisplay}
                    </p>
                    <p className="text-[11px] font-medium text-slate-400 tabular-nums mt-1">
                        {showMoney && hasPercent && data.profitPercent != null ? `${fmtPct(data.profitPercent)} return` : showMoney ? "Verified execution period" : "Dollar amounts masked"}
                    </p>
                </div>
                <div className="grid grid-cols-2 divide-x divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-[#151925]/90">
                    <MetricCell icon={<Target size={11} className="text-amber-400" />} label="Win Rate" value={`${data.winRate.toFixed(1)}%`} />
                    <MetricCell icon={<TrendingUp size={11} className="text-emerald-400" />} label="Profit Factor" value={pfDisplay} />
                    <MetricCell icon={<BarChart3 size={11} className="text-cyan-400" />} label="Total Trades" value={`${data.totalTrades}`} sub={tradesSub} />
                    <MetricCell icon={<Activity size={11} className="text-amber-400" />} label={showMoney ? "Expectancy" : hasExpectancyR ? "Expectancy (R)" : "Expectancy"} value={expectancyDisplay} sub={expSub} />
                </div>
                {(data.bestSetup || data.disciplineStatus) && (
                    <div className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-[#151925]/70 px-3.5 py-2.5 text-xs">
                        {data.bestSetup && (
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400 font-medium">Best Setup</span>
                                <span className="font-bold text-white truncate">{safeText(data.bestSetup)}</span>
                            </div>
                        )}
                        {data.disciplineStatus && (
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400 font-medium flex items-center gap-1"><Award size={12} className="text-amber-400" />Discipline</span>
                                <span className="font-bold text-amber-400 truncate tabular-nums">{safeText(data.disciplineStatus)}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Execution Telemetry</span>
                <span className="tabular-nums">{aspectRatio} · TheNextTrade</span>
            </div>
        </div>
    );
}
