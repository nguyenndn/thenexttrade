import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveProductSummariesForUsers } from "./product-usage.server";
import { IbPipelineItem, ProductUsageSummary } from "./ib-monitor.types";
import { accountFreshness, resolveLifecycleStage, PipelineQueryFilters } from "./pipeline.server";
import {
    convertToUsdEquivalent,
    isCentAccount,
    normalizeCurrencyCode,
} from "@/lib/utils/cent-account";

function resolveLiveCurrency(
    linkedAccount:
        | {
              currency?: string | null;
              server?: string | null;
              accountType?: string | null;
          }
        | null
        | undefined
): string | null {
    if (!linkedAccount) return null;
    const rawCurrency = linkedAccount.currency?.trim().toUpperCase() || null;
    const isKnownRaw = Boolean(rawCurrency && rawCurrency !== "UNKNOWN");
    const accountIsCent = isCentAccount(linkedAccount);

    if (isKnownRaw || accountIsCent) {
        const normalized = normalizeCurrencyCode(
            isKnownRaw ? rawCurrency : null,
            linkedAccount.server
        );
        if (accountIsCent && !isCentAccount(normalized)) {
            if (normalized === "EUR") return "EUC";
            if (normalized === "GBP") return "GBC";
            if (normalized === "USD" || normalized === "USDC" || normalized === "USDT") {
                return "USC";
            }
        }
        return normalized;
    }

    return rawCurrency === "UNKNOWN" ? "UNKNOWN" : null;
}

function matchesCapitalBand(value: number | null, band?: string) {
    if (!band || band === "ALL") return true;
    const amount = value ?? 0;
    if (band === "0_1K") return amount >= 0 && amount < 1000;
    if (band === "1K_10K") return amount >= 1000 && amount < 10000;
    if (band === "10K_50K") return amount >= 10000 && amount < 50000;
    if (band === "50K_PLUS") return amount >= 50000;
    return true;
}

function productEvidence(summary: ProductUsageSummary) {
    const hasAccess = summary.accessState === "GRANTED";
    const hasUsage = ["ACTIVE", "RECENTLY_USED"].includes(summary.usageState);
    const hasEvidence = hasAccess || ["DOWNLOADED", "RECENTLY_USED", "ACTIVE"].includes(summary.usageState);
    return { hasAccess, hasUsage, hasEvidence };
}

function matchesSearch(
    item: IbPipelineItem,
    query: string | undefined,
    linkedAccountNumber?: string | null
) {
    if (!query?.trim()) return true;
    const value = query.trim().toLowerCase();
    return [
        item.userName,
        item.userEmail,
        item.telegramId,
        item.rawAccountNumber,
        linkedAccountNumber,
        item.broker,
    ].some((field) => field?.toLowerCase().includes(value));
}

export async function getPipelineQueueV2(
    filters: PipelineQueryFilters = {}
): Promise<{ items: IbPipelineItem[]; total: number }> {
    const page = Math.max(1, filters.page || 1);
    const pageSize = Math.min(100, Math.max(10, filters.pageSize || 25));

    const where: Prisma.VipRequestWhereInput = {};
    if (filters.status && filters.status !== "ALL") {
        where.status = filters.status as Prisma.VipRequestWhereInput["status"];
    }
    if (filters.broker && filters.broker !== "ALL") {
        where.broker = { equals: filters.broker, mode: "insensitive" };
    }
    if (filters.registrationType && filters.registrationType !== "ALL") {
        where.registrationType = filters.registrationType;
    }

    const requests = await prisma.vipRequest.findMany({
        where,
        include: {
            user: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                    profile: { select: { country: true } },
                    proEntitlements: {
                        select: { status: true, expiresAt: true },
                    },
                },
            },
            tradingAccount: {
                select: {
                    id: true,
                    accountNumber: true,
                    balance: true,
                    equity: true,
                    currency: true,
                    server: true,
                    accountType: true,
                    status: true,
                    lastHeartbeat: true,
                    lastSync: true,
                    syncSource: true,
                    totalTrades: true,
                },
            },
        },
        orderBy: { createdAt: "desc" },
    });

    const now = new Date();
    const productMap = await resolveProductSummariesForUsers(
        requests.map((request) => ({
            userId: request.userId,
            hasActiveProEntitlement: request.user?.proEntitlements?.some(
                (entitlement) =>
                    entitlement.status === "ACTIVE" &&
                    (!entitlement.expiresAt || entitlement.expiresAt > now)
            ) || false,
        }))
    );

    const derived = requests.map((req): {
        item: IbPipelineItem;
        liveBalanceUsd: number | null;
        linkedAccountNumber: string | null;
    } => {
        const linkedAccount = req.tradingAccount;
        const accountHealth = accountFreshness(linkedAccount, now);
        const products = productMap.get(req.userId) || [];
        const evidence = products.map(productEvidence);
        const hasProductAccess = evidence.some((item) => item.hasAccess);
        const hasProductUsage = evidence.some((item) => item.hasUsage);
        const hasFirstSync = !!linkedAccount?.lastSync;
        const lifecycleStage = resolveLifecycleStage({
            hasUser: !!req.user,
            hasProfile: !!req.user?.profile,
            hasTradingAccount: !!linkedAccount,
            totalTrades: linkedAccount?.totalTrades || 0,
            hasFirstSync,
            hasVipRequest: true,
            vipStatus: req.status,
            hasProductAccess,
            hasProductUsage,
            isStale: accountHealth === "STALE" || accountHealth === "DISCONNECTED",
        });
        const requestedProductSlug = products.find((product) =>
            productEvidence(product).hasEvidence
        )?.productSlug || null;

        const liveBalance = linkedAccount?.balance ?? null;
        const liveCurrency = resolveLiveCurrency(linkedAccount);
        const liveBalanceUsd =
            liveBalance !== null && liveCurrency !== null && liveCurrency !== "UNKNOWN"
                ? convertToUsdEquivalent(liveBalance, liveCurrency, linkedAccount?.server)
                : null;

        return {
            liveBalanceUsd,
            linkedAccountNumber: linkedAccount?.accountNumber ?? null,
            item: {
                requestId: req.id,
                userId: req.userId,
                userName: req.user?.name || req.fullName || "Trader",
                userEmail: req.user?.email || req.email,
                country: req.user?.profile?.country || req.country || null,
                telegramId: req.telegramId,
                broker: req.broker,
                accountNumber: req.accountNumber || "N/A",
                rawAccountNumber: req.accountNumber,
                submittedBalance: req.balance,
                linkedAccountId: req.tradingAccountId,
                liveBalance,
                liveEquity: linkedAccount?.equity ?? null,
                liveCurrency,
                requestedProductSlug,
                vipStatus: req.status as IbPipelineItem["vipStatus"],
                lifecycleStage,
                accountHealth,
                lastHeartbeatAt: [
                    linkedAccount?.lastHeartbeat,
                    linkedAccount?.lastSync,
                ]
                    .filter(Boolean)
                    .map((value) => new Date(value as Date).getTime())
                    .sort((a, b) => b - a)[0]
                    ? new Date(
                          Math.max(
                              ...[
                                  linkedAccount?.lastHeartbeat,
                                  linkedAccount?.lastSync,
                              ]
                                  .filter(Boolean)
                                  .map((value) => new Date(value as Date).getTime())
                          )
                      ).toISOString()
                    : null,
                requestAgeHours: Math.max(
                    0,
                    Math.round((now.getTime() - req.createdAt.getTime()) / (60 * 60 * 1000))
                ),
                createdAt: req.createdAt.toISOString(),
                graceExpiresAt: null,
                adminNote: req.adminNote || null,
                screenshotUrl: req.screenshotUrl || null,
                registrationType: req.registrationType || "UNKNOWN",
            },
        };
    });

    const filtered = derived.filter(({ item, liveBalanceUsd, linkedAccountNumber }) => {
        if (!matchesSearch(item, filters.search, linkedAccountNumber)) return false;
        if (filters.stage && filters.stage !== "ALL" && item.lifecycleStage !== filters.stage) return false;
        if (filters.product && filters.product !== "ALL") {
            const productEvidenceMatches = (productMap.get(item.userId) || []).some(
                (product) => product.productSlug === filters.product && productEvidence(product).hasEvidence
            );
            if (!productEvidenceMatches) return false;
        }
        if (filters.accountHealth && filters.accountHealth !== "ALL" && item.accountHealth !== filters.accountHealth) {
            return false;
        }
        if (!matchesCapitalBand(liveBalanceUsd, filters.capitalBand)) return false;
        if (filters.minAgeHours !== undefined && item.requestAgeHours < filters.minAgeHours) return false;
        if (filters.maxAgeHours !== undefined && item.requestAgeHours > filters.maxAgeHours) return false;
        return true;
    });

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return { items: filtered.slice(start, start + pageSize).map((entry) => entry.item), total };
}
