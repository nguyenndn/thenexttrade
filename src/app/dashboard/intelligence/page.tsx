import { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { parseLocalStartOfDay, parseLocalEndOfDay } from "@/lib/utils";
import { getUserTradingDataState } from "@/lib/trading-data-state";
import { getIntelligenceData, getScoreHistory } from "@/lib/smart-analytics";
import { getWinLossBehavioralMirror } from "@/lib/analytics/win-loss-mirror.server";
import { calculatePsychologyDiagnostic } from "@/lib/analytics/psychology-engine.server";
import {
    IntelligenceDashboard,
    IntelligenceProSections,
} from "@/components/analytics/IntelligenceDashboard";
import { DashboardFilter } from "@/components/dashboard/DashboardFilter";
import { TabBar } from "@/components/ui/TabBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { ANALYTICS_TABS } from "@/config/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Trading Intelligence & Leak Radar | TheNextTrade",
    description: "Execution leak radar, discipline scoring, and behavioral pattern detection from your trade telemetry.",
};

export default async function IntelligencePage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const resolvedParams = await searchParams;
    const user = await getAuthUser();

    if (!user) {
        redirect("/auth/login");
    }
    // Account filter (Priority 1: Main Account from /dashboard/accounts).
    // Both queries are independent — resolve them together.
    const [tradingDataState, userAccounts] = await Promise.all([
        getUserTradingDataState(user.id),
        prisma.tradingAccount.findMany({
            where: { userId: user.id },
            select: { id: true, timezone: true },
        }),
    ]);

    const rawAccountId =
        typeof resolvedParams?.accountId === "string"
            ? resolvedParams.accountId
            : undefined;
    const normalizedAccountId =
        rawAccountId && rawAccountId !== "all" ? rawAccountId : undefined;

    let accountId: string | undefined;
    if (rawAccountId === "all") {
        accountId = undefined;
    } else if (normalizedAccountId) {
        accountId = userAccounts.some((a) => a.id === normalizedAccountId)
            ? normalizedAccountId
            : undefined;
    } else {
        const cookieStore = await cookies();
        const rawLastAccountId = cookieStore.get("last_account_id")?.value;
        const validLastAccountId =
            rawLastAccountId &&
            userAccounts.some((a) => a.id === rawLastAccountId)
                ? rawLastAccountId
                : undefined;
        const { resolveDefaultAccountId } = await import(
            "@/actions/main-account"
        );
        const resolvedDefault = await resolveDefaultAccountId(
            user.id,
            validLastAccountId
        );
        accountId =
            resolvedDefault &&
            userAccounts.some((a) => a.id === resolvedDefault)
                ? resolvedDefault
                : undefined;
    }

    // Date range
    const startDateParam = resolvedParams?.from as string;
    const endDateParam = resolvedParams?.to as string;

    const accountTimezone = accountId
        ? userAccounts.find((a) => a.id === accountId)?.timezone || undefined
        : undefined;

    const startDate = parseLocalStartOfDay(startDateParam, accountTimezone);
    const endDate = parseLocalEndOfDay(endDateParam, accountTimezone);

    // Calculate previous period (equal length, immediately before current)
    let prevStartDate: Date | undefined;
    let prevEndDate: Date | undefined;
    if (startDate && endDate) {
        const periodMs = endDate.getTime() - startDate.getTime();
        prevEndDate = new Date(startDate.getTime() - 1); // 1ms before current start
        prevStartDate = new Date(prevEndDate.getTime() - periodMs);
    }

    return (
        <div className="space-y-2 md:space-y-4">
            <PageHeader
                title="Trading Intelligence"
                description="Execution leak radar, discipline scoring, and behavioral pattern detection from your trade history."
                hideDescriptionOnMobile
            >
                {tradingDataState.hasTradeData && (
                    <DashboardFilter
                        currentAccountId={
                            rawAccountId === "all"
                                ? "all"
                                : (accountId ?? undefined)
                        }
                    />
                )}
            </PageHeader>
            <div className="mb-0 md:mb-4">
                <TabBar tabs={ANALYTICS_TABS} />
            </div>
            <Suspense
                key={JSON.stringify(resolvedParams)}
                fallback={<IntelligenceLoadingSkeleton />}
            >
                <IntelligenceDataLoader
                    userId={user.id}
                    accountId={accountId}
                    startDate={startDate}
                    endDate={endDate}
                    prevStartDate={prevStartDate}
                    prevEndDate={prevEndDate}
                    timezone={accountTimezone}
                    dateFrom={startDateParam}
                    dateTo={endDateParam}
                />
            </Suspense>
        </div>
    );
}

async function IntelligenceDataLoader({
    userId,
    accountId,
    startDate,
    endDate,
    prevStartDate,
    prevEndDate,
    timezone,
    dateFrom,
    dateTo,
}: {
    userId: string;
    accountId?: string;
    startDate?: Date;
    endDate?: Date;
    prevStartDate?: Date;
    prevEndDate?: Date;
    timezone?: string;
    dateFrom?: string;
    dateTo?: string;
}) {
    // Fetch current data, previous period data, score history, win/loss mirror, and psychology diagnostic in parallel
    const [data, previousData, scoreHistory, winLossMirror, psychologyReport] = await Promise.all([
        getIntelligenceData(userId, accountId, startDate, endDate, timezone),
        prevStartDate && prevEndDate
            ? getIntelligenceData(
                  userId,
                  accountId,
                  prevStartDate,
                  prevEndDate,
                  timezone
              )
            : Promise.resolve(null),
        getScoreHistory(userId, accountId, 12),
        getWinLossBehavioralMirror(userId, accountId, startDate, endDate, timezone),
        calculatePsychologyDiagnostic(userId, accountId, timezone, startDate, endDate),
    ]);

    return (
        <>
            <IntelligenceDashboard
                data={data}
                previousData={previousData}
                scoreHistory={scoreHistory}
                winLossMirror={winLossMirror}
                psychologyReport={psychologyReport}
                accountId={accountId}
                timezone={timezone}
                dateFrom={dateFrom}
                dateTo={dateTo}
                prevDateFrom={prevStartDate?.toISOString().split("T")[0]}
                prevDateTo={prevEndDate?.toISOString().split("T")[0]}
            />

            {/* Pro-gated: Edge Leak Detector & Rule Violation Tracker (avoids consecutive duplicate locked ProGate teasers on mobile) */}
            <IntelligenceProSections data={data} accountId={accountId} />
        </>
    );
}

function IntelligenceLoadingSkeleton() {
    return (
        <div className="space-y-2 md:space-y-4 animate-in fade-in">
            <div className="flex items-center gap-1.5 sm:gap-3">
                <div className="h-6 w-40 bg-gray-200 dark:bg-white/5 rounded-lg animate-pulse" />
                <div className="h-6 w-20 bg-gray-200 dark:bg-white/5 rounded-lg animate-pulse" />
            </div>
            <div className="h-20 bg-gray-200 dark:bg-white/5 rounded-xl animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2 md:gap-4">
                {[1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className="bg-white dark:bg-[#1E2028] rounded-xl p-8 border border-dashboard h-48 animate-pulse"
                    />
                ))}
            </div>
            <div className="bg-white dark:bg-[#1E2028] rounded-xl p-8 border border-dashboard h-64 animate-pulse" />
        </div>
    );
}
