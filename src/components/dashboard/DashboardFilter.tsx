"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { AccountSelector } from "./AccountSelector";
import { startOfMonth, format, endOfDay, startOfDay } from "date-fns";
import { Button } from "@/components/ui/Button";
import { Filter, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSampleMode } from "@/components/providers/SampleModeProvider";
import { SAMPLE_DATE_RANGE } from "@/lib/sample-data/mock-sample-data";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/Input";

interface DashboardFilterProps {
    currentAccountId?: string;
    className?: string;
    hideDateFilter?: boolean;
    equalWidth?: boolean;
    defaultToAllTime?: boolean;
}

export function DashboardFilter({
    currentAccountId,
    className,
    hideDateFilter,
    equalWidth,
    defaultToAllTime,
}: DashboardFilterProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const hideAdvancedFilters =
        pathname === "/dashboard/analytics" ||
        pathname === "/dashboard/intelligence";
    const { isSampleMode } = useSampleMode();
    const prevSampleModeRef = useRef<boolean>(isSampleMode);
    const [isOpen, setIsOpen] = useState(false);

    // Parse dates from URL
    const startStr = searchParams.get("from");
    const endStr = searchParams.get("to");
    const isAllTime = searchParams.get("range") === "all";

    // Default to "Start of Month" to "Today" as requested
    const defaultStart = startOfMonth(new Date());
    const defaultEnd = endOfDay(new Date());

    const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>(() => {
        if (isAllTime || (defaultToAllTime && !startStr && !endStr)) {
            return {
                start: new Date(2020, 0, 1),
                end: endOfDay(new Date()),
            };
        }
        return {
            start: startStr ? new Date(startStr) : defaultStart,
            end: endStr ? new Date(endStr) : defaultEnd,
        };
    });

    // Local states for Advanced Filters
    const [direction, setDirection] = useState(
        searchParams.get("direction") || ""
    );
    const [source, setSource] = useState(searchParams.get("source") || "");
    const [comment, setComment] = useState(searchParams.get("comment") || "");
    const [magicNumber, setMagicNumber] = useState(
        searchParams.get("magicNumber") || ""
    );
    const [symbol, setSymbol] = useState(searchParams.get("symbol") || "");
    const [result, setResult] = useState(searchParams.get("result") || "");

    // Sync state with URL params and purge legacy date range cache
    useEffect(() => {
        localStorage.removeItem("tnt_date_range");
        document.cookie = "tnt_date_from=; path=/; max-age=0; SameSite=Lax";
        document.cookie = "tnt_date_to=; path=/; max-age=0; SameSite=Lax";

        if (isAllTime) {
            setDateRange({
                start: new Date(2020, 0, 1),
                end: endOfDay(new Date()),
            });
            return;
        }

        if (startStr && endStr) {
            const parsedStart = new Date(startStr);
            const parsedEnd = new Date(endStr);
            if (!isNaN(parsedStart.getTime()) && !isNaN(parsedEnd.getTime())) {
                setDateRange({
                    start: parsedStart,
                    end: parsedEnd,
                });
            }
        }
    }, [startStr, endStr, isAllTime]);

    const urlDirection = searchParams.get("direction") || "";
    const urlSource = searchParams.get("source") || "";
    const urlComment = searchParams.get("comment") || "";
    const urlMagicNumber = searchParams.get("magicNumber") || "";
    const urlSymbol = searchParams.get("symbol") || "";
    const urlResult = searchParams.get("result") || "";

    // Sync local advanced filter states with URL params
    useEffect(() => {
        setDirection(urlDirection);
        setSource(urlSource);
        setComment(urlComment);
        setMagicNumber(urlMagicNumber);
        setSymbol(urlSymbol);
        setResult(urlResult);
    }, [
        urlDirection,
        urlSource,
        urlComment,
        urlMagicNumber,
        urlSymbol,
        urlResult,
    ]);

    const hasInitialized = useRef(false);

    // Default to Start of Month -> Today (or SAMPLE_DATE_RANGE in sample mode) on mount if URL is empty
    useEffect(() => {
        if (hideDateFilter || defaultToAllTime) return;
        if (hasInitialized.current) return;

        const start = searchParams.get("from");
        const end = searchParams.get("to");
        const rangeParam = searchParams.get("range");

        if (rangeParam === "all") {
            hasInitialized.current = true;
            if (
                !searchParams.has("accountId") &&
                currentAccountId &&
                currentAccountId !== "all"
            ) {
                const liveQuery =
                    typeof window !== "undefined"
                        ? window.location.search
                        : searchParams.toString();
                const params = new URLSearchParams(liveQuery);
                params.set("accountId", currentAccountId);
                router.replace(`?${params.toString()}`);
            }
            return;
        }

        if (!start && !end) {
            hasInitialized.current = true;
            const liveQuery =
                typeof window !== "undefined"
                    ? window.location.search
                    : searchParams.toString();
            const params = new URLSearchParams(liveQuery);

            // Preserve resolved accountId in the same replace call so AccountSelector and DashboardFilter never race
            if (
                !params.has("accountId") &&
                currentAccountId &&
                currentAccountId !== "all"
            ) {
                params.set("accountId", currentAccountId);
            }

            if (isSampleMode) {
                params.set("from", SAMPLE_DATE_RANGE.from);
                params.set("to", SAMPLE_DATE_RANGE.to);
                setDateRange({
                    start: new Date(SAMPLE_DATE_RANGE.from),
                    end: endOfDay(new Date(SAMPLE_DATE_RANGE.to)),
                });
            } else {
                const monthStart = startOfMonth(new Date());
                const todayEnd = endOfDay(new Date());
                const fromFormatted = format(monthStart, "yyyy-MM-dd");
                const toFormatted = format(todayEnd, "yyyy-MM-dd");

                params.set("from", fromFormatted);
                params.set("to", toFormatted);
            }
            router.replace(`?${params.toString()}`);
        } else if (
            !searchParams.has("accountId") &&
            currentAccountId &&
            currentAccountId !== "all"
        ) {
            hasInitialized.current = true;
            const liveQuery =
                typeof window !== "undefined"
                    ? window.location.search
                    : searchParams.toString();
            const params = new URLSearchParams(liveQuery);
            params.set("accountId", currentAccountId);
            router.replace(`?${params.toString()}`);
        }
    }, [currentAccountId, isSampleMode, hideDateFilter, defaultToAllTime, searchParams, router]);

    // Handle Sample Mode toggle transitions (P2a)
    useEffect(() => {
        if (hideDateFilter || defaultToAllTime) return;
        if (prevSampleModeRef.current === isSampleMode) return;

        const liveQuery =
            typeof window !== "undefined"
                ? window.location.search
                : searchParams.toString();
        const params = new URLSearchParams(liveQuery);

        params.delete("range");
        if (isSampleMode) {
            // Toggled ON: Auto-switch date range to sample data range
            params.set("from", SAMPLE_DATE_RANGE.from);
            params.set("to", SAMPLE_DATE_RANGE.to);
            setDateRange({
                start: new Date(SAMPLE_DATE_RANGE.from),
                end: endOfDay(new Date(SAMPLE_DATE_RANGE.to)),
            });
        } else {
            // Toggled OFF: Revert date range to Today
            const todayStr = format(new Date(), "yyyy-MM-dd");
            params.set("from", todayStr);
            params.set("to", todayStr);
            setDateRange({
                start: startOfDay(new Date()),
                end: endOfDay(new Date()),
            });
        }

        prevSampleModeRef.current = isSampleMode;
        router.push(`?${params.toString()}`);
    }, [isSampleMode, hideDateFilter, defaultToAllTime, searchParams, router]);

    const handleDateChange = (range: { start: Date; end: Date }) => {
        const liveQuery =
            typeof window !== "undefined"
                ? window.location.search
                : searchParams.toString();
        const params = new URLSearchParams(liveQuery);

        if (
            range.start.getFullYear() <= 2020 ||
            (range.start.getFullYear() === 2025 &&
                range.start.getMonth() === 0 &&
                range.start.getDate() === 1)
        ) {
            params.delete("from");
            params.delete("to");
            params.set("range", "all");
        } else {
            const fromFormatted = format(range.start, "yyyy-MM-dd");
            const toFormatted = format(range.end, "yyyy-MM-dd");
            params.delete("range");
            params.set("from", fromFormatted);
            params.set("to", toFormatted);
        }

        if (params.has("page")) {
            params.set("page", "1");
        }

        setDateRange(range);
        router.push(`?${params.toString()}`);
    };

    const handleApplyFilters = () => {
        const liveQuery =
            typeof window !== "undefined"
                ? window.location.search
                : searchParams.toString();
        const params = new URLSearchParams(liveQuery);
        if (direction) params.set("direction", direction);
        else params.delete("direction");
        if (source) params.set("source", source);
        else params.delete("source");
        if (comment) params.set("comment", comment);
        else params.delete("comment");
        if (magicNumber) params.set("magicNumber", magicNumber);
        else params.delete("magicNumber");
        if (symbol) params.set("symbol", symbol);
        else params.delete("symbol");
        if (result) params.set("result", result);
        else params.delete("result");
        router.push(`?${params.toString()}`);
        setIsOpen(false);
    };

    const handleResetFilters = () => {
        const liveQuery =
            typeof window !== "undefined"
                ? window.location.search
                : searchParams.toString();
        const params = new URLSearchParams(liveQuery);
        params.delete("direction");
        params.delete("source");
        params.delete("comment");
        params.delete("magicNumber");
        params.delete("symbol");
        params.delete("result");
        router.push(`?${params.toString()}`);

        setDirection("");
        setSource("");
        setComment("");
        setMagicNumber("");
        setSymbol("");
        setResult("");
        setIsOpen(false);
    };

    const activeFilterCount = [
        searchParams.get("direction"),
        searchParams.get("source"),
        searchParams.get("comment"),
        searchParams.get("magicNumber"),
        searchParams.get("symbol"),
        searchParams.get("result"),
    ].filter(Boolean).length;

    const hasActiveFilters = activeFilterCount > 0;

    const handleOpenChange = (open: boolean) => {
        if (open) {
            setDirection(searchParams.get("direction") || "");
            setSource(searchParams.get("source") || "");
            setComment(searchParams.get("comment") || "");
            setMagicNumber(searchParams.get("magicNumber") || "");
            setSymbol(searchParams.get("symbol") || "");
            setResult(searchParams.get("result") || "");
        }
        setIsOpen(open);
    };

    return (
        <div
            className={cn(
                "flex flex-col md:flex-row md:flex-nowrap items-stretch md:items-center gap-1.5 md:gap-3 w-full md:w-auto",
                className
            )}
        >
            <div
                className={cn(
                    "flex items-center gap-1.5 sm:gap-2 w-full min-w-0",
                    equalWidth
                        ? "md:flex-1 xl:flex-initial xl:w-auto"
                        : "md:w-auto flex-1 md:flex-initial"
                )}
            >
                {!hideAdvancedFilters && (
                <Popover open={isOpen} onOpenChange={handleOpenChange}>
                    <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            size="icon"
                            className={cn(
                                "relative flex items-center justify-center w-10 h-10 border rounded-lg transition-all shadow-sm shrink-0 select-none",
                                hasActiveFilters
                                    ? "bg-amber-500 text-white border-amber-500 hover:bg-amber-600 shadow-amber-500/20"
                                    : "bg-white dark:bg-[#1E2028] border-gray-200 dark:border-[#382F1D] text-slate-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5"
                            )}
                            aria-label="Advanced Filters"
                            title={
                                hasActiveFilters
                                    ? `${activeFilterCount} active filters`
                                    : "Advanced Filters"
                            }
                        >
                            <Filter size={16} />
                            {hasActiveFilters && (
                                <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-mono font-bold text-amber-900 bg-amber-300 rounded-full border-2 border-white dark:border-[#1E2028] shadow-sm">
                                    {activeFilterCount}
                                </span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        align="start"
                        className="w-[calc(100vw-1.5rem)] sm:w-[340px] max-h-[min(75dvh,calc(100dvh-6rem))] overflow-y-auto border border-gray-200 dark:border-[#382F1D] bg-white dark:bg-[#1C1E24] shadow-2xl rounded-xl p-4"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-100 dark:border-gray-800/60">
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-gray-900 dark:text-white tracking-tight">
                                    Advanced Filters
                                </h3>
                                {hasActiveFilters && (
                                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 rounded-full">
                                        {activeFilterCount} active
                                    </span>
                                )}
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => setIsOpen(false)}
                                aria-label="Close filters"
                                className="w-6 h-6 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                            >
                                <X size={15} />
                            </Button>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleApplyFilters();
                            }}
                        >
                            <div className="space-y-3.5">
                                {/* Direction Filter */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                        Direction
                                    </label>
                                    <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-lg">
                                        {["", "BUY", "SELL"].map((val) => (
                                            <Button
                                                key={val}
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                    setDirection(val)
                                                }
                                                className={cn(
                                                    "py-1.5 h-auto text-xs font-bold rounded-lg transition-all select-none",
                                                    direction === val
                                                        ? "bg-white dark:bg-[#1E2028] text-amber-500 shadow-sm hover:bg-white dark:hover:bg-[#1E2028]"
                                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                                )}
                                            >
                                                {val || "ALL"}
                                            </Button>
                                        ))}
                                    </div>
                                </div>

                                {/* Trade Outcome Filter */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                        Trade Outcome
                                    </label>
                                    <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-lg">
                                        {[
                                            { label: "ALL", value: "" },
                                            { label: "WIN", value: "WIN" },
                                            { label: "LOSS", value: "LOSS" },
                                            {
                                                label: "BE",
                                                value: "BREAK_EVEN",
                                            },
                                        ].map((item) => (
                                            <Button
                                                key={item.value}
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                    setResult(item.value)
                                                }
                                                className={cn(
                                                    "py-1.5 h-auto text-xs font-bold rounded-lg transition-all select-none",
                                                    result === item.value
                                                        ? "bg-white dark:bg-[#1E2028] text-amber-500 shadow-sm hover:bg-white dark:hover:bg-[#1E2028]"
                                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                                )}
                                            >
                                                {item.label}
                                            </Button>
                                        ))}
                                    </div>
                                </div>

                                {/* Trade Source Filter */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                        Trade Source
                                    </label>
                                    <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-lg">
                                        {["", "MANUAL", "AUTO"].map((val) => (
                                            <Button
                                                key={val}
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setSource(val)}
                                                className={cn(
                                                    "py-1.5 h-auto text-xs font-bold rounded-lg transition-all select-none",
                                                    source === val
                                                        ? "bg-white dark:bg-[#1E2028] text-amber-500 shadow-sm hover:bg-white dark:hover:bg-[#1E2028]"
                                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                                )}
                                            >
                                                {val || "ALL"}
                                            </Button>
                                        ))}
                                    </div>
                                </div>

                                {/* Symbol Filter */}
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                        Symbol
                                    </label>
                                    <Input
                                        value={symbol}
                                        onChange={(e) =>
                                            setSymbol(
                                                e.target.value.toUpperCase()
                                            )
                                        }
                                        className="h-9 rounded-lg font-mono uppercase text-xs"
                                    />
                                </div>

                                {/* Magic Number & Trade Comment Filter */}
                                <div className="grid grid-cols-2 gap-2.5">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                            Magic Number
                                        </label>
                                        <Input
                                            type="text"
                                            inputMode="numeric"
                                            value={magicNumber}
                                            onChange={(e) => {
                                                const cleanVal =
                                                    e.target.value.replace(
                                                        /[^0-9]/g,
                                                        ""
                                                    );
                                                setMagicNumber(cleanVal);
                                            }}
                                            className="h-9 rounded-lg font-mono text-xs"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                            Trade Comment
                                        </label>
                                        <Input
                                            value={comment}
                                            onChange={(e) =>
                                                setComment(e.target.value)
                                            }
                                            className="h-9 rounded-lg text-xs"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-800/60">
                                <Button
                                    type="button"
                                    onClick={handleResetFilters}
                                    variant="outline"
                                    size="sm"
                                    className="flex-1 text-xs h-9 rounded-lg font-medium"
                                >
                                    Reset
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    className="flex-1 bg-amber-500 text-white hover:bg-amber-600 text-xs h-9 rounded-lg font-semibold shadow-sm active:scale-95 transition-all"
                                >
                                    Apply
                                </Button>
                            </div>
                        </form>
                    </PopoverContent>
                </Popover>
                )}

                <AccountSelector
                    currentAccountId={currentAccountId}
                    className={cn(
                        "flex-1 min-w-0",
                        equalWidth
                            ? "md:flex-1 xl:flex-initial xl:min-w-[150px] xl:max-w-[300px]"
                            : "md:flex-initial min-w-[150px]"
                    )}
                />
            </div>

            {/* Date Picker block */}
            {!hideDateFilter && (
                <div
                    className={cn(
                        "flex items-center gap-2 w-full min-w-0",
                        equalWidth
                            ? "md:flex-1 xl:flex-initial xl:w-auto"
                            : "md:w-auto flex-1 md:flex-initial"
                    )}
                >
                    <DateRangePicker
                        value={dateRange}
                        onChange={handleDateChange}
                        className={
                            equalWidth ? "w-full md:flex-1 xl:w-auto" : "w-full md:w-auto"
                        }
                        maxDate={isSampleMode ? undefined : new Date()}
                    />
                </div>
            )}
        </div>
    );
}
