"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import {
    listRealAccountsForBalanceRefresh,
    refreshSingleRealAccountBalance,
} from "@/actions/admin/ib-balance-refresh";

const CONCURRENCY = 2;

export function RefreshLiveBalancesButton() {
    const router = useRouter();
    const cancelRef = useRef(false);
    const [running, setRunning] = useState(false);
    const [stopping, setStopping] = useState(false);
    const [progress, setProgress] = useState({
        total: 0,
        checked: 0,
        ok: 0,
        err: 0,
    });

    async function handleStart() {
        if (running) return;
        cancelRef.current = false;
        setStopping(false);
        setRunning(true);
        setProgress({ total: 0, checked: 0, ok: 0, err: 0 });

        try {
            const listRes = await listRealAccountsForBalanceRefresh();
            if (!listRes.ok) {
                toast.error(listRes.error || "Failed to load Real accounts.");
                return;
            }

            const { accounts, skippedFreshEa, totalEligible } = listRes;
            if (accounts.length === 0) {
                toast.success(
                    skippedFreshEa > 0
                        ? `All ${totalEligible} Real accounts have fresh EA heartbeats (${skippedFreshEa} skipped).`
                        : "No Real accounts with saved credentials found."
                );
                return;
            }

            const total = accounts.length;
            setProgress({ total, checked: 0, ok: 0, err: 0 });

            let cursor = 0;
            let okCount = 0;
            let errCount = 0;

            const worker = async () => {
                while (!cancelRef.current) {
                    const index = cursor++;
                    if (index >= total) break;
                    const acc = accounts[index];
                    try {
                        const res = await refreshSingleRealAccountBalance(acc.id);
                        if (res.ok) okCount += 1;
                        else errCount += 1;
                    } catch {
                        errCount += 1;
                    }
                    setProgress({
                        total,
                        checked: okCount + errCount,
                        ok: okCount,
                        err: errCount,
                    });
                }
            };

            await Promise.all(
                Array.from(
                    { length: Math.min(CONCURRENCY, total) },
                    () => worker()
                )
            );

            router.refresh();
            const checked = okCount + errCount;
            const skippedNote =
                skippedFreshEa > 0
                    ? ` · ${skippedFreshEa} fresh EA skipped`
                    : "";
            toast.success(
                cancelRef.current
                    ? `Stopped after ${checked}/${total} Real (${okCount} ok, ${errCount} err)${skippedNote}`
                    : `Refreshed ${okCount}/${total} Real balances${errCount > 0 ? ` (${errCount} err)` : ""}${skippedNote}`
            );
        } catch {
            toast.error("Failed to refresh live balances.");
        } finally {
            setRunning(false);
            setStopping(false);
        }
    }

    function handleStop() {
        cancelRef.current = true;
        setStopping(true);
    }

    if (running) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-600 dark:text-gray-300 tabular-nums">
                    <RefreshCw
                        size={12}
                        className="animate-spin text-amber-500 shrink-0"
                    />
                    {progress.total === 0
                        ? "Finding Real accounts..."
                        : `Checking ${progress.checked} / ${progress.total} Real · ${progress.ok} ok · ${progress.err} err`}
                </span>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleStop}
                    disabled={stopping}
                    className="h-7 px-2.5 text-[11px]"
                >
                    <Square size={10} />
                    {stopping ? "Stopping" : "Stop"}
                </Button>
            </div>
        );
    }

    return (
        <div className="pt-1.5">
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleStart}
                className="h-7 px-2.5 text-[11px]"
            >
                <RefreshCw size={12} />
                Refresh Live Balances
            </Button>
        </div>
    );
}
