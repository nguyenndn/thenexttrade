"use client";

import React from "react";
import Link from "next/link";
import {
    Crown,
    ChevronDown,
    ChevronUp,
    ExternalLink,
    MoreHorizontal,
    XCircle,
    ShieldAlert,
    Clock,
    Send,
    AlertTriangle,
    LogIn,
    CheckSquare,
    Square,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PaginationControl } from "@/components/ui/PaginationControl";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import type { IbTraderRow, TraderSortOption } from "@/lib/admin/ib/ib-monitor.types";
import { TraderExpandedRow } from "./TraderExpandedRow";
import {
    TradersSortHeader,
    getTraderSortDirection,
    type TraderSortMenuOption,
} from "./TradersSortHeader";
import {
    formatCapitalByCurrency,
    getShortProductLabel,
    formatUsageStateLabel,
} from "./formatters";

const ACCOUNTS_CAPITAL_SORT_OPTIONS: TraderSortMenuOption[] = [
    { value: "CAPITAL_DESC", label: "Capital: High to Low" },
    { value: "CAPITAL_ASC", label: "Capital: Low to High" },
    { value: "ACCOUNTS_DESC", label: "Accounts: Most First" },
    { value: "ACCOUNTS_ASC", label: "Accounts: Fewest First" },
];

const ACTIVITY_SORT_OPTIONS: TraderSortMenuOption[] = [
    { value: "TRADES_DESC", label: "Trades (30d): High to Low" },
    { value: "TRADES_ASC", label: "Trades (30d): Low to High" },
    { value: "LOTS_DESC", label: "Lots (30d): High to Low" },
    { value: "LOTS_ASC", label: "Lots (30d): Low to High" },
    { value: "NET_PROFIT_DESC", label: "Net P&L (30d): High to Low" },
    { value: "NET_PROFIT_ASC", label: "Net P&L (30d): Low to High" },
];

interface TradersTableProps {
    rows: IbTraderRow[];
    page: number;
    pageSize: number;
    totalPages: number;
    total: number;
    isPending: boolean;
    sort: TraderSortOption;
    onSortChange: (sort: TraderSortOption) => void;
    selectedUserIds: Set<string>;
    expandedUserIds: Set<string>;
    onToggleSelectAll: () => void;
    onToggleSelectUser: (userId: string) => void;
    onToggleExpand: (userId: string) => void;
    onImpersonate: (userId: string, userName: string) => void;
    onRevokePro: (userId: string) => void;
    onSendReminder: (userId: string, productSlug: string) => void;
    onPageChange: (nextPage: number) => void;
    onPageSizeChange: (nextPageSize: number) => void;
}

function formatNetProfitUsd(value: number): string {
    const sign = value > 0 ? "+" : value < 0 ? "-" : "";
    const formatted = Math.abs(value).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return `${sign}$${formatted}`;
}

function renderVipBadge(trader: IbTraderRow) {
    if (trader.vipStatus === "ACTIVE") {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-xs font-bold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 whitespace-nowrap">
                <Crown size={11} /> Active VIP
            </span>
        );
    }
    if (trader.vipStatus === "GRACE") {
        return (
            <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-xs font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 whitespace-nowrap"
                title={
                    trader.vipExpiresAt
                        ? `Grace expires ${new Date(trader.vipExpiresAt).toLocaleDateString()}`
                        : undefined
                }
            >
                <Clock size={11} /> Temporary VIP
            </span>
        );
    }
    if (trader.vipStatus === "EXPIRED") {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-xs font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 whitespace-nowrap">
                Expired
            </span>
        );
    }
    if (trader.vipStatus === "REVOKED") {
        return (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-xs font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 whitespace-nowrap">
                Revoked
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm text-xs font-bold bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-white/10 whitespace-nowrap">
            Free Plan
        </span>
    );
}

export function TradersTable({
    rows,
    page,
    pageSize,
    totalPages,
    total,
    isPending,
    sort,
    onSortChange,
    selectedUserIds,
    expandedUserIds,
    onToggleSelectAll,
    onToggleSelectUser,
    onToggleExpand,
    onImpersonate,
    onRevokePro,
    onSendReminder,
    onPageChange,
    onPageSizeChange,
}: TradersTableProps) {
    return (
        <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-gray-200 dark:border-white/10 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] text-[11px] font-black uppercase text-gray-500 tracking-wider">
                            <th className="py-3 px-3 w-10 text-center">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={onToggleSelectAll}
                                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 h-auto w-auto p-0 inline-flex items-center justify-center transition-colors hover:bg-transparent"
                                    aria-label="Select all traders"
                                >
                                    {selectedUserIds.size > 0 && selectedUserIds.size === rows.length ? (
                                        <CheckSquare size={16} className="text-primary" />
                                    ) : (
                                        <Square size={16} />
                                    )}
                                </Button>
                            </th>
                            <th className="py-3 px-4">Trader</th>
                            <th className="py-3 px-4">VIP & Policy</th>
                            <th className="py-3 px-4">Products</th>
                            <th
                                className="py-3 px-4"
                                aria-sort={getTraderSortDirection(
                                    sort,
                                    ACCOUNTS_CAPITAL_SORT_OPTIONS
                                )}
                            >
                                <TradersSortHeader
                                    label="Accounts & Capital"
                                    options={ACCOUNTS_CAPITAL_SORT_OPTIONS}
                                    currentSort={sort}
                                    onSortChange={onSortChange}
                                />
                            </th>
                            <th
                                className="py-3 px-4"
                                aria-sort={getTraderSortDirection(
                                    sort,
                                    ACTIVITY_SORT_OPTIONS
                                )}
                            >
                                <TradersSortHeader
                                    label="30d Activity"
                                    options={ACTIVITY_SORT_OPTIONS}
                                    currentSort={sort}
                                    onSortChange={onSortChange}
                                />
                            </th>
                            <th className="py-3 text-right px-4">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-sm">
                        {rows.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="text-center py-12 text-gray-400">
                                    No traders found matching current filters.
                                </td>
                            </tr>
                        ) : (
                            rows.map((trader) => {
                                const isExpanded = expandedUserIds.has(trader.userId);
                                const activeProducts = trader.products.filter(
                                    (p) => p.usageState !== "NOT_USED"
                                );
                                const isProUser =
                                    trader.vipStatus === "ACTIVE" ||
                                    trader.vipStatus === "GRACE";
                                const showFundingWarning =
                                    isProUser &&
                                    (trader.fundingState === "GRACE" ||
                                        trader.fundingState === "EXPIRED");
                                const showPolicyWarning =
                                    isProUser &&
                                    (trader.policyState === "WARNED" ||
                                        trader.policyState === "PAUSED");

                                return (
                                    <React.Fragment key={trader.userId}>
                                        <tr className="hover:bg-gray-50/50 dark:hover:bg-white/[0.02] transition-colors">
                                            {/* Checkbox */}
                                            <td className="py-3.5 px-3 text-center w-10">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => onToggleSelectUser(trader.userId)}
                                                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 h-auto w-auto p-0 inline-flex items-center justify-center transition-colors hover:bg-transparent"
                                                    aria-label={`Select trader ${trader.userName}`}
                                                >
                                                    {selectedUserIds.has(trader.userId) ? (
                                                        <CheckSquare size={16} className="text-primary" />
                                                    ) : (
                                                        <Square size={16} />
                                                    )}
                                                </Button>
                                            </td>

                                            {/* Trader */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-2.5">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => onToggleExpand(trader.userId)}
                                                        aria-label={
                                                            isExpanded
                                                                ? "Collapse trader accounts"
                                                                : "Expand trader accounts"
                                                        }
                                                        className="p-1 h-auto w-auto rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white shrink-0"
                                                    >
                                                        {isExpanded ? (
                                                            <ChevronUp size={16} />
                                                        ) : (
                                                            <ChevronDown size={16} />
                                                        )}
                                                    </Button>
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/admin/users/${trader.userId}`}
                                                            className="font-bold text-gray-900 dark:text-white hover:text-primary transition-colors inline-flex items-center gap-1.5"
                                                        >
                                                            <span className="truncate">{trader.userName}</span>
                                                            <ExternalLink size={12} className="opacity-50 shrink-0" />
                                                        </Link>
                                                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[220px]">
                                                            {trader.userEmail}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* VIP & Policy */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex flex-col items-start gap-1">
                                                    {renderVipBadge(trader)}
                                                    {(showFundingWarning || showPolicyWarning) && (
                                                        <div className="flex flex-wrap items-center gap-1">
                                                            {trader.fundingState === "GRACE" && (
                                                                <span
                                                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20"
                                                                    title={
                                                                        trader.fundingGraceUntil
                                                                            ? `Funding grace until ${new Date(trader.fundingGraceUntil).toLocaleDateString()}`
                                                                            : undefined
                                                                    }
                                                                >
                                                                    <Clock size={10} /> Funding Grace
                                                                </span>
                                                            )}
                                                            {trader.fundingState === "EXPIRED" && (
                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20">
                                                                    <ShieldAlert size={10} /> Funding Expired
                                                                </span>
                                                            )}
                                                            {trader.policyState === "WARNED" && (
                                                                <span
                                                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20"
                                                                    title={trader.policyReason || undefined}
                                                                >
                                                                    <AlertTriangle size={10} /> Policy Warned
                                                                </span>
                                                            )}
                                                            {trader.policyState === "PAUSED" && (
                                                                <span
                                                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20"
                                                                    title={trader.policyReason || undefined}
                                                                >
                                                                    <XCircle size={10} /> Policy Paused
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Products */}
                                            <td className="py-3.5 px-4">
                                                {activeProducts.length === 0 ? (
                                                    <span className="text-xs text-gray-400">
                                                        No active EAs
                                                    </span>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {activeProducts.map((p) => (
                                                            <span
                                                                key={p.productId}
                                                                title={`${p.productName}: ${formatUsageStateLabel(p.usageState)}`}
                                                                className={`px-2 py-0.5 rounded-sm text-[11px] font-bold border whitespace-nowrap ${
                                                                    p.usageState === "ACTIVE"
                                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20"
                                                                        : p.usageState === "RECENTLY_USED"
                                                                          ? "bg-gold/10 text-amber-700 border-gold/20 dark:text-gold"
                                                                          : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20"
                                                                }`}
                                                            >
                                                                {getShortProductLabel(p.productSlug, p.productName)}:{" "}
                                                                {formatUsageStateLabel(p.usageState)}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Accounts & Capital */}
                                            <td className="py-3.5 px-4">
                                                <div>
                                                    <p className="tabular-nums font-bold text-gray-900 dark:text-white text-xs sm:text-sm">
                                                        {formatCapitalByCurrency(
                                                            trader.reportedCapitalByCurrency
                                                        )}
                                                    </p>
                                                    <p className="text-xs tabular-nums text-gray-500 font-medium">
                                                        {trader.registeredAccountCount} registered
                                                        {trader.demoAccountCount > 0
                                                            ? ` (${trader.demoAccountCount} demo)`
                                                            : ""}{" "}
                                                        · {trader.connectedAccountCount} live connected
                                                    </p>
                                                </div>
                                            </td>

                                            {/* 30d Activity */}
                                            <td className="py-3.5 px-4">
                                                <div className="tabular-nums space-y-0.5">
                                                    <p className="font-bold text-gray-900 dark:text-white">
                                                        {trader.totalTrades30d.toLocaleString("en-US")} trades
                                                    </p>
                                                    <p
                                                        className="text-xs text-gray-500"
                                                        title="Standard lots (100 Cent lots = 1.00 std lot)"
                                                    >
                                                        {trader.totalLotVolume30d.toFixed(2)} std lots (30d)
                                                    </p>
                                                    {trader.netProfit30dUsd !== undefined &&
                                                        (trader.totalTrades30d > 0 ||
                                                            trader.netProfit30dUsd !== 0) && (
                                                            <p
                                                                className={`text-xs font-bold ${
                                                                    trader.netProfit30dUsd > 0
                                                                        ? "text-emerald-600 dark:text-emerald-400"
                                                                        : trader.netProfit30dUsd < 0
                                                                          ? "text-rose-600 dark:text-rose-400"
                                                                          : "text-gray-500 dark:text-gray-400"
                                                                }`}
                                                            >
                                                                {formatNetProfitUsd(trader.netProfit30dUsd)}{" "}
                                                                (30d)
                                                            </p>
                                                        )}
                                                    {trader.tradingStyle && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20">
                                                            {trader.tradingStyle}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Actions */}
                                            <td className="py-3.5 px-4 text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-8 w-8 p-0"
                                                            aria-label={`Actions for ${trader.userName}`}
                                                        >
                                                            <MoreHorizontal size={16} />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" className="w-52">
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                onImpersonate(
                                                                    trader.userId,
                                                                    trader.userName
                                                                )
                                                            }
                                                            className="text-amber-600 dark:text-amber-400 font-medium cursor-pointer"
                                                        >
                                                            <LogIn size={14} className="mr-2" /> Impersonate Trader
                                                        </DropdownMenuItem>
                                                        {(trader.vipStatus === "ACTIVE" ||
                                                            trader.vipStatus === "GRACE") && (
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    onRevokePro(trader.userId)
                                                                }
                                                                className="text-red-600 dark:text-red-400 cursor-pointer"
                                                            >
                                                                <XCircle size={14} className="mr-2" /> Revoke VIP Access
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                onSendReminder(
                                                                    trader.userId,
                                                                    "goldscalperninja"
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Send size={14} className="mr-2" /> Send Setup Reminder
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </td>
                                        </tr>

                                        {isExpanded && <TraderExpandedRow trader={trader} />}
                                    </React.Fragment>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            <div className="px-4 border-t border-gray-200 dark:border-white/10">
                <PaginationControl
                    currentPage={page}
                    totalPages={totalPages}
                    pageSize={pageSize}
                    totalItems={total}
                    onPageChange={(nextPage) => {
                        if (!isPending) onPageChange(nextPage);
                    }}
                    onPageSizeChange={(nextSize) => {
                        if (!isPending) onPageSizeChange(nextSize);
                    }}
                    pageSizeOptions={[25, 50, 100]}
                    itemName="traders"
                />
            </div>
        </div>
    );
}
