"use client";

import { useEffect, useState, useTransition } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/Dialog";
import { SyncHealthSummaryCard } from "./SyncHealthSummaryCard";
import { SyncHealthAccountRow } from "./SyncHealthAccountRow";
import { RefreshCw, Activity } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { CanonicalSyncSource } from "@/lib/sync/sync-source";

interface SyncHealthSummary {
    totalAccounts: number;
    healthy: number;
    needsAttention: number;
    neverSynced: number;
    stale: number;
    disconnected: number;
}

interface SyncHealthAccountItem {
    accountId: string;
    accountNumber: string | null;
    broker: string | null;
    name: string;
    source: CanonicalSyncSource | "TNT_CONNECT";
    health: {
        status: string;
        label: string;
        description: string;
        lastHeartbeatAt: string | null;
        lastSyncAt: string | null;
    };
    nextAction?: {
        label: string;
        href?: string;
        action?:
            | "open_sync_setup"
            | "sync_first_trades"
            | "reconnect"
            | "contact_support";
    };
}

interface SyncHealthResponse {
    summary: SyncHealthSummary;
    accounts: SyncHealthAccountItem[];
}

interface SyncHealthCenterProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onActionTrigger?: (action: string) => void;
}

export function SyncHealthCenter({
    isOpen,
    onOpenChange,
    onActionTrigger,
}: SyncHealthCenterProps) {
    const [data, setData] = useState<SyncHealthResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [isPending, startTransition] = useTransition();

    const fetchHealth = async () => {
        setLoading(true);
        try {
            const res = await fetch("/api/sync/health");
            if (res.ok) {
                const json = (await res.json()) as SyncHealthResponse;
                setData(json);
            }
        } catch {
            setData(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            fetchHealth();
        }
    }, [isOpen]);

    const handleRefresh = () => {
        startTransition(async () => {
            await fetchHealth();
        });
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl p-4 sm:p-6 bg-white dark:bg-[#1E2028] border-dashboard dark:border-white/[0.08] overflow-hidden rounded-2xl">
                <DialogHeader className="border-b border-dashboard/80 dark:border-white/[0.08] pb-3 space-y-0 text-left flex flex-row items-center justify-between gap-2 pr-8 sm:pr-9">
                    <div className="min-w-0">
                        <DialogTitle className="flex items-center gap-2 text-base sm:text-[17px] font-bold leading-snug text-gray-800 dark:text-white min-w-0">
                            <Activity
                                className="text-amber-500 animate-pulse shrink-0"
                                size={18}
                            />
                            <span className="truncate">Sync Health Center</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Monitor and troubleshoot your MetaTrader 5 account
                            data feeds.
                        </DialogDescription>
                    </div>
                    <Button
                        variant="outline"
                        onClick={handleRefresh}
                        disabled={loading || isPending}
                        aria-label="Refresh"
                        className="shrink-0 flex items-center gap-1.5 h-8 rounded-lg border-dashboard bg-white dark:bg-white/[0.04] text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/[0.08]"
                    >
                        <RefreshCw
                            size={12}
                            className={
                                loading || isPending ? "animate-spin" : ""
                            }
                        />
                        <span className="hidden min-[400px]:inline">Refresh</span>
                    </Button>
                </DialogHeader>

                <div className="max-h-[65vh] overflow-y-auto mt-4 space-y-6 pr-1">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-16 space-y-3">
                            <RefreshCw
                                size={32}
                                className="animate-spin text-amber-500"
                            />
                            <p className="text-xs text-gray-400 dark:text-gray-500 font-semibold">
                                Loading sync diagnostics...
                            </p>
                        </div>
                    ) : !data || data.accounts.length === 0 ? (
                        <div className="text-center py-12">
                            <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                                No accounts found. Add a trading account to
                                track sync health.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Summary Dashboard */}
                            <SyncHealthSummaryCard summary={data.summary} />

                            {/* Accounts List */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                    Account Connection Details
                                </h3>
                                <div className="space-y-3">
                                    {data.accounts.map((account) => (
                                        <SyncHealthAccountRow
                                            key={account.accountId}
                                            account={account}
                                            onActionTrigger={(action) => {
                                                onOpenChange(false);
                                                if (onActionTrigger) {
                                                    onActionTrigger(action);
                                                }
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
