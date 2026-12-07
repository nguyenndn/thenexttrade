"use client";

import { ChevronDown, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type {
    AdminAccountOption,
    PerformancePeriod,
    PerformanceScope,
} from "@/lib/admin/users/user-performance.types";
import { AccountTags } from "./PerformancePrimitives";

interface PerformanceScopeBarProps {
    effectiveScope: PerformanceScope;
    accountId: string | null;
    period: PerformancePeriod;
    accounts: AdminAccountOption[];
    onScopeChange: (scope: PerformanceScope) => void;
    onAccountChange: (accountId: string | null) => void;
    onPeriodChange: (period: PerformancePeriod) => void;
}

const PERIODS: Array<{ value: PerformancePeriod; label: string }> = [
    { value: "7d", label: "7D" },
    { value: "30d", label: "30D" },
    { value: "90d", label: "90D" },
    { value: "all", label: "All" },
];

export function PerformanceScopeBar({
    effectiveScope,
    accountId,
    period,
    accounts,
    onScopeChange,
    onAccountChange,
    onPeriodChange,
}: PerformanceScopeBarProps) {
    const realCount = accounts.filter((a) => !a.isDemo).length;
    const demoCount = accounts.filter((a) => a.isDemo).length;
    const selectedAccount = accounts.find((a) => a.id === accountId) ?? null;

    const scopeOptions: Array<{ value: PerformanceScope; label: string }> = [
        { value: "real", label: `Real (${realCount})` },
        { value: "demo", label: `Demo (${demoCount})` },
        { value: "all", label: `All (${accounts.length})` },
    ];

    return (
        <div className="rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 p-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <div
                    role="group"
                    aria-label="Account scope"
                    className="inline-flex rounded-lg border border-gray-200 dark:border-white/10 p-0.5 bg-gray-50 dark:bg-[#151925]"
                >
                    {scopeOptions.map((opt) => (
                        <Button
                            key={opt.value}
                            type="button"
                            variant="ghost"
                            onClick={() => onScopeChange(opt.value)}
                            className={cn(
                                "h-7 px-2.5 py-0 text-xs font-semibold rounded-sm whitespace-nowrap tabular-nums",
                                !accountId && effectiveScope === opt.value
                                    ? "bg-amber-500 !text-white shadow-sm hover:bg-amber-600"
                                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-200/60 dark:hover:bg-white/5"
                            )}
                        >
                            {opt.label}
                        </Button>
                    ))}
                </div>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button type="button" variant="outline" size="sm" className="h-8 px-2.5 text-xs font-semibold gap-1.5 whitespace-nowrap">
                            <WalletCards size={13} className="text-gray-400 shrink-0" />
                            <span className="truncate max-w-[170px]">
                                {selectedAccount ? selectedAccount.name : "All Scoped Accounts"}
                            </span>
                            <ChevronDown size={13} className="text-gray-400 shrink-0" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-72">
                        <DropdownMenuItem
                            onClick={() => onAccountChange(null)}
                            className={cn("text-xs justify-between", !accountId && "font-bold text-amber-600 dark:text-amber-400")}
                        >
                            <span>All Scoped Accounts</span>
                            <span className="text-[10px] text-gray-400 tabular-nums">{accounts.length} total</span>
                        </DropdownMenuItem>
                        {accounts.map((acc) => (
                            <DropdownMenuItem
                                key={acc.id}
                                onClick={() => onAccountChange(acc.id)}
                                className={cn("text-xs justify-between gap-2", accountId === acc.id && "font-bold text-amber-600 dark:text-amber-400")}
                            >
                                <span className="truncate">{acc.name}</span>
                                <AccountTags isDemo={acc.isDemo} isCent={acc.isCent} />
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <div
                role="group"
                aria-label="Performance period"
                className="inline-flex rounded-lg border border-gray-200 dark:border-white/10 p-0.5 bg-gray-50 dark:bg-[#151925]"
            >
                {PERIODS.map((opt) => (
                    <Button
                        key={opt.value}
                        type="button"
                        variant="ghost"
                        onClick={() => onPeriodChange(opt.value)}
                        className={cn(
                            "h-7 px-2.5 py-0 text-xs font-semibold rounded-sm whitespace-nowrap",
                            period === opt.value
                                ? "bg-amber-500 !text-white shadow-sm hover:bg-amber-600"
                                : "text-gray-600 dark:text-gray-300 hover:bg-gray-200/60 dark:hover:bg-white/5"
                        )}
                    >
                        {opt.label}
                    </Button>
                ))}
            </div>
        </div>
    );
}
