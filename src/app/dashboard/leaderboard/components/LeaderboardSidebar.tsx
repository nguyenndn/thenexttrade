"use client";

import { useEffect, useState, useTransition } from "react";
import {
    Globe,
    Lock,
    Info,
    Loader2,
    BarChart2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import {
    toggleLeaderboardVisibility,
    toggleAccountLeaderboardVisibility,
    type SidebarDataResponse,
    type UserTradingAccountInfo,
} from "../actions";

interface LeaderboardSidebarProps {
    initialData: SidebarDataResponse;
    hasDemoAccount?: boolean;
}

export function LeaderboardSidebar({
    initialData,
    hasDemoAccount,
}: LeaderboardSidebarProps) {
    const [showOnLeaderboard, setShowOnLeaderboard] = useState(
        initialData.showOnLeaderboard
    );
    const [accounts, setAccounts] = useState<UserTradingAccountInfo[]>(
        initialData.accounts
    );
    const [isPending, startTransition] = useTransition();
    const [togglingAccount, setTogglingAccount] = useState<string | null>(null);

    useEffect(() => {
        setShowOnLeaderboard(initialData.showOnLeaderboard);
        setAccounts(initialData.accounts);
    }, [initialData]);

    const handleGlobalVisibilityToggle = () => {
        startTransition(async () => {
            try {
                const newValue = await toggleLeaderboardVisibility();
                setShowOnLeaderboard(newValue);
            } catch {
                toast.error("Failed to toggle global visibility");
            }
        });
    };

    const handleAccountVisibilityToggle = (
        accountId: string,
        currentVal: boolean
    ) => {
        setTogglingAccount(accountId);
        startTransition(async () => {
            try {
                const newVal = !currentVal;
                const result = await toggleAccountLeaderboardVisibility(
                    accountId,
                    newVal
                );
                setAccounts((prev) =>
                    prev.map((acc) =>
                        acc.id === accountId
                            ? { ...acc, useForLeaderboard: result }
                            : result
                              ? { ...acc, useForLeaderboard: false }
                              : acc
                    )
                );
            } catch {
                toast.error("Failed to toggle account visibility");
            } finally {
                setTogglingAccount(null);
            }
        });
    };

    const formatCurrency = (val: number) => {
        const isNegative = val < 0;
        const absVal = Math.abs(val).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
        return `${isNegative ? "-" : ""}$${absVal}`;
    };

    return (
        <div className="space-y-6">
            {/* Privacy & Settings Card */}
            <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard dark:border-white/[0.08] shadow-sm p-4 sm:p-6 space-y-5 sm:space-y-6">
                <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                        My Accounts & Privacy Settings
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                        Control how your profile and trading accounts appear on
                        the leaderboard.
                    </p>
                </div>

                {/* Global Visibility */}
                <div className="flex items-center justify-between gap-2 p-3 sm:p-4 bg-gray-50/80 dark:bg-[#151925] rounded-lg border border-dashboard">
                    <div className="space-y-0.5 max-w-[70%]">
                        <span className="text-sm font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                            Leaderboard Profile
                        </span>
                        <p className="text-xs text-gray-500">
                            {showOnLeaderboard
                                ? "Your profile is visible on the leaderboard."
                                : "Your profile is hidden from the leaderboard."}
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        role="switch"
                        aria-checked={showOnLeaderboard}
                        aria-label="Toggle leaderboard profile visibility"
                        onClick={handleGlobalVisibilityToggle}
                        disabled={isPending}
                        className={cn(
                            "relative inline-flex justify-start h-6 w-11 shrink-0 p-0 min-h-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-gold focus:ring-offset-2",
                            showOnLeaderboard
                                ? "bg-gold hover:bg-gold"
                                : "bg-gray-200 dark:bg-white/15 hover:bg-gray-300 dark:hover:bg-white/20"
                        )}
                    >
                        <span
                            className={cn(
                                "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                                showOnLeaderboard
                                    ? "translate-x-5"
                                    : "translate-x-0"
                            )}
                        />
                    </Button>
                </div>

                {/* Accounts Visibility & Performance */}
                <div className="space-y-4">
                    <h4 className="text-xs font-bold font-mono tabular-nums text-gray-500 uppercase tracking-wider">
                        Trading Accounts ({accounts.length})
                    </h4>

                    {accounts.length === 0 ? (
                        <div className="text-center py-6 px-3 text-xs text-gray-500 bg-gray-50/80 dark:bg-[#151925] rounded-lg border border-dashed border-dashboard">
                            {(hasDemoAccount ?? initialData.hasDemoAccount)
                                ? "Demo accounts cannot compete on the Live Leaderboard — connect a Real MT5 account to join."
                                : "No trading accounts connected yet."}
                        </div>
                    ) : (
                        accounts.map((account) => (
                            <div
                                key={account.id}
                                className="p-3 sm:p-4 bg-gray-50/80 dark:bg-[#151925] rounded-lg border border-dashboard space-y-3 sm:space-y-4 transition-all duration-300 hover:border-gray-300 dark:hover:border-white/15"
                            >
                                {/* Account Details */}
                                <div className="flex items-start justify-between gap-2">
                                    <div className="space-y-0.5 min-w-0">
                                        <span className="text-sm font-bold text-gray-800 dark:text-gray-100 block truncate">
                                            {account.name}
                                        </span>
                                        <span className="text-xs font-mono tabular-nums text-gray-500 block truncate">
                                            {account.broker || "Unknown Broker"}{" "}
                                            {account.accountNumber
                                                ? `(${account.accountNumber})`
                                                : ""}
                                        </span>
                                    </div>

                                    {/* Visibility Toggle Button */}
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        onClick={() =>
                                            handleAccountVisibilityToggle(
                                                account.id,
                                                account.useForLeaderboard
                                            )
                                        }
                                        disabled={
                                            togglingAccount === account.id
                                        }
                                        className={cn(
                                            "h-7 w-7 shrink-0 rounded-lg transition-all duration-200 flex items-center justify-center border",
                                            account.useForLeaderboard
                                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20"
                                                : "bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-500 border-dashboard hover:text-gray-600 dark:hover:text-gray-300"
                                        )}
                                        aria-label={
                                            account.useForLeaderboard
                                                ? "Hide account from leaderboard"
                                                : "Show account on leaderboard"
                                        }
                                        title={
                                            account.useForLeaderboard
                                                ? "Visible on Leaderboard (click to hide)"
                                                : "Hidden / Private (click to show)"
                                        }
                                    >
                                        {togglingAccount === account.id ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : account.useForLeaderboard ? (
                                            <Globe className="w-3.5 h-3.5" />
                                        ) : (
                                            <Lock className="w-3.5 h-3.5" />
                                        )}
                                    </Button>
                                </div>

                                {/* Account Settings / Warning if parent hidden */}
                                {!showOnLeaderboard &&
                                    account.useForLeaderboard && (
                                        <div className="flex items-start gap-2 text-[10px] text-amber-600 dark:text-gold bg-amber-50 dark:bg-gold/10 p-2 rounded-lg">
                                            <Info className="w-3 h-3 shrink-0 mt-0.5" />
                                            <span>
                                                Your profile is set to hidden.
                                                This account will not be visible
                                                on the leaderboard.
                                            </span>
                                        </div>
                                    )}

                                {/* Performance overview */}
                                <div className="pt-3 border-t border-dashboard space-y-2">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        <BarChart2 className="w-3.5 h-3.5 text-gray-400" />
                                        <span>Performance</span>
                                    </div>

                                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
                                        <div className="min-w-0 px-1.5 py-2 sm:p-2 bg-white dark:bg-[#1E2028] border border-dashboard/50 rounded-lg">
                                            <span className="block text-[10px] text-gray-500 font-medium">
                                                Daily
                                            </span>
                                            <span
                                                className={cn(
                                                    "text-[11px] sm:text-xs font-bold font-mono tabular-nums truncate block mt-0.5",
                                                    account.pnl.daily > 0
                                                        ? "text-[#00C888]"
                                                        : account.pnl.daily < 0
                                                          ? "text-red-500"
                                                          : "text-gray-600 dark:text-gray-400"
                                                )}
                                            >
                                                {formatCurrency(
                                                    account.pnl.daily
                                                )}
                                            </span>
                                        </div>
                                        <div className="min-w-0 px-1.5 py-2 sm:p-2 bg-white dark:bg-[#1E2028] border border-dashboard/50 rounded-lg">
                                            <span className="block text-[10px] text-gray-500 font-medium">
                                                Weekly
                                            </span>
                                            <span
                                                className={cn(
                                                    "text-[11px] sm:text-xs font-bold font-mono tabular-nums truncate block mt-0.5",
                                                    account.pnl.weekly > 0
                                                        ? "text-[#00C888]"
                                                        : account.pnl.weekly < 0
                                                          ? "text-red-500"
                                                          : "text-gray-600 dark:text-gray-400"
                                                )}
                                            >
                                                {formatCurrency(
                                                    account.pnl.weekly
                                                )}
                                            </span>
                                        </div>
                                        <div className="min-w-0 px-1.5 py-2 sm:p-2 bg-white dark:bg-[#1E2028] border border-dashboard/50 rounded-lg">
                                            <span className="block text-[10px] text-gray-500 font-medium">
                                                Monthly
                                            </span>
                                            <span
                                                className={cn(
                                                    "text-[11px] sm:text-xs font-bold font-mono tabular-nums truncate block mt-0.5",
                                                    account.pnl.monthly > 0
                                                        ? "text-[#00C888]"
                                                        : account.pnl.monthly <
                                                            0
                                                          ? "text-red-500"
                                                          : "text-gray-600 dark:text-gray-400"
                                                )}
                                            >
                                                {formatCurrency(
                                                    account.pnl.monthly
                                                )}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Empty state details */}
                                    {!account.hasData && (
                                        <div className="flex items-start gap-2 text-[10px] text-amber-700 dark:text-gold bg-amber-50 dark:bg-gold/10 border border-amber-200/50 dark:border-gold/20 p-2.5 rounded-lg">
                                            <Info className="w-3.5 h-3.5 shrink-0" />
                                            <span>
                                                No trading data for this period.
                                                Place some trades or sync your
                                                account.
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
