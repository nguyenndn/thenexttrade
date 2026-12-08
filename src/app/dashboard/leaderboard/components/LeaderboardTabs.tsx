"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { Trophy, Flame, BarChart3, User } from "lucide-react";
import type { LeaderboardType } from "../actions";

const TABS: {
    type: LeaderboardType;
    label: string;
    icon: React.ElementType;
}[] = [
    { type: "sprint", label: "Trading Sprints", icon: Trophy },
    { type: "trading", label: "All Performance", icon: BarChart3 },
    { type: "streak", label: "Discipline Streak", icon: Flame },
    { type: "mystats", label: "My Telemetry", icon: User },
];

interface LeaderboardTabsProps {
    activeType: LeaderboardType;
    equalWidth?: boolean;
    hasActiveCompetition?: boolean;
    hasEndedCompetition?: boolean;
}

export function LeaderboardTabs({
    activeType,
    equalWidth = true,
    hasActiveCompetition = false,
    hasEndedCompetition = false,
}: LeaderboardTabsProps) {
    const searchParams = useSearchParams();

    const visibleTabs = TABS.filter((tab) =>
        tab.type === "sprint" ? hasActiveCompetition || hasEndedCompetition : true
    );

    return (
        <div
            className={cn(
                "bg-white dark:bg-[#1E2028] p-1 gap-1 rounded-lg border border-dashboard dark:border-white/[0.08] shadow-sm h-10 items-center max-w-full overflow-x-auto scrollbar-hide",
                equalWidth ? "w-full flex lg:w-auto lg:inline-flex" : "w-auto inline-flex"
            )}
        >
            {visibleTabs.map((tab) => {
                const isActive = activeType === tab.type;
                const Icon = tab.icon;
                const tabParams = new URLSearchParams(searchParams.toString());
                tabParams.set("type", tab.type);
                if (tab.type !== "sprint") tabParams.delete("view");

                const sprintBadge: "LIVE" | "FINAL" | null =
                    tab.type === "sprint"
                        ? hasActiveCompetition ? "LIVE" : hasEndedCompetition ? "FINAL" : null
                        : null;

                return (
                    <Link
                        key={tab.type}
                        href={`/dashboard/leaderboard?${tabParams.toString()}`}
                        className={cn(
                            "h-full shrink-0 rounded-md px-2 sm:px-3 text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 sm:gap-2 border whitespace-nowrap",
                            equalWidth && "flex-1 text-center lg:flex-none",
                            isActive
                                ? "bg-gold/10 border-gold/25 text-amber-600 dark:text-gold font-bold shadow-xs"
                                : "text-gray-500 dark:text-gray-400 border-transparent hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-white/5"
                        )}
                    >
                        <Icon size={15} className="hidden sm:block shrink-0" />
                        <span>
                            {tab.type === "sprint" ? (
                                <><span className="hidden sm:inline">Trading </span>Sprints</>
                            ) : tab.type === "trading" ? (
                                <><span className="hidden sm:inline">All </span>Performance</>
                            ) : tab.type === "streak" ? (
                                <><span className="hidden sm:inline">Discipline </span>Streak</>
                            ) : tab.type === "mystats" ? (
                                <>My <span className="hidden sm:inline">Telemetry</span><span className="sm:hidden">Stats</span></>
                            ) : (
                                tab.label
                            )}
                        </span>
                        {sprintBadge === "LIVE" && (
                            <>
                                <span className="sm:hidden relative flex h-2 w-2 shrink-0" aria-label="LIVE">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                </span>
                                <span className="hidden sm:inline-flex text-[9px] font-extrabold px-1.5 py-0.5 rounded-sm bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                    LIVE
                                </span>
                            </>
                        )}
                        {sprintBadge === "FINAL" && (
                            <span className="hidden sm:inline-flex text-[9px] font-extrabold px-1.5 py-0.5 rounded-sm bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 border border-dashboard">
                                FINAL
                            </span>
                        )}
                    </Link>
                );
            })}
        </div>
    );
}
