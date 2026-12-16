import { getAuthUser } from "@/lib/auth-cache";
import { getUserProAccess } from "@/lib/pro-access";
import { prisma } from "@/lib/prisma";
import { DashboardLayoutClient } from "./layout.client";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import type { OnboardingState } from "@/lib/onboarding/onboarding.server";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { getUserTradingDataState } from "@/lib/trading-data-state";
import { dashboardMenuItems, dashboardMenuGroups } from "@/config/navigation";
import {
    DEFAULT_DASHBOARD_TOUR_STATE,
    getDashboardTourState,
} from "@/lib/onboarding/tour-state";
import {
    getWelcomeGuideModalState,
    shouldShowWelcomeGuideModal,
} from "@/lib/onboarding/welcome-guide-state";

export const dynamic = "force-dynamic";

const DEFAULT_ENABLED_FLAGS = new Set([
    "feature_loyalty",
    "feature_competitions",
]);

function collectDashboardFlagKeys(): string[] {
    const flagSet = new Set<string>();
    for (const item of dashboardMenuItems) {
        const flag = (item as { featureFlag?: string }).featureFlag;
        if (flag) flagSet.add(flag);
    }
    for (const group of dashboardMenuGroups) {
        for (const item of group.items) {
            const flag = (item as { featureFlag?: string }).featureFlag;
            if (flag) flagSet.add(flag);
        }
    }
    return Array.from(flagSet);
}

async function getDisabledDashboardFlags(): Promise<string[]> {
    const keys = collectDashboardFlagKeys();
    if (keys.length === 0) return [];

    try {
        const settings = await prisma.systemSetting.findMany({
            where: { key: { in: keys } },
        });
        const disabled: string[] = [];
        for (const key of keys) {
            const setting = settings.find((s) => s.key === key);
            const defaultEnabled = DEFAULT_ENABLED_FLAGS.has(key);
            const enabled =
                (setting?.value as { enabled?: boolean } | null)?.enabled ??
                defaultEnabled;
            if (!enabled) {
                disabled.push(key);
            }
        }
        return disabled;
    } catch {
        return [];
    }
}

async function getRequestedDashboardPath(): Promise<string | null> {
    try {
        const headerList = await headers();
        const rawUrl =
            headerList.get("x-url") || headerList.get("x-original-url");
        if (rawUrl) {
            if (rawUrl.startsWith("/")) {
                const safe = sanitizeNextPath(rawUrl, "");
                return safe && safe !== "/dashboard" ? safe : null;
            }
            const parsed = new URL(rawUrl);
            const safe = sanitizeNextPath(
                `${parsed.pathname}${parsed.search}`,
                ""
            );
            return safe && safe !== "/dashboard" ? safe : null;
        }
        const rawPath =
            headerList.get("x-pathname") || headerList.get("x-invoke-path");
        if (rawPath && rawPath.startsWith("/dashboard")) {
            const safe = sanitizeNextPath(rawPath, "");
            return safe && safe !== "/dashboard" ? safe : null;
        }
    } catch {
        // Ignore header parsing errors
    }
    return null;
}

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const user = await getAuthUser();

    const [userBundle, initialDisabledFlags] = await Promise.all([
        user
            ? Promise.all([
                  getUserProAccess(user.id),
                  prisma.profile.findUnique({
                      where: { userId: user.id },
                      select: { mainTradingAccountId: true },
                  }),
                  prisma.user.findUnique({
                      where: { id: user.id },
                      select: { settings: true },
                  }),
              ])
            : Promise.resolve(null),
        getDisabledDashboardFlags(),
    ]);

    let onboardingDone = true;
    let cachedDataState: Awaited<ReturnType<typeof getUserTradingDataState>> | null =
        null;
    if (user && userBundle) {
        const [, , dbUser] = userBundle;
        const rawSettings =
            (dbUser?.settings as Record<string, unknown> | null) || {};
        const onboarding = (rawSettings.onboarding as OnboardingState) || {};
        onboardingDone = Boolean(
            onboarding.completedAt || onboarding.skippedAt
        );
        if (!onboardingDone) {
            cachedDataState = await getUserTradingDataState(user.id);
            if (
                cachedDataState.accountCount === 0 &&
                cachedDataState.tradeCount === 0
            ) {
                const requestedPath = await getRequestedDashboardPath();
                redirect(
                    requestedPath
                        ? `/onboarding?next=${encodeURIComponent(requestedPath)}`
                        : "/onboarding"
                );
            }
        }
    }

    let initialShowWelcomeGuideModal = false;
    if (user && userBundle) {
        const [, , dbUser] = userBundle;
        const tourState = getDashboardTourState(dbUser?.settings);
        const welcomeState = getWelcomeGuideModalState(dbUser?.settings);
        if (
            !onboardingDone &&
            !user.isImpersonated &&
            !welcomeState.seen &&
            !tourState.completed &&
            tourState.views === 0
        ) {
            const dataState =
                cachedDataState ?? (await getUserTradingDataState(user.id));
            initialShowWelcomeGuideModal = shouldShowWelcomeGuideModal({
                welcomeState,
                tourState,
                accountCount: dataState.accountCount,
                tradeCount: dataState.tradeCount,
                isImpersonated: user.isImpersonated,
            });
        }
    }

    const userContext = userBundle
        ? (() => {
              const [r, profile, dbUser] = userBundle;
              return {
                  proStatus: {
                      isPro: r.isPro,
                      status: r.status,
                      source: r.source,
                      expiresAt: r.expiresAt?.toISOString() ?? null,
                      policyState: r.policyState ?? "ACTIVE",
                      trialInfo: r.trialInfo
                          ? {
                                isTrial: r.trialInfo.isTrial,
                                daysRemaining: r.trialInfo.daysRemaining,
                                trialEndsAt:
                                    r.trialInfo.trialEndsAt.toISOString(),
                            }
                          : null,
                      activityInfo: r.activityInfo
                          ? {
                                rolling30dLots: r.activityInfo.rolling30dLots,
                                minLotsRequired: r.activityInfo.minLotsRequired,
                                daysSinceLastTrade:
                                    r.activityInfo.daysSinceLastTrade,
                                lastTradeAt:
                                    r.activityInfo.lastTradeAt?.toISOString() ??
                                    null,
                                policyState: r.activityInfo.policyState,
                                reason: r.activityInfo.reason,
                            }
                          : null,
                      fundingInfo: r.fundingInfo
                          ? {
                                verified: r.fundingInfo.verified,
                                verifiedAt:
                                    r.fundingInfo.verifiedAt?.toISOString() ??
                                    null,
                                lastVerifiedAt:
                                    r.fundingInfo.lastVerifiedAt?.toISOString() ??
                                    null,
                                graceUntil:
                                    r.fundingInfo.graceUntil?.toISOString() ??
                                    null,
                                amount: r.fundingInfo.amount,
                                inGrace: r.fundingInfo.inGrace,
                                expired: r.fundingInfo.expired,
                            }
                          : null,
                      activeAccountCount: r.activeAccountCount,
                      mainAccountId: profile?.mainTradingAccountId ?? null,
                      accounts: r.accounts.map((a) => ({
                          tradingAccountId: a.tradingAccountId,
                          accountName: a.accountName,
                          broker: a.broker,
                          status: a.status,
                          isPro: a.isPro,
                          source: a.source,
                          expiresAt: a.expiresAt?.toISOString() ?? null,
                          policyState: a.policyState,
                          rolling30dLots: a.rolling30dLots ?? 0,
                          daysSinceLastTrade: a.daysSinceLastTrade ?? null,
                          fundingVerified: a.fundingVerified ?? false,
                      })),
                  },
                  tourState: getDashboardTourState(dbUser?.settings),
              };
          })()
        : null;

    return (
        <DashboardLayoutClient
            user={user}
            initialProStatus={userContext?.proStatus ?? null}
            initialDisabledFlags={initialDisabledFlags}
            initialTourState={
                userContext?.tourState ?? DEFAULT_DASHBOARD_TOUR_STATE
            }
            initialShowWelcomeGuideModal={initialShowWelcomeGuideModal}
        >
            {children}
        </DashboardLayoutClient>
    );
}
