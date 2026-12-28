"use client";

import {
    AlertTriangle,
    ArrowRight,
    BarChart3,
    Calendar,
    LayoutDashboard,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { DateRangePicker } from "@/components/ui/DateRangePicker";
import { IbTargetTrackerHero } from "@/components/admin/ib/IbTargetTrackerHero";
import { IbPendingRequestsCard } from "@/components/admin/ib/IbPendingRequestsCard";
import { IbFunnelAndProductsTab } from "@/components/admin/ib/IbFunnelAndProductsTab";
import { IbOverviewKpiGrid } from "@/components/admin/ib/overview/IbOverviewKpiGrid";
import type { IbProductAdoptionItem } from "@/lib/admin/ib/overview-math";
import type { IbPipelineItem } from "@/lib/admin/ib/ib-monitor.types";
import type { OperationalAccountCounts } from "@/lib/operational-account-counts";

interface OverviewStats {
    totalLeads: number;
    pendingRequests: number;
    requestsInRange?: number;
    verifiedUsers: number;
    activeProUsers: number;
    confirmedIbProUsers?: number;
    trialOrManualProUsers?: number;
    graceUsers: number;
    revokedUsers: number;
    activeAccounts?: number;
    activeAccounts24h?: number;
    accountCounts?: OperationalAccountCounts;
    reportedCapitalUSD?: number | null;
    freshCapitalUSD?: number | null;
    reportedEquityUSD?: number | null;
    standardCapitalUSD?: number;
    standardEquityUSD?: number;
    standardAccountsCount?: number;
    centCapitalUSD?: number;
    centEquityUSD?: number;
    centAccountsCount?: number;
    centByCurrency?: Record<string, number>;
    currencyBreakdown?: Record<string, number>;
    freshCurrencyBreakdown?: Record<string, number>;
    equityCurrencyBreakdown?: Record<string, number>;
    totalLots?: number;
    nonIbLots?: number;
    estimatedCommissionUSD?: number;
    ibNetProfitUSD?: number;
    centLotsStd?: number;
    usdLotsStd?: number;
    totalTrades?: number;
    totalLots30d?: number;
    totalTrades30d?: number;
    staleAccounts?: number;
    disconnectedAccounts?: number;
    vipUsersWithoutFirstSync?: number;
    activeToolUsers?: number;
    duplicateAccountWarnings?: number;
    rangeLabel?: string;
    rangeStartIso?: string | null;
    rangeEndIso?: string | null;
    averageCommissionPerLot?: number;
    effectiveCommissionPerLot?: number;
    outOfIbActiveRatio?: number;
    outOfIbActiveCount?: number;
    totalActiveUsers?: number;
    productAdoption?: IbProductAdoptionItem[];
}

interface LeadStats {
    totalLeads: number;
    leads30d: number;
    leads7d: number;
    convertedLeads: number;
    conversionRate: number;
    leadsByBroker: Array<{ broker: string; count: number }>;
    leadsBySource: Array<{ source: string; count: number }>;
}

interface VipStats {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
}

interface Props {
    rangeFilter?: { range?: string; from?: string; to?: string };
    range?: "7d" | "30d" | "all";
    overview: OverviewStats | null;
    leadStats: LeadStats | null;
    vipStats: VipStats | null;
    pendingRequests?: IbPipelineItem[];
}

export function IbOverviewClient({
    rangeFilter,
    range,
    overview,
    leadStats,
    vipStats,
    pendingRequests = [],
}: Props) {
    const router = useRouter();
    const now = new Date();
    const effectiveRange = rangeFilter?.range || range;
    const currentRange = (() => {
        if (rangeFilter?.from && rangeFilter?.to) {
            const start = new Date(rangeFilter.from);
            const end = new Date(rangeFilter.to);
            if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
                return { start, end };
            }
        }
        if (effectiveRange === "all") {
            return { start: new Date(2025, 0, 1), end: now };
        }
        if (effectiveRange === "7d" || effectiveRange === "30d") {
            const days = effectiveRange === "7d" ? 7 : 30;
            return {
                start: new Date(now.getTime() - days * 24 * 60 * 60 * 1000),
                end: now,
            };
        }
        // Default: current month to date (from the 1st to today)
        return {
            start: new Date(now.getFullYear(), now.getMonth(), 1),
            end: now,
        };
    })();

    const handleDateChange = (newRange: { start: Date; end: Date }) => {
        if (
            newRange.start.getFullYear() === 2025 &&
            newRange.start.getMonth() === 0 &&
            newRange.start.getDate() === 1
        ) {
            router.push("/admin/ib?range=all");
            return;
        }
        router.push(
            `/admin/ib?from=${format(newRange.start, "yyyy-MM-dd")}&to=${format(newRange.end, "yyyy-MM-dd")}`
        );
    };

    if (!overview || !leadStats || !vipStats) {
        return (
            <div className="text-center py-16 text-gray-500 dark:text-gray-400">
                Unable to load IB data. Please check your admin permissions.
            </div>
        );
    }

    const rangeLabel =
        overview.rangeLabel ||
        (rangeFilter?.from && rangeFilter?.to
            ? `${format(new Date(rangeFilter.from), "MMM dd, yyyy")} - ${format(new Date(rangeFilter.to), "MMM dd, yyyy")}`
            : effectiveRange === "7d"
              ? "last 7 days"
              : effectiveRange === "all"
                ? "all time"
                : effectiveRange === "30d"
                  ? "last 30 days"
                  : "this month");

    const confirmedIbProUsers =
        overview.confirmedIbProUsers ?? overview.verifiedUsers;
    const trialOrManualProUsers = overview.trialOrManualProUsers ?? 0;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500 dark:text-gray-400">
                    <Calendar size={13} />
                    <span>Showing:</span>
                    <span className="text-gray-800 dark:text-gray-200 capitalize">
                        {rangeLabel}
                    </span>
                </div>
                <DateRangePicker
                    value={currentRange}
                    onChange={handleDateChange}
                />
            </div>

            <IbTargetTrackerHero
                currentLots={overview.totalLots ?? 0}
                nonIbLots={overview.nonIbLots}
                estimatedCommissionUSD={overview.estimatedCommissionUSD}
                ibNetProfitUSD={overview.ibNetProfitUSD}
                centLotsStd={overview.centLotsStd}
                usdLotsStd={overview.usdLotsStd}
                rangeLabel={rangeLabel}
                rangeStartIso={overview.rangeStartIso}
                rangeEndIso={overview.rangeEndIso}
                targetRevenueUSD={10000}
                commissionPerLot={
                    overview.effectiveCommissionPerLot ??
                    overview.averageCommissionPerLot ??
                    17.0
                }
            />

            <Tabs
                defaultValue="overview"
                className="mt-2"
                tabsId="ib-overview-tabs"
            >
                <div className="overflow-x-auto scrollbar-hide flex">
                    <TabsList className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg p-1 gap-1 shrink-0">
                        {[
                            {
                                id: "overview",
                                label: "Overview",
                                icon: LayoutDashboard,
                            },
                            {
                                id: "funnel",
                                label: "Funnel & Products",
                                icon: BarChart3,
                            },
                        ].map(({ id, label, icon: Icon }) => (
                            <TabsTrigger
                                key={id}
                                value={id}
                                className="px-4 py-1.5 rounded-sm text-sm font-bold whitespace-nowrap border border-transparent hover:border-gray-200 dark:border-white/10 dark:hover:border-white/10 flex items-center gap-2"
                                activeIndicatorClassName="!bg-gradient-to-r from-gold to-amber-600 shadow-md shadow-amber-500/20 border-0"
                                activeTextClassName="!text-white"
                            >
                                <Icon size={15} />
                                <span className="whitespace-nowrap">{label}</span>
                            </TabsTrigger>
                        ))}
                    </TabsList>
                </div>

                <TabsContent
                    value="overview"
                    className="mt-6 space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300"
                >
                    {(overview.vipUsersWithoutFirstSync || 0) > 0 && (
                        <Link
                            href="/admin/ib/traders?vip=ACTIVE&accountHealth=NEVER_SYNCED"
                            className="flex items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-white dark:bg-[#1E2028] p-4 shadow-sm hover:shadow-md hover:border-amber-500/50 transition-all group"
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/20">
                                    <AlertTriangle size={18} />
                                </div>
                                <span className="font-bold text-sm text-gray-900 dark:text-white tabular-nums">
                                    {overview.vipUsersWithoutFirstSync} active
                                    VIP user
                                    {overview.vipUsersWithoutFirstSync === 1
                                        ? ""
                                        : "s"}{" "}
                                    have not completed a first sync.
                                </span>
                            </div>
                            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 group-hover:underline inline-flex items-center gap-1">
                                Review traders <ArrowRight size={13} />
                            </span>
                        </Link>
                    )}

                    <IbOverviewKpiGrid
                        activeProUsers={overview.activeProUsers}
                        confirmedIbProUsers={confirmedIbProUsers}
                        trialOrManualProUsers={trialOrManualProUsers}
                        graceUsers={overview.graceUsers}
                        freshCapitalUSD={overview.freshCapitalUSD}
                        reportedCapitalUSD={overview.reportedCapitalUSD}
                        reportedEquityUSD={overview.reportedEquityUSD}
                        standardCapitalUSD={overview.standardCapitalUSD}
                        standardEquityUSD={overview.standardEquityUSD}
                        standardAccountsCount={overview.standardAccountsCount}
                        centCapitalUSD={overview.centCapitalUSD}
                        centEquityUSD={overview.centEquityUSD}
                        centAccountsCount={overview.centAccountsCount}
                        centByCurrency={overview.centByCurrency}
                        currencyBreakdown={overview.currencyBreakdown}
                        freshCurrencyBreakdown={overview.freshCurrencyBreakdown}
                        accountCounts={overview.accountCounts}
                        activeAccounts24h={overview.activeAccounts24h}
                        staleAccounts={overview.staleAccounts}
                        disconnectedAccounts={overview.disconnectedAccounts}
                        duplicateAccountWarnings={
                            overview.duplicateAccountWarnings
                        }
                        outOfIbActiveRatio={overview.outOfIbActiveRatio}
                        outOfIbActiveCount={overview.outOfIbActiveCount}
                        totalActiveUsers={overview.totalActiveUsers}
                    />

                    <IbPendingRequestsCard pendingRequests={pendingRequests} />
                </TabsContent>

                <TabsContent value="funnel" className="mt-6">
                    <IbFunnelAndProductsTab
                        rangeLabel={rangeLabel}
                        leadStats={leadStats}
                        vipStats={vipStats}
                        confirmedIbProUsers={confirmedIbProUsers}
                        trialOrManualProUsers={trialOrManualProUsers}
                        graceUsers={overview.graceUsers}
                        activeToolUsers={overview.activeToolUsers ?? 0}
                        productAdoption={overview.productAdoption}
                    />
                </TabsContent>
            </Tabs>
        </div>
    );
}
