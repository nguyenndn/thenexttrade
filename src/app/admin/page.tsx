import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";
import { Suspense } from "react";
import { buildEligibleJournalWhere } from "@/lib/admin/ib/eligible-volume.server";
import { getSystemCapitalOverview } from "@/lib/admin/ib/capital.server";
import Link from "next/link";
import { ArrowUpRight, Wallet } from "lucide-react";
import { RefreshLiveBalancesButton } from "@/components/admin/ib/RefreshLiveBalancesButton";
import {
    deriveCapitalSplitFallback,
    formatAccountCount,
    formatCentBreakdown,
    formatUsd,
} from "@/components/admin/ib/overview/capital-card-format";
import { AdminDashboardClient } from "@/components/admin/dashboard/AdminDashboardClient";
import { AnimatedSection } from "@/components/admin/dashboard/AnimatedSection";
import { UserGrowthChart } from "@/components/admin/charts/UserGrowthChart";
import { ContentDistributionChart } from "@/components/admin/charts/ContentDistributionChart";
import { QuickActionsWidget } from "@/components/admin/widgets/QuickActionsWidget";
import { PendingApprovalsSuspense } from "@/components/admin/dashboard/PendingApprovalsSuspense";
import { RecentIBLeadsSuspense } from "@/components/admin/dashboard/RecentIBLeadsSuspense";
import { RecentTradesSuspense } from "@/components/admin/dashboard/RecentTradesSuspense";
import { LeaderboardWidget } from "@/components/dashboard/LeaderboardWidget";

export const dynamic = "force-dynamic";

function toDailySparkline(items: { createdAt: Date }[], days = 7): number[] {
    const result = Array(days).fill(0);
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    items.forEach((item) => {
        const daysAgo = Math.floor(
            (now.getTime() - item.createdAt.getTime()) / 86400000
        );
        if (daysAgo >= 0 && daysAgo < days) result[days - 1 - daysAgo]++;
    });
    return result;
}

function calcTrend(current: number, previous: number): number | null {
    if (previous === 0) return current > 0 ? 100 : null;
    return Math.round(((current - previous) / previous) * 100);
}

const getStats = unstable_cache(
    async () => {
        const now = new Date();
        const thirtyDaysAgo = new Date(now);
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const sixtyDaysAgo = new Date(now);
        sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
        const sevenDaysAgo = new Date(now);
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const [
            usersCount,
            tradingAccountsCount,
            vipRequestsCount,
            ibLeadsCount,
            proEntitlementsCount,
            lessonsCount,
            tradingVolumeData,
            rawUserGrowth,
            categoriesDistribution,
            // Trend: previous period counts
            prevUsersCount,
            prevTradingAccountsCount,
            prevVipRequestsCount,
            // Trend: recent period counts
            recentTradingAccountsCount,
            recentVipRequestsCount,
            // Sparkline: 7-day raw data
            rawTradingAccounts7d,
            rawVipRequests7d,
            // Whole-system real capital
            systemCapital,
        ] = await Promise.all([
            // Totals
            prisma.user.count(),
            prisma.tradingAccount.count(),
            prisma.vipRequest.count(),
            prisma.ibLead.count(),
            prisma.proEntitlement.count({ where: { status: "ACTIVE" } }),
            prisma.lesson.count(),
            prisma.journalEntry.aggregate({
                where: buildEligibleJournalWhere(),
                _sum: { lotSize: true },
            }),
            prisma.user.findMany({
                where: { createdAt: { gte: thirtyDaysAgo } },
                select: { createdAt: true },
            }),
            prisma.category.findMany({
                include: { _count: { select: { articles: true } } },
            }),
            // Previous 30-day period
            prisma.user.count({
                where: { createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
            }),
            prisma.tradingAccount.count({
                where: { createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
            }),
            prisma.vipRequest.count({
                where: { createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
            }),
            // Recent 30-day period
            prisma.tradingAccount.count({
                where: { createdAt: { gte: thirtyDaysAgo } },
            }),
            prisma.vipRequest.count({
                where: { createdAt: { gte: thirtyDaysAgo } },
            }),
            // 7-day sparkline raw
            prisma.tradingAccount.findMany({
                where: { createdAt: { gte: sevenDaysAgo } },
                select: { createdAt: true },
            }),
            prisma.vipRequest.findMany({
                where: { createdAt: { gte: sevenDaysAgo } },
                select: { createdAt: true },
            }),
            getSystemCapitalOverview(),
        ]);

        // User Growth Chart (30 days)
        const userGrowthMap = new Map<string, number>();
        rawUserGrowth.forEach((user) => {
            const date = user.createdAt.toISOString().split("T")[0];
            userGrowthMap.set(date, (userGrowthMap.get(date) || 0) + 1);
        });

        const userGrowthChart = [];
        for (let i = 29; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dateStr = d.toISOString().split("T")[0];
            userGrowthChart.push({
                date: dateStr,
                count: userGrowthMap.get(dateStr) || 0,
            });
        }

        // Content Distribution
        const contentDistribution = categoriesDistribution
            .map((cat) => ({ name: cat.name, value: cat._count.articles }))
            .filter((item) => item.value > 0);

        // Sparklines
        const userSparkline = userGrowthChart.slice(-7).map((d) => d.count);
        const tradingAccountSparkline = toDailySparkline(rawTradingAccounts7d);
        const vipRequestSparkline = toDailySparkline(rawVipRequests7d);

        // Trends
        const recentUsersCount = rawUserGrowth.length;

        return {
            users: {
                total: usersCount,
                sparkline: userSparkline,
                trendPercent: calcTrend(recentUsersCount, prevUsersCount),
            },
            tradingAccounts: {
                total: tradingAccountsCount,
                sparkline: tradingAccountSparkline,
                trendPercent: calcTrend(
                    recentTradingAccountsCount,
                    prevTradingAccountsCount
                ),
            },
            vipRequests: {
                total: vipRequestsCount,
                sparkline: vipRequestSparkline,
                trendPercent: calcTrend(
                    recentVipRequestsCount,
                    prevVipRequestsCount
                ),
            },
            ibLeadsCount,
            proEntitlementsCount,
            lessonsCount,
            tradingVolume: tradingVolumeData._sum.lotSize || 0,
            userGrowthChart,
            contentDistribution,
            systemCapital,
        };
    },
    ["admin-dashboard-crm-stats-v3"],
    { revalidate: 60, tags: ["admin-stats"] }
);

export default async function AdminDashboard() {
    const stats = await getStats();

    return (
        <div className="space-y-6 pb-10">
            {/* Zone 1: Welcome + Hero Stats + Compact Stats */}
            <AdminDashboardClient
                users={{
                    value: stats.users.total,
                    sparkline: stats.users.sparkline,
                    trendPercent: stats.users.trendPercent,
                }}
                tradingAccounts={{
                    value: stats.tradingAccounts.total,
                    sparkline: stats.tradingAccounts.sparkline,
                    trendPercent: stats.tradingAccounts.trendPercent,
                }}
                vipRequests={{
                    value: stats.vipRequests.total,
                    sparkline: stats.vipRequests.sparkline,
                    trendPercent: stats.vipRequests.trendPercent,
                }}
                ibLeadsCount={stats.ibLeadsCount}
                proEntitlementsCount={stats.proEntitlementsCount}
                lessonsCount={stats.lessonsCount}
                tradingVolume={stats.tradingVolume}
            />

            {/* Zone 2: System Total Capital (all live accounts, demo excluded) */}
            <AnimatedSection delay={0.45}>
                <SystemCapitalRow {...stats.systemCapital} />
            </AnimatedSection>

            {/* Zone 3: Quick Actions (horizontal) */}
            <AnimatedSection delay={0.5}>
                <QuickActionsWidget />
            </AnimatedSection>

            {/* Zone 4: Charts */}
            <AnimatedSection delay={0.6}>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="lg:col-span-2">
                        <UserGrowthChart data={stats.userGrowthChart} />
                    </div>
                    <ContentDistributionChart
                        data={stats.contentDistribution}
                    />
                </div>
            </AnimatedSection>

            {/* Zone 5: Activity Widgets */}
            <AnimatedSection delay={0.8}>
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-4">
                    <Suspense fallback={<WidgetSkeleton />}>
                        <PendingApprovalsSuspense />
                    </Suspense>
                    <Suspense fallback={<WidgetSkeleton />}>
                        <RecentIBLeadsSuspense />
                    </Suspense>
                    <Suspense fallback={<WidgetSkeleton />}>
                        <RecentTradesSuspense />
                    </Suspense>
                    <Suspense fallback={<WidgetSkeleton />}>
                        <LeaderboardWidget />
                    </Suspense>
                </div>
            </AnimatedSection>
        </div>
    );
}

function SystemCapitalRow(capital: Awaited<ReturnType<typeof getSystemCapitalOverview>>) {
    const counts = capital.accountCounts;
    const { nonUsdStandardCurrencies } = deriveCapitalSplitFallback(capital.currencyBreakdown);
    const metrics = [
        {
            label: "Standard",
            value: capital.standardCapitalUSD,
            count: capital.standardAccountsCount,
            detail: nonUsdStandardCurrencies.join(" · ") || "USD",
            equity: capital.standardEquityUSD,
        },
        {
            label: "Cent",
            value: capital.centCapitalUSD,
            count: capital.centAccountsCount,
            detail: formatCentBreakdown(capital.centByCurrency),
            equity: capital.centEquityUSD,
        },
        {
            label: "Total equity",
            value: capital.reportedEquityUSD,
            detail: "Live accounts only",
        },
    ];

    return (
        <section aria-label="System capital" className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#1E2028] tabular-nums">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4">
                <Link href="/admin/users" className="group flex items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-amber-500">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                        <Wallet size={16} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <p className="text-base sm:text-xl font-black leading-none text-gray-800 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 break-all">
                            {formatUsd(capital.reportedCapitalUSD)}
                        </p>
                        <div className="mt-1 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                            Total Capital <ArrowUpRight size={13} aria-hidden="true" />
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            {counts.liveAccounts} live · {counts.demoAccounts} demo excluded
                        </p>
                    </div>
                </Link>
                {metrics.map(({ label, value, count, detail, equity }) => (
                    <div
                        key={label}
                        className="min-w-0 border-t border-gray-200 pt-3 dark:border-white/10 sm:border-t-0 sm:pt-0 sm:even:border-l sm:even:pl-4 lg:border-l lg:pl-4"
                        title={equity === undefined ? undefined : `${label} equity: ${formatUsd(equity)}`}
                    >
                        <p className="text-base sm:text-xl font-black leading-none text-gray-800 dark:text-white break-all">
                            {formatUsd(value)}
                        </p>
                        <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                            {label}{count !== undefined && ` · ${formatAccountCount(count)}`}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 break-words">{detail}</p>
                    </div>
                ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-gray-200 px-4 py-2.5 text-xs text-gray-500 dark:border-white/10 dark:text-gray-400 [&>div]:pt-0">
                <p>Updated in 24h · {counts.connectedLiveAccounts24h}/{counts.liveAccounts} live accounts · {formatUsd(capital.freshCapitalUSD)}</p>
                <RefreshLiveBalancesButton />
            </div>
        </section>
    );
}

function WidgetSkeleton() {
    return (
        <div className="bg-white dark:bg-[#1E2028] p-6 rounded-xl border border-gray-200 dark:border-white/10 shadow-sm h-full min-h-[350px] flex items-center justify-center animate-pulse">
            <div className="w-full space-y-4">
                <div className="h-6 bg-gray-200 dark:bg-white/5 rounded-lg w-1/3 mx-auto mb-8" />
                {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex gap-4 items-center">
                        <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-white/5" />
                        <div className="flex-1 space-y-2">
                            <div className="h-4 bg-gray-200 dark:bg-white/5 rounded-lg w-2/3" />
                            <div className="h-3 bg-gray-200 dark:bg-white/5 rounded-lg w-1/2" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
