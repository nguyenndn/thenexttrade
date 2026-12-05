import { NextResponse } from "next/server";
import { generateReportsForAllUsers } from "@/lib/services/report-generator.service";
import {
    sendEmail,
    buildReportEmailHtml,
    buildReportEmailText,
} from "@/lib/services/email.service";
import { prisma } from "@/lib/prisma";
import { NOTIFICATION_ROUTES } from "@/lib/notification-routes";
import { requireCronSecret } from "@/lib/api-auth";
import { canSendEmailCategory } from "@/lib/email/preferences";
import { recordCronRun } from "@/lib/cron/cron-health.server";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // 5 minutes max for batch processing

/**
 * Cron API Route: Generate Weekly/Monthly Trading Reports
 *
 * Scheduled: Daily at 00:05 UTC
 * Logic:
 * - Sunday → Generate WEEKLY reports for last week
 * - 1st of month → Generate MONTHLY reports for last month
 * - Other days → Skip (no-op)
 *
 * Security: Protected by CRON_SECRET bearer token
 * Platform-agnostic: Works with Vercel Cron, AWS CloudWatch, crontab, or any HTTP scheduler
 */
export async function GET(request: Request) {
    // 1. Auth Check
    const cronAuth = requireCronSecret(request);
    if (cronAuth instanceof NextResponse) return cronAuth;

    const cronStartedAt = new Date();

    try {
    // 2. Determine what to generate
    const now = new Date();
    const dayOfWeek = now.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
    const dayOfMonth = now.getUTCDate();

    const tasks: ("WEEKLY" | "MONTHLY")[] = [];

    // Allow manual trigger via query param
    const url = new URL(request.url);
    const forceType = url.searchParams.get("type");
    const currentPeriod = url.searchParams.get("current") === "true";

    if (forceType === "weekly" || forceType === "monthly") {
        tasks.push(forceType.toUpperCase() as "WEEKLY" | "MONTHLY");
    } else {
        if (dayOfWeek === 0) tasks.push("WEEKLY"); // Sunday
        if (dayOfMonth === 1) tasks.push("MONTHLY"); // 1st of month
    }

    if (tasks.length === 0) {
        await recordCronRun("generate-reports", cronStartedAt, "SUCCESS");
        return NextResponse.json({
            message: "No reports to generate today",
            day: dayOfWeek,
            date: dayOfMonth,
        });
    }

    // 3. Generate reports
    const allResults: any[] = [];
    let notificationsSent = 0;
    let emailsSent = 0;

    for (const type of tasks) {
        const results = await generateReportsForAllUsers(type, currentPeriod);
        allResults.push({ type, results });

        // 4. Send notifications + emails for generated reports
        for (const r of results) {
            // Fetch user email + notification preferences for email sending
            const user = await prisma.user.findUnique({
                where: { id: r.userId },
                select: {
                    email: true,
                    name: true,
                    settings: true,
                },
            });

            if (r.result.skipped && r.result.empty) {
                // User had 0 trades during this period — skip sending empty emails
                // (trading best practice: sitting on hands is a position, avoid FOMO spam).
                continue;
            } else if (!r.result.skipped && r.result.reportId) {
                // Report generated → send notification + email
                const report = await prisma.tradingReport.findUnique({
                    where: { id: r.result.reportId },
                });

                const absPnl = Math.abs(report?.netPnL ?? 0).toFixed(0);
                const signedPnl =
                    (report?.netPnL ?? 0) < 0 && absPnl !== "0"
                        ? `-$${absPnl}`
                        : `+$${absPnl}`;

                await prisma.notification.create({
                    data: {
                        userId: r.userId,
                        type:
                            type === "WEEKLY"
                                ? "WEEKLY_REPORT"
                                : "MONTHLY_REPORT",
                        title:
                            type === "WEEKLY"
                                ? `Weekly Report Ready (${signedPnl})`
                                : `Monthly Report Ready (${signedPnl})`,
                        message: report
                            ? `Review your ${report.totalTrades} trades and execution notes from ${report.periodLabel}.`
                            : type === "WEEKLY"
                              ? "Your weekly trading report is ready. Review your performance summary."
                              : "Your monthly trading report is ready. Review your progress.",
                        priority: "NORMAL",
                        link: NOTIFICATION_ROUTES.REPORTS,
                    },
                });
                notificationsSent++;

                // Send report email (respect email preferences)
                if (
                    user?.email &&
                    report &&
                    canSendEmailCategory(user.settings, "reports")
                ) {
                    const baseUrl =
                        process.env.NEXT_PUBLIC_APP_URL ||
                        "https://thenexttrade.app";
                    const reportEmailData = {
                        userName: user.name || "Trader",
                        periodLabel: report.periodLabel,
                        type,
                        netPnL: report.netPnL,
                        winRate: report.winRate,
                        totalTrades: report.totalTrades,
                        profitFactor: report.profitFactor,
                        avgWin: report.avgWin,
                        avgLoss: report.avgLoss,
                        largestWin: report.largestWin,
                        largestLoss: report.largestLoss,
                        prevPnL: report.prevPnL,
                        prevWinRate: report.prevWinRate,
                        topSymbols: ((report.bySymbol as any[]) || []).slice(
                            0,
                            3
                        ),
                        topMistakes: (
                            (report.topMistakes as any[]) || []
                        ).slice(0, 3),
                        sessions: ((report.bySession as any[]) || []).slice(
                            0,
                            4
                        ),
                        planCompliance: report.planCompliance,
                        reportUrl: `${baseUrl}/dashboard/reports`,
                    };
                    const reportHtml = buildReportEmailHtml(reportEmailData);
                    const reportText = buildReportEmailText(reportEmailData);

                    const sent = await sendEmail({
                        to: user.email,
                        subject:
                            type === "WEEKLY"
                                ? `Weekly Review: ${signedPnl} (${report.totalTrades} trades) — ${report.periodLabel}`
                                : `Monthly Review: ${signedPnl} (${report.totalTrades} trades) — ${report.periodLabel}`,
                        html: reportHtml,
                        text: reportText,
                    });

                    if (sent) {
                        emailsSent++;
                        // Mark email sent on report
                        await prisma.tradingReport.update({
                            where: { id: report.id },
                            data: { emailSentAt: new Date() },
                        });
                    }
                }
            }
        }
    }

    await recordCronRun("generate-reports", cronStartedAt, "SUCCESS");
    return NextResponse.json({
        success: true,
        tasks,
        totalUsers: allResults.reduce((sum, t) => sum + t.results.length, 0),
        notificationsSent,
        emailsSent,
        timestamp: now.toISOString(),
    });
    } catch (error) {
        console.error("[Cron] Report generation failed:", error);
        await recordCronRun("generate-reports", cronStartedAt, "FAILED", error);
        return NextResponse.json(
            { error: "Report generation failed" },
            { status: 500 }
        );
    }
}
