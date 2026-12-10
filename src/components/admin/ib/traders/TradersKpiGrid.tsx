"use client";

import { Users, DollarSign, Crown, Briefcase } from "lucide-react";
import type { IbTraderPaginatedResult } from "@/lib/admin/ib/ib-monitor.types";

interface TradersKpiGridProps {
    summary: IbTraderPaginatedResult["summary"];
}

export function TradersKpiGrid({ summary }: TradersKpiGridProps) {
    const nonUsdEntries = Object.entries(summary.capitalCurrencyBreakdown || {}).filter(
        ([currency, value]) => currency !== "USD" && currency !== "UNKNOWN" && value > 0
    );

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-gold/10 text-amber-600 dark:text-gold">
                        <Users size={20} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                            Total Traders (In Filter)
                        </p>
                        <p className="text-xl font-black tabular-nums text-gray-900 dark:text-white mt-0.5">
                            {summary.totalTradersInFilter.toLocaleString("en-US")}
                        </p>
                    </div>
                </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500">
                        <DollarSign size={20} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                            Reported Capital (USD)
                        </p>
                        <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums truncate">
                            {summary.totalReportedCapitalUSD !== null
                                ? `$${summary.totalReportedCapitalUSD.toLocaleString("en-US", {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                  })}`
                                : "Multiple Currencies"}
                        </p>
                        {nonUsdEntries.length > 0 && (
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums truncate">
                                +{" "}
                                {nonUsdEntries
                                    .map(
                                        ([currency, value]) =>
                                            `${value.toLocaleString("en-US", { maximumFractionDigits: 0 })} ${currency}`
                                    )
                                    .join(", ")}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-500">
                        <Crown size={20} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                            Active VIP Traders
                        </p>
                        <p className="text-xl font-black tabular-nums text-gray-900 dark:text-white mt-0.5">
                            {summary.activeVipTraders.toLocaleString("en-US")}
                        </p>
                    </div>
                </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-gold/10 text-amber-600 dark:text-gold">
                        <Briefcase size={20} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                            Connected Accounts
                        </p>
                        <p className="text-xl font-black tabular-nums text-gray-900 dark:text-white mt-0.5">
                            {summary.connectedAccountsCount.toLocaleString("en-US")}
                        </p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
                            {summary.staleAccountsCount} overdue · {summary.disconnectedAccountsCount} offline
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
