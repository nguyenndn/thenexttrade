import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth-cache";
import {
    getActiveCompetition,
    getLatestEndedCompetition,
    getUserCompetitionEnrollment,
    type LeaderboardSortBy,
    type LeaderboardType,
    type PeriodFilter,
} from "./actions";
import {
    loadLeaderboardForUser,
    loadLeaderboardSidebarDataForUser,
} from "@/lib/leaderboard/leaderboard-preload.server";
import { getTradingAccounts } from "@/actions/accounts";
import { LeaderboardTabs } from "./components/LeaderboardTabs";
import { LeaderboardFilter } from "./components/LeaderboardFilter";
import { LeaderboardContent } from "./components/LeaderboardContent";
import { MyStatsView } from "./components/MyStatsView";
import { TradingSetupModal } from "./components/TradingSetupModal";
import { RankUpModal } from "./components/RankUpModal";
import { LeaderboardMobileDrawer } from "./components/LeaderboardMobileDrawer";
import { TradingSprintBanner } from "./components/TradingSprintBanner";

import { getTier } from "@/lib/gamification";
import { PageHeader } from "@/components/ui/PageHeader";
import { isRealTradingAccount } from "@/lib/loyalty/loyalty.server";
import { isAcademyEnabled } from "@/app/admin/academy/actions";
import { isCompetitionsEnabled } from "@/actions/admin/competitions";

const VALID_TYPES: LeaderboardType[] = [
    "sprint",
    "trading",
    "xp",
    "streak",
    "academy",
    "mystats",
];

function parseSortParam(raw: string): LeaderboardSortBy | null {
    const normalized = raw.trim().toLowerCase();
    if (normalized === "return" || normalized === "roi") return "return";
    if (
        normalized === "percentage" ||
        normalized === "winrate" ||
        normalized === "win_rate"
    ) {
        return "percentage";
    }
    if (
        normalized === "currency" ||
        normalized === "pnl" ||
        normalized === "net_pnl"
    ) {
        return "currency";
    }
    return null;
}

export const metadata = {
    title: "Leaderboard & Trading Sprints | TheNextTrade",
    description:
        "Compete on verified MT5 trading sprints, track execution discipline, and climb the live community leaderboard.",
};

interface PageProps {
    searchParams: Promise<{
        type?: string;
        sortBy?: string;
        sort?: string;
        period?: string;
        view?: string;
    }>;
}

export default async function LeaderboardPage({ searchParams }: PageProps) {
    const params = await searchParams;

    const rawPeriod = (params.period || "30D").toUpperCase();
    const period: PeriodFilter = ["7D", "30D", "90D", "ALL"].includes(rawPeriod)
        ? (rawPeriod as PeriodFilter)
        : "30D";

    // Fetch active & latest ended competition status, feature flags, and current user in parallel
    const [
        activeCompetition,
        endedCompetition,
        user,
        academyEnabled,
        competitionsEnabled,
    ] = await Promise.all([
        getActiveCompetition(),
        getLatestEndedCompetition(),
        getAuthUser(),
        isAcademyEnabled(),
        isCompetitionsEnabled(),
    ]);

    const hasActiveCompetition =
        competitionsEnabled && Boolean(activeCompetition);
    const hasEndedCompetition =
        competitionsEnabled && Boolean(endedCompetition);
    const hasAnySprint = hasActiveCompetition || hasEndedCompetition;

    const sprintScope: "current" | "past" =
        (params.view === "past" && hasEndedCompetition) ||
        (!hasActiveCompetition && hasEndedCompetition)
            ? "past"
            : "current";

    const displayedCompetition =
        sprintScope === "past" ? endedCompetition : activeCompetition;

    let rawType =
        params.type || (hasActiveCompetition ? "sprint" : "trading");
    if (rawType === "xp") {
        rawType = "trading";
    }

    // Gate academy tab on academyEnabled
    if (!academyEnabled && rawType === "academy") {
        const fallbackType = hasActiveCompetition ? "sprint" : "trading";
        redirect(`/dashboard/leaderboard?type=${fallbackType}`);
    }

    // Only redirect away from sprint when neither active nor ended competition exists
    if (rawType === "sprint" && !hasAnySprint) {
        redirect("/dashboard/leaderboard?type=trading");
    }

    if (!VALID_TYPES.includes(rawType as LeaderboardType)) {
        redirect("/dashboard/leaderboard?type=trading");
    }

    const type = rawType as LeaderboardType;
    const fetchType = type === "mystats" ? "xp" : type;

    const explicitSortParam = params.sortBy ?? params.sort;
    let sortBy: LeaderboardSortBy;
    if (explicitSortParam !== undefined) {
        sortBy = parseSortParam(explicitSortParam) ?? "return";
    } else if (type === "sprint") {
        const metric = displayedCompetition?.scoringMetric?.toLowerCase();
        sortBy =
            metric === "percentage" || metric === "win_rate"
                ? "percentage"
                : metric === "return" || metric === "roi"
                  ? "return"
                  : "currency";
    } else {
        sortBy = "return";
    }

    const showCurrentSprintBanner =
        type === "sprint" &&
        sprintScope === "current" &&
        Boolean(activeCompetition);

    // Fetch enrollment, trading accounts, leaderboard, and sidebar data in a single parallel batch
    const [enrollment, accountsRes, leaderboard, sidebarData] =
        await Promise.all([
            showCurrentSprintBanner && activeCompetition && user
                ? getUserCompetitionEnrollment(activeCompetition.id)
                : Promise.resolve(null),
            showCurrentSprintBanner && activeCompetition && user
                ? getTradingAccounts(1, 50)
                : Promise.resolve({ accounts: [] }),
            loadLeaderboardForUser(
                fetchType,
                50,
                sortBy,
                period,
                type === "sprint" ? displayedCompetition : activeCompetition,
                user?.id ?? null
            ),
            loadLeaderboardSidebarDataForUser(user?.id ?? null),
        ]);

    const userEnrollment = enrollment;
    const userAccounts = accountsRes.accounts.filter((acc) =>
        isRealTradingAccount(acc)
    );
    const hasDemoAccount =
        userAccounts.length === 0 &&
        (accountsRes.accounts.some((acc) => !isRealTradingAccount(acc)) ||
            Boolean(sidebarData.hasDemoAccount));

    // Build myEntry for table display when user is not in top list
    const myEntry =
        leaderboard.myRank && user
            ? {
                  rank: leaderboard.myRank.rank,
                  userId: user.id,
                  name:
                      user.name ||
                      user.email?.split("@")[0] ||
                      "You",
                  avatar: user.image || null,
                  tier: getTier(leaderboard.myRank.tierProgress.current.minXp),
                  value: leaderboard.myRank.value,
                  label:
                      fetchType === "streak"
                          ? "days"
                          : fetchType === "academy"
                            ? "lessons"
                            : sortBy === "currency"
                              ? "$"
                              : "%",
                  level: leaderboard.myRank.level ?? 0,
                  lessonsCompleted: leaderboard.myRank.lessonsCompleted ?? 0,
                  studyTimeMinutes: leaderboard.myRank.studyTimeMinutes ?? 0,
                  percentile: leaderboard.myRank.percentile,
                  totalTrades: leaderboard.myRank.totalTrades ?? 0,
                  pnl: leaderboard.myRank.pnl ?? null,
                  winRate: leaderboard.myRank.winRate ?? null,
                  returnPct: leaderboard.myRank.returnPct ?? null,
              }
            : null;

    const competitionMeta =
        type === "sprint" && displayedCompetition
            ? {
                  title: displayedCompetition.title,
                  startDate: new Date(
                      displayedCompetition.startDate
                  ).toISOString(),
                  endDate: new Date(
                      displayedCompetition.endDate
                  ).toISOString(),
                  minTrades: displayedCompetition.minTrades,
                  isFinal:
                      sprintScope === "past" ||
                      displayedCompetition.status === "ENDED",
              }
            : null;

    const isMyStats = type === "mystats";

    return (
        <div className="space-y-4 md:space-y-6">
            <PageHeader
                title="Trading Arena & Leaderboard"
                description="Live institutional execution telemetry, monthly battles, and discipline rankings."
                hideDescriptionOnMobile
            />

            {/* Trading Sprint Banner (ONLY shown for active Current sprint) */}
            {showCurrentSprintBanner && activeCompetition && (
                <TradingSprintBanner
                    competition={activeCompetition}
                    userEnrollment={userEnrollment}
                    userAccounts={userAccounts}
                    hasDemoAccount={hasDemoAccount}
                    isLoggedIn={Boolean(user)}
                />
            )}

            {/* Unified Toolbar: Tabs + Filters/Rules + My Accounts */}
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="order-1 min-w-0 flex-1 lg:flex-none">
                    <Suspense fallback={null}>
                        <LeaderboardTabs
                            activeType={type}
                            hasActiveCompetition={hasActiveCompetition}
                            hasEndedCompetition={hasEndedCompetition}
                        />
                    </Suspense>
                </div>
                {!isMyStats && (
                    <div className="order-3 xl:order-2 w-full xl:w-auto xl:ml-auto min-w-0">
                        <Suspense fallback={null}>
                            <LeaderboardFilter
                                isTradingMode={type === "trading" || type === "sprint"}
                                currentSortBy={sortBy}
                                currentPeriod={period}
                                showPeriodFilter={type !== "sprint"}
                                sprintScope={type === "sprint" ? sprintScope : undefined}
                                hasCurrentSprint={type === "sprint" ? hasActiveCompetition : false}
                                hasPastSprint={type === "sprint" ? hasEndedCompetition : false}
                            />
                        </Suspense>
                    </div>
                )}
                {user && (
                    <div className="order-2 xl:order-3 shrink-0">
                        <LeaderboardMobileDrawer
                            initialData={sidebarData}
                            hasDemoAccount={
                                hasDemoAccount ||
                                Boolean(sidebarData.hasDemoAccount)
                            }
                        />
                    </div>
                )}
            </div>

            {/* Setup Prompt for Trading Leaderboard */}
            {type === "trading" &&
                user &&
                !leaderboard.hasLeaderboardAccount && <TradingSetupModal />}

            {/* Full-Width Main Content */}
            <div className="min-w-0">
                {isMyStats ? (
                    <MyStatsView
                        myRank={leaderboard.myRank}
                        userName={
                            user?.name ||
                            user?.email?.split("@")[0] ||
                            undefined
                        }
                        userAvatar={user?.image || null}
                    />
                ) : (
                    <LeaderboardContent
                        entries={leaderboard.data}
                        currentUserId={user?.id}
                        myEntry={myEntry}
                        myRank={leaderboard.myRank}
                        totalRanked={leaderboard.total}
                        type={type}
                        sortBy={sortBy}
                        period={period}
                        competitionMeta={competitionMeta}
                    />
                )}
            </div>

            {/* Rank-Up Celebration */}
            <RankUpModal
                myRank={leaderboard.myRank}
                userId={user?.id ?? null}
                type={type}
                period={period}
            />
        </div>
    );
}
