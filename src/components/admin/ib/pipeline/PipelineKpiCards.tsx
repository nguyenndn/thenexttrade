"use client";

import { CheckCircle2, Clock, Users, XCircle, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export interface PipelineStats {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    cancelled?: number;
}

interface PipelineKpiCardsProps {
    stats: PipelineStats;
    activeStatus?: string;
    onSelectStatus: (status: string) => void;
}

interface StatCardConfig {
    key: "ALL" | "PENDING" | "APPROVED" | "REJECTED";
    title: string;
    value: number;
    icon: LucideIcon;
    iconTone: string;
    activeRing: string;
}

export function PipelineKpiCards({
    stats,
    activeStatus,
    onSelectStatus,
}: PipelineKpiCardsProps) {
    const normalizedStatus = activeStatus || "ALL";

    const cards: StatCardConfig[] = [
        {
            key: "ALL",
            title: "Total Requests",
            value: stats.total,
            icon: Users,
            iconTone:
                "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200",
            activeRing:
                "border-slate-400 ring-2 ring-slate-400/30 dark:border-white/30 dark:ring-white/20",
        },
        {
            key: "PENDING",
            title: "Pending",
            value: stats.pending,
            icon: Clock,
            iconTone:
                "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
            activeRing:
                "border-amber-400 ring-2 ring-amber-500/25 dark:border-amber-500/50 dark:ring-amber-500/20",
        },
        {
            key: "APPROVED",
            title: "Approved",
            value: stats.approved,
            icon: CheckCircle2,
            iconTone:
                "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
            activeRing:
                "border-emerald-400 ring-2 ring-emerald-500/25 dark:border-emerald-500/50 dark:ring-emerald-500/20",
        },
        {
            key: "REJECTED",
            title: "Rejected",
            value: stats.rejected,
            icon: XCircle,
            iconTone:
                "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
            activeRing:
                "border-rose-400 ring-2 ring-rose-500/25 dark:border-rose-500/50 dark:ring-rose-500/20",
        },
    ];

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card) => {
                const Icon = card.icon;
                const isActive = normalizedStatus === card.key;
                const nextStatus =
                    card.key === "ALL" ? "ALL" : isActive ? "ALL" : card.key;

                return (
                    <Button
                        key={card.key}
                        type="button"
                        variant="outline"
                        aria-pressed={isActive}
                        onClick={() => onSelectStatus(nextStatus)}
                        className={cn(
                            "w-full h-auto p-4 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] shadow-sm hover:shadow-md hover:bg-white dark:hover:bg-[#1E2028] justify-start text-left font-normal transition-all active:scale-[0.99]",
                            isActive && card.activeRing
                        )}
                    >
                        <div className="flex items-center gap-3 w-full">
                            <div
                                className={cn(
                                    "w-9 h-9 shrink-0 rounded-lg flex items-center justify-center",
                                    card.iconTone
                                )}
                            >
                                <Icon size={16} aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xl font-black text-gray-800 dark:text-white tabular-nums leading-none">
                                    {card.value.toLocaleString("en-US")}
                                </p>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium mt-1 uppercase tracking-wider">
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
