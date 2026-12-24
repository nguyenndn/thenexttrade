"use client";

import Link from "next/link";
import {
    AlertTriangle,
    ArrowUpRight,
    Compass,
    ShieldCheck,
} from "lucide-react";
import type { OperationalAccountCounts } from "@/lib/operational-account-counts";
import { TotalCapitalCard } from "./TotalCapitalCard";

interface IbOverviewKpiGridProps {
    activeProUsers: number;
    confirmedIbProUsers: number;
    trialOrManualProUsers: number;
    graceUsers: number;
    freshCapitalUSD?: number | null;
    reportedCapitalUSD?: number | null;
    reportedEquityUSD?: number | null;
    standardCapitalUSD?: number;
    standardEquityUSD?: number;
    standardAccountsCount?: number;
    centCapitalUSD?: number;
    centEquityUSD?: number;
    centAccountsCount?: number;
    centByCurrency?: Record<string, number>;
    currencyBreakdown?: Record<string, number>;
    freshCurrencyBreakdown?: Record<string, number>;
    accountCounts?: OperationalAccountCounts;
    activeAccounts24h?: number;
    staleAccounts?: number;
    disconnectedAccounts?: number;
    duplicateAccountWarnings?: number;
    outOfIbActiveRatio?: number;
    outOfIbActiveCount?: number;
    totalActiveUsers?: number;
}

export function IbOverviewKpiGrid({
    activeProUsers,
    confirmedIbProUsers,
    trialOrManualProUsers,
    graceUsers,
    freshCapitalUSD,
    reportedCapitalUSD,
    reportedEquityUSD,
    standardCapitalUSD,
    standardEquityUSD,
    standardAccountsCount,
    centCapitalUSD,
    centEquityUSD,
    centAccountsCount,
    centByCurrency,
    currencyBreakdown,
    accountCounts,
    activeAccounts24h,
    staleAccounts = 0,
    disconnectedAccounts = 0,
    duplicateAccountWarnings = 0,
    outOfIbActiveRatio = 0,
    outOfIbActiveCount = 0,
    totalActiveUsers = 0,
}: IbOverviewKpiGridProps) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* (a) Active Pro Traders */}
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm hover:shadow-md hover:border-emerald-500/30 transition-all flex flex-col justify-between space-y-2.5">
                <Link
                    href="/admin/ib/traders?vip=ACTIVE"
                    className="group block space-y-2"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                            Active Pro Traders
                        </span>
                        <div className="flex items-center gap-1.5">
                            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20">
                                <ShieldCheck size={16} />
                            </div>
                            <ArrowUpRight
                                size={14}
                                className="text-gray-400 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all"
                            />
                        </div>
                    </div>
                    <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white tracking-tight">
                        {activeProUsers.toLocaleString("en-US")}
                    </p>
                </Link>

                <div className="text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-white/5 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {confirmedIbProUsers} IB Confirmed
                    </span>
                    <span>·</span>
                    <span>{trialOrManualProUsers} Other / Trial</span>
                    <span>·</span>
                    {graceUsers > 0 ? (
                        <Link
                            href="/admin/ib/traders?vip=GRACE"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 font-bold hover:bg-amber-500/20 transition-colors"
                        >
                            {graceUsers} Grace
                            <ArrowUpRight size={11} />
                        </Link>
                    ) : (
                        <span>0 Grace</span>
                    )}
                </div>
            </div>

            {/* (b) Total Capital (IB-only: accounts confirmed as belonging to this IB) */}
            <TotalCapitalCard
                title="Total Capital"
                badgeLabel="IB Only"
                href="/admin/ib/traders"
                freshCapitalUSD={freshCapitalUSD}
                reportedCapitalUSD={reportedCapitalUSD}
                reportedEquityUSD={reportedEquityUSD}
                standardCapitalUSD={standardCapitalUSD}
                standardEquityUSD={standardEquityUSD}
                standardAccountsCount={standardAccountsCount}
                centCapitalUSD={centCapitalUSD}
                centEquityUSD={centEquityUSD}
                centAccountsCount={centAccountsCount}
                centByCurrency={centByCurrency}
                currencyBreakdown={currencyBreakdown}
                accountCounts={accountCounts}
                activeAccounts24h={activeAccounts24h}
            />

            {/* (c) Account Health */}
            <Link
                href="/admin/ib/traders?accountHealth=STALE"
                className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm hover:shadow-md hover:border-amber-500/30 transition-all space-y-2 group flex flex-col justify-between"
            >
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                            Account Health
                        </span>
                        <div className="flex items-center gap-1.5">
                            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/20">
                                <AlertTriangle size={16} />
                            </div>
                            <ArrowUpRight
                                size={14}
                                className="text-gray-400 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all"
                            />
                        </div>
                    </div>
                    <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white tracking-tight">
                        {staleAccounts}{" "}
                        <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                            sync overdue
                        </span>
                    </p>
                </div>

                <p className="text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-white/5 tabular-nums">
                    {disconnectedAccounts} inactive (&gt;7d) ·{" "}
                    {duplicateAccountWarnings} dup warnings
                </p>
            </Link>

            {/* (d) Out-of-IB Opportunity */}
            <Link
                href="/admin/users/behavior?tab=value"
                className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm hover:shadow-md hover:border-emerald-500/30 transition-all space-y-2 group flex flex-col justify-between"
            >
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                            Out-of-IB Opportunity
                        </span>
                        <div className="flex items-center gap-1.5">
                            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20">
                                <Compass size={16} />
                            </div>
                            <ArrowUpRight
                                size={14}
                                className="text-gray-400 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all"
                            />
                        </div>
                    </div>
                    <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white tracking-tight">
                        {outOfIbActiveRatio}%{" "}
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                            non-IB active
                        </span>
                    </p>
                </div>

                <p className="text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-white/5 tabular-nums">
                    {outOfIbActiveCount} of {totalActiveUsers} active traders ·
                    View active live traders
                </p>
            </Link>
        </div>
    );
}
