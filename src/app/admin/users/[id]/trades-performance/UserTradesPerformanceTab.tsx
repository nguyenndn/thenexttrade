"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type {
    AdminAccountOption,
    AdminUserTradesResponse,
    PerformancePeriod,
    PerformanceScope,
} from "@/lib/admin/users/user-performance.types";
import { buildTradesQueryString } from "./formatters";
import { PerformanceBreakdowns } from "./PerformanceBreakdowns";
import { PerformanceScopeBar } from "./PerformanceScopeBar";
import { PerformanceVerdictBanner } from "./PerformanceVerdictBanner";

export interface UserTradesPerformanceTabProps {
    userId: string;
    initialAccounts: AdminAccountOption[];
}

export function UserTradesPerformanceTab({ userId, initialAccounts }: UserTradesPerformanceTabProps) {
    const [scope, setScope] = useState<PerformanceScope>("real");
    const [accountId, setAccountId] = useState<string | null>(null);
    const [period, setPeriod] = useState<PerformancePeriod>("30d");
    const [reloadTick, setReloadTick] = useState(0);
    const [data, setData] = useState<AdminUserTradesResponse | null>(null);
    const [isFetching, setIsFetching] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        const qs = buildTradesQueryString({
            scope,
            accountId: accountId ?? undefined,
            period,
            summaryOnly: true,
        });

        setIsFetching(true);
        setError(null);

        fetch(`/api/admin/users/${encodeURIComponent(userId)}/trades?${qs}`, { signal: controller.signal })
            .then(async (res) => {
                if (!res.ok) throw new Error(`Failed to load performance summary (${res.status})`);
                return (await res.json()) as AdminUserTradesResponse;
            })
            .then((payload) => { setData(payload); setIsFetching(false); })
            .catch((err: unknown) => {
                if (controller.signal.aborted) return;
                setError(err instanceof Error ? err.message : "Unable to load performance data.");
                setIsFetching(false);
            });

        return () => controller.abort();
    }, [userId, scope, accountId, period, reloadTick]);

    const accounts = data?.accounts ?? initialAccounts;
    const effectiveScope = data?.effectiveScope ?? scope;

    return (
        <div className="space-y-4">
            <PerformanceScopeBar
                effectiveScope={effectiveScope}
                accountId={accountId}
                period={period}
                accounts={accounts}
                onScopeChange={(next) => { setScope(next); setAccountId(null); }}
                onAccountChange={setAccountId}
                onPeriodChange={setPeriod}
            />

            {error && (
                <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
                    <span className="flex items-center gap-2 font-semibold"><AlertTriangle size={15} />{error}</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)} className="h-7 px-2.5 text-xs gap-1">
                        <RefreshCw size={12} /> Retry
                    </Button>
                </div>
            )}

            {!data && isFetching ? (
                <div className="space-y-4" aria-label="Loading performance telemetry">
                    <div className="h-24 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 animate-pulse" />
                    <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">
                        {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-24 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 animate-pulse" />)}
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="h-48 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 animate-pulse" />
                        <div className="h-48 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 animate-pulse" />
                    </div>
                </div>
            ) : data ? (
                <>
                    <PerformanceVerdictBanner verdict={data.verdict} kpis={data.kpis} fallbackToDemo={data.fallbackToDemo} effectiveScope={data.effectiveScope} />
                    <PerformanceBreakdowns
                        topSymbols={data.topSymbols}
                        syncSources={data.syncSources}
                        kpis={data.kpis}
                    />
                </>
            ) : null}
        </div>
    );
}
