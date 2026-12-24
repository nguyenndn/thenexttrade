import Link from "next/link";
import { ArrowUpRight, Wallet } from "lucide-react";
import type { OperationalAccountCounts } from "@/lib/operational-account-counts";
import { RefreshLiveBalancesButton } from "@/components/admin/ib/RefreshLiveBalancesButton";
import {
    deriveCapitalSplitFallback,
    formatAccountCount,
    formatCentBreakdown,
    formatUsd,
} from "./capital-card-format";

export interface TotalCapitalCardProps {
    title?: string;
    badgeLabel?: string;
    href?: string;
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
    accountCounts?: OperationalAccountCounts;
    activeAccounts24h?: number;
}

export function TotalCapitalCard({
    title = "Total Capital",
    badgeLabel = "Real Only",
    href,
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
}: TotalCapitalCardProps) {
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

    const header = (
        <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {title}
                </span>
                <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                    {badgeLabel}
                </span>
            </div>
            <div className="flex items-center gap-1.5">
                <div className="p-2.5 rounded-lg bg-gold/10 text-amber-600 dark:text-gold ring-1 ring-gold/20">
                    <Wallet size={16} />
                </div>
                {href && (
                    <ArrowUpRight
                        size={14}
                        className="text-gray-400 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all"
                    />
                )}
            </div>
        </div>
    );

    const valueBlock = (
        <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white tracking-tight">
            {formatUsd(reportedCapitalUSD)}
        </p>
    );

    return (
        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm hover:shadow-md hover:border-gold/30 transition-all flex flex-col justify-between space-y-2.5">
            <div className="space-y-2.5">
                {href ? (
                    <Link href={href} className="group block space-y-2">
                        {header}
                        {valueBlock}
                    </Link>
                ) : (
                    <div className="space-y-2">
                        {header}
                        {valueBlock}
                    </div>
                )}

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
    );
}
