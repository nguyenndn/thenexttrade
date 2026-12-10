"use client";

import { Check, X, Hash } from "lucide-react";
import { AccountIbAttributionBadge } from "@/components/admin/users/AccountIbAttributionBadge";
import { SavedPasswordReveal } from "@/components/trading-accounts/SavedPasswordReveal";
import { CredentialCopyChip } from "@/components/trading-accounts/CredentialCopyChip";
import type { IbTraderRow } from "@/lib/admin/ib/ib-monitor.types";
import {
    formatAccountBalance,
    formatAccessStateLabel,
    formatUsageStateLabel,
} from "./formatters";

interface TraderExpandedRowProps {
    trader: IbTraderRow;
}

export function TraderExpandedRow({ trader }: TraderExpandedRowProps) {
    return (
        <tr className="bg-gray-50/80 dark:bg-white/[0.01]">
            <td colSpan={7} className="p-4 border-t border-b border-gray-100 dark:border-white/5">
                <div className="space-y-4">
                    {/* Compact 4-Product Access Overview */}
                    <div className="space-y-2">
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-500">
                            Product Access & Usage Overview
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            {trader.products.map((product) => {
                                const isActiveUsage = product.usageState === "ACTIVE";
                                const hasAccess =
                                    product.accessState === "GRANTED" ||
                                    product.accessState === "LEGACY_PRO_FALLBACK";

                                return (
                                    <div
                                        key={product.productId}
                                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#151925]"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate">
                                                {product.productName}
                                            </p>
                                            <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                                {formatAccessStateLabel(product.accessState)}
                                            </p>
                                        </div>
                                        <span
                                            className={`shrink-0 px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider border ${
                                                isActiveUsage
                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20"
                                                    : product.usageState !== "NOT_USED"
                                                      ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20"
                                                      : hasAccess
                                                        ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20"
                                                        : "bg-gray-100 text-gray-500 border-gray-200 dark:bg-white/5 dark:text-gray-400 dark:border-white/10"
                                            }`}
                                        >
                                            {formatUsageStateLabel(product.usageState)}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Linked Trading Accounts */}
                    <div className="space-y-2.5">
                        <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 tabular-nums">
                            Linked Trading Accounts ({trader.accounts.length})
                        </h4>
                        {trader.accounts.length === 0 ? (
                            <p className="text-xs text-gray-400">No accounts connected yet.</p>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                {trader.accounts.map((acc) => (
                                    <div
                                        key={acc.id}
                                        className="p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#151925] space-y-2.5"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <CredentialCopyChip
                                                value={acc.rawAccountNumber || acc.accountNumber}
                                                displayValue={acc.accountNumber}
                                                icon={Hash}
                                                toastLabel="MT5 Account Number"
                                            />
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <AccountIbAttributionBadge
                                                    accountId={acc.id}
                                                    initialAttribution={acc.ibAttribution}
                                                    userId={trader.userId}
                                                    accountNumber={acc.accountNumber}
                                                />
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-sm bg-gold/10 text-amber-700 dark:text-gold border border-gold/20">
                                                    {acc.syncSourceLabel}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                                            <div className="min-w-0 truncate">
                                                <span className="font-semibold text-gray-700 dark:text-gray-300">
                                                    {acc.broker} ({acc.platform})
                                                </span>
                                                {acc.server && (
                                                    <span className="text-gray-400"> · {acc.server}</span>
                                                )}
                                            </div>
                                            <span className="shrink-0 tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                                                {formatAccountBalance(acc.balance, acc.currency, acc.server)}
                                            </span>
                                        </div>

                                        <SavedPasswordReveal
                                            accountId={acc.id}
                                            hasSavedPassword={Boolean(acc.hasSavedPassword)}
                                            variant="field"
                                            showEmptyBadge
                                        />

                                        <div className="text-[11px] tabular-nums text-gray-500 dark:text-gray-400 flex items-center justify-between pt-1.5 border-t border-gray-100 dark:border-white/5">
                                            <span>Trades: {acc.totalTrades.toLocaleString("en-US")}</span>
                                            <span className="flex items-center gap-1.5">
                                                {acc.isFresh ? (
                                                    <>
                                                        <span className="relative flex h-2 w-2">
                                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                                        </span>
                                                        <Check size={12} className="text-emerald-500" />
                                                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                                            Fresh
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <X size={12} className="text-rose-400" />
                                                        <span>Stale</span>
                                                    </>
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </td>
        </tr>
    );
}
