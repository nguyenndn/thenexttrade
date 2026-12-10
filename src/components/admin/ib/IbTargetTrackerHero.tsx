"use client";

import { useMemo } from "react";
import { Target, Calendar, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { computeIbTargetMilestones } from "@/lib/admin/ib/overview-math";

interface IbTargetTrackerHeroProps {
    currentLots: number;
    nonIbLots?: number;
    estimatedCommissionUSD?: number;
    ibNetProfitUSD?: number;
    centLotsStd?: number;
    usdLotsStd?: number;
    rangeLabel?: string;
    rangeStartIso?: string | null;
    rangeEndIso?: string | null;
    targetRevenueUSD?: number;
    commissionPerLot?: number;
}

export function IbTargetTrackerHero({
    currentLots,
    nonIbLots = 0,
    estimatedCommissionUSD,
    ibNetProfitUSD,
    centLotsStd,
    usdLotsStd,
    rangeLabel = "selected period",
    rangeStartIso = null,
    rangeEndIso = null,
    targetRevenueUSD = 10000,
    commissionPerLot = 17.0,
}: IbTargetTrackerHeroProps) {
    const safeCommission = commissionPerLot > 0 ? commissionPerLot : 17.0;
    const targetLots = targetRevenueUSD / safeCommission;
    const currentRevenue =
        estimatedCommissionUSD !== undefined
            ? estimatedCommissionUSD
            : currentLots * safeCommission;
    const completionRatio =
        estimatedCommissionUSD !== undefined && targetRevenueUSD > 0
            ? currentRevenue / targetRevenueUSD
            : currentLots / targetLots;
    const percentComplete = Math.min(
        100,
        Math.round(completionRatio * 1000) / 10
    );
    const remainingLots = Math.max(0, targetLots - currentLots);
    const remainingRevenue = Math.max(0, targetRevenueUSD - currentRevenue);

    // Dynamic pace calculation: monthly target pace + range-aware run rate
    const paceInfo = useMemo(() => {
        const now = new Date();
        const daysInMonth = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            0
        ).getDate();
        const currentDay = now.getDate();
        const daysLeft = Math.max(1, daysInMonth - currentDay);
        // Approximate trading days (exclude weekends: ~5/7 of days)
        const tradingDaysLeft = Math.max(1, Math.round(daysLeft * (5 / 7)));
        const dailyLotsNeeded =
            remainingLots > 0
                ? (remainingLots / tradingDaysLeft).toFixed(1)
                : "0.0";
        const dailyRevenueNeeded =
            remainingRevenue > 0
                ? (remainingRevenue / tradingDaysLeft).toFixed(2)
                : "0.00";

        let elapsedTradingDays = Math.max(1, Math.round(currentDay * (5 / 7)));
        const startMs = rangeStartIso ? Date.parse(rangeStartIso) : NaN;
        const endMs = rangeEndIso ? Date.parse(rangeEndIso) : NaN;
        if (!Number.isNaN(startMs) && !Number.isNaN(endMs)) {
            const effectiveEndMs = Math.min(endMs, now.getTime());
            const elapsedCalendarDays = Math.max(
                1,
                Math.round(
                    Math.max(0, effectiveEndMs - startMs) / (1000 * 60 * 60 * 24)
                )
            );
            elapsedTradingDays = Math.max(
                1,
                Math.round(elapsedCalendarDays * (5 / 7))
            );
        }

        const currentDailyRunRate = (currentLots / elapsedTradingDays).toFixed(
            1
        );

        return {
            tradingDaysLeft,
            dailyLotsNeeded,
            dailyRevenueNeeded,
            currentDailyRunRate,
        };
    }, [
        currentLots,
        remainingLots,
        remainingRevenue,
        rangeStartIso,
        rangeEndIso,
    ]);

    const milestones = useMemo(
        () => computeIbTargetMilestones(targetRevenueUSD, safeCommission),
        [targetRevenueUSD, safeCommission]
    );

    return (
        <div className="relative overflow-hidden rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-3.5 sm:p-4 shadow-sm space-y-3.5">
            {/* Top Accent Gradient Line */}
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 via-gold to-emerald-500" />

            {/* Header Row: Title, Target Details & Pace Capsule */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-amber-600 text-white shadow-sm shrink-0">
                        <Target className="h-4 w-4" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-black tracking-tight text-gray-950 dark:text-white">
                                IB Monthly Target ($
                                {targetRevenueUSD.toLocaleString()})
                            </h3>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                                Goal
                            </span>
                        </div>
                        <p className="text-[13px] text-gray-600 dark:text-gray-300 mt-0.5 tabular-nums">
                            Monthly goal:{" "}
                            <span className="font-bold tabular-nums text-gray-800 dark:text-gray-200">
                                ${targetRevenueUSD.toLocaleString()}
                            </span>{" "}
                            at{" "}
                            <span className="font-bold tabular-nums text-gray-800 dark:text-gray-200">
                                ${safeCommission.toFixed(2)}/lot
                            </span>{" "}
                            (
                            <span className="font-black tabular-nums text-amber-600 dark:text-amber-400">
                                {Math.round(targetLots).toLocaleString()} lots
                            </span>
                            ) · Volume and commission count IB-confirmed live lots in{" "}
                            <span className="font-semibold text-gray-700 dark:text-gray-300">
                                {rangeLabel}
                            </span>
                            ; pace tracks this month&apos;s target.
                        </p>
                    </div>
                </div>

                {/* Pace Capsule Badge */}
                <div className="inline-flex items-center gap-2 self-start rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-[13px] font-bold tabular-nums text-amber-700 dark:text-amber-300 shadow-xs sm:self-auto shrink-0">
                    <Calendar className="h-3.5 w-3.5 text-amber-500" />
                    <span>Monthly pace: {paceInfo.tradingDaysLeft} trading days left</span>
                    <span className="text-amber-300 dark:text-amber-600">·</span>
                    <span className="font-black tabular-nums">
                        ~{paceInfo.dailyLotsNeeded} lots/day
                    </span>
                </div>
            </div>

            {/* 3 Elevated Non-Flat Metrics Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {/* 1. Earned Revenue */}
                <div className="relative px-3.5 py-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] shadow-xs hover:shadow-md hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">
                                Est. Commission
                            </span>
                            <span className="text-xs tabular-nums font-bold px-2 py-0.5 rounded-sm bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                                @ ${safeCommission.toFixed(2)}/lot (Est.)
                            </span>
                        </div>

                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-xl sm:text-2xl font-black text-gray-950 dark:text-white tabular-nums tracking-tight">
                                $
                                {currentRevenue.toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </span>
                            <span className="text-[13px] text-gray-500 dark:text-gray-400 tabular-nums font-bold">
                                / ${targetRevenueUSD.toLocaleString()}
                            </span>
                        </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-gray-200 dark:border-white/10 text-[13px] font-medium text-gray-600 dark:text-gray-300 space-y-0.5">
                        <p>
                            IB-confirmed live lots ·{" "}
                            <span className="capitalize">{rangeLabel}</span>
                        </p>
                        {ibNetProfitUSD !== undefined && (
                            <p className="tabular-nums">
                                IB Trader Net P&amp;L:{" "}
                                <span
                                    className={cn(
                                        "font-bold",
                                        ibNetProfitUSD >= 0
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-rose-600 dark:text-rose-400"
                                    )}
                                >
                                    {ibNetProfitUSD >= 0 ? "+" : "-"}$
                                    {Math.abs(ibNetProfitUSD).toLocaleString(
                                        "en-US",
                                        {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2,
                                        }
                                    )}
                                </span>
                            </p>
                        )}
                    </div>
                </div>

                {/* 2. Confirmed IB Volume Progress */}
                <div className="relative px-3.5 py-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] shadow-xs hover:shadow-md hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <span className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">
                                    Confirmed IB Volume
                                </span>
                                <span className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                                    Std lots (100 Cent = 1 std)
                                </span>
                            </div>
                            <span className="text-xs tabular-nums font-bold px-2 py-0.5 rounded-sm bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                                {percentComplete.toFixed(1)}%
                            </span>
                        </div>

                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums tracking-tight">
                                {currentLots.toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </span>
                            <span className="text-[13px] text-gray-500 dark:text-gray-400 tabular-nums font-bold">
                                / {targetLots.toFixed(1)} lots
                            </span>
                        </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-gray-200 dark:border-white/10 text-[13px] font-medium text-gray-600 dark:text-gray-300 space-y-0.5">
                        <p>
                            Range pace:{" "}
                            <span className="font-bold tabular-nums text-gray-800 dark:text-gray-200">
                                ~{paceInfo.currentDailyRunRate} lots/day
                            </span>
                        </p>
                        {(centLotsStd !== undefined ||
                            usdLotsStd !== undefined) &&
                            ((centLotsStd ?? 0) > 0 ||
                                (usdLotsStd ?? 0) > 0) && (
                                <p className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                                    {(usdLotsStd ?? 0).toFixed(2)} USD +{" "}
                                    {(centLotsStd ?? 0).toFixed(2)} Cent (std
                                    eq.)
                                </p>
                            )}
                        {nonIbLots > 0 && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                                +{nonIbLots.toFixed(2)} non-IB live lots excluded
                            </p>
                        )}
                    </div>
                </div>

                {/* 3. Gap to Target */}
                <div className="relative px-3.5 py-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] shadow-xs hover:shadow-md hover:border-gray-300 dark:hover:border-white/20 transition-all duration-200 flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">
                                Gap to Goal
                            </span>
                            {remainingLots === 0 ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-sm bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Target
                                    Hit
                                </span>
                            ) : (
                                <span className="text-xs tabular-nums font-bold px-2 py-0.5 rounded-sm bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                                    {remainingLots.toFixed(1)} lots left
                                </span>
                            )}
                        </div>

                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-xl sm:text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums tracking-tight">
                                $
                                {remainingRevenue.toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </span>
                            <span className="text-[13px] text-gray-500 dark:text-gray-400 tabular-nums font-bold">
                                (${targetRevenueUSD.toLocaleString()} target)
                            </span>
                        </div>
                    </div>

                    <p className="mt-2.5 pt-2 border-t border-gray-200 dark:border-white/10 text-[13px] font-medium text-gray-600 dark:text-gray-300">
                        Monthly pace needed:{" "}
                        <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                            ~{paceInfo.dailyLotsNeeded} lots/day
                        </span>
                    </p>
                </div>
            </div>

            {/* Depth Progress Bar & Clean Milestone Markers */}
            <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-gray-700 dark:text-gray-300">
                        Target Completion:{" "}
                        <span className="text-gray-950 dark:text-white font-black tabular-nums">
                            {percentComplete.toFixed(1)}%
                        </span>
                    </span>
                    <span className="text-sm tabular-nums text-gray-600 dark:text-gray-300">
                        <span className="font-bold text-gray-900 dark:text-white">
                            {currentLots.toFixed(1)}
                        </span>{" "}
                        / {targetLots.toFixed(1)} lots
                    </span>
                </div>

                {/* Progress bar */}
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10 shadow-inner">
                    <div
                        className={cn(
                            "h-full rounded-full transition-all duration-500 ease-out shadow-xs",
                            percentComplete >= 100
                                ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                                : "bg-gradient-to-r from-amber-500 via-gold to-emerald-500"
                        )}
                        style={{
                            width: `${Math.min(100, Math.max(2, percentComplete))}%`,
                        }}
                    />
                </div>

                {/* 4 Milestones directly under the progress bar */}
                <div className="grid grid-cols-4 gap-2 pt-1 text-center">
                    {milestones.map((m) => {
                        const isReached = percentComplete >= m.pct;
                        return (
                            <div
                                key={m.label}
                                className="flex flex-col items-center"
                            >
                                <div
                                    className={cn(
                                        "text-sm font-bold flex flex-col sm:flex-row items-center justify-center gap-0 sm:gap-1.5 tabular-nums",
                                        isReached
                                            ? "text-emerald-600 dark:text-emerald-400"
                                            : "text-gray-800 dark:text-gray-200"
                                    )}
                                >
                                    <span className="inline-flex items-center gap-1">
                                        {isReached && (
                                            <CheckCircle2
                                                size={14}
                                                className="text-emerald-500 shrink-0"
                                            />
                                        )}
                                        <span>{m.label}</span>
                                    </span>
                                    <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                                        (${(m.usd / 1000).toFixed(1)}k)
                                    </span>
                                </div>
                                <span className="text-xs font-medium tabular-nums text-gray-600 dark:text-gray-400 mt-0.5">
                                    {m.lots.toFixed(1)} lots
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
