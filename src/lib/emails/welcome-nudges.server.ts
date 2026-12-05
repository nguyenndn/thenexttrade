import { prisma } from "@/lib/prisma";

/**
 * Welcome Notification Sequence — In-App Re-engagement
 *
 * Sends scheduled in-app notifications to nudge new users who haven't
 * connected their trading account or logged any trades yet.
 *
 * Sequence:
 * - D0: Created by completeOnboarding() (already exists)
 * - D1: 24h after registration — "Your dashboard is waiting"
 * - D3: 72h after registration — "Here's what you're missing"
 *
 * Called by cron job: /api/cron/welcome-nudges
 */

interface WelcomeNudgeResult {
    d1Sent: number;
    d3Sent: number;
    skipped: number;
}

/**
 * Process pending welcome nudges for all eligible users.
 * Should be called by a cron job every few hours.
 */
export async function processWelcomeNudges(): Promise<WelcomeNudgeResult> {
    const now = new Date();
    const result: WelcomeNudgeResult = { d1Sent: 0, d3Sent: 0, skipped: 0 };

    // Find users created in the last 5 days who might need nudges
    const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);

    const eligibleUsers = await prisma.user.findMany({
        where: {
            createdAt: { gte: fiveDaysAgo },
        },
        select: {
            id: true,
            createdAt: true,
            settings: true,
            tradingAccounts: {
                select: {
                    totalTrades: true,
                },
            },
            _count: {
                select: {
                    journalEntries: true,
                    tradingAccounts: true,
                },
            },
        },
    });

    for (const user of eligibleUsers) {
        const settings = (user.settings as Record<string, any>) || {};
        const onboarding = (settings.onboarding as Record<string, any>) || {};
        const activationReminders =
            (onboarding.activationReminders as Record<string, any>) || {};
        const activationSentList = Array.isArray(activationReminders.sent)
            ? (activationReminders.sent as Array<{ type?: string }>)
            : [];
        const activationSentTypes = new Set(
            activationSentList.map((entry) => entry?.type).filter(Boolean)
        );
        const welcomeNudges: Record<string, boolean> =
            settings.welcomeNudges || {};
        const hoursSinceCreation =
            (now.getTime() - user.createdAt.getTime()) / (1000 * 60 * 60);

        // Skip users who already have trades (they're activated)
        const hasTrades =
            user._count.journalEntries > 0 ||
            user.tradingAccounts.some((acc) => acc.totalTrades > 0);
        if (hasTrades) {
            result.skipped++;
            continue;
        }

        // Respect activation snooze/dismiss preference
        if (
            activationReminders.dismissedUntil &&
            new Date(activationReminders.dismissedUntil) > now
        ) {
            result.skipped++;
            continue;
        }

        // D1: 24h+ after registration, no trades, not yet sent (or covered by activation-reminders)
        const d1AlreadyCovered =
            activationSentTypes.has("NO_ACCOUNT_24H") ||
            activationSentTypes.has("NO_FIRST_DATA_24H");
        if (hoursSinceCreation >= 24 && !welcomeNudges.d1Sent && !d1AlreadyCovered) {
            await prisma.notification.create({
                data: {
                    userId: user.id,
                    type: "FEATURE_UPDATE",
                    title: "Your journal is ready for read-only MT5 sync",
                    message:
                        user._count.tradingAccounts === 0
                            ? "Connect your MT5 account via Cloud Sync (read-only Investor Password) in 60 seconds to start tracking automatically."
                            : "Your MT5 account is linked! Run a quick Cloud Sync to pull in your trades and risk stats.",
                    link:
                        user._count.tradingAccounts === 0
                            ? "/dashboard/accounts"
                            : "/dashboard",
                    icon: "BarChart3",
                    priority: "NORMAL",
                },
            });

            await updateWelcomeNudgeFlag(user.id, settings, "d1Sent");
            result.d1Sent++;
        }

        // D3: 72h+ after registration, still no trades, not yet sent (or covered by activation-reminders)
        const d3AlreadyCovered = activationSentTypes.has("STILL_NO_FIRST_VALUE_72H");
        if (hoursSinceCreation >= 72 && !welcomeNudges.d3Sent && !d3AlreadyCovered) {
            await prisma.notification.create({
                data: {
                    userId: user.id,
                    type: "FEATURE_UPDATE",
                    title: "Find your biggest trading leak in 60 seconds",
                    message:
                        "Sync just 1 trade read-only to check your Session P&L, Behavioral Leak Radar, and Weekly Review breakdown.",
                    link: "/dashboard/accounts?setup=sync",
                    icon: "Brain",
                    priority: "NORMAL",
                },
            });

            await updateWelcomeNudgeFlag(user.id, settings, "d3Sent");
            result.d3Sent++;
        }
    }

    return result;
}

/**
 * Update a welcome nudge flag in user settings
 */
async function updateWelcomeNudgeFlag(
    userId: string,
    currentSettings: Record<string, any>,
    flag: string
): Promise<void> {
    await prisma.user.update({
        where: { id: userId },
        data: {
            settings: {
                ...currentSettings,
                welcomeNudges: {
                    ...(currentSettings.welcomeNudges || {}),
                    [flag]: true,
                },
            },
        },
    });
}
