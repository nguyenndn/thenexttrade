"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { LeaderboardSortBy, PeriodFilter } from "../actions";
import { LeaderboardMethodologyModal } from "./LeaderboardMethodologyModal";

interface LeaderboardFilterProps {
    isTradingMode?: boolean;
    currentSortBy: LeaderboardSortBy;
    currentPeriod?: PeriodFilter;
    showPeriodFilter?: boolean;
    sprintScope?: "current" | "past";
    hasCurrentSprint?: boolean;
    hasPastSprint?: boolean;
}

const PERIODS: { value: PeriodFilter; label: string }[] = [
    { value: "7D", label: "7D" },
    { value: "30D", label: "30D" },
    { value: "90D", label: "90D" },
    { value: "ALL", label: "All" },
];

const SORT_OPTIONS: { value: LeaderboardSortBy; label: string; shortLabel: string }[] = [
    { value: "return", label: "Return (%)", shortLabel: "ROI %" },
    { value: "currency", label: "Net P&L ($)", shortLabel: "Net $" },
    { value: "percentage", label: "Win Rate (%)", shortLabel: "Win %" },
];

const GROUP_CLS = "flex items-center h-10 bg-white dark:bg-[#1E2028] p-1 rounded-lg border border-dashboard dark:border-white/[0.08] shadow-sm shrink-0 select-none gap-0.5";
const BTN_IDLE = "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5";

export function LeaderboardFilter({
    isTradingMode = true,
    currentSortBy,
    currentPeriod = "30D",
    showPeriodFilter = true,
    sprintScope,
    hasCurrentSprint = false,
    hasPastSprint = false,
}: LeaderboardFilterProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isMethodologyOpen, setIsMethodologyOpen] = useState(false);

    const handleParamChange = (key: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (key === "sortBy") params.delete("sort");
        params.set(key, value);
        router.push(`${pathname}?${params.toString()}`);
    };

    const showSprintToggle = Boolean(
        isTradingMode && ((hasCurrentSprint && hasPastSprint) || (hasPastSprint && sprintScope !== undefined))
    );

    return (
        <>
            <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full xl:w-auto overflow-x-auto scrollbar-hide">
                {showSprintToggle && (
                    <div className={GROUP_CLS}>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={!hasCurrentSprint}
                            onClick={() => handleParamChange("view", "current")}
                            className={cn("h-full rounded-sm px-2 sm:px-2.5 text-xs font-bold transition-all whitespace-nowrap", sprintScope === "current" ? "bg-gold text-white shadow-sm hover:bg-gold" : BTN_IDLE)}
                        >
                            Active
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleParamChange("view", "past")}
                            className={cn("h-full rounded-sm px-2 sm:px-2.5 text-xs font-bold transition-all whitespace-nowrap", sprintScope === "past" ? "bg-gold text-white shadow-sm hover:bg-gold" : BTN_IDLE)}
                        >
                            Ended
                        </Button>
                    </div>
                )}

                {isTradingMode && showPeriodFilter && (
                    <div className={GROUP_CLS}>
                        {PERIODS.map((p) => (
                            <Button
                                key={p.value}
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleParamChange("period", p.value)}
                                className={cn("h-full rounded-sm px-2 sm:px-2.5 text-xs font-bold transition-all whitespace-nowrap", currentPeriod === p.value ? "bg-gold text-white shadow-sm hover:bg-gold" : BTN_IDLE)}
                            >
                                {p.label}
                            </Button>
                        ))}
                    </div>
                )}

                {isTradingMode && (
                    <div className={GROUP_CLS}>
                        {SORT_OPTIONS.map((opt) => (
                            <Button
                                key={opt.value}
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleParamChange("sortBy", opt.value)}
                                className={cn("h-full rounded-sm px-2 sm:px-2.5 text-xs font-bold transition-all whitespace-nowrap", currentSortBy === opt.value ? "bg-gold text-white shadow-sm hover:bg-gold" : BTN_IDLE)}
                            >
                                <span className="2xl:hidden">{opt.shortLabel}</span>
                                <span className="hidden 2xl:inline">{opt.label}</span>
                            </Button>
                        ))}
                    </div>
                )}

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsMethodologyOpen(true)}
                    className="h-10 px-2.5 sm:px-3 rounded-lg bg-white dark:bg-[#1E2028] border border-dashboard dark:border-white/[0.08] shadow-sm hover:bg-amber-50 dark:hover:bg-amber-500/10 text-gray-600 dark:text-gray-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors flex items-center gap-1.5 text-xs font-semibold shrink-0"
                    title="Methodology & Rules"
                    aria-label="Methodology & Rules"
                >
                    <HelpCircle size={15} className="shrink-0" />
                    <span className="hidden sm:inline">Rules</span>
                </Button>
            </div>

            <LeaderboardMethodologyModal isOpen={isMethodologyOpen} onClose={() => setIsMethodologyOpen(false)} />
        </>
    );
}
