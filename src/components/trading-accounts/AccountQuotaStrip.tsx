"use client";

import { ArrowUpRight, Crown, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export interface AccountQuotaStripProps {
    isPro: boolean;
    totalConnected: number;
    demoConnected: number;
    maxFreeAccounts?: number;
    maxDemoAccounts?: number;
    onOpenUpgrade: () => void;
}

const RING_RADIUS = 7.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function AccountQuotaStrip({
    isPro,
    totalConnected,
    demoConnected,
    maxFreeAccounts = 3,
    maxDemoAccounts = 3,
    onOpenUpgrade,
}: AccountQuotaStripProps) {
    const liveConnected = Math.max(0, totalConnected - demoConnected);
    const isFreeLimitReached = !isPro && totalConnected >= maxFreeAccounts;
    const isDemoLimitReached = demoConnected >= maxDemoAccounts;
    const clampedDemo = Math.min(Math.max(demoConnected, 0), maxDemoAccounts);
    const demoRatio = maxDemoAccounts > 0 ? clampedDemo / maxDemoAccounts : 0;
    const strokeDashoffset = RING_CIRCUMFERENCE * (1 - demoRatio);

    return (
        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto sm:ml-0">
            {isPro ? (
                <div
                    title={`Unlimited Live accounts (${totalConnected} total including ${demoConnected} Demo)`}
                    className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10 text-xs shadow-sm"
                >
                    <Crown
                        className="w-3.5 h-3.5 text-amber-500 shrink-0"
                        aria-hidden="true"
                    />
                    <span className="font-bold text-gray-900 dark:text-white tabular-nums">
                        {liveConnected} Live
                    </span>
                    <span className="text-gray-300 dark:text-white/20">·</span>
                    <span className="font-extrabold text-amber-600 dark:text-amber-400 uppercase tracking-wider text-[10px]">
                        Unlimited
                    </span>
                </div>
            ) : isFreeLimitReached ? (
                <div className="flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 dark:border-amber-500/30 dark:bg-amber-500/10 text-xs shadow-sm">
                    <Users
                        className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                        aria-hidden="true"
                    />
                    <span className="font-bold text-gray-900 dark:text-white tabular-nums">
                        {totalConnected}/{maxFreeAccounts} Accounts
                    </span>
                    <span className="hidden sm:inline text-amber-300 dark:text-amber-500/40">
                        ·
                    </span>
                    <span className="hidden sm:inline text-amber-700 dark:text-amber-300 font-bold text-[11px]">
                        Free Limit
                    </span>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onOpenUpgrade}
                        className="h-auto p-0 ml-1 inline-flex items-center gap-0.5 text-[11px] font-black text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 underline underline-offset-2 transition-colors cursor-pointer hover:bg-transparent"
                    >
                        Upgrade <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </Button>
                </div>
            ) : (
                <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-dashboard/80 bg-gray-50/80 dark:bg-white/[0.03] dark:border-white/10 text-xs shadow-sm">
                    <Users
                        className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500 shrink-0"
                        aria-hidden="true"
                    />
                    <span className="font-bold text-gray-900 dark:text-white tabular-nums">
                        {totalConnected}/{maxFreeAccounts} Accounts
                    </span>
                    <span className="text-gray-300 dark:text-white/20">·</span>
                    <span className="text-gray-500 dark:text-gray-400 font-medium text-[11px]">
                        Free Tier
                    </span>
                </div>
            )}

            <div
                title="Up to 3 active Demo accounts (30-minute cooldown between additions)"
                className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs shadow-sm",
                    isDemoLimitReached
                        ? "border-amber-500/40 bg-amber-500/10 dark:border-amber-500/30"
                        : "border-dashboard/80 bg-gray-50/80 dark:bg-white/[0.03] dark:border-white/10"
                )}
            >
                <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                    className="-rotate-90 shrink-0"
                >
                    <circle
                        cx="10"
                        cy="10"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        className="text-gray-200 dark:text-white/15"
                    />
                    <circle
                        cx="10"
                        cy="10"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        strokeDashoffset={strokeDashoffset}
                        className={cn(
                            "transition-all duration-300",
                            isDemoLimitReached ? "text-amber-500" : "text-emerald-500"
                        )}
                    />
                </svg>
                <span
                    className={cn(
                        "text-[11px]",
                        isDemoLimitReached
                            ? "text-amber-700 dark:text-amber-300 font-semibold"
                            : "text-gray-500 dark:text-gray-400 font-medium"
                    )}
                >
                    Demo Slots
                </span>
                <span className="font-bold text-gray-900 dark:text-white tabular-nums">
                    {demoConnected}/{maxDemoAccounts}
                </span>
                {isDemoLimitReached && (
                    <>
                        <span className="text-amber-300 dark:text-amber-500/40">
                            ·
                        </span>
                        <span className="text-amber-700 dark:text-amber-300 font-bold text-[11px]">
                            Max
                        </span>
                    </>
                )}
            </div>
        </div>
    );
}
