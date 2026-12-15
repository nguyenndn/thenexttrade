"use client";

import Link from "next/link";
import {
    AlertTriangle,
    ArrowUpRight,
    Compass,
    ShieldCheck,
    Wallet,
} from "lucide-react";
import type { OperationalAccountCounts } from "@/lib/operational-account-counts";
import { convertToUsdEquivalent } from "@/lib/utils/cent-account";
import { RefreshLiveBalancesButton } from "@/components/admin/ib/RefreshLiveBalancesButton";

interface IbOverviewKpiGridProps {
    activeProUsers: number;
    confirmedIbProUsers: number;
    trialOrManualProUsers: number;
    graceUsers: number;
    freshCapitalUSD?: number | null;
    reportedCapitalUSD?: number | null;
    reportedEquityUSD?: number | null;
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

const formatUsd = (value: number | null | undefined) =>
    value === null || value === undefined
        ? "$0.00"
        : `$${value.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
          })}`;

function formatCurrencySubtitle(
    breakdown?: Record<string, number>
): string | null {
    if (!breakdown) return null;
    const entries = Object.entries(breakdown).filter(
        ([curr, val]) => curr !== "USD" && curr !== "UNKNOWN" && val !== 0
    );
    if (entries.length === 0) return null;
    return entries
        .map(([curr, val]) => {
            const usdEq = convertToUsdEquivalent(val, curr);
            const formattedVal = val.toLocaleString("en-US", {
                maximumFractionDigits: 2,
            });
            const formattedUsd = usdEq.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            });
            return `${formattedVal} ${curr} (~$${formattedUsd})`;
        })
        .join(" · ");
}

export function IbOverviewKpiGrid({
    activeProUsers,
    confirmedIbProUsers,
    trialOrManualProUsers,
    graceUsers,
    freshCapitalUSD,
    reportedCapitalUSD,
    reportedEquityUSD,
    currencyBreakdown,
    freshCurrencyBreakdown,
    accountCounts,
    activeAccounts24h,
    staleAccounts = 0,
    disconnectedAccounts = 0,
    duplicateAccountWarnings = 0,
    outOfIbActiveRatio = 0,
    outOfIbActiveCount = 0,
    totalActiveUsers = 0,
}: IbOverviewKpiGridProps) {
    const liveActive24h =
        accountCounts?.connectedLiveAccounts24h ?? activeAccounts24h ?? 0;
    const liveAccountsCount = accountCounts?.liveAccounts ?? 0;
    const demoAccountsCount = accountCounts?.demoAccounts ?? 0;
    const freshNonUsdBreakdown = formatCurrencySubtitle(freshCurrencyBreakdown);
    const totalNonUsdBreakdown = formatCurrencySubtitle(currencyBreakdown);
    const nonUsdNote = totalNonUsdBreakdown
        ? `Non-USD: ${totalNonUsdBreakdown}`
        : freshNonUsdBreakdown
          ? `24h non-USD: ${freshNonUsdBreakdown}`
          : null;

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

            {/* (b) Total Capital */}
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm hover:shadow-md hover:border-gold/30 transition-all flex flex-col justify-between space-y-2.5">
                <Link
                    href="/admin/ib/traders"
                    className="group block space-y-2"
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                                Total Capital
                            </span>
                            <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                                Real Only
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <div className="p-2.5 rounded-lg bg-gold/10 text-amber-600 dark:text-gold ring-1 ring-gold/20">
                                <Wallet size={16} />
                            </div>
                            <ArrowUpRight
                                size={14}
                                className="text-gray-400 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all"
                            />
                        </div>
                    </div>
                    <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white tracking-tight">
                        {formatUsd(reportedCapitalUSD)}
                    </p>
                </Link>

                <div className="text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-white/5 tabular-nums space-y-0.5">
                    <div>
                        Fresh 24h: {formatUsd(freshCapitalUSD)} · Equity:{" "}
                        {formatUsd(reportedEquityUSD)}
                    </div>
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">
                        {liveAccountsCount} real ({liveActive24h} fresh 24h) ·{" "}
                        {demoAccountsCount} demo excluded
                    </div>
                    {nonUsdNote && (
                        <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            {nonUsdNote}
                        </div>
                    )}
                    <RefreshLiveBalancesButton />
                </div>
            </div>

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
