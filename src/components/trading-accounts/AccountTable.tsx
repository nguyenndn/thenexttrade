"use client";

import { useState } from "react";
import {
    Star,
    Trophy,
    MoreVertical,
    Settings,
    Trash2,
    RefreshCw,
    CheckCircle2,
    Loader2,
    X,
} from "lucide-react";
import { cancelCloudSyncJob, verifyTradingAccount } from "@/actions/cloud-sync";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { enUS } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    CloudSyncModal,
    markCloudSyncJobHandledOnClient,
} from "./CloudSyncModal";
import { cn } from "@/lib/utils";
import {
    formatAccountBalance,
    getCurrencyInfo,
    convertToUsdEquivalent,
} from "@/lib/utils/cent-account";
import { normalizeSyncSource, formatSyncErrorMessage } from "@/lib/sync/sync-source";
import {
    hasAccountSyncedTelemetry,
    isAccountIncludedInTotalBalance,
    isAccountPendingApproval,
} from "@/lib/trading-account-status";
import type { SyncMethod } from "@/lib/onboarding/first-session.server";

interface AccountTableProps {
    accounts: any[];
    mainAccountId: string | null;
    onSetMain: (id: string) => Promise<void>;
    onUpdate: () => void;
    onDelete: (id: string) => void;
    onSettings: (account: any) => void;
    onUnlockPro?: (account: any) => void;
    preferredSyncMethod?: SyncMethod;
    onOpenSyncSetup?: (method?: SyncMethod) => void;
    activeSyncingAccounts?: Record<
        string,
        { jobId?: string; startedAt: number; kind?: "sync" | "verify" }
    >;
    onSyncStarted?: (
        accountId: string,
        jobId?: string,
        kind?: "sync" | "verify"
    ) => void;
}

const getAccountType = (
    type: string | null | undefined,
    server?: string | null
): string | null => {
    if (!type) return null;
    const t = type.toUpperCase();
    if (t === "PERSONAL") {
        if (server?.toLowerCase().includes("demo")) return "DEMO";
        return "REAL";
    }
    if (t === "DEMO" || t === "CONTEST") return "DEMO";
    return t;
};

function getSyncMethod(account: any): {
    label: string;
    variant: "ea" | "paused" | "none";
} {
    if (account.autoSync === false)
        return { label: "Sync Paused", variant: "paused" };

    const source = normalizeSyncSource(account.syncSource);
    if (source === "MANUAL")
        return { label: "Manual Entry", variant: "paused" };

    if (!hasAccountSyncedTelemetry(account)) {
        return { label: "Waiting", variant: "none" };
    }

    if (source === "CLOUD_SYNC")
        return { label: "Cloud Sync", variant: "ea" };
    if (
        source === "EA_SYNC" ||
        source === "APP" ||
        source === "WINDOWS_IMPORT" ||
        account.eaVersion
    )
        return { label: "EA Sync", variant: "ea" };

    return { label: "EA Sync", variant: "ea" };
}

export function AccountTable({
    accounts,
    mainAccountId,
    onSetMain,
    onUpdate,
    onDelete,
    onSettings,
    onUnlockPro: _onUnlockPro,
    preferredSyncMethod: _preferredSyncMethod,
    onOpenSyncSetup: _onOpenSyncSetup,
    activeSyncingAccounts,
    onSyncStarted,
}: AccountTableProps) {
    const [cloudSyncAccount, setCloudSyncAccount] = useState<any>(null);
    const [startingVerifyId, setStartingVerifyId] = useState<string | null>(
        null
    );

    const handleVerifyAccount = async (
        account: any,
        isAuthFailed: boolean
    ) => {
        if (!account.hasSavedPassword || !account.server || isAuthFailed) {
            if (isAuthFailed) {
                toast.info(
                    "Update your Investor Password and retry verification."
                );
            }
            setCloudSyncAccount(account);
            return;
        }

        setStartingVerifyId(account.id);
        try {
            const res = await verifyTradingAccount(account.id);
            if (!res.success) {
                if (res.needsCredentials) {
                    setCloudSyncAccount(account);
                }
                toast.error(res.error || "Failed to start verification.");
                return;
            }
            onSyncStarted?.(account.id, res.jobId, "verify");
            toast.info(
                `Verifying #${account.accountNumber || account.name} in background...`
            );
        } catch (err: unknown) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Failed to start verification."
            );
        } finally {
            setStartingVerifyId(null);
        }
    };

    const getAccountJobState = (account: any, useFailedWindow: boolean) => {
        const activeJobInfo = activeSyncingAccounts?.[account.id];
        const latestJob = account.latestJob;
        const hasActiveDbJob = Boolean(
            latestJob &&
                (latestJob.status === "PENDING" ||
                    latestJob.status === "PROCESSING") &&
                Date.now() - new Date(latestJob.createdAt).getTime() <
                    (latestJob.status === "PENDING" ? 60000 : 120000)
        );
        const isAccountJobActive = Boolean(activeJobInfo || hasActiveDbJob);
        const isVerifyJob = activeJobInfo
            ? activeJobInfo.kind === "verify" ||
              Boolean(activeJobInfo.jobId?.startsWith("verify_"))
            : Boolean(hasActiveDbJob && latestJob?.id?.startsWith("verify_"));
        const isAccountVerifying =
            startingVerifyId === account.id ||
            (isAccountJobActive && isVerifyJob);
        const isAccountSyncing = isAccountJobActive && !isVerifyJob;
        const isLatestSyncFailed = Boolean(
            !isAccountJobActive &&
                latestJob &&
                latestJob.status === "FAILED" &&
                latestJob.errorCode !== "USER_CANCELLED" &&
                (useFailedWindow
                    ? Date.now() - new Date(latestJob.createdAt).getTime() <
                      3600000
                    : !account.lastSync ||
                      new Date(latestJob.createdAt).getTime() >
                          new Date(account.lastSync).getTime() ||
                      (latestJob.completedAt &&
                          new Date(latestJob.completedAt).getTime() >
                              new Date(account.lastSync).getTime()))
        );
        return {
            latestJob,
            isAccountJobActive,
            isAccountVerifying,
            isAccountSyncing,
            isLatestSyncFailed,
        };
    };

    const getVerificationState = (
        account: any,
        accountType: string | null,
        isVerifying: boolean,
        isLatestSyncFailed: boolean,
        latestJob: any
    ) => {
        const isDemoAcc =
            accountType === "DEMO" || isDemoTradingAccount(account);
        const isVerified = isDemoAcc
            ? Boolean(
                  account.lastSync &&
                      account.accountType === "DEMO" &&
                      hasAccountSyncedTelemetry(account)
              )
            : Boolean(account.lastSync && hasAccountSyncedTelemetry(account));
        const isAuthFailed = Boolean(
            isLatestSyncFailed && latestJob?.errorCode === "AUTH_FAILED"
        );
        return { isVerified, isVerifying, isAuthFailed };
    };

    const renderVerificationStatus = (
        account: any,
        accountType: string | null,
        isAccountVerifying: boolean,
        isLatestSyncFailed: boolean,
        latestJob: any
    ) => {
        const { isVerified, isVerifying, isAuthFailed } = getVerificationState(
            account,
            accountType,
            isAccountVerifying,
            isLatestSyncFailed,
            latestJob
        );

        if (isVerifying) {
            return (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-sm border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 whitespace-nowrap">
                    <Loader2 size={11} className="animate-spin shrink-0" />
                    Verifying...
                </span>
            );
        }

        if (isVerified) {
            return (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-sm border border-emerald-500/30 bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 whitespace-nowrap">
                    <CheckCircle2
                        size={11}
                        className="text-emerald-500 shrink-0"
                    />
                    Verified
                </span>
            );
        }

        if (isLatestSyncFailed) {
            return (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleVerifyAccount(account, isAuthFailed)}
                    title={formatSyncErrorMessage(latestJob)}
                    className="h-7 px-2.5 text-[11px] font-bold rounded-lg border-rose-500/40 text-rose-600 dark:text-rose-400 bg-rose-500/5 hover:bg-rose-500/15 whitespace-nowrap"
                >
                    Retry Verify
                </Button>
            );
        }

        return (
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleVerifyAccount(account, isAuthFailed)}
                title="Verify MT5 account via Cloud Sync"
                className="h-7 px-2.5 text-[11px] font-bold rounded-lg border-primary/40 text-primary hover:bg-primary/10 whitespace-nowrap"
            >
                Verify It
            </Button>
        );
    };

    return (
        <div className="w-full">
            {/* Mobile Card View (< md) — separated standalone cards */}
            <div className="md:hidden space-y-2">
                {accounts.map((account) => {
                    const isMain = account.id === mainAccountId;
                    const hasSynced = !!account.lastSync;
                    const accountType = hasSynced
                        ? getAccountType(account.accountType, account.server)
                        : null;
                    const isReal = accountType === "REAL";
                    const syncMethod = getSyncMethod(account);
                    const {
                        latestJob,
                        isAccountJobActive,
                        isAccountVerifying,
                        isAccountSyncing,
                        isLatestSyncFailed,
                    } = getAccountJobState(account, true);
                    const balance = account.balance ?? 0;
                    const isUnderReview = isAccountPendingApproval(account);
                    const isIncludedInTotal = isAccountIncludedInTotalBalance(account);

                    return (
                        <div
                            key={`mobile-${account.id}`}
                            className="rounded-xl border border-dashboard/80 bg-white p-3 sm:p-4 shadow-sm space-y-2.5 dark:border-white/[0.08] dark:bg-[#1E2028]"
                        >
                            {/* Card Top: Star + Name + Badges + Menu */}
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2.5 min-w-0">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => onSetMain(account.id)}
                                        aria-label={isMain ? "Current main account" : "Set as main account"}
                                        className="mt-0.5 h-7 w-7 p-0 -ml-1 text-gray-400 hover:text-amber-500 hover:bg-transparent transition-colors"
                                    >
                                        <Star
                                            size={16}
                                            className={cn(
                                                "transition-transform",
                                                isMain
                                                    ? "fill-amber-500 text-amber-500 scale-110"
                                                    : "fill-transparent"
                                            )}
                                        />
                                    </Button>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-sm font-bold text-gray-900 dark:text-white truncate">
                                                {account.name}
                                            </span>
                                            {isMain && (
                                                <span className="px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                                    MAIN
                                                </span>
                                            )}
                                            {accountType && (
                                                <span
                                                    className={cn(
                                                        "px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider border",
                                                        isReal
                                                            ? "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                                                            : "bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30"
                                                    )}
                                                >
                                                    {accountType}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-mono mt-0.5">
                                            <span>#{account.accountNumber || "—"}</span>
                                            {account.useForLeaderboard && (
                                                <Trophy size={12} className="text-yellow-500 shrink-0" />
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label="Account options"
                                            className="h-8 w-8 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                                        >
                                            <MoreVertical size={16} />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                        align="end"
                                        className="w-50 p-1.5 rounded-lg border-dashboard shadow-xl bg-white dark:bg-[#1E2028] z-[100]"
                                    >
                                        <DropdownMenuItem
                                            onClick={() => onSettings(account)}
                                            className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg hover:bg-gray-50 dark:hover:bg-white/5"
                                        >
                                            <Settings size={15} />
                                            <span>Account Settings</span>
                                        </DropdownMenuItem>

                                        {isAccountJobActive && (
                                            <DropdownMenuItem
                                                onClick={async () => {
                                                    try {
                                                        await cancelCloudSyncJob(
                                                            account.id,
                                                            "Sync stopped by user.",
                                                            { userCancelled: true }
                                                        );
                                                        markCloudSyncJobHandledOnClient(
                                                            latestJob?.id
                                                        );
                                                        toast.info("Sync stopped");
                                                        onUpdate();
                                                    } catch (err: any) {
                                                        toast.error(err?.message || "Failed to stop sync.");
                                                    }
                                                }}
                                                className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg text-rose-600 dark:text-rose-400"
                                            >
                                                <X size={15} />
                                                <span>Cancel Sync</span>
                                            </DropdownMenuItem>
                                        )}

                                        <div className="h-px bg-gray-100 dark:bg-white/5 my-1" />

                                        {isReal && (
                                            <DropdownMenuItem
                                                onClick={async () => {
                                                    try {
                                                        const res = await fetch(
                                                            `/api/trading-accounts/${account.id}/leaderboard`,
                                                            { method: "POST" }
                                                        );
                                                        const data = await res.json();
                                                        if (!res.ok) throw new Error(data.error);
                                                        toast.success(
                                                            data.useForLeaderboard
                                                                ? "Account set for leaderboard!"
                                                                : "Account removed from leaderboard"
                                                        );
                                                        onUpdate();
                                                    } catch (e: any) {
                                                        toast.error(e.message || "Failed to update");
                                                    }
                                                }}
                                                className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg hover:bg-gray-50 dark:hover:bg-white/5"
                                            >
                                                <Trophy
                                                    size={15}
                                                    className={account.useForLeaderboard ? "text-yellow-500" : "text-gray-500"}
                                                />
                                                <span>
                                                    {account.useForLeaderboard
                                                        ? "Remove from Leaderboard"
                                                        : "Use for Leaderboard"}
                                                </span>
                                            </DropdownMenuItem>
                                        )}

                                        <DropdownMenuItem
                                            onClick={() => onDelete(account.id)}
                                            className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                                        >
                                            <Trash2 size={15} />
                                            <span>Delete Account</span>
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>

                            {/* 2x2 Matrix Specs Card */}
                            <div className="grid grid-cols-2 rounded-xl border border-dashboard/80 dark:border-white/[0.08] bg-gray-50/50 dark:bg-white/[0.02] [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t [&>*]:border-dashboard/60 dark:[&>*]:border-white/[0.06] overflow-hidden text-xs">
                                <div className="py-2 px-2.5">
                                    <span className="text-[10px] uppercase font-bold text-gray-400 block mb-0.5">Server</span>
                                    <span className="font-bold text-gray-800 dark:text-gray-200 truncate block" title={account.server || "Server Unknown"}>
                                        {account.server || "—"}
                                    </span>
                                </div>
                                <div className="py-2 px-2.5">
                                    <span className="text-[10px] uppercase font-bold text-gray-400 block mb-0.5">Broker</span>
                                    <span className="font-bold text-gray-800 dark:text-gray-200 truncate block">
                                        {account.broker || "MetaTrader 5"}
                                    </span>
                                </div>
                                <div
                                    className="py-2 px-2.5"
                                    title={
                                        !isIncludedInTotal
                                            ? "Excluded from Total Balance until synced and approved"
                                            : undefined
                                    }
                                >
                                    <span className="text-[10px] uppercase font-bold text-gray-400 block mb-0.5">Balance</span>
                                    <span
                                        className={cn(
                                            "font-bold tabular-nums block truncate",
                                            isIncludedInTotal
                                                ? "text-gray-900 dark:text-white"
                                                : "text-gray-400 dark:text-gray-500"
                                        )}
                                    >
                                        {formatAccountBalance(balance, account.currency, account.server)}
                                    </span>
                                    {!isIncludedInTotal && balance > 0 && (
                                        <span className="text-[10px] font-medium text-amber-600/80 dark:text-amber-400/80 block">
                                            Pending
                                        </span>
                                    )}
                                    {getCurrencyInfo(account.currency, account.server).isCent && (
                                        <span className="text-[10px] text-gray-400 dark:text-gray-500 tabular-nums block">
                                            ≈ ${convertToUsdEquivalent(balance, account.currency, account.server).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                        </span>
                                    )}
                                </div>
                                <div className="py-2 px-2.5">
                                    <span className="text-[10px] uppercase font-bold text-gray-400 block mb-0.5">Telemetry</span>
                                    <div className="flex items-center gap-1.5 truncate">
                                        {isAccountSyncing ? (
                                            <>
                                                <RefreshCw className="h-3 w-3 animate-spin text-amber-500 shrink-0" />
                                                <span className="text-amber-600 dark:text-amber-400 font-bold">Syncing...</span>
                                            </>
                                        ) : isLatestSyncFailed ? (
                                            <span className="text-rose-600 dark:text-rose-400 font-bold">Failed</span>
                                        ) : syncMethod.variant === "ea" ? (
                                            <>
                                                <span className="relative flex h-2 w-2 shrink-0">
                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                                </span>
                                                <span className="text-gray-700 dark:text-gray-300 font-semibold truncate">
                                                    {account.lastSync
                                                        ? formatDistanceToNow(new Date(account.lastSync), {
                                                              addSuffix: true,
                                                              locale: enUS,
                                                          })
                                                        : "Live"}
                                                </span>
                                            </>
                                        ) : syncMethod.variant === "paused" ? (
                                            <>
                                                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                                                <span className="text-amber-600 dark:text-amber-400 font-medium truncate">
                                                    {syncMethod.label}
                                                </span>
                                            </>
                                        ) : isUnderReview ? (
                                            <>
                                                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                                                <span className="text-amber-600 dark:text-amber-400 font-semibold truncate">
                                                    Waiting
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <span className="h-2 w-2 rounded-full bg-gray-400 shrink-0" />
                                                <span className="text-gray-400 dark:text-gray-500 font-medium truncate">
                                                    Waiting Sync
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Card Bottom: Status + Actions */}
                            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {renderVerificationStatus(
                                        account,
                                        accountType,
                                        isAccountVerifying,
                                        isLatestSyncFailed,
                                        latestJob
                                    )}
                                </div>

                                <div className="flex items-center gap-2">
                                    <Link
                                        href={`/dashboard?accountId=${account.id}`}
                                        className="inline-flex items-center justify-center h-7 px-2.5 text-xs font-bold text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                                    >
                                        Dashboard
                                    </Link>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setCloudSyncAccount(account)}
                                        disabled={isAccountSyncing}
                                        className="h-7 px-2.5 text-xs font-bold rounded-lg gap-1"
                                    >
                                        <RefreshCw size={12} className={cn(isAccountSyncing && "animate-spin")} />
                                        <span>{isLatestSyncFailed ? "Retry" : "Sync"}</span>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="hidden md:block overflow-hidden rounded-xl border border-dashboard/80 bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#1E2028]">
                <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                    <thead className="bg-gray-50 dark:bg-white/5 text-xs uppercase text-gray-500 dark:text-gray-400 font-bold tracking-wider border-b border-dashboard">
                        <tr>
                            <th className="py-3.5 pl-5 pr-4">Account</th>
                            <th className="py-3.5 px-3">Type</th>
                            <th className="py-3.5 px-3">Server</th>
                            <th className="py-3.5 px-3 text-right">Balance</th>
                            <th className="py-3.5 px-4">Last Sync</th>
                            <th className="py-3.5 px-3">Status</th>
                            <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-dashboard/60 dark:divide-white/[0.04]">
                        {accounts.map((account) => {
                            const isMain = account.id === mainAccountId;
                            const hasSynced = !!account.lastSync;
                            const accountType = hasSynced
                                ? getAccountType(account.accountType, account.server)
                                : null;
                            const isReal = accountType === "REAL";
                            const syncMethod = getSyncMethod(account);
                            const {
                                latestJob,
                                isAccountJobActive,
                                isAccountVerifying,
                                isAccountSyncing,
                                isLatestSyncFailed,
                            } = getAccountJobState(account, false);

                            const balance = account.balance || 0;

                            const isUnderReview = isAccountPendingApproval(account);
                            const isIncludedInTotal = isAccountIncludedInTotalBalance(account);

                            return (
                                <tr
                                    key={account.id}
                                    className="group transition-colors hover:bg-gray-50/75 dark:hover:bg-white/[0.02]"
                                >
                                    {/* 1. Account Name & Number with Main Star */}
                                    <td className="py-4 pl-5 pr-4 align-middle">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => onSetMain(account.id)}
                                                className="h-6 w-6 p-0 group/star text-gray-300 hover:text-amber-500 hover:bg-transparent transition-colors shrink-0"
                                                title={isMain ? "Main Trading Account" : "Click to set as Main"}
                                                aria-label={isMain ? "Main Trading Account" : "Set as main account"}
                                            >
                                                <Star
                                                    size={15}
                                                    className={cn(
                                                        "transition-all",
                                                        isMain
                                                            ? "fill-amber-500 text-amber-500 scale-110"
                                                            : "fill-transparent group-hover/star:text-amber-500"
                                                    )}
                                                />
                                            </Button>

                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className="text-sm font-bold text-gray-900 group-hover:text-gold dark:text-white dark:group-hover:text-amber-400 transition-colors truncate block"
                                                        title={account.name}
                                                    >
                                                        {account.name}
                                                    </span>
                                                    {account.useForLeaderboard && (
                                                        <span title="Leaderboard Active" className="inline-flex items-center">
                                                            <Trophy
                                                                size={12}
                                                                className="text-yellow-500 shrink-0"
                                                            />
                                                        </span>
                                                    )}
                                                    {isMain && (
                                                        <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                                                            MAIN
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1.5 mt-0.5">
                                                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 block tracking-wide tabular-nums font-mono">
                                                        #{account.accountNumber || "—"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </td>

                                    {/* 2. Type (REAL / DEMO) */}
                                    <td className="py-4 px-3 align-middle whitespace-nowrap">
                                        {accountType ? (
                                            <span
                                                className={cn(
                                                    "inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border",
                                                    isReal
                                                        ? "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                                                        : "bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30"
                                                )}
                                            >
                                                {accountType}
                                            </span>
                                        ) : (
                                            <span className="text-xs text-gray-400">—</span>
                                        )}
                                    </td>

                                    {/* 3. Server / Broker */}
                                    <td className="py-4 px-3 align-middle">
                                        <div className="max-w-[170px] min-w-0">
                                            <span
                                                className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate block"
                                                title={account.server || "Server Unknown"}
                                            >
                                                {account.server || "Server Unknown"}
                                            </span>
                                            <span className="text-[11px] text-gray-400 dark:text-gray-500 truncate block">
                                                {account.broker || "MetaTrader 5"}
                                            </span>
                                        </div>
                                    </td>

                                    {/* 4. Balance */}
                                    <td
                                        className="py-4 px-3 align-middle text-right whitespace-nowrap"
                                        title={
                                            !isIncludedInTotal
                                                ? "Excluded from Total Balance until synced and approved"
                                                : undefined
                                        }
                                    >
                                        <span
                                            className={cn(
                                                "text-sm font-bold tabular-nums block",
                                                isIncludedInTotal
                                                    ? "text-gray-900 dark:text-white"
                                                    : "text-gray-400 dark:text-gray-500"
                                            )}
                                        >
                                            {formatAccountBalance(balance, account.currency, account.server)}
                                        </span>
                                        {!isIncludedInTotal && balance > 0 && (
                                            <span className="text-[10px] font-medium text-amber-600/80 dark:text-amber-400/80 block">
                                                Pending
                                            </span>
                                        )}
                                        {getCurrencyInfo(account.currency, account.server).isCent && (
                                            <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500 tabular-nums block">
                                                ≈ ${convertToUsdEquivalent(balance, account.currency, account.server).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                                            </span>
                                        )}
                                    </td>

                                    {/* 5. Last Sync */}
                                    <td className="py-4 px-4 align-middle whitespace-nowrap">
                                        {isAccountSyncing ? (
                                            <div
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20 shadow-sm"
                                                title="Sync in progress via TNT Cloud Worker..."
                                            >
                                                <RefreshCw className="h-3 w-3 animate-spin text-amber-500 shrink-0" />
                                                <span>Syncing...</span>
                                            </div>
                                        ) : isLatestSyncFailed ? (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                onClick={() => setCloudSyncAccount(account)}
                                                className="h-auto p-0 group/failed flex flex-col gap-0.5 text-left cursor-pointer hover:bg-transparent items-start"
                                                title={formatSyncErrorMessage(latestJob)}
                                            >
                                                <div className="flex items-center gap-1.5">
                                                    <span className="relative flex h-2 w-2 shrink-0">
                                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                                                    </span>
                                                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400 group-hover/failed:underline flex items-center gap-1">
                                                        Sync Failed
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500 pl-3.5">
                                                    {account.lastSync
                                                        ? `Last: ${formatDistanceToNow(new Date(account.lastSync), {
                                                              addSuffix: true,
                                                              locale: enUS,
                                                          })}`
                                                        : "Never synced"}
                                                </span>
                                            </Button>
                                        ) : syncMethod.variant === "ea" ? (
                                            <div
                                                className="flex items-center gap-2"
                                                title={`Status: Active (${syncMethod.label})`}
                                            >
                                                <span className="relative flex h-2 w-2 shrink-0">
                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                                </span>
                                                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                                    {account.lastSync
                                                        ? formatDistanceToNow(new Date(account.lastSync), {
                                                              addSuffix: true,
                                                              locale: enUS,
                                                          })
                                                        : "Connected"}
                                                </span>
                                            </div>
                                        ) : syncMethod.variant === "paused" ? (
                                            <div
                                                className="flex items-center gap-2"
                                                title={`Status: ${syncMethod.label}`}
                                            >
                                                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                                                <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                                                    {syncMethod.label}
                                                </span>
                                            </div>
                                        ) : isUnderReview ? (
                                            <div
                                                className="flex items-center gap-2"
                                                title="Pending admin approval — run Cloud Sync or Trade Manager for your first MT5 sync"
                                            >
                                                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                                                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                                                    Waiting
                                                </span>
                                            </div>
                                        ) : (
                                            <div
                                                className="flex items-center gap-2"
                                                title="Run Cloud Sync or Trade Manager to import MT5 history"
                                            >
                                                <span className="h-2 w-2 rounded-full bg-gray-400 shrink-0" />
                                                <span className="text-xs font-medium text-gray-400 dark:text-gray-500">
                                                    Waiting Sync
                                                </span>
                                            </div>
                                        )}
                                    </td>

                                    {/* 7. Verification Status */}
                                    <td className="py-4 px-3 align-middle whitespace-nowrap">
                                        {renderVerificationStatus(
                                            account,
                                            accountType,
                                            isAccountVerifying,
                                            isLatestSyncFailed,
                                            latestJob
                                        )}
                                    </td>

                                    {/* 8. Actions */}
                                    <td className="py-4 pl-3 pr-5 align-middle text-right whitespace-nowrap">
                                        <div className="flex items-center justify-end gap-2.5">
                                            <Link
                                                href={`/dashboard?accountId=${account.id}`}
                                                className="text-xs font-bold text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
                                                title="View Dashboard"
                                            >
                                                Dashboard
                                            </Link>

                                            <span className="text-gray-300 dark:text-white/15 select-none text-xs">·</span>

                                            {isAccountSyncing ? (
                                                <span
                                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 cursor-not-allowed opacity-90 select-none"
                                                    title="Sync in progress"
                                                >
                                                    <RefreshCw className="h-3 w-3 animate-spin text-amber-500 shrink-0" />
                                                    <span>Syncing...</span>
                                                </span>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setCloudSyncAccount(account)}
                                                    className={cn(
                                                        "h-auto p-0 text-xs font-bold transition-colors cursor-pointer hover:bg-transparent",
                                                        isLatestSyncFailed
                                                            ? "text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300"
                                                            : "text-gold hover:text-amber-500 dark:text-amber-400 dark:hover:text-amber-300"
                                                    )}
                                                    title={isLatestSyncFailed ? "Sync failed - click to retry" : "Cloud Sync"}
                                                >
                                                    {isLatestSyncFailed ? "Retry Sync" : "Sync"}
                                                </Button>
                                            )}

                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        aria-label="Account options"
                                                        className="h-7 w-7 p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer ml-0.5"
                                                    >
                                                        <MoreVertical size={15} />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    align="end"
                                                    className="w-50 p-1.5 rounded-lg border-dashboard shadow-xl bg-white dark:bg-[#1E2028] z-[100]"
                                                >
                                                    <DropdownMenuItem
                                                        onClick={() => onSettings(account)}
                                                        className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 focus:bg-gray-50 dark:focus:bg-white/5 transition-colors"
                                                    >
                                                        <Settings size={15} className="text-gray-500" />
                                                        <span>Account Settings</span>
                                                    </DropdownMenuItem>

                                                    <DropdownMenuItem
                                                        onClick={() => onSetMain(account.id)}
                                                        disabled={isMain}
                                                        className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 focus:bg-gray-50 dark:focus:bg-white/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                                    >
                                                        <Star
                                                            size={15}
                                                            className={isMain ? "text-amber-500 fill-current" : "text-gray-500"}
                                                        />
                                                        <span>{isMain ? "Main Account" : "Set as Main"}</span>
                                                    </DropdownMenuItem>

                                                    {isAccountJobActive && (
                                                        <DropdownMenuItem
                                                            onClick={async () => {
                                                                try {
                                                                    await cancelCloudSyncJob(
                                                                        account.id,
                                                                        "Sync stopped by user.",
                                                                        { userCancelled: true }
                                                                    );
                                                                    markCloudSyncJobHandledOnClient(
                                                                        latestJob?.id
                                                                    );
                                                                    toast.info("Sync stopped");
                                                                    onUpdate();
                                                                } catch (err: any) {
                                                                    toast.error(err?.message || "Failed to stop sync.");
                                                                }
                                                            }}
                                                            className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                                                        >
                                                            <X size={15} />
                                                            <span>Cancel Sync</span>
                                                        </DropdownMenuItem>
                                                    )}

                                                    <div className="h-px bg-gray-100 dark:bg-white/5 my-1" />

                                                    {isReal && (
                                                        <DropdownMenuItem
                                                            onClick={async () => {
                                                                try {
                                                                    const res = await fetch(
                                                                        `/api/trading-accounts/${account.id}/leaderboard`,
                                                                        { method: "POST" }
                                                                    );
                                                                    const data = await res.json();
                                                                    if (!res.ok) throw new Error(data.error);
                                                                    toast.success(
                                                                        data.useForLeaderboard
                                                                            ? "Account set for leaderboard!"
                                                                            : "Account removed from leaderboard"
                                                                    );
                                                                    onUpdate();
                                                                } catch (e: any) {
                                                                    toast.error(e.message || "Failed to update");
                                                                }
                                                            }}
                                                            className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 focus:bg-gray-50 dark:focus:bg-white/5 transition-colors"
                                                        >
                                                            <Trophy
                                                                size={15}
                                                                className={
                                                                    account.useForLeaderboard ? "text-yellow-500" : "text-gray-500"
                                                                }
                                                            />
                                                            <span>
                                                                {account.useForLeaderboard
                                                                    ? "Remove from Leaderboard"
                                                                    : "Use for Leaderboard"}
                                                            </span>
                                                        </DropdownMenuItem>
                                                    )}


                                                    <DropdownMenuItem
                                                        onClick={() => onDelete(account.id)}
                                                        className="flex items-center gap-3 px-3 py-2 font-semibold text-sm cursor-pointer rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 focus:bg-red-50 dark:focus:bg-red-500/10 focus:text-red-600 transition-colors"
                                                    >
                                                        <Trash2 size={15} />
                                                        <span>Delete Account</span>
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                </div>
            </div>

            {cloudSyncAccount && (
                <CloudSyncModal
                    key={cloudSyncAccount.id}
                    isOpen={Boolean(cloudSyncAccount)}
                    onClose={() => setCloudSyncAccount(null)}
                    account={cloudSyncAccount}
                    onUpdated={onUpdate}
                    onSyncStarted={onSyncStarted}
                />
            )}
        </div>
    );
}
