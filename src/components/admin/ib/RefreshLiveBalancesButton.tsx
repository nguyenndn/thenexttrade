"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { RefreshCw, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import {
    type BalanceRefreshJobSnapshot,
    type BalanceRefreshJobStatus,
    getBalanceRefreshJobStatus,
    startBalanceRefreshBackgroundJob,
    stopBalanceRefreshBackgroundJob,
} from "@/actions/admin/ib-balance-refresh";

const POLL_INTERVAL_MS = 2000;
const isActiveStatus = (s: BalanceRefreshJobStatus) => s === "RUNNING" || s === "STOPPING";

function notifyJobFinished(job: BalanceRefreshJobSnapshot) {
    const skipped = job.skippedFreshEa > 0 ? ` · ${job.skippedFreshEa} fresh EA skipped` : "";
    if (job.status === "FAILED") {
        toast.error(job.error || "Failed to refresh live balances.");
    } else if (job.status === "STOPPED") {
        toast.success(`Stopped after ${job.checked}/${job.total} Real (${job.ok} ok, ${job.err} err)${skipped}`);
    } else {
        toast.success(`Refreshed ${job.ok}/${job.total} Real balances${job.err > 0 ? ` (${job.err} err)` : ""}${skipped}`);
    }
}

export function RefreshLiveBalancesButton() {
    const router = useRouter();
    const [job, setJob] = useState<BalanceRefreshJobSnapshot | null>(null);
    const [starting, setStarting] = useState(false);
    const wasActiveRef = useRef(false);
    const active = job ? isActiveStatus(job.status) : false;

    const applyJobUpdate = useCallback(
        (nextJob: BalanceRefreshJobSnapshot) => {
            if (isActiveStatus(nextJob.status)) {
                wasActiveRef.current = true;
            } else if (wasActiveRef.current) {
                wasActiveRef.current = false;
                router.refresh();
                notifyJobFinished(nextJob);
            }
            setJob(nextJob);
        },
        [router]
    );

    useEffect(() => {
        let cancelled = false;
        void getBalanceRefreshJobStatus().then((res) => {
            if (!cancelled && res.ok) applyJobUpdate(res.job);
        }).catch(() => {});
        return () => { cancelled = true; };
    }, [applyJobUpdate]);

    useEffect(() => {
        if (!active) return;
        let cancelled = false;
        let inFlight = false;
        const timer = setInterval(async () => {
            if (inFlight || cancelled) return;
            inFlight = true;
            try {
                const res = await getBalanceRefreshJobStatus();
                if (!cancelled && res.ok) applyJobUpdate(res.job);
            } finally {
                inFlight = false;
            }
        }, POLL_INTERVAL_MS);
        return () => { cancelled = true; clearInterval(timer); };
    }, [active, applyJobUpdate]);

    async function handleStart() {
        if (starting || active) return;
        setStarting(true);
        try {
            const res = await startBalanceRefreshBackgroundJob();
            if (!res.ok) return void toast.error(res.error || "Failed to load Real accounts.");
            if (res.alreadyRunning) return applyJobUpdate(res.job);
            if (res.job.total === 0) {
                wasActiveRef.current = false;
                setJob(res.job);
                toast.success(
                    res.job.skippedFreshEa > 0
                        ? `All ${res.job.totalEligible} Real accounts have fresh EA heartbeats (${res.job.skippedFreshEa} skipped).`
                        : "No Real accounts with saved credentials found."
                );
                return;
            }
            wasActiveRef.current = true;
            setJob(res.job);
            toast.info("Running in background — you can leave this page safely");
        } catch {
            toast.error("Failed to refresh live balances.");
        } finally {
            setStarting(false);
        }
    }

    async function handleStop() {
        try {
            const res = await stopBalanceRefreshBackgroundJob();
            if (!res.ok) return void toast.error(res.error || "Failed to stop balance refresh.");
            applyJobUpdate(res.job);
        } catch {
            toast.error("Failed to stop balance refresh.");
        }
    }

    if (active && job) {
        const isStopping = job.status === "STOPPING";
        return (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-600 dark:text-gray-300 tabular-nums">
                    <RefreshCw size={12} className="animate-spin text-amber-500 shrink-0" />
                    {`Checking ${job.checked} / ${job.total} Real · ${job.ok} ok · ${job.err} err`}
                </span>
                <Button type="button" variant="outline" size="sm" onClick={handleStop} disabled={isStopping} className="h-7 px-2.5 text-[11px]">
                    <Square size={10} />
                    {isStopping ? "Stopping" : "Stop"}
                </Button>
            </div>
        );
    }

    return (
        <div className="flex flex-wrap items-center gap-2 pt-1.5">
            <Button type="button" variant="outline" size="sm" onClick={handleStart} disabled={starting} className="h-7 px-2.5 text-[11px]">
                <RefreshCw size={12} className={starting ? "animate-spin" : undefined} />
                Refresh Live Balances
            </Button>
            {job?.completedAt && job.total > 0 && (
                <span className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
                    Last run: {job.ok}/{job.total} ok · {formatDistanceToNow(new Date(job.completedAt), { addSuffix: true })}
                </span>
            )}
        </div>
    );
}
