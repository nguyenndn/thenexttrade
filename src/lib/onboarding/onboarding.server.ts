import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { notifyUserOfProTrialStarted } from "@/lib/pro-trial-notifications.server";

/**
 * Onboarding state stored in User.settings.onboarding
 */
export interface OnboardingState {
    /** Which step the user has reached (1-4) */
    lastCompletedStep?: number;
    /** Trading goal chosen in step 2 */
    tradingGoal?: string;
    /** Preferred sync method chosen in step 3 */
    preferredSyncMethod?: "CLOUD_SYNC" | "EA_SYNC" | "MANUAL";
    /** First session wizard state stored under onboarding.firstSession */
    firstSession?: {
        completedAt?: string;
        [key: string]: unknown;
    };
    /** When onboarding was completed */
    completedAt?: string;
    /** When onboarding was skipped */
    skippedAt?: string;
}

/**
 * Read onboarding state from User.settings.onboarding
 */
export async function getOnboardingState(
    userId: string
): Promise<OnboardingState> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { settings: true },
    });

    const settings = (user?.settings as Record<string, unknown>) || {};
    return (settings.onboarding as OnboardingState) || {};
}

/**
 * Merge a patch into User.settings.onboarding
 * Preserves all existing settings (e.g. adminNotes)
 */
export async function updateOnboardingSettings(
    userId: string,
    patch: Partial<OnboardingState>
): Promise<void> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { settings: true },
    });

    const existingSettings = (user?.settings as Record<string, unknown>) || {};
    const existingOnboarding =
        (existingSettings.onboarding as OnboardingState) || {};
    const nextSettings = {
        ...existingSettings,
        onboarding: {
            ...existingOnboarding,
            ...patch,
        },
    };

    await prisma.user.upsert({
        where: { id: userId },
        update: {
            settings: nextSettings as Prisma.InputJsonValue,
        },
        create: {
            id: userId,
            settings: nextSettings as Prisma.InputJsonValue,
        },
    });
}

async function persistOnboardingDoneSettings(
    userId: string,
    patch: Partial<OnboardingState>
): Promise<void> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { settings: true },
    });

    const existingSettings = (user?.settings as Record<string, unknown>) || {};
    const existingOnboarding =
        (existingSettings.onboarding as OnboardingState) || {};
    const existingFirstSession = existingOnboarding.firstSession || {};
    const existingWelcome =
        (existingSettings.welcomeGuideModal as
            | Record<string, unknown>
            | undefined) || {};
    const now = new Date().toISOString();

    const nextSettings = {
        ...existingSettings,
        onboarding: {
            ...existingOnboarding,
            ...patch,
            firstSession: {
                ...existingFirstSession,
                completedAt: existingFirstSession.completedAt || now,
            },
        },
        welcomeGuideModal:
            existingWelcome.seen === true
                ? existingWelcome
                : { seen: true, seenAt: now },
    };

    await prisma.user.upsert({
        where: { id: userId },
        update: {
            settings: nextSettings as Prisma.InputJsonValue,
        },
        create: {
            id: userId,
            settings: nextSettings as Prisma.InputJsonValue,
        },
    });
}

/**
 * Mark onboarding as completed.
 *
 * Idempotent: re-completing onboarding (e.g. an interrupted save retried by the
 * client) must not fire a second welcome notification or a second welcome email.
 */
export async function completeOnboarding(userId: string): Promise<void> {
    const current = await getOnboardingState(userId);
    if (current.completedAt) return;

    await persistOnboardingDoneSettings(userId, {
        completedAt: new Date().toISOString(),
        lastCompletedStep: 4,
    });

    // Idempotent Day 0 Pro Trial + Welcome notification & email
    await notifyUserOfProTrialStarted(userId);
}

/**
 * Mark onboarding as skipped
 */
export async function skipOnboarding(userId: string): Promise<void> {
    await persistOnboardingDoneSettings(userId, {
        skippedAt: new Date().toISOString(),
    });

    // Ensure skipped onboarding still delivers the Day 0 Pro Trial notice & email
    await notifyUserOfProTrialStarted(userId);
}

/**
 * Check if onboarding is completed or skipped
 */
export async function isOnboardingDone(userId: string): Promise<boolean> {
    const state = await getOnboardingState(userId);
    return !!(state.completedAt || state.skippedAt);
}
