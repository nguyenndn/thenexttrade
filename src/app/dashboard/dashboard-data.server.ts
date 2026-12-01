/**
 * Dashboard Data Layer
 *
 * Extracts all database queries and data transformations from page.tsx
 * into a clean, testable module. The page.tsx becomes a thin
 * orchestrator that calls these functions and passes results to the client.
 */

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import {
    getCachedDashboardStats,
    getDailyPerformance,
    getSymbolPerformance,
    getTopTrades,
    getLotDistribution,
    getSessionPerformance,
    getDayOfWeekPerformance,
    getIntradayPerformance,
    type AdvancedFilters,
} from "@/lib/analytics-queries";
import { getIntelligenceData } from "@/lib/smart-analytics";
import { getActivationState } from "@/lib/activation/activation.server";
import { format, subDays, startOfMonth } from "date-fns";
import { SAMPLE_DATE_RANGE } from "@/lib/sample-data/mock-sample-data";
import { parseLocalStartOfDay, parseLocalEndOfDay } from "@/lib/utils";
import { measurePerformance } from "@/lib/performance/timing";
import { buildIntradayChart } from "@/lib/analytics/intraday-chart";
import {
    computeTraderSignals,
    persistTraderSignals,
} from "@/lib/coach/signal-engine.server";
import { getLearningRecommendations } from "@/lib/coach/lesson-recommendations.server";
import { getFirstSessionState } from "@/lib/onboarding/first-session.server";
import { checkAndTriggerMilestones } from "@/lib/milestones/milestones.server";
import type { ActivationState } from "@/lib/activation/activation-types";
import type { FirstSessionComputedState } from "@/lib/onboarding/first-session.server";
import type { getUserTradingDataState } from "@/lib/trading-data-state";
import { redirect } from "next/navigation";
import { getWeeklyReviewEligibility } from "@/lib/reports/weekly-review-eligibility";
import type { WeeklyReviewEligibility } from "@/lib/reports/weekly-review-eligibility";
import { getTraderGrowthViewModel } from "@/lib/trader-growth/orchestrator.server";
import type { TraderGrowthViewModel } from "@/lib/trader-growth/types";
import { triggerCoachNotifications } from "@/lib/coach/coach-notifications.server";
import {
    convertToUsdEquivalent,
    normalizeCurrencyCode,
} from "@/lib/utils/cent-account";
import { isAccountIncludedInTotalBalance } from "@/lib/trading-account-status";
import {
    EMPTY_BROKER_ADJUSTMENTS_SUMMARY,
    getAccountAdjustmentsSummary,
    type BrokerAdjustmentItem,
} from "@/lib/broker-adjustments";

// ─── Write-path throttling ──────────────────────────────────────────────
// Signal persistence, milestone checks and coach notifications are
// bookkeeping, not render data. Running them on every dashboard load
// multiplies DB writes under traffic; once per user per 5 minutes is
// enough for every surface they feed.
const WRITE_PATH_THROTTLE_MS = 5 * 60_000;
const writePathLastRun = new Map<string, number>();

function shouldRunWritePath(userId: string): boolean {
    const now = Date.now();
    const last = writePathLastRun.get(userId);
    if (last && now - last < WRITE_PATH_THROTTLE_MS) return false;
    writePathLastRun.set(userId, now);
    // Keep the map bounded on long-lived processes
    if (writePathLastRun.size > 5000) {
        for (const [key, ts] of writePathLastRun) {
            if (now - ts > WRITE_PATH_THROTTLE_MS) writePathLastRun.delete(key);
        }
    }
    return true;
}

// ─── Types ──────────────────────────────────────────────────────────────

export interface DashboardData {
    totalBalance: number;
    currency?: string;
    winRate: number;
    winRateChange: number;
    streak: number;
    todayPnL: number;
    periodPnL: number;
    brokerAdjustments?: number;
    brokerAdjustmentsBreakdown?: BrokerAdjustmentItem[];
    mt5TotalPnL?: number;
    profitFactor: number;
    avgWin: number;
    avgLoss: number;
    winCount: number;
    lossCount: number;
    breakEvenCount: number;
    commission: number;
    swap: number;
    maxWin: number;
    maxLoss: number;
    totalTrades: number;
}

export interface DashboardPageData {
    userName: string;
    hasGlobalTrades: boolean;
    dashboardData: DashboardData;
    chartData: { date: string; balance: number }[];
    recentTrades: any[];
    symbolPerformance: { name: string; value: number }[];
    initialDashboards: {
        id: string;
        name: string;
        layout: any;
        isDefault: boolean;
    }[];
    currentAccountId?: string;
    monthlyAnalytics: { date: string; value: number }[];
    dailyWinRates: {
        date: string;
        winRate: number;
        trades: number;
        wins: number;
    }[];
    selectedDates?: { from?: string; to?: string };
    bestTrades: any[];
    worstTrades: any[];
    symbolAnalytics: any[];
    lotDistribution: { name: string; value: number }[];
    tradeScore: number | null;
    insight: { icon: string; title: string; description: string } | null;
    intelligenceScore?: number | null;
    sessionPerformance: {
        session: string;
        trades: number;
        pnl: number;
        winRate: number;
    }[];
    dayOfWeekPerformance: {
        day: string;
        dayIndex: number;
        pnl: number;
        tradeCount: number;
        winRate: number;
    }[];
    activationState: ActivationState;
    daysSinceLastReport?: number | null;
    nextBestAction?: any;
    coachPlan?: any;
    learningRecommendations?: any[];
    firstSessionState?: FirstSessionComputedState;
    tradingGoal?: string | null;
    weeklyReviewEligibility?: WeeklyReviewEligibility;
    dailyPerformance: {
        date: string;
        value: number;
        winRate: number;
        tradeCount: number;
        winCount: number;
        lossCount: number;
    }[];
    suppress?: {
        activationChecklist?: boolean;
        reportNudge?: boolean;
        positiveInsight?: boolean;
        coachNudge?: boolean;
    };
    growthViewModel?: TraderGrowthViewModel;
}

// ─── Account & Date Resolution ──────────────────────────────────────────

export interface ResolvedParams {
    accountId?: string;
    currentAccountId?: string;
    fromParam?: string;
    toParam?: string;
    isAllTime?: boolean;
    accountFilter: { userId: string; id?: string };
    accountTimezone?: string;
    accountCurrency?: string;
    startDate?: Date;
    endDate?: Date;
    filters?: AdvancedFilters;
}

/**
 * Resolve accountId and date params from searchParams + cookies.
 * Redirects if params are missing.
 */
export async function resolveAccountAndDates(
    userId: string,
    searchParams: { [key: string]: string | string[] | undefined }
): Promise<ResolvedParams> {
    const cookieStore = await cookies();
    const rawLastAccountId = cookieStore.get("last_account_id")?.value;
    const isSampleMode =
        cookieStore.get("the_next_trade_sample_mode")?.value === "true";

    const userAccounts = await prisma.tradingAccount.findMany({
        where: { userId },
        select: { id: true, timezone: true, currency: true, server: true },
    });
    const validLastAccountId =
        rawLastAccountId &&
        userAccounts.some((acc) => acc.id === rawLastAccountId)
            ? rawLastAccountId
            : undefined;

    const rawAccountId =
        typeof searchParams?.accountId === "string"
            ? searchParams.accountId
            : undefined;
    let isExplicitAllAccounts = rawAccountId === "all";
    let normalizedAccountId =
        rawAccountId && rawAccountId !== "all" ? rawAccountId : undefined;

    const isAllTime = searchParams?.range === "all";
    let fromParam =
        !isAllTime && typeof searchParams?.from === "string"
            ? searchParams.from
            : undefined;
    let toParam =
        !isAllTime && typeof searchParams?.to === "string"
            ? searchParams.to
            : undefined;
    let needsRedirect = false;

    if (normalizedAccountId) {
        const isOwned = userAccounts.some(
            (acc) => acc.id === normalizedAccountId
        );
        if (!isOwned) {
            normalizedAccountId = undefined;
        }
    }

    // Resolve accountId if missing and user did not explicitly request "all"
    let accountId = normalizedAccountId;
    if (!rawAccountId) {
        if (rawLastAccountId === "all") {
            isExplicitAllAccounts = true;
            needsRedirect = true;
        } else {
            const { resolveDefaultAccountId } = await import(
                "@/actions/main-account"
            );
            const targetId = await resolveDefaultAccountId(
                userId,
                validLastAccountId
            );

            if (targetId && userAccounts.some((acc) => acc.id === targetId)) {
                accountId = targetId;
                needsRedirect = true;
            }
        }
    }

    // Resolve date params if missing (always default to Start of Month -> Today, or SAMPLE_DATE_RANGE in sample mode, unless range=all)
    if (!isAllTime && (!fromParam || !toParam)) {
        if (isSampleMode) {
            fromParam = fromParam || SAMPLE_DATE_RANGE.from;
            toParam = toParam || SAMPLE_DATE_RANGE.to;
        } else {
            const now = new Date();
            const startMonthStr = format(startOfMonth(now), "yyyy-MM-dd");
            const todayStr = format(now, "yyyy-MM-dd");
            fromParam = fromParam || startMonthStr;
            toParam = toParam || todayStr;
        }
        needsRedirect = true;
    }

    // Single consolidated redirect
    if (needsRedirect && (accountId || isExplicitAllAccounts)) {
        const newParams = new URLSearchParams();
        if (searchParams) {
            Object.entries(searchParams).forEach(([key, value]) => {
                if (
                    typeof value === "string" &&
                    key !== "accountId" &&
                    key !== "from" &&
                    key !== "to"
                ) {
                    newParams.set(key, value);
                }
            });
        }
        newParams.set("accountId", isExplicitAllAccounts ? "all" : accountId!);
        if (!isAllTime && fromParam && toParam) {
            newParams.set("from", fromParam);
            newParams.set("to", toParam);
        }
        redirect(`/dashboard?${newParams.toString()}`);
    }

    const accountFilter = accountId ? { userId, id: accountId } : { userId };

    // Fetch account timezone & currency
    let accountTimezone: string | undefined;
    let accountCurrency: string | undefined;
    if (accountId) {
        const acc = userAccounts.find((a) => a.id === accountId);
        accountTimezone = acc?.timezone || undefined;
        accountCurrency = normalizeCurrencyCode(acc?.currency, acc?.server);
    } else {
        accountCurrency = "USD";
    }

    const startDate = isAllTime
        ? undefined
        : parseLocalStartOfDay(fromParam, accountTimezone);
    const endDate = isAllTime
        ? undefined
        : parseLocalEndOfDay(toParam, accountTimezone);

    // Parse Advanced Filters
    const direction =
        typeof searchParams?.direction === "string"
            ? (searchParams.direction as "BUY" | "SELL")
            : undefined;
    const source =
        typeof searchParams?.source === "string"
            ? (searchParams.source as "MANUAL" | "AUTO")
            : undefined;
    const comment =
        typeof searchParams?.comment === "string"
            ? searchParams.comment
            : undefined;
    const magicRaw =
        typeof searchParams?.magicNumber === "string"
            ? parseInt(searchParams.magicNumber, 10)
            : undefined;
    const magicNumber =
        magicRaw !== undefined && !isNaN(magicRaw) ? magicRaw : undefined;
    const symbol =
        typeof searchParams?.symbol === "string"
            ? searchParams.symbol
            : undefined;
    const result =
        typeof searchParams?.result === "string"
            ? (searchParams.result as "WIN" | "LOSS" | "BREAK_EVEN")
            : undefined;

    const filters =
        direction ||
        source ||
        comment ||
        magicNumber !== undefined ||
        symbol ||
        result
            ? {
                  direction,
                  source,
                  comment,
                  magicNumber,
                  symbol,
                  result,
              }
            : undefined;

    return {
        accountId,
        currentAccountId: isExplicitAllAccounts ? "all" : accountId,
        fromParam,
        toParam,
        isAllTime,
        accountFilter,
        accountTimezone,
        accountCurrency,
        startDate,
        endDate,
        filters,
    };
}

// ─── Empty Dashboard (Zero Trades) ─────────────────────────────────────

export async function getEmptyDashboardData(
    userId: string,
    accountId: string | undefined,
    fromParam: string | undefined,
    toParam: string | undefined,
    accountCurrency?: string,
    currentAccountId?: string,
    tradingDataState?: Awaited<ReturnType<typeof getUserTradingDataState>>,
    preloadedDashboards?: DashboardPageData["initialDashboards"]
): Promise<DashboardPageData> {
    const userDataPromise = prisma.user.findUnique({
        where: { id: userId },
        select: { streak: true, name: true, settings: true },
    });
    const weeklyReviewPromise = getWeeklyReviewEligibility({
        userId,
        accountId: accountId || undefined,
    });

    const [
        userData,
        weeklyReviewEligibility,
        firstSessionState,
        initialDashboards,
        selectedAccount,
        growthViewModel,
    ] = await Promise.all([
        userDataPromise,
        weeklyReviewPromise,
        getFirstSessionState(userId),
        preloadedDashboards
            ? Promise.resolve(preloadedDashboards)
            : prisma.userDashboard.findMany({
                  where: { userId },
                  orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
                  select: {
                      id: true,
                      name: true,
                      layout: true,
                      isDefault: true,
                  },
              }),
        prisma.tradingAccount.findMany({
            where: accountId ? { id: accountId, userId } : { userId },
            select: {
                balance: true,
                currency: true,
                server: true,
                lastSync: true,
                lastHeartbeat: true,
                appLastHeartbeat: true,
                syncSource: true,
                proEntitlement: { select: { status: true } },
                vipRequests: {
                    select: { status: true },
                    orderBy: { createdAt: "desc" as const },
                    take: 1,
                },
            },
        }),
        getTraderGrowthViewModel(userId, accountId),
    ]);

    const settings = (userData?.settings as Record<string, any>) || {};
    const tradingGoal = (settings.onboarding as any)?.tradingGoal || null;

    const activationState = await getActivationState(userId, {
        settings,
        tradingDataState,
        weeklyReviewEligibility,
    });

    // Fire-and-forget coach notification trigger (throttled per user)
    if (shouldRunWritePath(userId)) {
        triggerCoachNotifications(userId).catch(() => {
            /* silent */
        });
    }

    const resolvedCurrency =
        accountCurrency ||
        (!accountId
            ? "USD"
            : selectedAccount[0]
              ? normalizeCurrencyCode(
                    selectedAccount[0].currency,
                    selectedAccount[0].server
                )
              : "USD");
    const includedEmptyAccounts = selectedAccount.filter(
        isAccountIncludedInTotalBalance
    );
    const emptyTotalBalance = !accountId
        ? includedEmptyAccounts.reduce(
              (sum, acc) =>
                  sum +
                  convertToUsdEquivalent(
                      acc.balance || 0,
                      acc.currency,
                      acc.server
                  ),
              0
          )
        : includedEmptyAccounts.reduce(
              (sum, acc) => sum + (acc.balance || 0),
              0
          );

    return {
        userName: userData?.name || "Trader",
        hasGlobalTrades: false,
        initialDashboards,
        dashboardData: {
            totalBalance: emptyTotalBalance,
            currency: resolvedCurrency,
            winRate: 0,
            winRateChange: 0,
            streak: userData?.streak || 0,
            periodPnL: 0,
            brokerAdjustments: 0,
            brokerAdjustmentsBreakdown: [],
            mt5TotalPnL: 0,
            todayPnL: 0,
            profitFactor: 0,
            avgWin: 0,
            avgLoss: 0,
            winCount: 0,
            lossCount: 0,
            breakEvenCount: 0,
            commission: 0,
            swap: 0,
            maxWin: 0,
            maxLoss: 0,
            totalTrades: 0,
        },
        chartData: [],
        recentTrades: [],
        symbolPerformance: [],
        currentAccountId: currentAccountId ?? accountId,
        monthlyAnalytics: [],
        dailyWinRates: Array.from({ length: 7 }, (_, i) => ({
            date: format(subDays(new Date(), 6 - i), "yyyy-MM-dd"),
            winRate: 0,
            trades: 0,
            wins: 0,
        })),
        selectedDates: { from: fromParam, to: toParam },
        bestTrades: [],
        worstTrades: [],
        symbolAnalytics: [],
        lotDistribution: [],
        tradeScore: null,
        insight: null,
        sessionPerformance: [],
        dayOfWeekPerformance: [],
        activationState,
        firstSessionState,
        tradingGoal,
        weeklyReviewEligibility,
        dailyPerformance: [],
        growthViewModel,
        suppress: {
            activationChecklist: false,
            reportNudge: true,
            positiveInsight: true,
            coachNudge: false,
        },
    };
}

// ─── Full Dashboard Data ────────────────────────────────────────────────

export async function getFullDashboardData(
    userId: string,
    params: ResolvedParams,
    globalTradeCount: number,
    tradingDataState?: Awaited<ReturnType<typeof getUserTradingDataState>>,
    preloadedDashboards?: DashboardPageData["initialDashboards"]
): Promise<DashboardPageData> {
    const {
        accountId,
        fromParam,
        toParam,
        isAllTime,
        accountFilter,
        accountTimezone,
        startDate,
        endDate,
        filters,
    } = params;

    // Build Prisma filters for JournalEntry findMany
    const prismaFilters: any = {};
    if (filters) {
        if (filters.direction) prismaFilters.type = filters.direction;
        if (filters.source) {
            if (filters.source === "MANUAL") {
                prismaFilters.OR = [
                    { syncSource: "MANUAL" },
                    {
                        AND: [
                            { syncSource: "APP" },
                            { OR: [{ magicNumber: 0 }, { magicNumber: null }] },
                        ],
                    },
                ];
            } else if (filters.source === "AUTO") {
                prismaFilters.syncSource = "APP";
                prismaFilters.magicNumber = { gt: 0 };
            }
        }
        if (filters.comment)
            prismaFilters.notes = {
                contains: filters.comment,
                mode: "insensitive",
            };
        if (filters.magicNumber !== undefined)
            prismaFilters.magicNumber = filters.magicNumber;
        if (filters.symbol)
            prismaFilters.symbol = {
                contains: filters.symbol,
                mode: "insensitive",
            };
        if (filters.result)
            prismaFilters.result =
                filters.result === "BREAK_EVEN"
                    ? { in: ["BREAK_EVEN", "BE_PLUS"] }
                    : filters.result;
    }

    // Unified single-wave parallel fetch with dependency pipelining (zero duplicate SQL queries)
    const userDataPromise = prisma.user.findUnique({
        where: { id: userId },
        select: { streak: true, name: true, settings: true },
    });
    const accountsPromise = prisma.tradingAccount.findMany({
        where: accountFilter,
        select: {
            id: true,
            balance: true,
            currency: true,
            server: true,
            lastSync: true,
            lastHeartbeat: true,
            appLastHeartbeat: true,
            syncSource: true,
            proEntitlement: { select: { status: true } },
            vipRequests: {
                select: { status: true },
                orderBy: { createdAt: "desc" as const },
                take: 1,
            },
        },
    });
    const adjustmentsPromise = !filters
        ? accountsPromise.then((accts) =>
              getAccountAdjustmentsSummary({
                  userId,
                  accountId,
                  dateFilter:
                      startDate || endDate
                          ? {
                                ...(startDate ? { gte: startDate } : {}),
                                ...(endDate ? { lte: endDate } : {}),
                            }
                          : undefined,
                  userAccounts: accts,
              })
          )
        : Promise.resolve(EMPTY_BROKER_ADJUSTMENTS_SUMMARY);
    const dashboardStatsPromise = getCachedDashboardStats(
        userId,
        accountId,
        startDate?.toISOString(),
        endDate?.toISOString(),
        filters ? JSON.stringify(filters) : undefined
    );
    const symbolStatsPromise = getSymbolPerformance(
        userId,
        accountId,
        startDate,
        endDate,
        filters
    );
    const dayOfWeekPromise = getDayOfWeekPerformance(
        userId,
        accountId,
        startDate,
        endDate,
        accountTimezone,
        filters
    );
    const weeklyReviewPromise = getWeeklyReviewEligibility({
        userId,
        accountId: accountId || undefined,
    });
    const sessionPerformancePromise = getSessionPerformance(
        userId,
        accountId,
        startDate,
        endDate,
        filters
    );

    // Last-7-days win rate: when the selected range already covers the last
    // 7 days (and runs up to now), derive it from the range rows instead of
    // scanning journal_entries a second time.
    const last7Start = subDays(new Date(), 6);
    const last7StartKey = format(last7Start, "yyyy-MM-dd");
    const canDeriveLast7 =
        Boolean(isAllTime) ||
        (Boolean(startDate && endDate) &&
            startDate!.getTime() <= last7Start.getTime() &&
            endDate!.getTime() >= Date.now());
    const last7Promise = canDeriveLast7
        ? Promise.resolve(null)
        : getDailyPerformance(
              userId,
              accountId,
              last7Start,
              new Date(),
              accountTimezone,
              filters
          );

    // Single-day charts need the trade-by-trade series; start it with the rest
    // of the wave instead of after it.
    const isSingleDay = Boolean(
        fromParam && toParam && fromParam === toParam && startDate && endDate
    );
    const intradayPromise = isSingleDay
        ? getIntradayPerformance(userId, accountId, startDate, endDate)
        : Promise.resolve(null);

    // Pipeline intelligenceData off already-in-flight aggregations so those
    // SQL queries never run twice (stats/dayOfWeek/symbols)
    const intelligencePromise = Promise.all([
        dashboardStatsPromise,
        dayOfWeekPromise,
        symbolStatsPromise,
    ])
        .then(([ds, dow, syms]) =>
            getIntelligenceData(
                userId,
                accountId,
                startDate,
                endDate,
                accountTimezone,
                {
                    stats: ds.stats,
                    dayOfWeek: dow,
                    symbols: syms,
                }
            )
        )
        .catch(() => null);

    // Pipeline coach/growth graph concurrently alongside main dashboard queries
    const coachAndGrowthPromise = Promise.all([
        userDataPromise,
        weeklyReviewPromise,
    ]).then(async ([uData, wrEligibility]) => {
        const uSettings = (uData?.settings as Record<string, unknown>) || {};
        const goal =
            ((uSettings.onboarding as Record<string, unknown> | undefined)
                ?.tradingGoal as string | null) || null;

        const [computedSignals, actState] = await Promise.all([
            computeTraderSignals(userId, {
                accountId,
                persist: false,
                weeklyReviewEligibility: wrEligibility,
            }),
            getActivationState(userId, {
                settings: uSettings,
                tradingDataState,
                weeklyReviewEligibility: wrEligibility,
            }),
        ]);

        const recs = await getLearningRecommendations(
            userId,
            computedSignals,
            goal
        );
        const growthVm = await getTraderGrowthViewModel(
            userId,
            accountId,
            undefined,
            {
                signals: computedSignals,
                tradingGoal: goal,
                learningRecommendations: recs,
            }
        );

        return {
            signals: computedSignals,
            activationState: actState,
            learningRecommendations: recs,
            growthViewModel: growthVm,
            tradingGoal: goal,
        };
    });

    const [
        userData,
        accounts,
        recentTrades,
        dashboardStats,
        dailyPerformance,
        symbolStats,
        topTrades,
        lotDistribution,
        sessionPerformance,
        dayOfWeekPerformance,
        intelligenceData,
        dailyWinRateRows,
        latestReport,
        userDashboards,
        firstSessionState,
        activeCoachPlan,
        weeklyReviewEligibility,
        coachGraph,
        intradayTrades,
        adjustmentsSummary,
    ] = await measurePerformance("dashboard_data_fetch", "db", () =>
        Promise.all([
            userDataPromise,
            accountsPromise,
            prisma.journalEntry.findMany({
                where: {
                    userId,
                    status: "CLOSED",
                    ...(accountId ? { accountId } : {}),
                    ...prismaFilters,
                    ...(startDate && endDate
                        ? {
                              AND: [
                                  {
                                      OR: [
                                          {
                                              exitDate: {
                                                  gte: startDate,
                                                  lte: endDate,
                                              },
                                          },
                                          {
                                              exitDate: null,
                                              entryDate: {
                                                  gte: startDate,
                                                  lte: endDate,
                                              },
                                          },
                                      ],
                                  },
                              ],
                          }
                        : {}),
                },
                include: {
                    account: {
                        select: { currency: true, server: true },
                    },
                },
                orderBy: [{ exitDate: "desc" }, { entryDate: "desc" }],
                take: 10,
            }),
            dashboardStatsPromise,
            getDailyPerformance(
                userId,
                accountId,
                startDate,
                endDate,
                accountTimezone,
                filters
            ),
            symbolStatsPromise,
            getTopTrades(userId, accountId, startDate, endDate, filters),
            getLotDistribution(userId, accountId, startDate, endDate, filters),
            sessionPerformancePromise,
            dayOfWeekPromise,
            intelligencePromise,
            last7Promise,
            prisma.tradingReport.findFirst({
                where: { userId },
                orderBy: { createdAt: "desc" },
                select: { createdAt: true },
            }),
            preloadedDashboards
                ? Promise.resolve(preloadedDashboards)
                : prisma.userDashboard.findMany({
                      where: { userId },
                      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
                      select: {
                          id: true,
                          name: true,
                          layout: true,
                          isDefault: true,
                      },
                  }),
            getFirstSessionState(userId),
            prisma.coachActionPlan.findFirst({
                where: { userId, status: "ACTIVE" },
                orderBy: { createdAt: "desc" },
                include: {
                    items: {
                        orderBy: { position: "asc" },
                    },
                },
            }),
            weeklyReviewPromise,
            coachAndGrowthPromise,
            intradayPromise,
            adjustmentsPromise,
        ])
    );

    const {
        signals,
        activationState,
        learningRecommendations,
        growthViewModel,
        tradingGoal,
    } = coachGraph;

    // Destructure stats
    const { stats, monthly } = dashboardStats;

    // Insight data from intelligence
    const tradeScore = intelligenceData?.hasEnoughData
        ? intelligenceData.tradeScore.score
        : null;
    const insightData = buildInsightData(intelligenceData);

    // Balances & Currency
    const resolvedCurrency =
        params.accountCurrency ||
        (!accountId
            ? "USD"
            : accounts.length > 0
              ? normalizeCurrencyCode(accounts[0].currency, accounts[0].server)
              : "USD");
    const includedAccounts = accounts.filter(isAccountIncludedInTotalBalance);
    const totalBalance = !accountId
        ? includedAccounts.reduce(
              (sum, acc) =>
                  sum +
                  convertToUsdEquivalent(
                      acc.balance || 0,
                      acc.currency,
                      acc.server
                  ),
              0
          )
        : includedAccounts.reduce(
              (sum, acc) => sum + (acc.balance || 0),
              0
          );

    // Chart data
    const chartData = await buildChartData(
        userId,
        accountId,
        fromParam,
        toParam,
        startDate,
        endDate,
        dailyPerformance,
        intradayTrades
    );

    // Daily win rates (always last 7 days) — derived from the range rows when
    // the selected range already covers them, otherwise fetched above.
    const dailyWinRateLast7 =
        dailyWinRateRows ??
        dailyPerformance.filter((day) => day.date >= last7StartKey);
    const dailyWinRates = buildDailyWinRates(dailyWinRateLast7);

    // Symbol performance for pie chart (net profitable symbols only)
    const symbolPerformance = symbolStats
        .filter((s) => s.pnl > 0)
        .sort((a, b) => b.pnl - a.pnl)
        .slice(0, 5)
        .map((s) => ({ name: s.symbol, value: Number(s.pnl.toFixed(2)) }));

    // Symbol analytics for table
    const symbolAnalytics = symbolStats.map((s) => ({
        symbol: s.symbol,
        trades: s.trades,
        pnl: s.pnl,
    }));

    // Dashboard data object
    const dashboardData: DashboardData = {
        totalBalance,
        currency: resolvedCurrency,
        winRate: stats.winRate ?? 0,
        winRateChange: 0,
        streak: userData?.streak || 0,
        periodPnL: stats.totalPnL,
        brokerAdjustments: adjustmentsSummary.total,
        brokerAdjustmentsBreakdown: adjustmentsSummary.breakdown,
        mt5TotalPnL: Number(
            ((stats.totalPnL ?? 0) + adjustmentsSummary.total).toFixed(2)
        ),
        todayPnL: 0,
        profitFactor: stats.profitFactor,
        avgWin: stats.avgWin,
        avgLoss: stats.avgLoss,
        winCount: stats.winCount,
        lossCount: stats.lossCount,
        breakEvenCount: Math.max(
            0,
            stats.totalTrades - stats.winCount - stats.lossCount
        ),
        commission: stats.commission,
        swap: stats.swap,
        maxWin: stats.maxWin,
        maxLoss: stats.maxLoss,
        totalTrades: stats.totalTrades,
    };

    const nextBestAction = growthViewModel.nextAction;

    // Fire-and-forget write-path (throttled per user): milestone checks, signal
    // persistence and coach notifications are bookkeeping and never block
    // GET /dashboard TTFB.
    if (shouldRunWritePath(userId)) {
        checkAndTriggerMilestones(userId, {
            tradeCount: recentTrades.length > 0 ? globalTradeCount : 0,
            accountCount: accounts.length,
        }).catch(() => {
            /* silent */
        });

        persistTraderSignals(userId, signals)
            .then(() => triggerCoachNotifications(userId))
            .catch(() => {
                /* silent */
            });
    }

    const showFirstWeeklyReview =
        weeklyReviewEligibility.ready &&
        weeklyReviewEligibility.isFirstWeeklyReview;
    const showReturningWeeklyReview =
        weeklyReviewEligibility.ready &&
        !weeklyReviewEligibility.isFirstWeeklyReview;
    // Derive from the actual computed signals (already in scope above), not
    // from nextBestAction.id. getNextBestAction only promotes severity ===
    // "HIGH" signals, and SYNC_STALE is "MEDIUM" while ACCOUNT_NEVER_SYNCED
    // fires in no-data states already intercepted by earlier maturity
    // priorities (connect_account / sync_first_trades) — so the old
    // nextAction-based check could never fire, leaving stale-sync users with a
    // report nudge and positive-insight banner over outdated data.
    const criticalSyncIssue = signals.some(
        (s) =>
            s.signalType === "SYNC_STALE" ||
            s.signalType === "ACCOUNT_NEVER_SYNCED"
    );

    const suppress = {
        activationChecklist: false,
        reportNudge: false,
        positiveInsight: false,
        coachNudge: false,
    };

    if (criticalSyncIssue) {
        suppress.reportNudge = true;
        suppress.positiveInsight = true;
    } else if (showFirstWeeklyReview) {
        suppress.reportNudge = false; // Show first weekly review nudge (copy customized in client)
        suppress.positiveInsight = true;
        suppress.coachNudge = true; // Suppress "Generate your first Weekly Coach Plan" signal to avoid duplicate nudge
    } else if (showReturningWeeklyReview) {
        suppress.positiveInsight = true;
    }

    const isPositiveInsight =
        !intelligenceData ||
        !intelligenceData.issues ||
        intelligenceData.issues.length === 0;
    const canShowPositiveInsight =
        weeklyReviewEligibility.weeklyReportCount > 0 || globalTradeCount >= 20;

    if (isPositiveInsight) {
        if (
            !canShowPositiveInsight ||
            showFirstWeeklyReview ||
            showReturningWeeklyReview ||
            criticalSyncIssue
        ) {
            suppress.positiveInsight = true;
        }
    }

    return {
        userName: userData?.name || "Trader",
        hasGlobalTrades: globalTradeCount > 0,
        initialDashboards: userDashboards,
        dashboardData,
        chartData,
        recentTrades: recentTrades.map((t) => {
            const rawNetPnl =
                t.pnl != null
                    ? t.pnl + (t.commission || 0) + (t.swap || 0)
                    : null;
            const normNetPnl =
                rawNetPnl != null
                    ? Number(
                          (accountId
                              ? rawNetPnl
                              : convertToUsdEquivalent(
                                    rawNetPnl,
                                    t.account?.currency,
                                    t.account?.server
                                )
                          ).toFixed(2)
                      )
                    : null;
            const normGross =
                t.pnl != null
                    ? accountId
                        ? t.pnl
                        : convertToUsdEquivalent(
                              t.pnl,
                              t.account?.currency,
                              t.account?.server
                          )
                    : null;
            const normComm = accountId
                ? t.commission || 0
                : convertToUsdEquivalent(
                      t.commission || 0,
                      t.account?.currency,
                      t.account?.server
                  );
            const normSwap = accountId
                ? t.swap || 0
                : convertToUsdEquivalent(
                      t.swap || 0,
                      t.account?.currency,
                      t.account?.server
                  );
            return {
                ...t,
                grossProfit: normGross,
                pnl: normNetPnl,
                commission: normComm,
                swap: normSwap,
            };
        }),
        symbolPerformance,
        currentAccountId: params.currentAccountId ?? accountId,
        monthlyAnalytics: monthly.map((m) => ({
            date: m.date,
            value: m.profit,
        })),
        dailyWinRates,
        selectedDates: { from: fromParam, to: toParam },
        bestTrades: topTrades.best,
        worstTrades: topTrades.worst,
        symbolAnalytics,
        lotDistribution,
        tradeScore,
        insight: insightData,
        intelligenceScore: tradeScore,
        sessionPerformance,
        dayOfWeekPerformance,
        activationState,
        daysSinceLastReport: latestReport
            ? Math.floor(
                  (new Date().getTime() - latestReport.createdAt.getTime()) /
                      (1000 * 60 * 60 * 24)
              )
            : null,
        nextBestAction,
        coachPlan: activeCoachPlan,
        learningRecommendations,
        firstSessionState,
        tradingGoal,
        weeklyReviewEligibility,
        growthViewModel,
        suppress,
        dailyPerformance,
    };
}

// ─── Helpers ────────────────────────────────────────────────────────────

function buildInsightData(
    intelligenceData: any
): { icon: string; title: string; description: string } | null {
    if (!intelligenceData?.hasEnoughData) return null;

    const topIssue = intelligenceData.issues[0];
    if (topIssue) {
        let headline = "";
        let context = "";
        if (topIssue.id.includes("revenge")) {
            headline = "Emotional control is your #1 growth area";
            context = `${topIssue.metric} detected — directly impacting your score.`;
        } else if (topIssue.id.includes("overtrading")) {
            headline = "Trade frequency is hurting your edge";
            context = `${topIssue.metric}. Quality over quantity.`;
        } else if (topIssue.id.includes("weak")) {
            headline = "Pair selection is diluting your performance";
            context = topIssue.metric;
        } else if (topIssue.id.includes("emotion")) {
            headline = "Emotions are a leading indicator of losses";
            context = topIssue.metric;
        } else if (topIssue.id.includes("risk") || topIssue.id.includes("sl")) {
            headline = "Risk management gaps detected";
            context = topIssue.metric;
        } else if (topIssue.id.includes("plan")) {
            headline = "Trading without a plan is costing you";
            context = topIssue.metric;
        } else {
            headline = topIssue.title;
            context = topIssue.metric;
        }
        return {
            icon:
                topIssue.severity === "critical"
                    ? "AlertTriangle"
                    : topIssue.icon || "Brain",
            title: headline,
            description: context,
        };
    } else if (intelligenceData.strengths.length > 0) {
        return {
            icon: "Trophy",
            title: "No critical issues — keep it up!",
            description: intelligenceData.strengths[0].title,
        };
    }
    return {
        icon: "Brain",
        title: "Consistent execution detected",
        description: "No significant behavioral issues found.",
    };
}

async function buildChartData(
    userId: string,
    accountId: string | undefined,
    fromParam: string | undefined,
    toParam: string | undefined,
    startDate: Date | undefined,
    endDate: Date | undefined,
    dailyPerformance: any[],
    intradayTrades: Awaited<ReturnType<typeof getIntradayPerformance>> | null
): Promise<{ date: string; balance: number }[]> {
    const isSingleDay = Boolean(
        fromParam && toParam && fromParam === toParam && startDate && endDate
    );

    if (isSingleDay) {
        const trades =
            intradayTrades ??
            (await getIntradayPerformance(
                userId,
                accountId,
                startDate,
                endDate
            ));
        return buildIntradayChart(trades, startDate!, endDate!);
    }

    // Multi-day: cumulative growth
    let cumulativePnL = 0;
    return dailyPerformance.map((day) => {
        cumulativePnL += day.value;
        return {
            date: day.date,
            balance: Number(cumulativePnL.toFixed(2)),
        };
    });
}

function buildDailyWinRates(
    dailyWinRateLast7: any[]
): { date: string; winRate: number; trades: number; wins: number }[] {
    const winRateMap7 = new Map(
        dailyWinRateLast7.map((day) => [day.date, day])
    );
    const dailyWinRates: {
        date: string;
        winRate: number;
        trades: number;
        wins: number;
    }[] = [];
    for (let i = 6; i >= 0; i--) {
        const dateStr = format(subDays(new Date(), i), "yyyy-MM-dd");
        const existing = winRateMap7.get(dateStr);
        dailyWinRates.push({
            date: dateStr,
            winRate: existing?.winRate || 0,
            trades: existing?.tradeCount || 0,
            wins: existing?.winCount || 0,
        });
    }
    return dailyWinRates;
}
