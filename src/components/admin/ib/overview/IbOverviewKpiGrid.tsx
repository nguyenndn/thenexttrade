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
import {
    convertToUsdEquivalent,
    getCurrencyInfo,
} from "@/lib/utils/cent-account";
import { RefreshLiveBalancesButton } from "@/components/admin/ib/RefreshLiveBalancesButton";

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

const formatUsd = (value: number | null | undefined) =>
    value === null || value === undefined
        ? "$0.00"
        : `$${value.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
          })}`;

function formatAccountCount(count?: number): string | null {
    if (count === undefined || count === null) return null;
    return `${count} ${count === 1 ? "acc" : "accs"}`;
}

function formatRawCentAmount(value: number): string {
    return value.toLocaleString("en-US", {
        minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
        maximumFractionDigits: 2,
    });
}

function formatCentBreakdown(centByCurrency: Record<string, number>): string {
    const entries = Object.entries(centByCurrency).filter(
        ([, val]) => val !== 0
    );
    if (entries.length === 0) return "0 USC";
    return entries
        .map(([curr, val]) => `${formatRawCentAmount(val)} ${curr}`)
        .join(" · ");
}

function deriveCapitalSplitFallback(
    currencyBreakdown?: Record<string, number>
): {
    standardCapitalUSD: number;
    centCapitalUSD: number;
    centByCurrency: Record<string, number>;
    nonUsdStandardCurrencies: string[];
} {
    let standardSum = 0;
    let centSum = 0;
    const centByCurrency: Record<string, number> = {};
    const nonUsdStandardCurrencies: string[] = [];

    for (const [curr, val] of Object.entries(currencyBreakdown ?? {})) {
        if (curr === "UNKNOWN") continue;
        const usdEq = convertToUsdEquivalent(val, curr);
        if (getCurrencyInfo(curr).isCent) {
            centSum += usdEq;
            if (val !== 0) {
                centByCurrency[curr] = (centByCurrency[curr] || 0) + val;
            }
        } else {
            standardSum += usdEq;
            if (curr !== "USD" && val !== 0) {
                const formatted = val.toLocaleString("en-US", {
                    maximumFractionDigits: 2,
                });
                nonUsdStandardCurrencies.push(`${formatted} ${curr}`);
            }
        }
    }

    return {
        standardCapitalUSD: Number(standardSum.toFixed(2)),
        centCapitalUSD: Number(centSum.toFixed(2)),
        centByCurrency,
        nonUsdStandardCurrencies,
    };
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
    const liveActive24h =
        accountCounts?.connectedLiveAccounts24h ?? activeAccounts24h ?? 0;
    const liveAccountsCount = accountCounts?.liveAccounts ?? 0;
    const demoAccountsCount = accountCounts?.demoAccounts ?? 0;

    const fallbackSplit = deriveCapitalSplitFallback(currencyBreakdown);
    const resolvedStandardCapitalUSD =
        standardCapitalUSD ?? fallbackSplit.standardCapitalUSD;
    const resolvedCentCapitalUSD =
        centCapitalUSD ?? fallbackSplit.centCapitalUSD;
    const resolvedCentByCurrency =
        centByCurrency ?? fallbackSplit.centByCurrency;

    const standardAccLabel = formatAccountCount(standardAccountsCount);
    const centAccLabel = formatAccountCount(centAccountsCount);
    const standardSubLabel =
        fallbackSplit.nonUsdStandardCurrencies.length > 0
            ? fallbackSplit.nonUsdStandardCurrencies.join(" · ")
            : "Standard";
    const centSubLabel = formatCentBreakdown(resolvedCentByCurrency);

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
                <div className="space-y-2.5">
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

                    <div className="grid grid-cols-2 gap-2">
                        <div
                            className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.03] p-2.5 min-w-0 space-y-0.5"
                            title={
                                standardEquityUSD !== undefined
                                    ? `Standard Equity: ${formatUsd(standardEquityUSD)}`
                                    : undefined
                            }
                        >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                <span>USD ($)</span>
                                {standardAccLabel && (
                                    <span className="tabular-nums text-gray-400 dark:text-gray-500">
                                        {standardAccLabel}
                                    </span>
                                )}
                            </div>
                            <p className="text-sm font-extrabold tabular-nums text-gray-900 dark:text-white truncate">
                                {formatUsd(resolvedStandardCapitalUSD)}
                            </p>
                            <p
                                className="text-[11px] font-medium text-gray-500 dark:text-gray-400 tabular-nums truncate"
                                title={standardSubLabel}
                            >
                                {standardSubLabel}
                            </p>
                        </div>

                        <div
                            className="rounded-lg border border-amber-500/25 bg-amber-500/[0.05] dark:bg-amber-500/[0.06] p-2.5 min-w-0 space-y-0.5"
                            title={
                                centEquityUSD !== undefined
                                    ? `Cent Equity: ${formatUsd(centEquityUSD)}`
                                    : undefined
                            }
                        >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                                <span>CENT</span>
                                {centAccLabel && (
                                    <span className="tabular-nums text-amber-600/80 dark:text-amber-300/80">
                                        {centAccLabel}
                                    </span>
                                )}
                            </div>
                            <p className="text-sm font-extrabold tabular-nums text-amber-700 dark:text-amber-300 truncate">
                                {formatUsd(resolvedCentCapitalUSD)}
                            </p>
                            <p
                                className="text-[11px] font-medium text-amber-700/80 dark:text-amber-300/80 tabular-nums truncate"
                                title={centSubLabel}
                            >
                                {centSubLabel}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-white/5 tabular-nums space-y-0.5">
                    <div>
                        Fresh 24h: {formatUsd(freshCapitalUSD)} · Equity:{" "}
                        {formatUsd(reportedEquityUSD)}
                    </div>
                    <div className="text-[11px] text-gray-400 dark:text-gray-500">
                        {liveAccountsCount} real ({liveActive24h} fresh 24h) ·{" "}
                        {demoAccountsCount} demo excluded
                    </div>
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
