import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getAuthUser } from "@/lib/auth-cache";
import { getTier, getPercentile, getTierProgress } from "@/lib/gamification";
import { isRealTradingAccount } from "@/lib/loyalty/loyalty.server";
import { convertToUsdEquivalent } from "@/lib/utils/cent-account";
import { getCountryName, normalizeCountryCode } from "@/lib/country-utils";
import {
    computeAccountEffectiveCapitalUsd,
    computeReturnPct,
} from "./leaderboard-return-math";

const EXCLUDE_ADMIN_USER_WHERE: Prisma.UserWhereInput = {
    NOT: {
        profile: {
            is: {
                role: "ADMIN",
            },
        },
    },
};

export type LeaderboardType =
    | "sprint"
    | "trading"
    | "xp"
    | "streak"
    | "academy"
    | "mystats";

export type PeriodFilter = "7D" | "30D" | "90D" | "ALL";

export type LeaderboardSortBy = "return" | "currency" | "percentage";

export interface LeaderboardEntry {
    rank: number;
    userId: string;
    name: string;
    avatar: string | null;
    tier: ReturnType<typeof getTier>;
    value: number;
    label: string;
    level: number;
    lessonsCompleted: number;
    studyTimeMinutes: number;
    percentile: number;
    totalTrades: number;
    pnl: number | null;
    winRate?: number | null;
    returnPct?: number | null;
    broker?: string | null;
    countryCode?: string | null;
    countryName?: string | null;
}

export interface UserBadgeInfo {
    code: string;
    name: string;
    description: string;
    icon: string;
    earnedAt: string | null;
}

export interface LeaderboardResponse {
    data: LeaderboardEntry[];
    myRank: {
        rank: number;
        value: number;
        percentile: number;
        tierProgress: ReturnType<typeof getTierProgress>;
        streak?: number;
        level?: number;
        lessonsCompleted?: number;
        studyTimeMinutes?: number;
        totalTrades?: number;
        pnl?: number | null;
        winRate?: number | null;
        returnPct?: number | null;
        badges?: UserBadgeInfo[];
        memberSince?: string;
    } | null;
    total: number;
    rivals: {
        above: LeaderboardEntry | null;
        below: LeaderboardEntry | null;
    } | null;
    hasLeaderboardAccount: boolean;
}

export interface UserTradingAccountInfo {
    id: string;
    name: string;
    accountNumber: string | null;
    broker: string | null;
    useForLeaderboard: boolean;
    pnl: {
        daily: number;
        weekly: number;
        monthly: number;
    };
    hasData: boolean;
}

export interface SidebarDataResponse {
    showOnLeaderboard: boolean;
    accounts: UserTradingAccountInfo[];
    hasDemoAccount?: boolean;
}

export async function getLeaderboardCurrentUserId(): Promise<string | null> {
    const user = await getAuthUser();
    return user?.id ?? null;
}

export async function syncCompetitionLifecycleStatusesInternal(): Promise<void> {
    try {
        const now = new Date();
        await Promise.all([
            prisma.competition.updateMany({
                where: {
                    status: "UPCOMING",
                    startDate: { lte: now },
                    endDate: { gte: now },
                },
                data: { status: "ACTIVE" },
            }),
            prisma.competition.updateMany({
                where: {
                    status: { in: ["UPCOMING", "ACTIVE"] },
                    endDate: { lt: now },
                },
                data: { status: "ENDED" },
            }),
        ]);
    } catch {
        // non-fatal background lifecycle sync
    }
}

export async function getActiveCompetitionInternal() {
    try {
        const setting = await prisma.systemSetting.findUnique({
            where: { key: "feature_competitions" },
        });
        const enabled =
            (setting?.value as { enabled?: boolean } | null)?.enabled ?? true;
        if (!enabled) {
            return null;
        }

        await syncCompetitionLifecycleStatusesInternal();

        const competition = await prisma.competition.findFirst({
            where: {
                status: { in: ["ACTIVE", "UPCOMING"] },
            },
            include: {
                _count: {
                    select: { participants: true },
                },
            },
            orderBy: { startDate: "asc" },
        });
        return competition;
    } catch (error) {
        console.error("getActiveCompetition error:", error);
        return null;
    }
}

export async function getLatestEndedCompetitionInternal() {
    try {
        const setting = await prisma.systemSetting.findUnique({
            where: { key: "feature_competitions" },
        });
        const enabled =
            (setting?.value as { enabled?: boolean } | null)?.enabled ?? true;
        if (!enabled) {
            return null;
        }

        await syncCompetitionLifecycleStatusesInternal();

        const competition = await prisma.competition.findFirst({
            where: {
                status: "ENDED",
            },
            include: {
                _count: {
                    select: { participants: true },
                },
            },
            orderBy: { endDate: "desc" },
        });
        return competition;
    } catch (error) {
        console.error("getLatestEndedCompetition error:", error);
        return null;
    }
}

export async function loadLeaderboardForUser(
    type: LeaderboardType = "trading",
    limit: number = 50,
    sortBy: LeaderboardSortBy = "return",
    period: PeriodFilter = "30D",
    preloadedCompetition?: Awaited<ReturnType<typeof getActiveCompetitionInternal>>,
    preloadedUserId?: string | null
): Promise<LeaderboardResponse> {
    const safeLimit = Math.min(100, Math.max(1, Math.floor(limit || 50)));
    const userId =
        preloadedUserId !== undefined
            ? preloadedUserId
            : await getLeaderboardCurrentUserId();

    switch (type) {
        case "sprint": {
            const activeComp =
                preloadedCompetition !== undefined
                    ? preloadedCompetition
                    : await getActiveCompetitionInternal();
            if (!activeComp) {
                return {
                    data: [],
                    myRank: null,
                    total: 0,
                    rivals: null,
                    hasLeaderboardAccount: false,
                };
            }
            const cutoff = activeComp.startDate
                ? new Date(activeComp.startDate)
                : undefined;
            const endCutoff = activeComp.endDate
                ? new Date(activeComp.endDate)
                : undefined;
            const minTrades = activeComp.minTrades ?? 10;
            return getTradingLeaderboard(
                userId,
                safeLimit,
                sortBy,
                "30D",
                cutoff,
                minTrades,
                endCutoff,
                {
                    id: activeComp.id,
                    eligibleBrokers: activeComp.eligibleBrokers,
                }
            );
        }
        case "xp":
            return getXpLeaderboard(userId, safeLimit);
        case "streak":
            return getStreakLeaderboard(userId, safeLimit);
        case "academy":
            return getAcademyLeaderboard(userId, safeLimit);
        case "trading":
            return getTradingLeaderboard(userId, safeLimit, sortBy, period);
        default:
            return getTradingLeaderboard(userId, safeLimit, sortBy, "30D");
    }
}

async function getEnrichedStats(
    userIds: string[]
): Promise<
    Record<string, { lessonsCompleted: number; studyTimeMinutes: number }>
> {
    if (userIds.length === 0) return {};

    const stats = await prisma.$queryRaw<
        Array<{
            userId: string;
            lessonsCompleted: bigint;
            studyTimeMinutes: bigint | null;
        }>
    >`
 SELECT up."userId",
 COUNT(up.id) AS "lessonsCompleted",
 COALESCE(SUM(l.duration), 0) AS "studyTimeMinutes"
 FROM "user_progress" up
 INNER JOIN "lessons" l ON l.id = up."lessonId"
 WHERE up."isCompleted" = true AND up."userId"::text IN (${Prisma.join(userIds)})
 GROUP BY up."userId"
 `;

    const result: Record<
        string,
        { lessonsCompleted: number; studyTimeMinutes: number }
    > = {};
    for (const s of stats) {
        result[s.userId] = {
            lessonsCompleted: Number(s.lessonsCompleted),
            studyTimeMinutes: Number(s.studyTimeMinutes ?? 0),
        };
    }
    return result;
}

interface ProfilePrivacyInfo {
    userId: string;
    showRealName: boolean;
    showMoney: boolean;
    showPercentMetrics: boolean;
    username: string | null;
    country: string | null;
}

async function getProfilePrivacyMap(
    userIds: string[]
): Promise<Map<string, ProfilePrivacyInfo>> {
    if (userIds.length === 0) return new Map();
    try {
        const profiles = await prisma.profile.findMany({
            where: { userId: { in: userIds } },
            select: {
                userId: true,
                showRealName: true,
                showMoney: true,
                showPercentMetrics: true,
                username: true,
                country: true,
            },
        });
        return new Map(profiles.map((p) => [p.userId, p]));
    } catch (err) {
        console.error("[Leaderboard] Error fetching profile privacy settings:", err);
        return new Map();
    }
}

function maskLeaderboardEntry(
    raw: {
        rank: number;
        userId: string;
        name: string;
        avatar: string | null;
        tier: ReturnType<typeof getTier>;
        value: number;
        label: string;
        level: number;
        lessonsCompleted: number;
        studyTimeMinutes: number;
        percentile: number;
        totalTrades: number;
        pnl: number;
        winRate?: number;
        returnPct?: number | null;
        broker?: string | null;
    },
    privacy: ProfilePrivacyInfo | undefined,
    callerUserId: string | null
): LeaderboardEntry {
    const isCallerLoggedIn = !!callerUserId;
    const isCurrentUser = isCallerLoggedIn && callerUserId === raw.userId;
    const showRealName = privacy?.showRealName ?? false;
    const showMoney = privacy?.showMoney ?? false;
    const showPercentMetrics = privacy?.showPercentMetrics ?? true;

    let displayName: string;
    if (isCurrentUser) {
        displayName =
            raw.name || privacy?.username || `Trader #${raw.userId.slice(0, 6)}`;
    } else if (!isCallerLoggedIn || !showRealName) {
        displayName = privacy?.username || `Trader #${raw.userId.slice(0, 6)}`;
    } else {
        displayName =
            raw.name || privacy?.username || `Trader #${raw.userId.slice(0, 6)}`;
    }

    const safeUserId = isCallerLoggedIn
        ? raw.userId
        : `trader_${raw.userId.slice(0, 8)}`;

    const canShowMoney = isCurrentUser || (isCallerLoggedIn && showMoney);
    const canShowPercent = isCurrentUser || showPercentMetrics;
    const safePnl: number | null = canShowMoney ? raw.pnl : null;
    const safeWinRate: number | null | undefined =
        raw.winRate === undefined ? undefined : canShowPercent ? raw.winRate : null;
    const safeReturnPct: number | null | undefined =
        raw.returnPct === undefined
            ? undefined
            : canShowPercent
              ? raw.returnPct
              : null;

    let safeValue = raw.value;
    let safeLabel = raw.label;
    if (raw.label === "return%") {
        if (!canShowPercent) {
            safeValue = 0;
            safeLabel = "Hidden";
        } else {
            safeLabel = "%";
        }
    } else if (raw.label === "$" && !canShowMoney) {
        if (canShowPercent && raw.returnPct !== undefined && raw.returnPct !== null) {
            safeValue = raw.returnPct;
            safeLabel = "%";
        } else if (canShowPercent && raw.winRate !== undefined) {
            safeValue = raw.winRate;
            safeLabel = "%";
        } else {
            safeValue = 0;
            safeLabel = "Hidden";
        }
    } else if (raw.label === "%" && !canShowPercent) {
        safeValue = 0;
        safeLabel = "Hidden";
    }

    // Conceal avatar whenever real name is hidden from the caller
    const safeAvatar = !isCurrentUser && !showRealName ? null : raw.avatar;
    const countryCode = normalizeCountryCode(privacy?.country);
    const countryName = countryCode ? getCountryName(countryCode) : null;

    return {
        ...raw,
        userId: safeUserId,
        name: displayName,
        avatar: safeAvatar,
        value: safeValue,
        label: safeLabel,
        pnl: safePnl,
        winRate: safeWinRate,
        returnPct: safeReturnPct,
        broker: raw.broker ?? null,
        countryCode,
        countryName,
    };
}

async function getXpLeaderboard(
    userId: string | null,
    limit: number
): Promise<LeaderboardResponse> {
    const users = await prisma.user.findMany({
        where: { showOnLeaderboard: true, xp: { gt: 0 } },
        orderBy: { xp: "desc" },
        take: limit,
        select: { id: true, name: true, image: true, xp: true, level: true },
    });

    const total = await prisma.user.count({
        where: { xp: { gt: 0 } },
    });

    const userIds = users.map((u) => u.id);
    const [enriched, privacyMap] = await Promise.all([
        getEnrichedStats(userIds),
        getProfilePrivacyMap(userIds),
    ]);

    const data: LeaderboardEntry[] = users.map((u, i) =>
        maskLeaderboardEntry(
            {
                rank: i + 1,
                userId: u.id,
                name: u.name || "Unknown",
                avatar: u.image,
                tier: getTier(u.xp),
                value: u.xp,
                label: "Edge",
                level: u.level,
                lessonsCompleted: enriched[u.id]?.lessonsCompleted ?? 0,
                studyTimeMinutes: enriched[u.id]?.studyTimeMinutes ?? 0,
                percentile: getPercentile(i + 1, total),
                totalTrades: 0,
                pnl: 0,
            },
            privacyMap.get(u.id),
            userId
        )
    );

    let myRank: LeaderboardResponse["myRank"] = null;
    let rivals = null;

    if (userId) {
        const currentUser = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                xp: true,
                streak: true,
                level: true,
                createdAt: true,
                badges: {
                    include: { badge: true },
                    orderBy: { earnedAt: "desc" },
                },
            },
        });

        if (currentUser) {
            const rank =
                (await prisma.user.count({
                    where: { xp: { gt: currentUser.xp } },
                })) + 1;

            const myEnriched = await getEnrichedStats([userId]);
            const myStats = myEnriched[userId];

            const tradeCount = await prisma.journalEntry.count({
                where: { userId, status: "CLOSED" },
            });

            const { BADGES } = await import("@/lib/gamification");
            const earnedMap = new Map(
                currentUser.badges.map((ub) => [
                    ub.badge.code,
                    ub.earnedAt.toISOString(),
                ])
            );
            const allBadges: UserBadgeInfo[] = Object.values(BADGES).map(
                (b) => ({
                    code: b.code,
                    name: b.name,
                    description: b.description,
                    icon: b.icon,
                    earnedAt: earnedMap.get(b.code) ?? null,
                })
            );

            myRank = {
                rank,
                value: currentUser.xp,
                percentile: getPercentile(rank, total),
                tierProgress: getTierProgress(currentUser.xp),
                streak: currentUser.streak,
                level: currentUser.level,
                lessonsCompleted: myStats?.lessonsCompleted ?? 0,
                studyTimeMinutes: myStats?.studyTimeMinutes ?? 0,
                totalTrades: tradeCount,
                badges: allBadges,
                memberSince: currentUser.createdAt.toISOString(),
            };

            rivals = await getRivals(userId, "xp", currentUser.xp);
        }
    }

    return { data, myRank, total, rivals, hasLeaderboardAccount: true };
}

async function getStreakLeaderboard(
    userId: string | null,
    limit: number
): Promise<LeaderboardResponse> {
    const users = await prisma.user.findMany({
        where: {
            showOnLeaderboard: true,
            streak: { gt: 0 },
            ...EXCLUDE_ADMIN_USER_WHERE,
        },
        orderBy: { streak: "desc" },
        take: limit,
        select: {
            id: true,
            name: true,
            image: true,
            streak: true,
            xp: true,
            level: true,
        },
    });

    const total = await prisma.user.count({
        where: {
            streak: { gt: 0 },
            ...EXCLUDE_ADMIN_USER_WHERE,
        },
    });

    const userIds = users.map((u) => u.id);
    const [enriched, privacyMap] = await Promise.all([
        getEnrichedStats(userIds),
        getProfilePrivacyMap(userIds),
    ]);

    const data: LeaderboardEntry[] = users.map((u, i) =>
        maskLeaderboardEntry(
            {
                rank: i + 1,
                userId: u.id,
                name: u.name || "Unknown",
                avatar: u.image,
                tier: getTier(u.xp),
                value: u.streak,
                label: "days",
                level: u.level,
                lessonsCompleted: enriched[u.id]?.lessonsCompleted ?? 0,
                studyTimeMinutes: enriched[u.id]?.studyTimeMinutes ?? 0,
                percentile: getPercentile(i + 1, total),
                totalTrades: 0,
                pnl: 0,
            },
            privacyMap.get(u.id),
            userId
        )
    );

    let myRank = null;
    let rivals = null;

    if (userId) {
        const currentUser = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                streak: true,
                xp: true,
                profile: { select: { role: true } },
            },
        });

        if (currentUser && currentUser.profile?.role !== "ADMIN") {
            const rank =
                (await prisma.user.count({
                    where: {
                        streak: { gt: currentUser.streak },
                        ...EXCLUDE_ADMIN_USER_WHERE,
                    },
                })) + 1;

            myRank = {
                rank,
                value: currentUser.streak,
                percentile: getPercentile(rank, total),
                tierProgress: getTierProgress(currentUser.xp),
            };

            rivals = await getRivals(userId, "streak", currentUser.streak);
        }
    }

    return { data, myRank, total, rivals, hasLeaderboardAccount: true };
}

async function getAcademyLeaderboard(
    userId: string | null,
    limit: number
): Promise<LeaderboardResponse> {
    const results = await prisma.$queryRaw<
        Array<{
            userId: string;
            name: string;
            image: string | null;
            xp: number;
            level: number;
            count: bigint;
            studyMinutes: bigint | null;
        }>
    >`
 SELECT u.id AS "userId", u.name, u.image, u.xp, u.level,
 COUNT(up.id) AS count,
 COALESCE(SUM(l.duration), 0) AS "studyMinutes"
 FROM "users" u
 INNER JOIN "user_progress" up ON up."userId" = u.id AND up."isCompleted" = true
 INNER JOIN "lessons" l ON l.id = up."lessonId"
 WHERE u."showOnLeaderboard" = true
 GROUP BY u.id, u.name, u.image, u.xp, u.level
 ORDER BY count DESC
 LIMIT ${limit}
 `;

    const total = results.length;
    const userIds = results.map((r) => r.userId);
    const privacyMap = await getProfilePrivacyMap(userIds);

    const data: LeaderboardEntry[] = results.map((r, i) =>
        maskLeaderboardEntry(
            {
                rank: i + 1,
                userId: r.userId,
                name: r.name || "Unknown",
                avatar: r.image,
                tier: getTier(r.xp),
                value: Number(r.count),
                label: "lessons",
                level: r.level,
                lessonsCompleted: Number(r.count),
                studyTimeMinutes: Number(r.studyMinutes ?? 0),
                percentile: getPercentile(i + 1, total),
                totalTrades: 0,
                pnl: 0,
            },
            privacyMap.get(r.userId),
            userId
        )
    );

    let myRank = null;
    const rivals = null;

    if (userId) {
        const myCount = await prisma.userProgress.count({
            where: { userId, isCompleted: true },
        });

        const usersAbove = results.filter(
            (r) => Number(r.count) > myCount
        ).length;
        const rank = usersAbove + 1;

        const currentUser = await prisma.user.findUnique({
            where: { id: userId },
            select: { xp: true },
        });

        myRank = {
            rank,
            value: myCount,
            percentile: getPercentile(rank, total || 1),
            tierProgress: getTierProgress(currentUser?.xp ?? 0),
        };
    }

    return { data, myRank, total, rivals, hasLeaderboardAccount: true };
}

async function getTradingLeaderboard(
    userId: string | null,
    limit: number,
    sortBy: LeaderboardSortBy = "return",
    period: PeriodFilter = "30D",
    competitionCutoff?: Date,
    competitionMinTrades?: number,
    competitionEndDate?: Date,
    sprintCompetition?: {
        id: string;
        eligibleBrokers?: string | null;
    }
): Promise<LeaderboardResponse> {
    let cutoffDate = new Date(0);
    const now = Date.now();
    if (competitionCutoff) {
        cutoffDate = competitionCutoff;
    } else if (period === "7D") {
        cutoffDate = new Date(now - 7 * 24 * 60 * 60 * 1000);
    } else if (period === "30D") {
        cutoffDate = new Date(now - 30 * 24 * 60 * 60 * 1000);
    } else if (period === "90D") {
        cutoffDate = new Date(now - 90 * 24 * 60 * 60 * 1000);
    }

    const endDate = competitionEndDate ?? new Date(now);
    const minTrades = competitionMinTrades ?? 10;
    const isAllTime = !competitionCutoff && period === "ALL";
    const isEndedWindow = Boolean(
        competitionEndDate && competitionEndDate.getTime() < now
    );

    let hasLeaderboardAccount = true;
    if (userId) {
        if (sprintCompetition) {
            const enrollment = await prisma.competitionParticipant.findUnique({
                where: {
                    competitionId_userId: {
                        competitionId: sprintCompetition.id,
                        userId,
                    },
                },
                select: { id: true, isDisqualified: true },
            });
            hasLeaderboardAccount = Boolean(
                enrollment && !enrollment.isDisqualified
            );
        } else {
            const lbAccount = await prisma.tradingAccount.findFirst({
                where: { userId, useForLeaderboard: true },
                select: { id: true },
            });
            hasLeaderboardAccount = !!lbAccount;
        }
    }

    const allowedBrokers =
        sprintCompetition?.eligibleBrokers &&
        sprintCompetition.eligibleBrokers.trim().toUpperCase() !== "ALL"
            ? sprintCompetition.eligibleBrokers
                  .split(",")
                  .map((b) => b.trim().toLowerCase())
                  .filter(Boolean)
            : [];

    const sprintJoinSql = sprintCompetition
        ? Prisma.sql`
 INNER JOIN "competition_participants" cp ON cp.competition_id = ${sprintCompetition.id}
   AND cp.user_id = u.id
   AND cp.is_disqualified = false
 INNER JOIN "trading_accounts" ta ON ta.id = cp.trading_account_id
   AND ta."userId" = u.id
   AND UPPER(COALESCE(ta.account_type, 'REAL')) NOT IN ('DEMO', 'CONTEST')
   AND LOWER(COALESCE(ta.server, '')) NOT LIKE ALL (ARRAY['%demo%', '%trial%', '%contest%', '%practice%', '%evaluation%', '%paper%'])
 INNER JOIN "journal_entries" je ON je."accountId" = cp.trading_account_id`
        : Prisma.sql`
 INNER JOIN "trading_accounts" ta ON ta."userId" = u.id
   AND ta.use_for_leaderboard = true
   AND UPPER(COALESCE(ta.account_type, 'REAL')) NOT IN ('DEMO', 'CONTEST')
   AND LOWER(COALESCE(ta.server, '')) NOT LIKE ALL (ARRAY['%demo%', '%trial%', '%contest%', '%practice%', '%evaluation%', '%paper%'])
 INNER JOIN "journal_entries" je ON je."accountId" = ta.id`;

    const brokerFilterSql =
        allowedBrokers.length > 0
            ? Prisma.sql`AND (${Prisma.join(
                  allowedBrokers.map(
                      (b) =>
                          Prisma.sql`LOWER(TRIM(COALESCE(ta.broker, ''))) LIKE ${`%${b}%`}`
                  ),
                  " OR "
              )})`
            : Prisma.empty;

    const rawAccountRows = await prisma.$queryRaw<
        Array<{
            userId: string;
            accountId?: string;
            name: string;
            image: string | null;
            xp: number;
            level: number;
            updatedAt: Date;
            currency: string | null;
            server: string | null;
            broker: string | null;
            accountBalance: number | null;
            initialBalance: number | null;
            preCutoffSnapshotBalance?: number | null;
            inPeriodFirstSnapshotBalance?: number | null;
            endWindowSnapshotBalance?: number | null;
            wins: bigint;
            winLossCount: bigint;
            totalTrades: bigint;
            rawNetPnl: number | null;
            rawPriorPnl?: number | null;
            rawAfterEndPnl?: number | null;
        }>
    >`
 WITH account_agg AS (
   SELECT u.id AS "userId", ta.id AS "accountId", u.name, u.image, u.xp, u.level, u."updatedAt",
   ta.currency AS "currency",
   ta.server AS "server",
   ta.broker AS "broker",
   ta.balance AS "accountBalance",
   ta.initial_balance AS "initialBalance",
   COUNT(CASE WHEN je.result = 'WIN' THEN 1 END) AS "wins",
   COUNT(CASE WHEN je.result IN ('WIN', 'LOSS') THEN 1 END) AS "winLossCount",
   COUNT(*) AS "totalTrades",
   COALESCE(
     SUM(COALESCE(je.pnl, 0) + COALESCE(je.commission, 0) + COALESCE(je.swap, 0)),
     0
   ) AS "rawNetPnl"
   FROM "users" u
   ${sprintJoinSql}
   WHERE u."showOnLeaderboard" = true
   AND NOT EXISTS (
     SELECT 1 FROM "profiles" p
     WHERE p."userId" = u.id
       AND p.role = 'ADMIN'
   )
   ${brokerFilterSql}
   AND je."exitDate" >= ${cutoffDate}
   AND je."exitDate" <= ${endDate}
   AND je.status = 'CLOSED'
   AND COALESCE(je.sync_source, 'MANUAL') <> 'MANUAL'
   AND (
     je.sync_source IN ('CLOUD_WORKER', 'CLOUD_SYNC')
     OR UPPER(COALESCE(ta.ib_attribution, '')) IN ('VERIFIED', 'CONFIRMED')
     OR EXISTS (
       SELECT 1 FROM "pro_entitlements" pe
       WHERE pe."tradingAccountId" = ta.id
         AND pe.status IN ('ACTIVE', 'GRACE')
         AND (pe."expiresAt" IS NULL OR pe."expiresAt" >= NOW())
     )
     OR EXISTS (
       SELECT 1 FROM "ea_licenses" el
       WHERE el."userId" = u.id
         AND el."accountNumber" = ta.account_number
         AND el.status = 'APPROVED'
         AND (el."expiryDate" IS NULL OR el."expiryDate" >= NOW())
     )
   )
   GROUP BY u.id, u.name, u.image, u.xp, u.level, u."updatedAt", ta.id, ta.currency, ta.server, ta.broker, ta.balance, ta.initial_balance
   LIMIT 1000
 )
 SELECT a.*,
   snap_pre.balance AS "preCutoffSnapshotBalance",
   snap_in.balance AS "inPeriodFirstSnapshotBalance",
   snap_end.balance AS "endWindowSnapshotBalance",
   COALESCE(hist."rawPriorPnl", 0) AS "rawPriorPnl",
   COALESCE(hist."rawAfterEndPnl", 0) AS "rawAfterEndPnl"
 FROM account_agg a
 LEFT JOIN LATERAL (
   SELECT s.balance
   FROM "trading_account_capital_snapshots" s
   WHERE s.trading_account_id = a."accountId"
     AND s.captured_at <= ${cutoffDate}
     AND s.balance > 0
   ORDER BY s.captured_at DESC
   LIMIT 1
 ) snap_pre ON true
 LEFT JOIN LATERAL (
   SELECT s.balance
   FROM "trading_account_capital_snapshots" s
   WHERE s.trading_account_id = a."accountId"
     AND s.captured_at >= ${cutoffDate}
     AND s.captured_at <= ${endDate}
     AND s.balance > 0
   ORDER BY s.captured_at ASC
   LIMIT 1
 ) snap_in ON true
 LEFT JOIN LATERAL (
   SELECT s.balance
   FROM "trading_account_capital_snapshots" s
   WHERE s.trading_account_id = a."accountId"
     AND s.captured_at <= ${endDate}
     AND s.balance > 0
   ORDER BY s.captured_at DESC
   LIMIT 1
 ) snap_end ON true
 LEFT JOIN LATERAL (
   SELECT
     COALESCE(SUM(CASE WHEN je_hist."exitDate" < ${cutoffDate} THEN COALESCE(je_hist.pnl, 0) + COALESCE(je_hist.commission, 0) + COALESCE(je_hist.swap, 0) ELSE 0 END), 0) AS "rawPriorPnl",
     COALESCE(SUM(CASE WHEN je_hist."exitDate" > ${endDate} THEN COALESCE(je_hist.pnl, 0) + COALESCE(je_hist.commission, 0) + COALESCE(je_hist.swap, 0) ELSE 0 END), 0) AS "rawAfterEndPnl"
   FROM "journal_entries" je_hist
   WHERE je_hist."accountId" = a."accountId"
     AND je_hist.status = 'CLOSED'
     AND COALESCE(je_hist.sync_source, 'MANUAL') <> 'MANUAL'
     AND (je_hist."exitDate" < ${cutoffDate} OR je_hist."exitDate" > ${endDate})
 ) hist ON true
 `;

    const computeArenaMetrics = () => {
        const byUser = new Map<
            string,
            {
                userId: string;
                name: string;
                image: string | null;
                xp: number;
                level: number;
                updatedAt: number;
                wins: number;
                winLossCount: number;
                totalTrades: number;
                totalPnl: number;
                startingBalanceUsd: number;
                broker: string | null;
                primaryBrokerTrades: number;
            }
        >();

        for (const row of rawAccountRows) {
            const toPositiveUsd = (rawVal: number | null | undefined) =>
                rawVal != null && Number(rawVal) > 0
                    ? convertToUsdEquivalent(Number(rawVal), row.currency, row.server)
                    : 0;

            const usdPnl = convertToUsdEquivalent(
                Number(row.rawNetPnl ?? 0),
                row.currency,
                row.server
            );
            const priorPnlUsd =
                row.rawPriorPnl != null
                    ? convertToUsdEquivalent(Number(row.rawPriorPnl), row.currency, row.server)
                    : 0;
            const afterEndPnlUsd =
                row.rawAfterEndPnl != null
                    ? convertToUsdEquivalent(Number(row.rawAfterEndPnl), row.currency, row.server)
                    : 0;

            const accountCapitalUsd = computeAccountEffectiveCapitalUsd({
                isAllTime,
                isEndedWindow,
                periodPnlUsd: usdPnl,
                priorPnlUsd,
                afterEndPnlUsd,
                initialBalanceUsd: toPositiveUsd(row.initialBalance),
                currentBalanceUsd: toPositiveUsd(row.accountBalance),
                preCutoffSnapshotUsd: toPositiveUsd(row.preCutoffSnapshotBalance),
                inPeriodFirstSnapshotUsd: toPositiveUsd(row.inPeriodFirstSnapshotBalance),
                endWindowSnapshotUsd: toPositiveUsd(row.endWindowSnapshotBalance),
            });

            const rowTrades = Number(row.totalTrades);
            const trimmedBroker = row.broker?.trim() || null;
            const existing = byUser.get(row.userId);
            const rowUpdated = row.updatedAt
                ? new Date(row.updatedAt).getTime()
                : 0;
            if (existing) {
                existing.wins += Number(row.wins);
                existing.winLossCount += Number(row.winLossCount);
                existing.totalTrades += rowTrades;
                existing.totalPnl = Number((existing.totalPnl + usdPnl).toFixed(2));
                existing.startingBalanceUsd = Number(
                    (existing.startingBalanceUsd + accountCapitalUsd).toFixed(2)
                );
                if (
                    trimmedBroker &&
                    (!existing.broker || rowTrades > existing.primaryBrokerTrades)
                ) {
                    existing.broker = trimmedBroker;
                    existing.primaryBrokerTrades = rowTrades;
                }
                if (rowUpdated > existing.updatedAt) {
                    existing.updatedAt = rowUpdated;
                }
            } else {
                byUser.set(row.userId, {
                    userId: row.userId,
                    name: row.name,
                    image: row.image,
                    xp: row.xp,
                    level: row.level,
                    updatedAt: rowUpdated,
                    wins: Number(row.wins),
                    winLossCount: Number(row.winLossCount),
                    totalTrades: rowTrades,
                    totalPnl: usdPnl,
                    startingBalanceUsd: accountCapitalUsd,
                    broker: trimmedBroker,
                    primaryBrokerTrades: trimmedBroker ? rowTrades : -1,
                });
            }
        }

        const qualified = Array.from(byUser.values())
            .filter((u) => u.totalTrades >= minTrades)
            .map((u) => ({
                ...u,
                winRate:
                    u.winLossCount > 0
                        ? Number(((u.wins * 100) / u.winLossCount).toFixed(1))
                        : 0,
                returnPct: computeReturnPct(u.totalPnl, u.startingBalanceUsd),
            }));

        qualified.sort((a, b) => {
            if (sortBy === "return") {
                const aHasReturn = a.returnPct !== null;
                const bHasReturn = b.returnPct !== null;
                if (aHasReturn !== bHasReturn) {
                    return bHasReturn ? 1 : -1;
                }
                if (aHasReturn && bHasReturn) {
                    const returnDiff =
                        (b.returnPct as number) - (a.returnPct as number);
                    if (returnDiff !== 0) return returnDiff;
                }
                const pnlDiff = b.totalPnl - a.totalPnl;
                if (pnlDiff !== 0) return pnlDiff;
            } else {
                const primaryDiff =
                    sortBy === "percentage"
                        ? b.winRate - a.winRate
                        : b.totalPnl - a.totalPnl;
                if (primaryDiff !== 0) return primaryDiff;
            }
            if (b.totalTrades !== a.totalTrades)
                return b.totalTrades - a.totalTrades;
            return b.updatedAt - a.updatedAt;
        });

        return qualified;
    };

    const allRanked = computeArenaMetrics();
    const results = allRanked.slice(0, limit);
    const total = allRanked.length;

    const enrichedUserIds = results.map((r) => r.userId);
    const [enriched, privacyMap] = await Promise.all([
        getEnrichedStats(enrichedUserIds),
        getProfilePrivacyMap(enrichedUserIds),
    ]);

    const data: LeaderboardEntry[] = results.map((r, i) =>
        maskLeaderboardEntry(
            {
                rank: i + 1,
                userId: r.userId,
                name: r.name || "Unknown",
                avatar: r.image,
                tier: getTier(r.xp),
                value:
                    sortBy === "return"
                        ? Number(r.returnPct ?? 0)
                        : sortBy === "percentage"
                          ? Number(r.winRate)
                          : Number(r.totalPnl ?? 0),
                label:
                    sortBy === "return"
                        ? "return%"
                        : sortBy === "percentage"
                          ? "%"
                          : "$",
                level: r.level,
                lessonsCompleted: enriched[r.userId]?.lessonsCompleted ?? 0,
                studyTimeMinutes: enriched[r.userId]?.studyTimeMinutes ?? 0,
                percentile: getPercentile(i + 1, total),
                totalTrades: Number(r.totalTrades),
                pnl: Number(r.totalPnl ?? 0),
                winRate: Number(r.winRate),
                returnPct: r.returnPct,
                broker: r.broker,
            },
            privacyMap.get(r.userId),
            userId
        )
    );

    let myRank = null;
    const rivals = null;

    if (userId) {
        const rankIdx = allRanked.findIndex((r) => r.userId === userId);
        if (rankIdx !== -1) {
            const myStats = allRanked[rankIdx];
            const rank = rankIdx + 1;

            myRank = {
                rank,
                value:
                    sortBy === "return"
                        ? Number(myStats.returnPct ?? 0)
                        : sortBy === "percentage"
                          ? Number(myStats.winRate)
                          : Number(myStats.totalPnl ?? 0),
                percentile: getPercentile(rank, total),
                tierProgress: getTierProgress(myStats.xp ?? 0),
                level: myStats.level,
                totalTrades: Number(myStats.totalTrades),
                pnl: Number(myStats.totalPnl ?? 0),
                winRate: Number(myStats.winRate),
                returnPct: myStats.returnPct,
            };
        }
    }

    return { data, myRank, total, rivals, hasLeaderboardAccount };
}

async function getRivals(
    userId: string,
    field: "xp" | "streak",
    currentValue: number
): Promise<{ above: LeaderboardEntry | null; below: LeaderboardEntry | null }> {
    const aboveUser = await prisma.user.findFirst({
        where: {
            [field]: { gt: currentValue },
            showOnLeaderboard: true,
            id: { not: userId },
            ...EXCLUDE_ADMIN_USER_WHERE,
        },
        orderBy: { [field]: "asc" },
        select: { id: true, name: true, image: true, xp: true, [field]: true },
    });

    const belowUser = await prisma.user.findFirst({
        where: {
            [field]: { lt: currentValue },
            showOnLeaderboard: true,
            id: { not: userId },
            ...EXCLUDE_ADMIN_USER_WHERE,
        },
        orderBy: { [field]: "desc" },
        select: { id: true, name: true, image: true, xp: true, [field]: true },
    });

    const rivalUserIds: string[] = [];
    if (aboveUser?.id && typeof aboveUser.id === "string") {
        rivalUserIds.push(aboveUser.id);
    }
    if (belowUser?.id && typeof belowUser.id === "string") {
        rivalUserIds.push(belowUser.id);
    }
    const privacyMap = await getProfilePrivacyMap(rivalUserIds);

    const mapToEntry = (
        u: {
            id: string;
            name: string | null;
            image: string | null;
            xp: number;
            [key: string]: unknown;
        } | null,
        rank: number
    ): LeaderboardEntry | null => {
        if (!u) return null;
        return maskLeaderboardEntry(
            {
                rank,
                userId: u.id,
                name: u.name || "Unknown",
                avatar: u.image,
                tier: getTier(u.xp),
                value: (u[field] as number) ?? 0,
                label: field === "xp" ? "Edge" : "days",
                level: 0,
                lessonsCompleted: 0,
                studyTimeMinutes: 0,
                percentile: 0,
                totalTrades: 0,
                pnl: 0,
            },
            privacyMap.get(u.id),
            userId
        );
    };

    const myRank =
        (await prisma.user.count({
            where: {
                [field]: { gt: currentValue },
                ...EXCLUDE_ADMIN_USER_WHERE,
            },
        })) + 1;

    return {
        above: mapToEntry(
            aboveUser as Parameters<typeof mapToEntry>[0],
            myRank - 1
        ),
        below: mapToEntry(
            belowUser as Parameters<typeof mapToEntry>[0],
            myRank + 1
        ),
    };
}

export async function loadLeaderboardSidebarDataForUser(
    preloadedUserId?: string | null
): Promise<SidebarDataResponse> {
    const userId =
        preloadedUserId !== undefined
            ? preloadedUserId
            : await getLeaderboardCurrentUserId();
    if (!userId) {
        return { showOnLeaderboard: false, accounts: [], hasDemoAccount: false };
    }

    const now = new Date();
    const startOfDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
    );
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const earliestRangeStart =
        startOfWeek < startOfMonth ? startOfWeek : startOfMonth;

    const [user, rawAccounts] = await Promise.all([
        prisma.user.findUnique({
            where: { id: userId },
            select: { showOnLeaderboard: true },
        }),
        prisma.tradingAccount.findMany({
            where: { userId },
            take: 25,
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                name: true,
                accountNumber: true,
                broker: true,
                currency: true,
                accountType: true,
                server: true,
                useForLeaderboard: true,
                _count: {
                    select: {
                        journalEntries: {
                            where: {
                                status: "CLOSED",
                                syncSource: { not: "MANUAL" },
                            },
                        },
                    },
                },
                journalEntries: {
                    where: {
                        status: "CLOSED",
                        syncSource: { not: "MANUAL" },
                        OR: [
                            { exitDate: { gte: earliestRangeStart } },
                            {
                                exitDate: null,
                                entryDate: { gte: earliestRangeStart },
                            },
                        ],
                    },
                    take: 5000,
                    select: {
                        pnl: true,
                        commission: true,
                        swap: true,
                        entryDate: true,
                        exitDate: true,
                    },
                },
            },
        }),
    ]);

    const accounts = rawAccounts.filter((acc) => isRealTradingAccount(acc));
    const hasDemoAccount =
        accounts.length === 0 &&
        rawAccounts.some((acc) => !isRealTradingAccount(acc));

    const enrichedAccounts: UserTradingAccountInfo[] = accounts.map((acc) => {
        let daily = 0;
        let weekly = 0;
        let monthly = 0;

        acc.journalEntries.forEach((je) => {
            const pnl =
                (je.pnl ?? 0) + (je.commission ?? 0) + (je.swap ?? 0);
            const date = new Date(je.exitDate ?? je.entryDate);
            if (date >= startOfDay) daily += pnl;
            if (date >= startOfWeek) weekly += pnl;
            if (date >= startOfMonth) monthly += pnl;
        });

        return {
            id: acc.id,
            name: acc.name,
            accountNumber: acc.accountNumber,
            broker: acc.broker,
            useForLeaderboard: acc.useForLeaderboard,
            pnl: {
                daily: convertToUsdEquivalent(daily, acc.currency, acc.server),
                weekly: convertToUsdEquivalent(weekly, acc.currency, acc.server),
                monthly: convertToUsdEquivalent(monthly, acc.currency, acc.server),
            },
            hasData: acc._count.journalEntries > 0,
        };
    });

    return {
        showOnLeaderboard: user?.showOnLeaderboard ?? true,
        accounts: enrichedAccounts,
        hasDemoAccount,
    };
}
