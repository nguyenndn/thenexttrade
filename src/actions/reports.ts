"use server";

import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { ReportType } from "@prisma/client";
import { recordEdgeEventOnce } from "@/lib/edge-awards";
import { generateWeeklyActionPlan } from "@/lib/coach/weekly-action-plan.server";

export async function getReports(
    type: ReportType,
    page = 1,
    limit = 10,
    _accountId?: string
) {
    const user = await getAuthUser();
    if (!user) return { reports: [], total: 0 };

    const { getUserProAccess } = await import("@/lib/pro-access");
    const [reports, total, pro] = await Promise.all([
        prisma.tradingReport.findMany({
            where: { userId: user.id, type },
            orderBy: { periodStart: "desc" },
            skip: (page - 1) * limit,
            take: limit,
        }),
        prisma.tradingReport.count({
            where: { userId: user.id, type },
        }),
        getUserProAccess(user.id),
    ]);

    // Fetch corresponding coach plans
    const reportIds = reports.map((r) => `plan-${r.id}`);
    const plans = await prisma.coachActionPlan.findMany({
        where: { id: { in: reportIds } },
        include: {
            items: {
                orderBy: { position: "asc" },
            },
        },
    });

    const planMap = new Map(plans.map((p) => [p.id, p]));
    const reportsWithPlans = [];

    // Only Pro users get the auto-generated weekly plan. The AI Coach action
    // itself is Pro-gated, but this GET path would otherwise deliver the same
    // content (and burn the user's shared AI quota) to free users just by opening
    // the reports page.
    const autoGenerateEnabled = pro.isPro;

    for (const [index, r] of reports.entries()) {
        let coachPlan = planMap.get(`plan-${r.id}`) || null;
        // Auto-generate the coach plan only for the single newest report on the
        // first page. Generating inside a list render for every plan-less report
        // burns N sequential LLM calls (each running the full signal engine) and
        // can exhaust a user's daily AI quota on a plain GET of this page.
        if (
            autoGenerateEnabled &&
            !coachPlan &&
            type === "WEEKLY" &&
            page === 1 &&
            index === 0
        ) {
            try {
                coachPlan = await generateWeeklyActionPlan(user.id, r.id);
            } catch (err) {
                console.error(
                    `Auto generate weekly action plan error [type=${type}, userId=${user.id}, reportId=${r.id}]:`,
                    err
                );
                if (
                    process.env.NODE_ENV === "development" ||
                    process.env.NODE_ENV === "test" ||
                    process.env.USER_QA_EMAIL
                ) {
                    throw err;
                }
            }
        }
        reportsWithPlans.push({
            ...r,
            periodStart: r.periodStart.toISOString(),
            periodEnd: r.periodEnd.toISOString(),
            emailSentAt: r.emailSentAt?.toISOString() || null,
            createdAt: r.createdAt.toISOString(),
            coachPlan: coachPlan
                ? {
                      ...coachPlan,
                      periodStart: coachPlan.periodStart?.toISOString() || null,
                      periodEnd: coachPlan.periodEnd?.toISOString() || null,
                      createdAt: coachPlan.createdAt.toISOString(),
                      completedAt: coachPlan.completedAt?.toISOString() || null,
                  }
                : null,
        });
    }

    return {
        reports: reportsWithPlans,
        total,
    };
}

export async function getLatestReport(type: ReportType) {
    const user = await getAuthUser();
    if (!user) return null;

    const report = await prisma.tradingReport.findFirst({
        where: { userId: user.id, type },
        orderBy: { periodStart: "desc" },
    });

    if (!report) return null;

    return {
        ...report,
        periodStart: report.periodStart.toISOString(),
        periodEnd: report.periodEnd.toISOString(),
        emailSentAt: report.emailSentAt?.toISOString() || null,
        createdAt: report.createdAt.toISOString(),
    };
}

export async function generateMyWeeklyReview(accountId?: string) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const rawAccountId =
        accountId && accountId !== "all" ? accountId : undefined;
    let validatedAccountId: string | undefined = undefined;
    if (rawAccountId) {
        const ownedAccount = await prisma.tradingAccount.findFirst({
            where: { id: rawAccountId, userId: user.id },
            select: { id: true },
        });
        validatedAccountId = ownedAccount?.id;
    }

    const { generateWeeklyReportForUser } =
        await import("@/lib/services/report-generator.service");

    // B1: Report periods are grouped in UTC (matching stored UTC trade timestamps)
    const timezone = "Etc/UTC";

    // TradingReport is currently user-scoped (@@unique([userId, type, periodStart]),
    // no accountId column), so reports must stay USD-normalized across accounts
    // rather than storing a single account's raw (e.g. USC) currency.
    void validatedAccountId;

    try {
        const result = await generateWeeklyReportForUser(
            user.id,
            undefined,
            timezone,
            true // current week
        );

        if (result.skipped && result.empty) {
            return {
                error: "No trades found for this week yet.",
                code: "NO_TRADES_THIS_WEEK",
                ctaHref: "/dashboard/journal?action=log-trade",
                ctaLabel: "Log Trade",
            };
        }

        if (result.skipped) {
            // Check for claimable missions even on existing reports
            const { getUserMissions } =
                await import("@/lib/services/edge-missions.service");
            const missions = await getUserMissions(user.id);
            const claimable = missions.filter(
                (m) =>
                    ["FIRST_WEEKLY_REVIEW", "WEEKLY_REVIEW"].includes(
                        m.missionId
                    ) &&
                    m.completed &&
                    !m.claimed
            );
            return {
                success: true,
                reportId: result.reportId,
                alreadyExists: true,
                message: "Report already exists for this period.",
                missionReward:
                    claimable.length > 0
                        ? {
                              claimable: true,
                              missionIds: claimable.map((m) => m.missionId),
                              totalEdge: claimable.reduce(
                                  (sum, m) => sum + m.def.xpReward,
                                  0
                              ),
                              ctaHref: "/dashboard/leaderboard",
                              ctaLabel: "View Leaderboard",
                          }
                        : null,
            };
        }

        // Record mission event for weekly review generation
        if (result.reportId) {
            await recordEdgeEventOnce({
                userId: user.id,
                eventType: "WEEKLY_REVIEW_GENERATED",
                sourceType: "TradingReport",
                sourceId: result.reportId,
                xpAwarded: 0,
            }).catch(() => {}); // Non-blocking
        }

        // Detect claimable missions after event recording
        const { getUserMissions } =
            await import("@/lib/services/edge-missions.service");
        const missions = await getUserMissions(user.id);
        const claimable = missions.filter(
            (m) =>
                ["FIRST_WEEKLY_REVIEW", "WEEKLY_REVIEW"].includes(
                    m.missionId
                ) &&
                m.completed &&
                !m.claimed
        );

        return {
            success: true,
            reportId: result.reportId,
            missionEventRecorded: true,
            missionReward:
                claimable.length > 0
                    ? {
                          claimable: true,
                          missionIds: claimable.map((m) => m.missionId),
                          totalEdge: claimable.reduce(
                              (sum, m) => sum + m.def.xpReward,
                              0
                          ),
                          ctaHref: "/dashboard/leaderboard",
                          ctaLabel: "View Leaderboard",
                      }
                    : null,
        };
    } catch (error) {
        console.error("Generate weekly review error:", error);
        return { error: "Failed to generate report. Please try again." };
    }
}

export async function generateMyMonthlyReview(accountId?: string) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const rawAccountId =
        accountId && accountId !== "all" ? accountId : undefined;
    let validatedAccountId: string | undefined = undefined;
    if (rawAccountId) {
        const ownedAccount = await prisma.tradingAccount.findFirst({
            where: { id: rawAccountId, userId: user.id },
            select: { id: true },
        });
        validatedAccountId = ownedAccount?.id;
    }

    const { generateMonthlyReportForUser } =
        await import("@/lib/services/report-generator.service");

    const timezone = "Etc/UTC";

    // TradingReport is currently user-scoped without an accountId column, so
    // keep stored metrics USD-normalized across accounts.
    void validatedAccountId;

    try {
        const result = await generateMonthlyReportForUser(
            user.id,
            undefined,
            timezone,
            true // current month
        );

        if (result.skipped && result.empty) {
            return {
                error: "No trades found for this month yet.",
                code: "NO_TRADES_THIS_MONTH",
                ctaHref: "/dashboard/journal?action=log-trade",
                ctaLabel: "Log Trade",
            };
        }

        if (result.skipped) {
            return {
                success: true,
                reportId: result.reportId,
                message: "Report already exists for this period.",
            };
        }

        return { success: true, reportId: result.reportId };
    } catch (error) {
        console.error("Generate monthly review error:", error);
        return { error: "Failed to generate report. Please try again." };
    }
}
