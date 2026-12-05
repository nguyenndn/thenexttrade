import { prisma } from "@/lib/prisma";
import { NotificationPriority, NotificationType, Prisma } from "@prisma/client";
import { TRIAL_DURATION_DAYS } from "@/lib/pro-access";
import { canSendEmailCategory } from "@/lib/email/preferences";
import { sendEmail } from "@/lib/services/email.service";
import { WELCOME_EMAIL_D0 } from "@/lib/emails/welcome-sequence";
import { renderWelcomeEmailHtml } from "@/lib/email-lab/sample-data";
import {
    buildVipTrialEndedEmailHtml,
    buildVipTrialEndingSoonEmailHtml,
} from "@/lib/services/vip-email-templates";

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export interface TrialLifecycleResult {
    scannedCount: number;
    day6NotiCount: number;
    day6EmailCount: number;
    day7NotiCount: number;
    day7EmailCount: number;
    errors: string[];
}

interface TrialNotificationFlags {
    startedNotiSent?: boolean;
    welcomeEmailSent?: boolean;
    endingSoonSent?: boolean;
    endedSent?: boolean;
}

export function formatTrialEndDate(date: Date): string {
    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
    });
}

function getSettingsRecord(settings: unknown): Record<string, unknown> {
    if (settings && typeof settings === "object" && !Array.isArray(settings)) {
        return { ...(settings as Record<string, unknown>) };
    }
    return {};
}

function getTrialFlags(settings: Record<string, unknown>): TrialNotificationFlags {
    const raw = settings.trialNotifications;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        return { ...(raw as TrialNotificationFlags) };
    }
    return {};
}

async function persistTrialFlags(
    userId: string,
    existingSettings: Record<string, unknown>,
    nextFlags: TrialNotificationFlags
): Promise<void> {
    const nextSettings = {
        ...existingSettings,
        trialNotifications: { ...nextFlags },
    } as unknown as Prisma.InputJsonValue;

    await prisma.user.update({
        where: { id: userId },
        data: { settings: nextSettings },
    });
}

/**
 * Sends the Day 0 In-App Notification and merged Welcome + 7-Day Pro Trial Email.
 * Idempotent across signup, verification, and onboarding complete/skip calls.
 */
export async function notifyUserOfProTrialStarted(
    userId: string
): Promise<{ notificationSent: boolean; emailSent: boolean }> {
    try {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                name: true,
                createdAt: true,
                settings: true,
                proEntitlements: {
                    select: { id: true },
                    take: 1,
                },
            },
        });

        if (!user || user.proEntitlements.length > 0) {
            return { notificationSent: false, emailSent: false };
        }

        const existingSettings = getSettingsRecord(user.settings);
        const flags = getTrialFlags(existingSettings);

        const trialEndsAt = new Date(
            user.createdAt.getTime() + TRIAL_DURATION_DAYS * MS_PER_DAY
        );
        const trialEndStr = formatTrialEndDate(trialEndsAt);

        let notificationSent = false;
        if (!flags.startedNotiSent) {
            const created = await prisma.notification.createMany({
                data: [
                    {
                        userId,
                        type: NotificationType.FEATURE_UPDATE,
                        title: "7-Day Partner Pro Trial Activated",
                        message: `Welcome to TheNextTrade! Your 7-day free Partner Pro trial is active through ${trialEndStr} — unlocking Unlimited MT5 Accounts, AI Discipline Coaching, Cognitive Bias Profiler, Edge Leak Detector, Rule Violation Tracker, and Auto Weekly Coach Action Plans.`,
                        link: "/dashboard/accounts",
                        icon: "Crown",
                        priority: NotificationPriority.HIGH,
                        dedupeKey: `pro-trial-started-${userId}`,
                    },
                ],
                skipDuplicates: true,
            });
            notificationSent = created.count > 0;
        }

        let emailSent = false;
        if (
            !flags.welcomeEmailSent &&
            user.email &&
            canSendEmailCategory(user.settings, "welcome")
        ) {
            try {
                emailSent = await sendEmail({
                    to: user.email,
                    subject: WELCOME_EMAIL_D0.subject,
                    html: renderWelcomeEmailHtml(
                        WELCOME_EMAIL_D0,
                        user.name || "Trader",
                        { trialEndsAt: trialEndStr }
                    ),
                });
            } catch {
                emailSent = false;
            }
        }

        const shouldPersist =
            !flags.startedNotiSent || (!flags.welcomeEmailSent && emailSent);
        if (shouldPersist) {
            await persistTrialFlags(userId, existingSettings, {
                ...flags,
                startedNotiSent: true,
                welcomeEmailSent: emailSent || Boolean(flags.welcomeEmailSent),
            });
        }

        return { notificationSent, emailSent };
    } catch (error) {
        console.error(
            "[ProTrialNotifications] Failed to send Day 0 notification:",
            error
        );
        return { notificationSent: false, emailSent: false };
    }
}

/**
 * Processes Day 6 (ending soon) and Day 7+ (expired) Pro Trial reminders
 * via both In-App Notification and Email for users without a ProEntitlement.
 */
export async function processTrialLifecycleReminders(
    now: Date = new Date()
): Promise<TrialLifecycleResult> {
    const result: TrialLifecycleResult = {
        scannedCount: 0,
        day6NotiCount: 0,
        day6EmailCount: 0,
        day7NotiCount: 0,
        day7EmailCount: 0,
        errors: [],
    };

    if (process.env.VIP_POLICY_ENABLED === "false") {
        return result;
    }

    try {
        const windowStart = new Date(now.getTime() - 14 * MS_PER_DAY);
        const windowEnd = new Date(now.getTime() - 5 * MS_PER_DAY);

        const users = await prisma.user.findMany({
            where: {
                createdAt: { gte: windowStart, lte: windowEnd },
                proEntitlements: { none: {} },
            },
            select: {
                id: true,
                email: true,
                name: true,
                createdAt: true,
                settings: true,
            },
        });

        result.scannedCount = users.length;

        for (const user of users) {
            try {
                const existingSettings = getSettingsRecord(user.settings);
                const flags = getTrialFlags(existingSettings);
                const hoursSinceSignup =
                    (now.getTime() - user.createdAt.getTime()) / MS_PER_HOUR;
                const trialEndsAt = new Date(
                    user.createdAt.getTime() + TRIAL_DURATION_DAYS * MS_PER_DAY
                );
                const trialEndStr = formatTrialEndDate(trialEndsAt);

                // Day 6 (144h .. <168h)
                if (
                    hoursSinceSignup >= 144 &&
                    hoursSinceSignup < 168 &&
                    !flags.endingSoonSent
                ) {
                    const created = await prisma.notification.createMany({
                        data: [
                            {
                                userId: user.id,
                                type: NotificationType.FEATURE_UPDATE,
                                priority: NotificationPriority.HIGH,
                                title: "Your 7-Day Pro Trial Ends Tomorrow",
                                message: `Your free Partner Pro trial expires on ${trialEndStr}. Connect a funded partner MT5 account ($200+) to keep Unlimited MT5 Accounts, AI Discipline Coaching, Cognitive Bias Profiler, Edge Leak Detector, Rule Violation Tracker, and Auto Weekly Coach Action Plans at $0 subscription.`,
                                link: "/dashboard/accounts?action=add&intent=unlock-pro",
                                icon: "Timer",
                                dedupeKey: `pro-trial-ending-soon-${user.id}`,
                            },
                        ],
                        skipDuplicates: true,
                    });
                    if (created.count > 0) {
                        result.day6NotiCount++;
                    }

                    if (
                        user.email &&
                        canSendEmailCategory(user.settings, "welcome")
                    ) {
                        const sent = await sendEmail({
                            to: user.email,
                            subject:
                                "Your 7-day VIP trial ends soon — connect a funded MT5 account to keep it free",
                            html: buildVipTrialEndingSoonEmailHtml({
                                userName: user.name || "Trader",
                                daysRemaining: 1,
                                trialEndsAt: trialEndStr,
                            }),
                        });
                        if (sent) {
                            result.day6EmailCount++;
                        }
                    }

                    await persistTrialFlags(user.id, existingSettings, {
                        ...flags,
                        endingSoonSent: true,
                    });
                }

                // Day 7+ (168h .. 336h)
                if (
                    hoursSinceSignup >= 168 &&
                    hoursSinceSignup <= 336 &&
                    !flags.endedSent
                ) {
                    const created = await prisma.notification.createMany({
                        data: [
                            {
                                userId: user.id,
                                type: NotificationType.FEATURE_UPDATE,
                                priority: NotificationPriority.NORMAL,
                                title: "Your 7-Day Pro Trial Has Ended",
                                message:
                                    "Your account is now on the Free Plan (up to 2 MT5 accounts and standard trade journal). Your trade history stays 100% safe — connect a funded partner MT5 account anytime to restore Pro at $0.",
                                link: "/dashboard/accounts?action=add&intent=unlock-pro",
                                icon: "Crown",
                                dedupeKey: `pro-trial-ended-${user.id}`,
                            },
                        ],
                        skipDuplicates: true,
                    });
                    if (created.count > 0) {
                        result.day7NotiCount++;
                    }

                    if (
                        user.email &&
                        canSendEmailCategory(user.settings, "welcome")
                    ) {
                        const sent = await sendEmail({
                            to: user.email,
                            subject:
                                "Your VIP trial has ended — connect MT5 to restore Pro access",
                            html: buildVipTrialEndedEmailHtml({
                                userName: user.name || "Trader",
                            }),
                        });
                        if (sent) {
                            result.day7EmailCount++;
                        }
                    }

                    await persistTrialFlags(user.id, existingSettings, {
                        ...flags,
                        endedSent: true,
                    });
                }
            } catch (userErr) {
                result.errors.push(
                    `Trial reminder failed for user ${user.id}: ${
                        userErr instanceof Error
                            ? userErr.message
                            : String(userErr)
                    }`
                );
            }
        }
    } catch (err) {
        result.errors.push(
            `Trial lifecycle processing failed: ${
                err instanceof Error ? err.message : String(err)
            }`
        );
    }

    return result;
}
