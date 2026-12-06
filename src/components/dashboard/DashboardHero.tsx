"use client";

import { useState } from "react";
import {
    TrendingUp,
    TrendingDown,
    Flame,
    Layers,
    GripHorizontal,
    Share2,
} from "lucide-react";
import Link from "next/link";
import { MetricHelp } from "@/components/metrics/MetricHelp";
import { useTheme } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/utils";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/Button";
import { NumberTicker } from "@/components/ui/NumberTicker";
import { getCurrencyTickerProps } from "@/lib/utils/cent-account";
import { BrokerAdjustmentTooltip } from "@/components/journal/BrokerAdjustmentTooltip";
import { SharePeriodModal } from "@/components/reports/SharePeriodModal";
import type { PeriodReceiptData } from "@/components/reports/PeriodReceiptCard";

export type HeroWidgetType =
    | "TOTAL_BALANCE"
    | "PERIOD_PNL"
    | "WIN_RATE"
    | "TRADE_SCORE"
    | "PROFIT_FACTOR"
    | "TOTAL_TRADES"
    | "AVG_WIN"
    | "AVG_LOSS"
    | "STREAK"
    | "AVG_RR"
    | "EXPECTANCY"
    | "FEES"
    | "MAX_WIN"
    | "MAX_LOSS";

interface DashboardHeroProps {
    data: any; // DashboardPageData from server
    isEditable?: boolean;
    heroWidgets?: HeroWidgetType[];
    onHeroWidgetChange?: (index: number, newType: HeroWidgetType) => void;
    onHeroWidgetsReorder?: (newWidgets: HeroWidgetType[]) => void;
}

const HERO_WIDGETS_CONFIG: Record<
    HeroWidgetType,
    { label: string; metricId: string }
> = {
    TOTAL_BALANCE: { label: "Total Balance", metricId: "totalBalance" },
    PERIOD_PNL: { label: "Period P&L", metricId: "periodPnL" },
    WIN_RATE: { label: "Win Rate", metricId: "winRate" },
    TRADE_SCORE: { label: "Trade Score", metricId: "tradeScore" },
    PROFIT_FACTOR: { label: "Profit Factor", metricId: "profitFactor" },
    TOTAL_TRADES: { label: "Total Trades", metricId: "totalTrades" },
    AVG_WIN: { label: "Avg Win", metricId: "avgWin" },
    AVG_LOSS: { label: "Avg Loss", metricId: "avgLoss" },
    STREAK: { label: "Active Streak", metricId: "streak" },
    AVG_RR: { label: "Avg R:R", metricId: "avgRR" },
    EXPECTANCY: { label: "Expectancy", metricId: "expectancy" },
    FEES: { label: "Broker Fees", metricId: "fees" },
    MAX_WIN: { label: "Max Win", metricId: "maxWin" },
    MAX_LOSS: { label: "Max Loss", metricId: "maxLoss" },
};

function getScoreColor(score: number) {
    if (score >= 80) return "hsl(160, 84%, 39%)"; // emerald
    if (score >= 60) return "hsl(var(--primary))"; // primary
    if (score >= 40) return "hsl(38, 92%, 50%)"; // amber
    return "hsl(0, 72%, 51%)"; // red
}

export function DashboardHero({
    data,
    isEditable = false,
    heroWidgets = ["TOTAL_BALANCE", "PERIOD_PNL", "WIN_RATE", "TRADE_SCORE"],
    onHeroWidgetChange,
    onHeroWidgetsReorder,
}: DashboardHeroProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    const [isShareOpen, setIsShareOpen] = useState(false);

    const handleDragStart = (e: React.DragEvent, index: number) => {
        if (!isEditable) return;
        setDraggedIndex(index);
        e.dataTransfer.effectAllowed = "move";
    };

    const handleDragOver = (e: React.DragEvent, index: number) => {
        if (!isEditable) return;
        e.preventDefault();

        if (draggedIndex !== null && draggedIndex !== index) {
            const updated = [...heroWidgets];
            const temp = updated[draggedIndex];
            updated[draggedIndex] = updated[index];
            updated[index] = temp;
            onHeroWidgetsReorder?.(updated);
            setDraggedIndex(index);
        }
    };

    const handleDragEnd = () => {
        setDraggedIndex(null);
    };

    // Extracted values
    const currency = data.dashboardData.currency || "USD";
    const unsignedCurrencyTicker = getCurrencyTickerProps(currency, "");
    const plusCurrencyTicker = getCurrencyTickerProps(currency, "+");
    const minusCurrencyTicker = getCurrencyTickerProps(currency, "-");

    const totalBalance = data.dashboardData.totalBalance;
    const periodPnL = data.dashboardData.periodPnL;
    const brokerAdjustments = data.dashboardData.brokerAdjustments || 0;
    const hasBrokerAdjustments = Math.abs(brokerAdjustments) > 0.005;
    const mt5TotalPnL =
        data.dashboardData.mt5TotalPnL ??
        Number((periodPnL + brokerAdjustments).toFixed(2));
    const winRate = data.dashboardData.winRate;
    const tradeScore = data.tradeScore;
    const profitFactor = data.dashboardData.profitFactor;
    const avgWin = data.dashboardData.avgWin;
    const avgLoss = data.dashboardData.avgLoss;
    const streak = data.dashboardData.streak;
    const totalTrades =
        data.dashboardData.totalTrades !== undefined
            ? data.dashboardData.totalTrades
            : data.dashboardData.winCount +
              data.dashboardData.lossCount +
              data.dashboardData.breakEvenCount;

    // New calculated stats
    const commission = data.dashboardData.commission || 0;
    const swap = data.dashboardData.swap || 0;
    const maxWin = data.dashboardData.maxWin || 0;
    const maxLoss = data.dashboardData.maxLoss || 0;
    const fees = commission + swap;
    const expectancy = totalTrades > 0 ? periodPnL / totalTrades : 0;
    const avgRR = avgLoss > 0 ? avgWin / avgLoss : 0;

    const scoreColor =
        tradeScore !== null ? getScoreColor(tradeScore) : "transparent";

    const rawFrom = typeof data.selectedDates?.from === "string" ? data.selectedDates.from : undefined;
    const rawTo = typeof data.selectedDates?.to === "string" ? data.selectedDates.to : undefined;
    const dateRangeLabel = rawFrom && rawTo ? `${rawFrom} – ${rawTo}` : undefined;
    const absAvgLoss = Math.abs(avgLoss || 0);
    const winProb = winRate / 100;
    const expectancyR =
        absAvgLoss > 0 && totalTrades > 0
            ? Number(((winProb * (avgWin / absAvgLoss)) - (1 - winProb)).toFixed(2))
            : null;
    const baseBalance = totalBalance - periodPnL > 0 ? totalBalance - periodPnL : totalBalance;
    const profitPercent =
        baseBalance > 0 ? Number(((periodPnL / baseBalance) * 100).toFixed(2)) : null;
    const topSymbol =
        Array.isArray(data.symbolPerformance) && typeof data.symbolPerformance[0]?.name === "string"
            ? String(data.symbolPerformance[0].name)
            : null;
    const disciplineStatus =
        typeof tradeScore === "number"
            ? `Trade Score ${Math.round(tradeScore)}/100`
            : streak > 0
              ? `${streak}d Active Streak`
              : null;
    const heroReceiptData: PeriodReceiptData = {
        periodType: "month",
        periodLabel: dateRangeLabel ? "Selected Period" : "Performance Summary",
        dateRangeLabel,
        netPnL: periodPnL,
        profitPercent,
        currency,
        winRate,
        profitFactor,
        totalTrades,
        winCount: data.dashboardData.winCount,
        lossCount: data.dashboardData.lossCount,
        expectancy,
        expectancyR,
        bestSetup: topSymbol,
        disciplineStatus,
    };

    const renderWidgetContent = (type: HeroWidgetType) => {
        switch (type) {
            case "TOTAL_BALANCE":
                return (
                    <>
                        <p className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-emerald-500">
                            <NumberTicker
                                value={totalBalance}
                                prefix={unsignedCurrencyTicker.prefix}
                                suffix={unsignedCurrencyTicker.suffix}
                                decimals={2}
                            />
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Live + Funded
                        </p>
                    </>
                );
            case "PERIOD_PNL":
                const pnlTicker =
                    periodPnL >= 0 ? plusCurrencyTicker : minusCurrencyTicker;
                return (
                    <>
                        <div className="flex items-center justify-center gap-2">
                            {periodPnL >= 0 ? (
                                <TrendingUp
                                    size={20}
                                    className="text-emerald-500"
                                />
                            ) : (
                                <TrendingDown
                                    size={20}
                                    className="text-red-500"
                                />
                            )}
                            <p
                                className={`text-lg sm:text-xl xl:text-2xl font-black tracking-tight ${
                                    periodPnL >= 0
                                        ? "text-emerald-500"
                                        : "text-red-500"
                                }`}
                            >
                                <NumberTicker
                                    value={Math.abs(periodPnL)}
                                    prefix={pnlTicker.prefix}
                                    suffix={pnlTicker.suffix}
                                    decimals={2}
                                />
                            </p>
                        </div>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Realized P&L
                        </p>
                    </>
                );
            case "WIN_RATE":
                return (
                    <>
                        <div className="flex items-center justify-center gap-3">
                            <div className="relative w-11 h-11 sm:w-14 sm:h-14">
                                <svg
                                    className="w-11 h-11 sm:w-14 sm:h-14 -rotate-90"
                                    viewBox="0 0 56 56"
                                >
                                    <circle
                                        cx="28"
                                        cy="28"
                                        r="24"
                                        stroke={
                                            isDark
                                                ? "rgba(255,255,255,0.05)"
                                                : "rgba(0,0,0,0.08)"
                                        }
                                        strokeWidth="4"
                                        fill="none"
                                    />
                                    <circle
                                        cx="28"
                                        cy="28"
                                        r="24"
                                        stroke="hsl(38, 92%, 50%)"
                                        strokeWidth="4"
                                        fill="none"
                                        strokeLinecap="round"
                                        strokeDasharray={`${(winRate / 100) * 150.8} 150.8`}
                                        className="transition-[stroke-dasharray] duration-500 ease-out"
                                    />
                                </svg>
                                <span className="absolute inset-0 flex items-center justify-center text-[11px] sm:text-xs font-black text-gray-700 dark:text-white">
                                    <NumberTicker
                                        value={winRate}
                                        suffix="%"
                                        decimals={0}
                                    />
                                </span>
                            </div>
                        </div>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Winning trades
                        </p>
                    </>
                );
            case "TRADE_SCORE":
                return (
                    <>
                        <div className="flex items-center justify-center gap-3">
                            <div className="relative w-11 h-11 sm:w-14 sm:h-14">
                                <svg
                                    className="w-11 h-11 sm:w-14 sm:h-14 -rotate-90"
                                    viewBox="0 0 56 56"
                                >
                                    <circle
                                        cx="28"
                                        cy="28"
                                        r="24"
                                        stroke={
                                            isDark
                                                ? "rgba(255,255,255,0.05)"
                                                : "rgba(0,0,0,0.08)"
                                        }
                                        strokeWidth="4"
                                        fill="none"
                                    />
                                    {tradeScore !== null && (
                                        <circle
                                            cx="28"
                                            cy="28"
                                            r="24"
                                            stroke={scoreColor}
                                            strokeWidth="4"
                                            fill="none"
                                            strokeLinecap="round"
                                            strokeDasharray={`${(tradeScore / 100) * 150.8} 150.8`}
                                            className="transition-[stroke-dasharray] duration-500 ease-out"
                                        />
                                    )}
                                </svg>
                                <span className="absolute inset-0 flex items-center justify-center text-[11px] sm:text-xs font-black text-gray-700 dark:text-white">
                                    {tradeScore !== null ? (
                                        <NumberTicker
                                            value={tradeScore}
                                            decimals={0}
                                        />
                                    ) : (
                                        "--"
                                    )}
                                </span>
                            </div>
                        </div>
                        <Link
                            href="/dashboard/intelligence"
                            className="hidden sm:inline-block text-xs text-gray-600 dark:text-gray-300 mt-1 hover:text-amber-500 dark:hover:text-amber-400 transition-colors font-semibold"
                        >
                            {tradeScore !== null
                                ? "View Details →"
                                : "Need 20+ trades"}
                        </Link>
                    </>
                );
            case "PROFIT_FACTOR":
                const pfColor =
                    profitFactor >= 2.0
                        ? "text-emerald-500"
                        : profitFactor >= 1.0
                          ? "text-amber-500"
                          : "text-red-500";
                return (
                    <>
                        <p
                            className={cn(
                                "text-lg sm:text-xl xl:text-2xl font-black tracking-tight",
                                pfColor
                            )}
                        >
                            {profitFactor > 0 ? (
                                <NumberTicker
                                    value={profitFactor}
                                    decimals={2}
                                />
                            ) : (
                                "--"
                            )}
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Gross Profit / Loss
                        </p>
                    </>
                );
            case "TOTAL_TRADES":
                return (
                    <>
                        <p className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-gray-900 dark:text-white">
                            <NumberTicker
                                value={totalTrades}
                                decimals={0}
                            />
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Trades Executed
                        </p>
                    </>
                );
            case "AVG_WIN":
                return (
                    <>
                        <p className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-emerald-500">
                            <NumberTicker
                                value={avgWin}
                                prefix={unsignedCurrencyTicker.prefix}
                                suffix={unsignedCurrencyTicker.suffix}
                                decimals={2}
                            />
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Per winning trade
                        </p>
                    </>
                );
            case "AVG_LOSS":
                return (
                    <>
                        <p className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-red-500">
                            <NumberTicker
                                value={Math.abs(avgLoss)}
                                prefix={minusCurrencyTicker.prefix}
                                suffix={minusCurrencyTicker.suffix}
                                decimals={2}
                            />
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Per losing trade
                        </p>
                    </>
                );
            case "STREAK":
                return (
                    <>
                        <div className="flex items-center justify-center gap-2">
                            <Flame
                                size={24}
                                className="text-orange-500 fill-orange-500"
                            />
                            <p className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-orange-500">
                                <NumberTicker
                                    value={streak}
                                    suffix=" Days"
                                    decimals={0}
                                />
                            </p>
                        </div>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Daily active streak
                        </p>
                    </>
                );
            case "AVG_RR":
                const rrColor =
                    avgRR >= 2.0
                        ? "text-emerald-500"
                        : avgRR >= 1.0
                          ? "text-amber-500"
                          : "text-red-500";
                return (
                    <>
                        <p
                            className={cn(
                                "text-lg sm:text-xl xl:text-2xl font-black tracking-tight",
                                rrColor
                            )}
                        >
                            {avgRR > 0 ? (
                                <>
                                    1:
                                    <NumberTicker
                                        value={avgRR}
                                        decimals={2}
                                    />
                                </>
                            ) : (
                                "--"
                            )}
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Average Risk:Reward
                        </p>
                    </>
                );
            case "EXPECTANCY":
                const expColor =
                    expectancy >= 0 ? "text-emerald-500" : "text-red-500";
                const expTicker =
                    expectancy >= 0 ? plusCurrencyTicker : minusCurrencyTicker;
                return (
                    <>
                        <p
                            className={cn(
                                "text-lg sm:text-xl xl:text-2xl font-black tracking-tight",
                                expColor
                            )}
                        >
                            <NumberTicker
                                value={Math.abs(expectancy)}
                                prefix={expTicker.prefix}
                                suffix={expTicker.suffix}
                                decimals={2}
                            />
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Expectancy per trade
                        </p>
                    </>
                );
            case "FEES":
                return (
                    <>
                        <p className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-red-500">
                            <NumberTicker
                                value={Math.abs(fees)}
                                prefix={minusCurrencyTicker.prefix}
                                suffix={minusCurrencyTicker.suffix}
                                decimals={2}
                            />
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Commission + Swap
                        </p>
                    </>
                );
            case "MAX_WIN":
                return (
                    <>
                        <p className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-emerald-500">
                            <NumberTicker
                                value={maxWin}
                                prefix={unsignedCurrencyTicker.prefix}
                                suffix={unsignedCurrencyTicker.suffix}
                                decimals={2}
                            />
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Single best trade
                        </p>
                    </>
                );
            case "MAX_LOSS":
                return (
                    <>
                        <p className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-red-500">
                            <NumberTicker
                                value={Math.abs(maxLoss)}
                                prefix={minusCurrencyTicker.prefix}
                                suffix={minusCurrencyTicker.suffix}
                                decimals={2}
                            />
                        </p>
                        <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-300 mt-1">
                            Single worst trade
                        </p>
                    </>
                );
        }
    };

    return (
        <div
            id="onborda-hero"
            className="relative overflow-hidden rounded-xl bg-white dark:bg-[#151925] border border-dashboard dark:border-white/10 p-0 lg:px-6 lg:py-4 shadow-sm"
        >
            <div className="flex items-center justify-between px-3 py-2 lg:px-0 lg:pt-0 lg:pb-3 border-b border-dashboard/70 dark:border-white/[0.08] lg:mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 tabular-nums">
                    {dateRangeLabel ?? "Execution Snapshot"}
                </span>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsShareOpen(true)}
                    className="h-7 px-2.5 text-xs rounded-lg"
                >
                    <Share2 size={13} />
                    <span>Share Card</span>
                </Button>
            </div>

            <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-0 lg:gap-6 [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t lg:[&>*:nth-child(n+3)]:border-t-0 lg:[&>*]:border-l lg:[&>*:first-child]:border-l-0 [&>*]:border-dashboard/70 dark:[&>*]:border-white/[0.08]">
                {heroWidgets.map((type, idx) => {
                    const config = HERO_WIDGETS_CONFIG[type];
                    return (
                        <div
                            key={idx}
                            draggable={isEditable}
                            onDragStart={(e) => handleDragStart(e, idx)}
                            onDragOver={(e) => handleDragOver(e, idx)}
                            onDragEnd={handleDragEnd}
                            className={cn(
                                "text-center relative group/hero-card rounded-none lg:rounded-lg transition-all duration-300 outline outline-2 outline-dashed min-w-0",
                                isEditable
                                    ? "outline-amber-500/40 p-2.5 lg:p-2 bg-amber-500/[0.02] lg:-m-2 cursor-grab active:cursor-grabbing"
                                    : "outline-amber-500/0 py-2 px-2.5 sm:py-3 sm:px-4 lg:p-0",
                                draggedIndex === idx &&
                                    "opacity-40 scale-[0.98] outline-amber-500 bg-amber-500/5"
                            )}
                        >
                            {type === "PERIOD_PNL" && hasBrokerAdjustments && (
                                <div className="absolute top-1.5 right-1.5 lg:top-0 lg:right-0">
                                    <BrokerAdjustmentTooltip
                                        tradingNetPnL={periodPnL}
                                        brokerAdjustments={brokerAdjustments}
                                        mt5TotalPnL={mt5TotalPnL}
                                        breakdown={
                                            data.dashboardData
                                                .brokerAdjustmentsBreakdown
                                        }
                                        currency={currency}
                                    />
                                </div>
                            )}
                            <div className="mb-1 sm:mb-1.5 flex items-center justify-center gap-1 sm:gap-1.5">
                                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 truncate">
                                    {config.label}
                                </p>
                                <MetricHelp metricId={config.metricId as any} />

                                {/* Drag Handle & Swap Trigger dropdown visible in edit mode */}
                                {isEditable && (
                                    <div className="hidden md:flex items-center gap-1">
                                        <div
                                            className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-500/10 text-slate-600 dark:text-slate-400 hover:bg-slate-500/20 active:scale-95 transition-all shadow-sm cursor-grab active:cursor-grabbing"
                                            title="Drag to Reorder"
                                        >
                                            <GripHorizontal size={13} />
                                        </div>

                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 active:scale-95 transition-all shadow-sm"
                                                    aria-label="Swap Metric"
                                                    title="Swap Metric"
                                                >
                                                    <Layers size={13} />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent
                                                align="center"
                                                className="w-48 bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-[#382F1D] rounded-xl shadow-lg p-1"
                                            >
                                                {Object.entries(
                                                    HERO_WIDGETS_CONFIG
                                                ).map(([wKey, wVal]) => (
                                                    <DropdownMenuItem
                                                        key={wKey}
                                                        onClick={() =>
                                                            onHeroWidgetChange?.(
                                                                idx,
                                                                wKey as HeroWidgetType
                                                            )
                                                        }
                                                        className={cn(
                                                            "cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium my-0.5",
                                                            type === wKey
                                                                ? "bg-amber-500/10 text-amber-500 font-bold"
                                                                : "text-slate-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-white/5"
                                                        )}
                                                    >
                                                        {wVal.label}
                                                    </DropdownMenuItem>
                                                ))}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                )}
                            </div>

                            <div className="min-h-[44px] sm:h-16 flex flex-col items-center justify-center">
                                {renderWidgetContent(type)}
                            </div>
                        </div>
                    );
                })}
            </div>
            <SharePeriodModal
                open={isShareOpen}
                onClose={() => setIsShareOpen(false)}
                monthData={heroReceiptData}
                initialPeriod="month"
            />
        </div>
    );
}
