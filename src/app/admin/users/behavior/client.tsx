"use client";

import { useState, useEffect, useTransition, useRef, useCallback } from "react";
import { AlertCircle, TrendingUp, Users } from "lucide-react";
import { toast } from "sonner";
import {
    SyncFilterToolbar,
    type StatusFilterOption,
    type TypeFilterOption,
} from "@/components/admin/SyncFilterToolbar";
import { PaginationControl } from "@/components/ui/PaginationControl";
import { BehaviorStatsGrid } from "@/components/admin/behavior/BehaviorStatsGrid";
import { NeedsAttentionTable } from "@/components/admin/behavior/NeedsAttentionTable";
import { ValueRadarTable } from "@/components/admin/behavior/ValueRadarTable";
import { BehaviorTableSkeleton } from "@/components/admin/behavior/BehaviorTableSkeleton";
import { markUserContacted } from "@/actions/admin-activation";
import { getBehaviorSegments, type GetBehaviorSegmentsResult } from "./actions";

type BehaviorTabKey = "needs-attention" | "value";

const GROUP_OPTIONS: TypeFilterOption[] = [
    { value: "ALL", label: "All Groups" },
    { value: "REGISTERED_NEVER_TRADED", label: "Never Synced" },
    { value: "LOSING_STREAK", label: "Losing Streak" },
    { value: "WINNING_STREAK", label: "Winning Streak" },
    { value: "TRADING_WELL", label: "Steady Trader" },
    { value: "NEUTRAL", label: "Neutral" },
];

interface BehaviorConsoleClientProps {
    initialData: GetBehaviorSegmentsResult["data"] | null;
    initialTab?: BehaviorTabKey;
    initialGroup?: string;
    initialSearch?: string;
    initialPage?: number;
    initialPageSize?: number;
}

export function BehaviorConsoleClient({
    initialData,
    initialTab = "needs-attention",
    initialGroup = "ALL",
    initialSearch = "",
    initialPage = 1,
    initialPageSize = 20,
}: BehaviorConsoleClientProps) {
    const [activeTab, setActiveTab] = useState<BehaviorTabKey>(initialTab);
    const [searchInput, setSearchInput] = useState(initialSearch);
    const [appliedSearch, setAppliedSearch] = useState(initialSearch);
    const [groupFilter, setGroupFilter] = useState(initialGroup);
    const [page, setPage] = useState(initialPage);
    const [pageSize, setPageSize] = useState(initialPageSize);
    const [isLoading, setIsLoading] = useState(!initialData);
    const [data, setData] = useState<GetBehaviorSegmentsResult["data"] | null>(
        initialData
    );
    const [isPending, startTransition] = useTransition();
    const skippedFirstMount = useRef(Boolean(initialData));

    const syncUrlParams = useCallback(
        (next: {
            tab: BehaviorTabKey;
            search: string;
            group: string;
            page: number;
            pageSize: number;
        }) => {
            if (typeof window === "undefined") return;
            const params = new URLSearchParams(window.location.search);
            if (next.tab === "value") {
                params.set("tab", "radar");
            } else {
                params.delete("tab");
            }
            if (next.group !== "ALL") {
                params.set("group", next.group);
            } else {
                params.delete("group");
            }
            if (next.search.trim()) {
                params.set("q", next.search.trim());
            } else {
                params.delete("q");
            }
            if (next.page > 1) {
                params.set("page", String(next.page));
            } else {
                params.delete("page");
            }
            if (next.pageSize !== 20) {
                params.set("pageSize", String(next.pageSize));
            } else {
                params.delete("pageSize");
            }
            const query = params.toString();
            const nextUrl = query
                ? `${window.location.pathname}?${query}`
                : window.location.pathname;
            window.history.replaceState(null, "", nextUrl);
        },
        []
    );

    const fetchSegments = useCallback(
        async (override?: {
            tab?: BehaviorTabKey;
            search?: string;
            group?: string;
            nextPage?: number;
            nextPageSize?: number;
        }) => {
            const targetTab = override?.tab ?? activeTab;
            const targetSearch = override?.search ?? appliedSearch;
            const targetGroup = override?.group ?? groupFilter;
            const targetPage = override?.nextPage ?? page;
            const targetPageSize = override?.nextPageSize ?? pageSize;

            setIsLoading(true);
            try {
                const res = await getBehaviorSegments({
                    tab: targetTab,
                    search: targetSearch,
                    groupFilter: targetGroup,
                    page: targetPage,
                    pageSize: targetPageSize,
                });
                if (res.success && res.data) {
                    setData(res.data);
                    syncUrlParams({
                        tab: targetTab,
                        search: targetSearch,
                        group: targetGroup,
                        page: res.data.page,
                        pageSize: res.data.pageSize,
                    });
                } else {
                    toast.error(
                        res.error || "Failed to load trader behavior data"
                    );
                }
            } catch (err: unknown) {
                toast.error(
                    err instanceof Error
                        ? err.message
                        : "Network error loading behavior data"
                );
            } finally {
                setIsLoading(false);
            }
        },
        [activeTab, appliedSearch, groupFilter, page, pageSize, syncUrlParams]
    );

    useEffect(() => {
        if (skippedFirstMount.current) {
            skippedFirstMount.current = false;
            return;
        }
        syncUrlParams({
            tab: activeTab,
            search: appliedSearch,
            group: groupFilter,
            page,
            pageSize,
        });
        void fetchSegments();
    }, [activeTab, appliedSearch, groupFilter, page, pageSize, fetchSegments, syncUrlParams]);

    const handleMarkContacted = (signalId?: string | null) => {
        if (!signalId) return;
        startTransition(async () => {
            const res = await markUserContacted(signalId);
            if (res.success) {
                toast.success("Trader marked as contacted");
                await fetchSegments();
            } else {
                toast.error(res.error || "Failed to mark contacted");
            }
        });
    };

    const handleKpiSelect = (next: {
        tab: BehaviorTabKey;
        group: string;
    }) => {
        if (next.tab === activeTab && next.group === groupFilter) return;
        setActiveTab(next.tab);
        setGroupFilter(next.group);
        setPage(1);
    };

    const summary = data?.metricsSummary;
    const statusTabs: StatusFilterOption[] = [
        {
            key: "needs-attention",
            label: "Needs Attention",
            count: summary?.needsAttentionCount ?? 0,
            icon: AlertCircle,
        },
        {
            key: "value",
            label: "Value Radar",
            count: summary?.valueTradersCount ?? 0,
            icon: TrendingUp,
        },
    ];

    return (
        <div className="space-y-6">
            <BehaviorStatsGrid
                summary={summary}
                activeTab={activeTab}
                activeGroup={groupFilter}
                onSelectFilter={handleKpiSelect}
            />

            <SyncFilterToolbar
                search={searchInput}
                onSearchChange={setSearchInput}
                onSearchSubmit={() => {
                    const nextSearch = searchInput.trim();
                    if (nextSearch === appliedSearch && page === 1) {
                        void fetchSegments({ search: nextSearch, nextPage: 1 });
                    } else {
                        setAppliedSearch(nextSearch);
                        setPage(1);
                    }
                }}
                onClearSearch={() => {
                    setSearchInput("");
                    if (appliedSearch === "" && page === 1) {
                        void fetchSegments({ search: "", nextPage: 1 });
                    } else {
                        setAppliedSearch("");
                        setPage(1);
                    }
                }}
                statusTabs={statusTabs}
                activeStatus={activeTab}
                onStatusChange={(val) => {
                    const nextTab = val as BehaviorTabKey;
                    if (nextTab === activeTab) return;
                    setActiveTab(nextTab);
                    setPage(1);
                }}
                typeValue={groupFilter}
                typeOptions={GROUP_OPTIONS}
                onTypeChange={(val) => {
                    if (val === groupFilter) return;
                    setGroupFilter(val);
                    setPage(1);
                }}
                typeLabel="Group:"
                onRefresh={() => void fetchSegments()}
                isRefreshing={isLoading || isPending}
                tabsId="admin-trader-behavior-tabs"
            />

            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] shadow-sm overflow-hidden">
                {isLoading ? (
                    <BehaviorTableSkeleton />
                ) : !data || data.items.length === 0 ? (
                    <div className="py-16 px-4 text-center space-y-2">
                        <Users
                            size={34}
                            className="mx-auto text-gray-300 dark:text-gray-600"
                        />
                        <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                            No traders match the current filter
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            Try switching behavior groups or clearing the search
                            filter.
                        </p>
                    </div>
                ) : activeTab === "needs-attention" ? (
                    <NeedsAttentionTable
                        items={data.items}
                        isPending={isPending}
                        onMarkContacted={handleMarkContacted}
                    />
                ) : (
                    <ValueRadarTable items={data.items} />
                )}

                {data && data.totalCount > 0 && (
                    <div className="border-t border-gray-200 dark:border-white/10 px-4 bg-gray-50/40 dark:bg-white/[0.01]">
                        <PaginationControl
                            currentPage={data.page}
                            totalPages={data.totalPages}
                            pageSize={data.pageSize}
                            totalItems={data.totalCount}
                            itemName="traders"
                            onPageChange={(nextP) => setPage(nextP)}
                            onPageSizeChange={(nextSize) => {
                                setPageSize(nextSize);
                                setPage(1);
                            }}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
