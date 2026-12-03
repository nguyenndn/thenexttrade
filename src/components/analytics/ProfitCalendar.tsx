import React, { useState, useRef, useMemo } from "react";
import {
    format,
    startOfMonth,
    endOfMonth,
    eachDayOfInterval,
    addMonths,
    subMonths,
    getDay,
} from "date-fns";
import {
    ChevronLeft,
    ChevronRight,
    CalendarDays,
    Camera,
    Loader2,
} from "lucide-react";
import { AnimatePresence } from "framer-motion";
import {
    DayTradeList,
    type DayTradeItem,
    type DayTradeStats,
} from "./DayTradeList";
import { toast } from "sonner";
import { getDayDetails } from "@/actions/journal";
import { Button } from "@/components/ui/Button";
import { formatDashboardCurrency } from "@/lib/utils/cent-account";

interface ProfitCalendarProps {
    data: Array<{
        date: string;
        pnl: number;
        growth: number;
        tradeCount: number;
        trades: DayTradeItem[];
    }>;
    equityCurve?: Array<{ date: string; balance: number; pnl: number }>;
    accountId?: string;
    currency?: string;
    timezone?: string;
}

export function ProfitCalendar({
    data,
    equityCurve,
    accountId,
    currency = "USD",
    timezone,
}: ProfitCalendarProps) {
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDay, setSelectedDay] = useState<{
        date: string;
        trades: DayTradeItem[];
        stats?: DayTradeStats;
        startBalance?: number;
        endBalance?: number;
    } | null>(null);
    const [isCapturing, setIsCapturing] = useState(false);
    const [loadingDay, setLoadingDay] = useState<string | null>(null);
    const calendarRef = useRef<HTMLDivElement>(null);

    const handleDayClick = async (dateKey: string, hasTrades: boolean) => {
        if (!hasTrades || loadingDay) return;

        try {
            setLoadingDay(dateKey);
            const res = await getDayDetails(dateKey, accountId, timezone);

            if (res && res.trades) {
                let startBalance = 0;
                let endBalance = 0;

                if (equityCurve && equityCurve.length > 0) {
                    const dayIdx = equityCurve.findIndex(
                        (e) => e.date === dateKey
                    );
                    if (dayIdx >= 0) {
                        endBalance = equityCurve[dayIdx].balance;
                        startBalance = endBalance - equityCurve[dayIdx].pnl;
                    }
                }

                setSelectedDay({
                    date: dateKey,
                    trades: res.trades,
                    stats: res.stats,
                    startBalance,
                    endBalance,
                });
            }
        } catch (err: unknown) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Failed to load details for this day."
            );
        } finally {
            setLoadingDay(null);
        }
    };

    // Get all days in current month
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

    // Get starting day offset (0 = Sunday, 1 = Monday, etc.)
    const startDayOffset = getDay(monthStart);

    // Build weeks array (7 days per week) using useMemo for performance
    const weeks = useMemo(() => {
        const result: Array<Array<Date | null>> = [];
        let currentWeek: Array<Date | null> = Array(startDayOffset).fill(null);

        days.forEach((day) => {
            currentWeek.push(day);
            if (currentWeek.length === 7) {
                result.push(currentWeek);
                currentWeek = [];
            }
        });
        if (currentWeek.length > 0) {
            while (currentWeek.length < 7) {
                currentWeek.push(null);
            }
            result.push(currentWeek);
        }
        return result;
    }, [days, startDayOffset]);

    const handleScreenshot = async () => {
        if (!calendarRef.current) return;

        try {
            setIsCapturing(true);
            // Use html-to-image to fix CSS rendering issues (lab colors, border bugs)
            const htmlToImage = await import("html-to-image");
            const dataUrl = await htmlToImage.toPng(calendarRef.current, {
                quality: 1,
                pixelRatio: 3, // Ultra High resolution (3x)
                backgroundColor: document.documentElement.classList.contains(
                    "dark"
                )
                    ? "#1E2028"
                    : "#ffffff",
                style: {
                    margin: "0",
                },
            });

            // Create download link
            const link = document.createElement("a");
            link.href = dataUrl;
            link.download = `Profit-Calendar-${format(currentMonth, "MMMM-yyyy")}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            toast.success("Screenshot saved successfully!");
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Failed to capture screenshot"
            );
        } finally {
            setIsCapturing(false);
        }
    };

    // Create data map and calculate monthly PnL using useMemo
    const { dataMap, monthlyPnL } = useMemo(() => {
        const map = new Map(data.map((d) => [d.date, d]));

        let pnl = 0;
        days.forEach((day) => {
            const dateKey = format(day, "yyyy-MM-dd");
            const dayData = map.get(dateKey);
            if (dayData && dayData.tradeCount > 0) {
                pnl += dayData.pnl;
            }
        });

        return { dataMap: map, monthlyPnL: pnl };
    }, [data, days]);

    const getColorClass = (pnl: number) => {
        if (pnl > 0) {
            return "bg-emerald-50/80 dark:bg-primary/10 text-emerald-600 dark:text-primary border border-emerald-400 dark:border-primary/60";
        } else if (pnl < 0) {
            return "bg-red-50/80 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-400 dark:border-red-500/60";
        }
        return "bg-gray-50 dark:bg-white/5 text-gray-500";
    };

    return (
        <div
            ref={calendarRef}
            className="bg-white dark:bg-[#1E2028] p-2.5 sm:p-6 rounded-xl border border-dashboard shadow-sm hover:shadow-md transition-shadow duration-200 group"
        >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-6">
                <div className="flex items-center justify-between gap-2 sm:contents">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-primary/10 rounded-lg text-primary">
                            <CalendarDays size={18} />
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-700 dark:text-white text-sm">
                                Profit Calendar
                            </h3>
                            <p className="hidden sm:block text-xs text-gray-500">
                                Daily P&L overview
                            </p>
                        </div>
                    </div>
                    <p className="text-sm sm:text-lg font-bold text-gray-700 dark:text-gray-200">
                        Monthly P/L:{" "}
                        <span
                            className={
                                monthlyPnL >= 0 ? "text-primary" : "text-red-500"
                            }
                        >
                            {formatDashboardCurrency(monthlyPnL, currency)}
                        </span>
                    </p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3">
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() =>
                            setCurrentMonth(subMonths(currentMonth, 1))
                        }
                        className="rounded-lg border-0"
                        aria-label="Previous month"
                    >
                        <ChevronLeft size={18} />
                    </Button>
                    <span className="text-sm sm:text-[15px] font-medium text-gray-700 dark:text-gray-300 min-w-[120px] text-center">
                        {format(currentMonth, "MMMM yyyy")}
                    </span>
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={() =>
                            setCurrentMonth(addMonths(currentMonth, 1))
                        }
                        className="rounded-lg border-0"
                        aria-label="Next month"
                    >
                        <ChevronRight size={18} />
                    </Button>

                    <div className="hidden md:flex items-center gap-3">
                        <div className="w-[1px] h-4 bg-gray-200 dark:bg-white/10 mx-1"></div>

                        <Button
                            variant="outline"
                            size="icon"
                            onClick={handleScreenshot}
                            disabled={isCapturing}
                            className={`rounded-lg ${isCapturing ? "opacity-50" : ""}`}
                            title="Screenshot Report"
                            aria-label="Download screenshot"
                        >
                            {isCapturing ? (
                                <Loader2
                                    size={16}
                                    className="animate-spin text-gray-500"
                                />
                            ) : (
                                <Camera size={16} className="text-gray-600" />
                            )}
                        </Button>
                    </div>
                </div>
            </div>
            <div className="w-full overflow-x-auto pb-2 sm:pb-4 scrollbar-thin scrollbar-thumb-gray-200 dark:scrollbar-thumb-gray-800">
                <div className="min-w-0 md:min-w-[768px]">
                    {/* Day headers */}
                    <div className="grid grid-cols-7 md:grid-cols-8 gap-1 sm:gap-2 mb-2">
                        {[
                            "Sun",
                            "Mon",
                            "Tue",
                            "Wed",
                            "Thu",
                            "Fri",
                            "Sat",
                            "Weekly",
                        ].map((day) => (
                            <div
                                key={day}
                                className={`text-center text-[10px] font-bold text-gray-500 uppercase tracking-wider ${
                                    day === "Weekly"
                                        ? "hidden md:flex items-center justify-center"
                                        : ""
                                }`}
                            >
                                {day}
                            </div>
                        ))}
                    </div>

                    {/* Calendar grid */}
                    <div className="grid grid-cols-7 md:grid-cols-8 gap-1 sm:gap-2">
                        {weeks.map((week, weekIndex) => {
                            let weeklyPnL = 0;
                            let weeklyTradeDays = 0;

                            week.forEach((day) => {
                                if (day) {
                                    const dateKey = format(day, "yyyy-MM-dd");
                                    const dayData = dataMap.get(dateKey);
                                    if (dayData && dayData.tradeCount > 0) {
                                        weeklyPnL += dayData.pnl;
                                        weeklyTradeDays += 1;
                                    }
                                }
                            });

                            return (
                                <React.Fragment key={`week-${weekIndex}`}>
                                    {week.map((day, dayIndex) => {
                                        if (!day) {
                                            return (
                                                <div
                                                    key={`empty-${weekIndex}-${dayIndex}`}
                                                    className="min-h-[48px] sm:min-h-[80px]"
                                                />
                                            );
                                        }

                                        const dateKey = format(
                                            day,
                                            "yyyy-MM-dd"
                                        );
                                        const dayData = dataMap.get(dateKey);
                                        const hasTrades =
                                            dayData && dayData.tradeCount > 0;
                                        const pnl = dayData?.pnl || 0;
                                        const growth = dayData?.growth || 0;

                                        const absPnl = Math.abs(pnl);
                                        const formattedPnL = absPnl.toLocaleString(
                                            "en-US",
                                            {
                                                minimumFractionDigits: 2,
                                                maximumFractionDigits: 2,
                                            }
                                        );
                                        const compactPnL =
                                            absPnl >= 1000
                                                ? `${pnl < 0 ? "-" : ""}$${(absPnl / 1000).toFixed(1)}k`
                                                : `${Math.round(pnl) < 0 ? "-" : ""}$${Math.round(absPnl)}`;

                                        return (
                                            <div
                                                key={dateKey}
                                                onClick={() =>
                                                    handleDayClick(
                                                        dateKey,
                                                        hasTrades || false
                                                    )
                                                }
                                                className={`
 min-h-[48px] sm:min-h-[80px] px-0.5 py-1 sm:p-2 min-w-0 rounded-lg flex flex-col items-center justify-center
 transition-all relative border overflow-hidden
 ${hasTrades ? `${getColorClass(pnl)} cursor-pointer hover:brightness-95 dark:hover:brightness-110` : "bg-gray-50 dark:bg-white/5 text-gray-500 border-transparent cursor-default"}
 `}
                                                title={
                                                    hasTrades
                                                        ? `${formatDashboardCurrency(pnl, currency)} (${dayData?.tradeCount} trades)`
                                                        : "No trades"
                                                }
                                            >
                                                <span
                                                    className={`text-[9px] sm:text-[10px] font-bold absolute top-1 left-1.5 sm:top-1.5 sm:left-2 ${hasTrades ? "text-gray-700 dark:text-gray-100" : "text-gray-700 dark:text-gray-500"}`}
                                                >
                                                    {format(day, "d")}
                                                </span>

                                                {hasTrades ? (
                                                    <div className="flex flex-col items-center mt-3 sm:mt-2.5 w-full min-w-0">
                                                        {loadingDay ===
                                                        dateKey ? (
                                                            <Loader2
                                                                size={14}
                                                                className="animate-spin text-gray-500 mt-0.5"
                                                            />
                                                        ) : (
                                                            <>
                                                                <span className="text-[10px] sm:text-base tracking-tighter whitespace-nowrap font-bold leading-none sm:mb-0.5 truncate max-w-full">
                                                                    <span className="sm:hidden tabular-nums">
                                                                        {
                                                                            compactPnL
                                                                        }
                                                                    </span>
                                                                    <span className="hidden sm:inline tabular-nums">
                                                                        {pnl >=
                                                                        0
                                                                            ? ""
                                                                            : "-"}
                                                                        {
                                                                            formattedPnL
                                                                        }
                                                                    </span>
                                                                </span>
                                                                <span className="hidden md:block text-sm opacity-80 font-medium">
                                                                    {growth > 0
                                                                        ? "+"
                                                                        : ""}
                                                                    {growth.toFixed(
                                                                        2
                                                                    )}
                                                                    %
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                ) : null}
                                            </div>
                                        );
                                    })}

                                    {/* Weekly Summary Cell */}
                                    <div className="hidden md:flex min-h-[80px] p-2 rounded-lg flex-col items-center justify-center bg-white dark:bg-[#1E2028] border border-dashboard relative shadow-sm hover:shadow-md transition-all">
                                        <span
                                            className={`text-[10px] font-bold absolute top-1.5 left-2 ${weeklyPnL >= 0 ? "text-primary" : "text-red-500"}`}
                                        >
                                            W{weekIndex + 1}
                                        </span>
                                        <div className="flex flex-col items-center mt-2.5 w-full">
                                            <span
                                                className={`w-full text-center px-0.5 text-base sm:text-lg tracking-tighter whitespace-nowrap font-bold leading-none mb-0.5 ${weeklyPnL >= 0 ? "text-primary" : "text-red-500"}`}
                                                title={formatDashboardCurrency(weeklyPnL, currency)}
                                            >
                                                {weeklyPnL >= 0 ? "" : "-"}
                                                {Math.abs(
                                                    weeklyPnL
                                                ).toLocaleString(undefined, {
                                                    minimumFractionDigits: 2,
                                                    maximumFractionDigits: 2,
                                                })}
                                            </span>
                                            <span className="text-sm opacity-80 font-medium text-gray-700 dark:text-gray-300 w-full text-center">
                                                {weeklyTradeDays} days
                                            </span>
                                        </div>
                                    </div>
                                </React.Fragment>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center gap-6 mt-6 pt-4 border-t border-dashboard">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-primary" />
                    <span className="text-xs text-gray-600 dark:text-gray-300">
                        Profit
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500" />
                    <span className="text-xs text-gray-600 dark:text-gray-300">
                        Loss
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-gray-200 dark:bg-white/10" />
                    <span className="text-xs text-gray-600 dark:text-gray-300">
                        No trades
                    </span>
                </div>
            </div>

            {/* Detail Modal */}
            <AnimatePresence>
                {selectedDay && (
                    <DayTradeList
                        date={selectedDay.date}
                        trades={selectedDay.trades}
                        stats={selectedDay.stats}
                        startBalance={selectedDay.startBalance}
                        endBalance={selectedDay.endBalance}
                        accountId={accountId}
                        currency={currency}
                        onClose={() => setSelectedDay(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
