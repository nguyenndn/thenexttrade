"use server";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { isRealTradingAccount } from "@/lib/loyalty/loyalty.server";
import { notifyAdminsOfCompetitionJoin } from "@/lib/admin/admin-notification.server";
import { isCompetitionsEnabled as getCompetitionsEnabled } from "@/actions/admin/competitions";
import { toPublicErrorMessage } from "@/lib/errors/public-error";
import {
    getActiveCompetitionInternal,
    getLatestEndedCompetitionInternal,
    getLeaderboardCurrentUserId,
    loadLeaderboardForUser,
    loadLeaderboardSidebarDataForUser,
    syncCompetitionLifecycleStatusesInternal,
    type LeaderboardEntry,
    type LeaderboardResponse,
    type LeaderboardSortBy,
    type LeaderboardType,
    type PeriodFilter,
    type SidebarDataResponse,
    type UserBadgeInfo,
    type UserTradingAccountInfo,
} from "@/lib/leaderboard/leaderboard-preload.server";

export type {
    LeaderboardType,
    LeaderboardSortBy,
    LeaderboardEntry,
    UserBadgeInfo,
    LeaderboardResponse,
    PeriodFilter,
    UserTradingAccountInfo,
    SidebarDataResponse,
};

export async function syncCompetitionLifecycleStatuses(): Promise<void> {
    return syncCompetitionLifecycleStatusesInternal();
}

export async function getActiveCompetition() {
    return getActiveCompetitionInternal();
}

export async function getLatestEndedCompetition() {
    return getLatestEndedCompetitionInternal();
}

export async function joinCompetition(
    competitionId: string,
    tradingAccountId: string
) {
    const userId = await getLeaderboardCurrentUserId();
    if (!userId) return { error: "Please log in to join the competition." };

    const competitionsEnabled = await getCompetitionsEnabled();
    if (!competitionsEnabled) {
        return { error: "Trading competitions are currently disabled." };
    }

    const [competition, account, user] = await Promise.all([
        prisma.competition.findUnique({
            where: { id: competitionId },
            select: {
                id: true,
                title: true,
                status: true,
                eligibleBrokers: true,
                endDate: true,
            },
        }),
        prisma.tradingAccount.findFirst({
            where: { id: tradingAccountId, userId },
        }),
        prisma.user.findUnique({
            where: { id: userId },
            select: { name: true, email: true },
        }),
    ]);

    if (!competition) {
        return { error: "Competition not found." };
    }
    if (
        (competition.status !== "ACTIVE" && competition.status !== "UPCOMING") ||
        new Date() >= new Date(competition.endDate)
    ) {
        return { error: "This competition is no longer open for registration." };
    }

    if (!account) {
        return { error: "Trading account not found or unauthorized." };
    }

    if (!isRealTradingAccount(account)) {
        return {
            error: "Only live (REAL) accounts can join Trading Competitions.",
        };
    }

    if (
        competition.eligibleBrokers &&
        competition.eligibleBrokers.trim().toUpperCase() !== "ALL"
    ) {
        const allowedList = competition.eligibleBrokers
            .split(",")
            .map((b) => b.trim().toLowerCase())
            .filter(Boolean);
        const acctBroker = (account.broker || "").trim().toLowerCase();
        const isEligibleBroker =
            acctBroker.length > 0 &&
            allowedList.some(
                (allowed) =>
                    acctBroker === allowed || acctBroker.includes(allowed)
            );
        if (!isEligibleBroker) {
            return {
                error: `This competition requires an account with: ${competition.eligibleBrokers}.`,
            };
        }
    }

    try {
        const participant = await prisma.competitionParticipant.upsert({
            where: {
                competitionId_userId: {
                    competitionId,
                    userId,
                },
            },
            update: {
                tradingAccountId,
            },
            create: {
                competitionId,
                userId,
                tradingAccountId,
            },
        });

        if (
            typeof account.balance === "number" &&
            Number.isFinite(account.balance) &&
            account.balance > 0
        ) {
            try {
                await prisma.tradingAccountCapitalSnapshot.create({
                    data: {
                        tradingAccountId: account.id,
                        balance: account.balance,
                        equity: account.equity ?? account.balance,
                        currency: account.currency || "USD",
                        source: "COMPETITION_JOIN",
                    },
                });
            } catch {
                // Non-fatal: ranking still falls back to telemetry snapshots / historical trades
            }
        }

        await prisma.tradingAccount.updateMany({
            where: { userId, useForLeaderboard: true },
            data: { useForLeaderboard: false },
        });

        await prisma.tradingAccount.update({
            where: { id: tradingAccountId },
            data: { useForLeaderboard: true },
        });

        await notifyAdminsOfCompetitionJoin({
            participantId: participant.id,
            competitionId: competition.id,
            competitionTitle: competition.title,
            userId,
            userName: user?.name,
            userEmail: user?.email,
            accountNumber: account.accountNumber,
            broker: account.broker,
        });

        revalidatePath("/dashboard/leaderboard");
        revalidatePath("/admin/competitions");
        return { success: true, participant };
    } catch (error: unknown) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            return {
                error: "This trading account is already registered in this competition.",
            };
        }
        console.error("joinCompetition error:", error);
        return {
            error: toPublicErrorMessage(error, "Failed to join competition."),
        };
    }
}

export async function getUserCompetitionEnrollment(competitionId: string) {
    const userId = await getLeaderboardCurrentUserId();
    if (!userId) return null;

    try {
        return await prisma.competitionParticipant.findUnique({
            where: {
                competitionId_userId: {
                    competitionId,
                    userId,
                },
            },
            include: {
                tradingAccount: {
                    select: {
                        id: true,
                        name: true,
                        accountNumber: true,
                        broker: true,
                    },
                },
            },
        });
    } catch {
        return null;
    }
}

export async function getLeaderboard(
    type: LeaderboardType = "trading",
    limit: number = 50,
    sortBy: LeaderboardSortBy = "return",
    period: PeriodFilter = "30D"
): Promise<LeaderboardResponse> {
    const userId = await getLeaderboardCurrentUserId();
    return loadLeaderboardForUser(type, limit, sortBy, period, undefined, userId);
}

export async function toggleLeaderboardVisibility(): Promise<boolean> {
    const userId = await getLeaderboardCurrentUserId();
    if (!userId) throw new Error("Unauthorized");

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { showOnLeaderboard: true },
    });

    const newValue = !(user?.showOnLeaderboard ?? true);

    await prisma.user.update({
        where: { id: userId },
        data: { showOnLeaderboard: newValue },
    });

    revalidatePath("/dashboard/leaderboard");
    revalidatePath("/dashboard");

    return newValue;
}

export async function getLeaderboardSidebarData(): Promise<SidebarDataResponse> {
    const userId = await getLeaderboardCurrentUserId();
    return loadLeaderboardSidebarDataForUser(userId);
}

export async function toggleAccountLeaderboardVisibility(
    accountId: string,
    useForLeaderboard: boolean
): Promise<boolean> {
    const userId = await getLeaderboardCurrentUserId();
    if (!userId) throw new Error("Unauthorized");

    const account = await prisma.tradingAccount.findFirst({
        where: { id: accountId, userId },
        select: { id: true, accountType: true, server: true },
    });

    if (!account) throw new Error("Account not found");

    if (useForLeaderboard && !isRealTradingAccount(account)) {
        throw new Error("Only real accounts can be used for leaderboard");
    }

    if (useForLeaderboard) {
        await prisma.tradingAccount.updateMany({
            where: { userId, useForLeaderboard: true },
            data: { useForLeaderboard: false },
        });
    }

    await prisma.tradingAccount.update({
        where: { id: accountId, userId },
        data: { useForLeaderboard },
    });

    revalidatePath("/dashboard/leaderboard");
    revalidatePath("/dashboard");

    return useForLeaderboard;
}
