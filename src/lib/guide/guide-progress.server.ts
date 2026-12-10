import "server-only";

import { prisma } from "@/lib/prisma";
import { getUserProAccess } from "@/lib/pro-access";
import { hasAccountSyncedTelemetry } from "@/lib/trading-account-status";
import type { GuideProgressSummary } from "./dashboard-guide-types";

/**
 * Fetches live user setup and plan progress for the Dashboard User Guide.
 */
export async function getGuideProgressSummary(
    userId: string,
    userName: string,
    username: string | null
): Promise<GuideProgressSummary> {
    const [accounts, tradeCount, strategyCount, proAccess] = await Promise.all([
        prisma.tradingAccount.findMany({
            where: { userId },
            select: {
                id: true,
                lastSync: true,
                lastHeartbeat: true,
                appLastHeartbeat: true,
                syncSource: true,
            },
        }),
        prisma.journalEntry.count({
            where: { userId },
        }),
        prisma.strategy.count({
            where: { userId },
        }),
        getUserProAccess(userId),
    ]);

    const syncedAccountCount = accounts.filter((account) =>
        hasAccountSyncedTelemetry(account)
    ).length;

    const isTrial = proAccess.status === "TRIAL";

    return {
        userName: userName.trim() || "Trader",
        hasUsername: Boolean(username && username.trim().length > 0),
        accountCount: accounts.length,
        syncedAccountCount,
        tradeCount,
        strategyCount,
        hasProAccess: proAccess.isPro,
        isTrial,
        trialDaysLeft: isTrial ? (proAccess.trialInfo?.daysRemaining ?? null) : null,
    };
}
