import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import {
    getUserProAccess,
    hasVerifiedPartnerPro,
    isVipEligibleBroker,
    MIN_30D_LOTS,
    normalizeBrokerKey,
    ONBOARDING_GRACE_DAYS,
} from "@/lib/pro-access";
import { getMyVipRequest, getVipLink } from "@/actions/vip-request";
import { convertToUsdEquivalent } from "@/lib/utils/cent-account";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { ProHubClient, type ProHubAccountItem } from "@/components/pro/ProHubClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Partner Pro & Eligibility | TheNextTrade",
    description: "Check your Partner IB Pro tier, live eligibility progress, and plan comparison.",
};

export default async function ProHubPage() {
    const user = await getAuthUser();
    if (!user) {
        redirect("/auth/login");
    }

    const [proAccess, tradingAccounts, vipRequest, vipLink] = await Promise.all([
        getUserProAccess(user.id),
        prisma.tradingAccount.findMany({
            where: { userId: user.id },
            select: {
                id: true,
                name: true,
                broker: true,
                server: true,
                accountNumber: true,
                accountType: true,
                balance: true,
                currency: true,
                ibAttribution: true,
                ibAttributionAt: true,
                createdAt: true,
                proEntitlement: {
                    select: {
                        status: true,
                        startsAt: true,
                        createdAt: true,
                    },
                },
            },
            orderBy: { createdAt: "asc" },
        }),
        getMyVipRequest(),
        getVipLink(),
    ]);

    const isVerifiedPro = hasVerifiedPartnerPro(proAccess);
    const isTrial = !isVerifiedPro && (proAccess.status === "TRIAL" || Boolean(proAccess.trialInfo?.isTrial));
    const tier = isVerifiedPro ? "VERIFIED_PRO" : isTrial ? "TRIAL" : "FREE";

    const proAccountMap = new Map(proAccess.accounts.map((acc) => [acc.tradingAccountId, acc]));

    const serializedAccounts: ProHubAccountItem[] = tradingAccounts.map((acc) => {
        const isDemo = isDemoTradingAccount(acc);
        const isPartnerBroker = isVipEligibleBroker(acc.broker);
        const proAccount = proAccountMap.get(acc.id);
        const isIbVerified = acc.ibAttribution === "VERIFIED" || acc.ibAttribution === "CONFIRMED";
        const isEntitled = Boolean(proAccount && (proAccount.status === "ACTIVE" || proAccount.status === "GRACE"));
        const usdBalance = convertToUsdEquivalent(Number(acc.balance ?? 0), acc.currency || "USD", acc.server);

        return {
            id: acc.id,
            name: acc.name,
            broker: acc.broker,
            brokerKey: normalizeBrokerKey(acc.broker),
            accountNumber: acc.accountNumber,
            isDemo,
            isPartnerBroker,
            usdBalance,
            isVerifiedPartner: !isDemo && isPartnerBroker && (isIbVerified || isEntitled),
        };
    });

    const rolling30dLots = proAccess.activityInfo?.rolling30dLots ?? 0;
    const minLotsRequired = proAccess.activityInfo?.minLotsRequired ?? MIN_30D_LOTS;
    const onboardingGraceMs = ONBOARDING_GRACE_DAYS * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    const hasGraceAnchor = tradingAccounts.some((acc) => {
        if (isDemoTradingAccount(acc) || !isVipEligibleBroker(acc.broker)) return false;
        const ent = acc.proEntitlement;
        const hasActiveEnt = Boolean(ent && (ent.status === "ACTIVE" || ent.status === "GRACE"));
        const hasIbAttr = acc.ibAttribution === "VERIFIED" || acc.ibAttribution === "CONFIRMED";
        if (!hasActiveEnt && !hasIbAttr) return false;
        const anchor = ent?.startsAt ?? acc.ibAttributionAt ?? ent?.createdAt ?? null;
        return Boolean(anchor) && nowMs - anchor!.getTime() < onboardingGraceMs;
    });
    const inStarterGrace =
        isVerifiedPro &&
        (hasGraceAnchor ||
            (rolling30dLots < minLotsRequired &&
                proAccess.activityInfo?.policyState !== "PAUSED" &&
                proAccess.source !== "MANUAL_ADMIN"));

    return (
        <ProHubClient
            tier={tier}
            trialDaysRemaining={proAccess.trialInfo?.daysRemaining ?? null}
            vipRequestStatus={vipRequest?.status ?? null}
            vipLink={vipLink ?? null}
            rolling30dLots={rolling30dLots}
            minLotsRequired={minLotsRequired}
            inStarterGrace={inStarterGrace}
            accounts={serializedAccounts}
        />
    );
}
