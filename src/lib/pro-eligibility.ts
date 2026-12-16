// Pro Eligibility Service — centralized source of truth for Partner Pro eligibility
// Used by Account Hub, AccountCard, and admin tools.

import { prisma } from "@/lib/prisma";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";

// ============================================================================
// TYPES
// ============================================================================

export type ProEligibilityStatus =
    | "PRO_ACTIVE"
    | "PENDING_REVIEW"
    | "REJECTED"
    | "ELIGIBLE"
    | "UNSUPPORTED_BROKER"
    | "MISSING_ACCOUNT_INFO"
    | "DEMO_ACCOUNT";

export type ProEligibilityResult = {
    status: ProEligibilityStatus;
    label: string;
    description: string;
    brokerSupported: boolean;
    canRequest: boolean;
    rejectReason?: string | null;
    vipRequestId?: string | null;
    proEntitlementId?: string | null;
};

// ============================================================================
// STATUS LABELS
// ============================================================================

const STATUS_CONFIG: Record<
    ProEligibilityStatus,
    { label: string; description: string }
> = {
    PRO_ACTIVE: {
        label: "Pro Active",
        description: "This account has active Partner Pro access.",
    },
    PENDING_REVIEW: {
        label: "Under Review",
        description:
            "Your Pro request is being reviewed. This usually takes a few hours.",
    },
    REJECTED: {
        label: "Not Approved",
        description:
            "Your Pro request was not approved. Check the reason below and contact support if needed.",
    },
    ELIGIBLE: {
        label: "Eligible to Request",
        description:
            "This account is with a supported broker. You can request Partner Pro.",
    },
    UNSUPPORTED_BROKER: {
        label: "Broker Not Supported",
        description:
            "This broker is not currently supported for Partner Pro (Supported: Vantage, Exness, VTMarkets, Ultima Markets). Free account tracking and sync remain available.",
    },
    MISSING_ACCOUNT_INFO: {
        label: "Missing Account Info",
        description:
            "Add your broker name and account number to check eligibility.",
    },
    DEMO_ACCOUNT: {
        label: "Demo Account",
        description:
            "Demo, contest, evaluation, and trial accounts are not eligible for Partner Pro. Connect a Live (Real) Partner broker account to unlock Pro.",
    },
};

// ============================================================================
// BROKER NORMALIZATION
// ============================================================================

function normalizeBrokerKey(value: string | null | undefined): string {
    if (!value) return "";
    const cleaned = value.toUpperCase().replace(/[\s\-_]/g, "");
    if (["VANTAGE", "VANTAGEMARKETS", "VANTAGEFX"].includes(cleaned))
        return "VANTAGE";
    if (["EXNESS", "EXNESSGLOBAL"].includes(cleaned)) return "EXNESS";
    if (["VTMARKETS", "VT", "VTGLOBAL"].includes(cleaned)) return "VTMARKETS";
    if (["ICMARKETS", "IC", "ICMARKETSEU", "ICMARKETSGLOBAL"].includes(cleaned))
        return "ICMARKETS";
    if (["XM", "XMGLOBAL", "XMTRADING"].includes(cleaned)) return "XM";
    if (["ULTIMAMARKETS", "ULTIMA"].includes(cleaned)) return "ULTIMAMARKETS";
    return cleaned;
}

// ============================================================================
// ELIGIBILITY CHECK — single account
// ============================================================================

export async function getAccountProEligibility(
    accountId: string,
    userId: string,
    cachedContext?: {
        globalEntitlement?: { id: string; status: string } | null;
        activeBrokers?: Array<{ name: string; slug: string; isVipEligible: boolean }>;
    }
): Promise<ProEligibilityResult> {
    const account = await prisma.tradingAccount.findFirst({
        where: { id: accountId, userId },
        select: {
            id: true,
            broker: true,
            server: true,
            accountType: true,
            accountNumber: true,
            proEntitlement: {
                select: { id: true, status: true },
            },
            vipRequests: {
                select: { id: true, status: true, rejectReason: true },
                orderBy: { createdAt: "desc" as const },
                take: 1,
            },
        },
    });

    if (!account) {
        return buildResult("MISSING_ACCOUNT_INFO", false);
    }

    if (
        isDemoTradingAccount({
            accountType: account.accountType,
            server: account.server,
            broker: account.broker,
        })
    ) {
        return buildResult("DEMO_ACCOUNT", false);
    }

    // 1. Active ProEntitlement on account
    if (
        account.proEntitlement &&
        (account.proEntitlement.status === "ACTIVE" ||
            account.proEntitlement.status === "GRACE")
    ) {
        return buildResult("PRO_ACTIVE", true, {
            proEntitlementId: account.proEntitlement.id,
        });
    }

    // 1b. Check if this account matches an unlinked approved ProEntitlement
    if (account.broker && account.accountNumber) {
        const unlinkedMatch = await prisma.proEntitlement.findFirst({
            where: {
                userId,
                tradingAccountId: null,
                accountNumber: account.accountNumber,
                broker: { equals: account.broker, mode: "insensitive" },
                status: { in: ["ACTIVE", "GRACE"] },
            },
            select: { id: true, status: true },
        });
        if (unlinkedMatch) {
            // Auto-link silently in background
            prisma.proEntitlement
                .update({
                    where: { id: unlinkedMatch.id },
                    data: { tradingAccountId: account.id },
                })
                .catch(() => {});
            return buildResult("PRO_ACTIVE", true, {
                proEntitlementId: unlinkedMatch.id,
            });
        }
    }

    // 2. Pending VipRequest takes precedence over global/user-level grants so
    // an account awaiting admin IB verification clearly shows "Under Review".
    const latestVip = account.vipRequests?.[0];
    if (latestVip?.status === "PENDING") {
        return buildResult("PENDING_REVIEW", false, {
            vipRequestId: latestVip.id,
        });
    }

    // 1c. Active ProEntitlement at true user/global level (manual admin grant)
    const globalEntitlement =
        cachedContext?.globalEntitlement !== undefined
            ? cachedContext.globalEntitlement
            : await prisma.proEntitlement.findFirst({
                  where: {
                      userId,
                      tradingAccountId: null,
                      OR: [
                          { accountNumber: null, broker: null },
                          { source: "MANUAL_ADMIN" },
                      ],
                      status: { in: ["ACTIVE", "GRACE"] },
                  },
                  select: { id: true, status: true },
              });

    if (
        globalEntitlement &&
        (globalEntitlement.status === "ACTIVE" ||
            globalEntitlement.status === "GRACE")
    ) {
        return buildResult("PRO_ACTIVE", true, {
            proEntitlementId: globalEntitlement.id,
        });
    }

    // 3. Rejected VipRequest
    if (latestVip?.status === "REJECTED") {
        return buildResult("REJECTED", false, {
            vipRequestId: latestVip.id,
            rejectReason: latestVip.rejectReason || null,
        });
    }

    // 4. Missing broker or account number
    if (!account.broker || !account.accountNumber) {
        return buildResult("MISSING_ACCOUNT_INFO", false);
    }

    // 5. Check broker eligibility via EABroker table
    const accountBrokerKey = normalizeBrokerKey(account.broker);

    const activeBrokers =
        cachedContext?.activeBrokers ??
        (await prisma.eABroker.findMany({
            where: { isActive: true },
            select: { name: true, slug: true, isVipEligible: true },
        }));

    const matchedBroker = activeBrokers.find((broker) => {
        const keys = [
            normalizeBrokerKey(broker.name),
            normalizeBrokerKey(broker.slug),
        ];
        return keys.includes(accountBrokerKey);
    });

    if (matchedBroker?.isVipEligible) {
        return buildResult("ELIGIBLE", true);
    }

    // 6. Unsupported broker
    return buildResult("UNSUPPORTED_BROKER", false);
}

// ============================================================================
// BATCH ELIGIBILITY — all accounts for a user
// ============================================================================

export async function getAccountsProEligibility(
    userId: string
): Promise<Record<string, ProEligibilityResult>> {
    const [accounts, globalEntitlement, activeBrokers] = await Promise.all([
        prisma.tradingAccount.findMany({
            where: { userId },
            select: { id: true },
        }),
        prisma.proEntitlement.findFirst({
            where: {
                userId,
                tradingAccountId: null,
                OR: [
                    { accountNumber: null, broker: null },
                    { source: "MANUAL_ADMIN" },
                ],
                status: { in: ["ACTIVE", "GRACE"] },
            },
            select: { id: true, status: true },
        }),
        prisma.eABroker.findMany({
            where: { isActive: true },
            select: { name: true, slug: true, isVipEligible: true },
        }),
    ]);

    const results: Record<string, ProEligibilityResult> = {};
    const cachedContext = { globalEntitlement, activeBrokers };

    // Process in parallel for performance
    await Promise.all(
        accounts.map(async (acc) => {
            results[acc.id] = await getAccountProEligibility(
                acc.id,
                userId,
                cachedContext
            );
        })
    );

    return results;
}

// ============================================================================
// HELPER
// ============================================================================

function buildResult(
    status: ProEligibilityStatus,
    brokerSupported: boolean,
    extra?: {
        rejectReason?: string | null;
        vipRequestId?: string | null;
        proEntitlementId?: string | null;
    }
): ProEligibilityResult {
    const config = STATUS_CONFIG[status];
    return {
        status,
        label: config.label,
        description: config.description,
        brokerSupported,
        canRequest: status === "ELIGIBLE" || status === "REJECTED",
        rejectReason: extra?.rejectReason ?? null,
        vipRequestId: extra?.vipRequestId ?? null,
        proEntitlementId: extra?.proEntitlementId ?? null,
    };
}
