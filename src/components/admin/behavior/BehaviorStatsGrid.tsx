"use client";

import { AlertCircle, CheckCircle2, Clock, Flame, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface BehaviorMetricsSummary {
    needsAttentionCount: number;
    valueTradersCount: number;
    lossStreakCount: number;
    steadyTradersCount: number;
    registeredNeverTradedCount: number;
}

type BehaviorTabKey = "needs-attention" | "value";

interface BehaviorStatsGridProps {
    summary?: BehaviorMetricsSummary | null;
    activeTab: BehaviorTabKey;
    activeGroup: string;
    onSelectFilter: (next: { tab: BehaviorTabKey; group: string }) => void;
}

interface StatCardConfig {
    key: string;
    title: string;
    value: number;
    icon: LucideIcon;
    isActive: boolean;
    iconBoxClass: string;
    activeCardClass: string;
    onClick: () => void;
}

export function BehaviorStatsGrid({
    summary,
    activeTab,
    activeGroup,
    onSelectFilter,
}: BehaviorStatsGridProps) {
    const cards: StatCardConfig[] = [
        {
            key: "needs-attention",
            title: "Needs Attention",
            value: summary?.needsAttentionCount ?? 0,
            icon: AlertCircle,
            isActive: activeTab === "needs-attention" && activeGroup === "ALL",
            iconBoxClass:
                "bg-amber-50/70 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
            activeCardClass:
                "border-amber-500/60 ring-2 ring-amber-500/20 bg-amber-50/30 dark:bg-amber-500/[0.06]",
            onClick: () =>
                onSelectFilter({ tab: "needs-attention", group: "ALL" }),
        },
        {
            key: "steady-active",
            title: "Steady Active",
            value: summary?.steadyTradersCount ?? 0,
            icon: CheckCircle2,
            isActive: activeGroup === "TRADING_WELL",
            iconBoxClass:
                "bg-emerald-50/70 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
            activeCardClass:
                "border-emerald-500/60 ring-2 ring-emerald-500/20 bg-emerald-50/30 dark:bg-emerald-500/[0.06]",
            onClick: () =>
                onSelectFilter({
                    tab: "value",
                    group:
                        activeGroup === "TRADING_WELL" ? "ALL" : "TRADING_WELL",
                }),
        },
        {
            key: "loss-streaks",
            title: "Loss Streaks",
            value: summary?.lossStreakCount ?? 0,
            icon: Flame,
            isActive: activeGroup === "LOSING_STREAK",
            iconBoxClass:
                "bg-rose-50/70 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
            activeCardClass:
                "border-rose-500/60 ring-2 ring-rose-500/20 bg-rose-50/30 dark:bg-rose-500/[0.06]",
            onClick: () =>
                onSelectFilter({
                    tab: "needs-attention",
                    group:
                        activeGroup === "LOSING_STREAK"
                            ? "ALL"
                            : "LOSING_STREAK",
                }),
        },
        {
            key: "never-synced",
            title: "Never Synced",
            value: summary?.registeredNeverTradedCount ?? 0,
            icon: Clock,
            isActive: activeGroup === "REGISTERED_NEVER_TRADED",
            iconBoxClass:
                "bg-blue-50/70 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
            activeCardClass:
                "border-blue-500/60 ring-2 ring-blue-500/20 bg-blue-50/30 dark:bg-blue-500/[0.06]",
            onClick: () =>
                onSelectFilter({
                    tab: "needs-attention",
                    group:
                        activeGroup === "REGISTERED_NEVER_TRADED"
                            ? "ALL"
                            : "REGISTERED_NEVER_TRADED",
                }),
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card) => {
                const Icon = card.icon;
                return (
                    <Button
                        key={card.key}
                        type="button"
                        variant="outline"
                        onClick={card.onClick}
                        aria-pressed={card.isActive}
                        className={cn(
                            "w-full h-auto justify-start text-left rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-4 shadow-sm hover:shadow-md transition-shadow active:scale-100 font-normal",
                            card.isActive && card.activeCardClass
                        )}
                    >
                        <div className="flex items-center gap-3 w-full">
                            <div
                                className={cn(
                                    "w-9 h-9 shrink-0 rounded-lg flex items-center justify-center",
                                    card.iconBoxClass
                                )}
                            >
                                <Icon size={16} aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xl font-black text-gray-800 dark:text-white tabular-nums leading-none">
                                    {card.value.toLocaleString()}
                                </p>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold mt-1.5 uppercase tracking-wider truncate">
                                    {card.title}
                                </p>
                            </div>
                        </div>
                    </Button>
                );
            })}
        </div>
    );
}
