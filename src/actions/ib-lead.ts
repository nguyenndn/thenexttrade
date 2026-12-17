"use server";

import { prisma } from "@/lib/prisma";
import { getAuthUser, verifyAdminSession } from "@/lib/auth-cache";
import type { IbLeadSource } from "@prisma/client";
import { computeCapitalBreakdown } from "@/lib/admin/ib/capital.server";
import { buildEligibleJournalWhere } from "@/lib/admin/ib/eligible-volume.server";
import { CANONICAL_PRODUCTS } from "@/lib/admin/ib/ib-monitor.constants";
import { buildCandidateProductSlugs } from "@/lib/ea/user-license-access.server";
import {
    classifyProUsers,
    resolveBrokerCommissionRate,
    type BrokerCommissionConfig,
    type IbProductAdoptionItem,
} from "@/lib/admin/ib/overview-math";
import { buildOperationalAccountCounts } from "@/lib/operational-account-counts";
import { getCurrencyInfo, isCentAccount } from "@/lib/utils/cent-account";

interface ProductRecordRef {
    userId: string;
    productId: string;
    product: { slug: string } | null;
}

// ============================================================================
// IB LEAD TRACKING
// ============================================================================

/**
 * Track a broker affiliate link click.
 * Called client-side when user clicks a broker referral link.
 */
export async function trackBrokerClick(data: {
    broker: string;
    affiliateUrl?: string;
    source: IbLeadSource;
    sessionId: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
}) {
    const user = await getAuthUser().catch(() => null);

    // This action runs from public pages (anonymous attribution is by design),
    // so validate inputs and cap lengths — otherwise a junk payload writes
    // garbage rows into the IB funnel (e.g. a caller may pass
    // `selectedBroker || ""`, which can be empty).
    const broker = (data.broker || "").trim();
    if (!broker || broker.length > 50) return { success: false };
    const sessionId = (data.sessionId || "").trim();
    if (!sessionId || sessionId.length > 100) return { success: false };
    const cap = (v?: string, max = 200) =>
        v && v.length <= max ? v : null;
    const affiliateUrl = cap(data.affiliateUrl, 500);
    const utmSource = cap(data.utmSource);
    const utmMedium = cap(data.utmMedium);
    const utmCampaign = cap(data.utmCampaign);

    await Promise.all([
        // Create IbLead record
        prisma.ibLead.create({
            data: {
                userId: user?.id || null,
                sessionId,
                broker,
                affiliateUrl,
                source: data.source,
                utmSource,
                utmMedium,
                utmCampaign,
            },
        }),
        // Also track as AnalyticsEvent for unified analytics
        prisma.analyticsEvent.create({
            data: {
                name: "broker_ref_click",
                data: {
                    broker,
                    source: data.source,
                    affiliateUrl,
                },
                sessionId,
                userId: user?.id || null,
            },
        }),
    ]);

    return { success: true };
}

/**
 * Link the user's most recent IbLead to their latest VIP request.
 * Called after VIP request submission to complete the funnel attribution.
 * PRO-QA-004 fix.
 */
export async function linkIbLeadToVipRequest(broker: string) {
    const user = await getAuthUser().catch(() => null);
    if (!user) return;

    // Find the user's latest VIP request
    const latestRequest = await prisma.vipRequest.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        select: { id: true },
    });

    if (!latestRequest) return;

    // Find the latest IbLead for this user/broker that hasn't been converted yet
    const lead = await prisma.ibLead.findFirst({
        where: {
            userId: user.id,
            broker,
            convertedAt: null,
        },
        orderBy: { clickedAt: "desc" },
    });

    if (lead) {
        await prisma.ibLead.update({
            where: { id: lead.id },
            data: {
                convertedAt: new Date(),
                vipRequestId: latestRequest.id,
            },
        });
    }
}

// ============================================================================
// ADMIN QUERIES
// ============================================================================

import {
    resolveIbDateFilter,
    buildDateRangeClause,
    type IbStatsFilter,
} from "@/lib/admin/ib/date-filter";

export async function getIbLeadStats(range: IbStatsFilter = "30d") {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return null;

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const { start: rangeStart, end: rangeEnd } = resolveIbDateFilter(range);
    const rangeDateClause = buildDateRangeClause(rangeStart, rangeEnd);
    const rangeWhere = rangeDateClause ? { clickedAt: rangeDateClause } : {};

    const [
        totalLeads,
        leads30d,
        leads7d,
        leadsByBroker,
        leadsBySource,
        convertedLeads,
    ] = await Promise.all([
        prisma.ibLead.count({ where: rangeWhere }),
        prisma.ibLead.count({ where: { clickedAt: { gte: thirtyDaysAgo } } }),
        prisma.ibLead.count({ where: { clickedAt: { gte: sevenDaysAgo } } }),
        prisma.ibLead.groupBy({
            by: ["broker"],
            where: rangeWhere,
            _count: true,
            orderBy: { _count: { broker: "desc" } },
            take: 10,
        }),
        prisma.ibLead.groupBy({
            by: ["source"],
            where: rangeWhere,
            _count: true,
            orderBy: { _count: { source: "desc" } },
        }),
        prisma.ibLead.count({
            where: { ...rangeWhere, convertedAt: { not: null } },
        }),
    ]);

    return {
        totalLeads,
        leads30d,
        leads7d,
        convertedLeads,
        conversionRate:
            totalLeads > 0 ? (convertedLeads / totalLeads) * 100 : 0,
        leadsByBroker: leadsByBroker.map((l) => ({
            broker: l.broker,
            count: l._count,
        })),
        leadsBySource: leadsBySource.map((l) => ({
            source: l.source,
            count: l._count,
        })),
    };
}

export async function getIbOverviewStats(range: IbStatsFilter = "30d") {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return null;

    const now = new Date();
    const { start: rangeStart, end: rangeEnd, label: rangeLabel } = resolveIbDateFilter(range);
    const rangeDateClause = buildDateRangeClause(rangeStart, rangeEnd);
    const leadWhere = rangeDateClause ? { clickedAt: rangeDateClause } : {};
    const requestWhere = rangeDateClause ? { createdAt: rangeDateClause } : {};

    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const tradeWhere = buildEligibleJournalWhere({
        status: "CLOSED",
        since: rangeStart ?? undefined,
        until: rangeEnd ?? undefined,
        ibConfirmedOnly: true,
    });
    const tradeStats30dWhere = buildEligibleJournalWhere({
        status: "CLOSED",
        since: thirtyDaysAgo,
        ibConfirmedOnly: true,
    });
    const allLiveTradeWhere = buildEligibleJournalWhere({
        status: "CLOSED",
        since: rangeStart ?? undefined,
        until: rangeEnd ?? undefined,
    });

    const [
        totalLeads,
        pendingRequests,
        requestsInRange,
        activeEntitlements,
        graceEntitlements,
        revokedEntitlements,
        monitoredAccounts,
        activeProductAccesses,
        recentProductUsageEvents,
        tradeStatsRange,
        allLiveTradeStatsRange,
        tradeStats30d,
        activeBrokers,
        ibClosedTrades,
    ] = await Promise.all([
        prisma.ibLead.count({ where: leadWhere }),
        prisma.vipRequest.count({ where: { status: "PENDING" } }),
        prisma.vipRequest.count({ where: requestWhere }),
        prisma.proEntitlement.findMany({
            where: {
                status: "ACTIVE",
                OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            select: { userId: true, source: true },
        }),
        prisma.proEntitlement.findMany({
            where: {
                status: "GRACE",
                OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            select: { userId: true },
            distinct: ["userId"],
        }),
        prisma.proEntitlement.findMany({
            where: { status: "REVOKED" },
            select: { userId: true },
            distinct: ["userId"],
        }),
        prisma.tradingAccount.findMany({
            where: { status: { notIn: ["PENDING", "REJECTED", "SUSPENDED"] } },
            select: {
                userId: true,
                broker: true,
                accountNumber: true,
                balance: true,
                equity: true,
                currency: true,
                leverage: true,
                accountType: true,
                server: true,
                status: true,
                lastHeartbeat: true,
                lastSync: true,
                ibAttribution: true,
            },
        }),
        prisma.eAProductAccess.findMany({
            where: {
                status: "GRANTED",
                OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            select: {
                userId: true,
                productId: true,
                product: { select: { slug: true } },
            },
        }),
        prisma.eAProductUsageEvent.findMany({
            where: {
                occurredAt: { gte: twentyFourHoursAgo },
                eventType: { in: ["HEARTBEAT", "SYNC", "SETUP_CONFIRMED"] },
            },
            select: {
                userId: true,
                productId: true,
                product: { select: { slug: true } },
            },
        }),
        prisma.journalEntry.aggregate({
            where: tradeWhere,
            _sum: { lotSize: true },
            _count: { _all: true },
        }),
        prisma.journalEntry.aggregate({
            where: allLiveTradeWhere,
            _sum: { lotSize: true },
        }),
        prisma.journalEntry.aggregate({
            where: tradeStats30dWhere,
            _sum: { lotSize: true },
            _count: { _all: true },
        }),
        prisma.eABroker.findMany({
            where: { isActive: true },
            select: {
                id: true,
                name: true,
                slug: true,
                commissionPerLot: true,
                commissionCurrency: true,
                commissionRates: {
                    select: {
                        symbol: true,
                        commissionPerLot: true,
                        currency: true,
                        effectiveFrom: true,
                    },
                    orderBy: { effectiveFrom: "desc" },
                },
            },
        }),
        typeof prisma.journalEntry.findMany === "function"
            ? prisma.journalEntry.findMany({
                  where: tradeWhere,
                  select: {
                      symbol: true,
                      lotSize: true,
                      pnl: true,
                      commission: true,
                      swap: true,
                      exitDate: true,
                      entryDate: true,
                      account: {
                          select: {
                              broker: true,
                              currency: true,
                              server: true,
                              accountType: true,
                          },
                      },
                  },
              })
            : Promise.resolve([]),
    ]);

    const activeUserSet = new Set(activeEntitlements.map((e) => e.userId));
    const graceUserSet = new Set(graceEntitlements.map((e) => e.userId));
    const revokedUserSet = new Set(revokedEntitlements.map((e) => e.userId));

    const accountKeys = new Set<string>();
    const uniqueMonitoredAccounts: typeof monitoredAccounts = [];
    let duplicateAccountWarnings = 0;
    for (const account of monitoredAccounts) {
        const brokerKey = (account.broker || "").trim();
        const numberKey = (account.accountNumber || "").trim();
        const key = `${account.userId}:${brokerKey}:${numberKey}`.toLowerCase();
        const hasIdentity = Boolean(account.userId && (brokerKey || numberKey));
        if (hasIdentity && accountKeys.has(key)) {
            duplicateAccountWarnings += 1;
            continue;
        }
        if (hasIdentity) {
            accountKeys.add(key);
        }
        uniqueMonitoredAccounts.push(account);
    }

    const capital = computeCapitalBreakdown(uniqueMonitoredAccounts);
    // Operational counts are demo-inclusive by design. Business metrics
    // (capital above) stay live-only via computeCapitalBreakdown.
    const accountCounts = buildOperationalAccountCounts(
        monitoredAccounts,
        now.getTime()
    );
    const staleAccounts = monitoredAccounts.filter((account) => {
        const signal = [account.lastHeartbeat, account.lastSync]
            .filter(Boolean)
            .map((value) => new Date(value as Date).getTime())
            .sort((a, b) => b - a)[0];
        if (!signal) return false;
        const age = now.getTime() - signal;
        return age > 24 * 60 * 60 * 1000 && age <= 7 * 24 * 60 * 60 * 1000;
    }).length;
    const disconnectedAccounts = monitoredAccounts.filter((account) => {
        const signal = [account.lastHeartbeat, account.lastSync]
            .filter(Boolean)
            .map((value) => new Date(value as Date).getTime())
            .sort((a, b) => b - a)[0];
        return !signal || now.getTime() - signal > 7 * 24 * 60 * 60 * 1000;
    }).length;

    const activeBrokersList: BrokerCommissionConfig[] = Array.isArray(
        activeBrokers
    )
        ? (activeBrokers as BrokerCommissionConfig[])
        : [];

    const brokersWithCom = activeBrokersList.filter(
        (b): b is BrokerCommissionConfig & { commissionPerLot: number } =>
            b.commissionPerLot !== null &&
            b.commissionPerLot !== undefined &&
            b.commissionPerLot > 0
    );
    const averageCommissionPerLot =
        brokersWithCom.length > 0
            ? Math.round(
                  (brokersWithCom.reduce(
                      (acc, b) => acc + b.commissionPerLot,
                      0
                  ) /
                      brokersWithCom.length) *
                      10
              ) / 10
            : 17.0;

    interface IbTradeSample {
        symbol?: string | null;
        lotSize: number;
        pnl: number | null;
        commission: number | null;
        swap: number | null;
        exitDate?: Date | string | null;
        entryDate?: Date | string | null;
        account: {
            broker: string | null;
            currency: string | null;
            server: string | null;
            accountType: string | null;
        } | null;
    }

    const ibTrades: IbTradeSample[] = Array.isArray(ibClosedTrades)
        ? (ibClosedTrades as IbTradeSample[])
        : [];

    let ibTradesLotSum = 0;
    let estimatedCommissionRaw = 0;
    let ibNetProfitRaw = 0;
    let centLotsRaw = 0;
    let usdLotsRaw = 0;

    for (const trade of ibTrades) {
        // Synced JournalEntry.lotSize is already normalized to Standard Lots on ingest.
        const lots = Math.max(0, Number(trade.lotSize) || 0);
        ibTradesLotSum += lots;

        const acc = trade.account;
        const brokerRate = resolveBrokerCommissionRate({
            brokerName: acc?.broker,
            symbol: trade.symbol,
            tradeDate: trade.exitDate ?? trade.entryDate ?? null,
            brokers: activeBrokersList,
            fallbackRate: averageCommissionPerLot,
        });
        estimatedCommissionRaw += lots * brokerRate;

        const currRaw = acc?.currency?.trim() || null;
        const rate =
            !currRaw && !isCentAccount(acc)
                ? 0
                : getCurrencyInfo(currRaw, acc?.server).usdRate;
        const tradeNetNative =
            (trade.pnl || 0) + (trade.commission || 0) + (trade.swap || 0);
        ibNetProfitRaw += tradeNetNative * rate;

        if (isCentAccount(acc)) {
            centLotsRaw += lots;
        } else {
            usdLotsRaw += lots;
        }
    }

    const rangeLotSum =
        (tradeStatsRange?._sum?.lotSize ?? 0) > 0
            ? (tradeStatsRange._sum?.lotSize ?? 0)
            : ibTradesLotSum;
    const allLiveLots = allLiveTradeStatsRange?._sum?.lotSize ?? 0;
    const nonIbLots = Math.max(0, Math.round((allLiveLots - rangeLotSum) * 100) / 100);
    const rangeTradeCount = tradeStatsRange?._count?._all ?? ibTrades.length;
    const d30LotSum = tradeStats30d?._sum?.lotSize ?? 0;
    const d30TradeCount = tradeStats30d?._count?._all ?? 0;
    const estimatedCommissionUSD = Math.round(estimatedCommissionRaw * 100) / 100;
    const effectiveCommissionPerLot =
        rangeLotSum > 0 && estimatedCommissionUSD > 0
            ? Math.round((estimatedCommissionUSD / rangeLotSum) * 100) / 100
            : averageCommissionPerLot;
    const ibNetProfitUSD = Math.round(ibNetProfitRaw * 100) / 100;
    const centLotsStd = Math.round(centLotsRaw * 100) / 100;
    const usdLotsStd = Math.round(usdLotsRaw * 100) / 100;

    // Out-of-IB active trader ratio (Doc #3 Step 5)
    const activeConfirmedUsers = new Set(
        monitoredAccounts
            .filter((a) => a.ibAttribution === "CONFIRMED")
            .map((a) => a.userId)
    );
    const proClassification = classifyProUsers({
        activeEntitlements: activeEntitlements.map((e) => ({
            userId: e.userId,
            source: e.source ?? null,
        })),
        graceUserIds: graceEntitlements.map((e) => e.userId),
        confirmedIbUserIds: [...activeConfirmedUsers],
    });
    const productAdoption: IbProductAdoptionItem[] = CANONICAL_PRODUCTS.map((prod) => {
        const candidateSlugs = new Set(buildCandidateProductSlugs(prod.slug));
        const matchesProduct = (record: ProductRecordRef) =>
            record.productId === prod.id ||
            record.productId === prod.slug ||
            candidateSlugs.has(record.productId.toLowerCase()) ||
            (record.product?.slug
                ? candidateSlugs.has(record.product.slug.toLowerCase())
                : false);

        const grantedUsers = new Set(
            activeProductAccesses.filter(matchesProduct).map((r) => r.userId)
        ).size;

        const activeUsers24h = new Set(
            recentProductUsageEvents.filter(matchesProduct).map((r) => r.userId)
        ).size;

        return {
            id: prod.id,
            slug: prod.slug,
            name: prod.name,
            description: prod.description,
            grantedUsers,
            activeUsers24h,
        };
    });
    const activeToolUserCount = new Set(
        recentProductUsageEvents.map((event) => event.userId)
    ).size;

    const totalActiveUsers = new Set(monitoredAccounts.map((a) => a.userId)).size;
    const outOfIbActiveCount = Math.max(0, totalActiveUsers - activeConfirmedUsers.size);
    const outOfIbActiveRatio = totalActiveUsers > 0
        ? Math.round((outOfIbActiveCount / totalActiveUsers) * 1000) / 10
        : 0;

    return {
        totalLeads,
        pendingRequests,
        requestsInRange,
        verifiedUsers: proClassification.verifiedUsers,
        activeProUsers: proClassification.activeProUsers,
        confirmedIbProUsers: proClassification.confirmedIbProUsers,
        trialOrManualProUsers: proClassification.trialOrManualProUsers,
        graceUsers: proClassification.graceUsers,
        revokedUsers: revokedUserSet.size,
        activeAccounts: accountCounts.allAccounts,
        activeAccounts24h: accountCounts.connectedLiveAccounts24h,
        accountCounts,
        reportedCapitalUSD: capital.usdBalanceTotal,
        freshCapitalUSD: capital.usdFreshBalanceTotal,
        reportedEquityUSD: capital.usdEquityTotal,
        standardCapitalUSD: capital.standardCapitalUSD,
        standardEquityUSD: capital.standardEquityUSD,
        standardAccountsCount: capital.standardAccountsCount,
        centCapitalUSD: capital.centCapitalUSD,
        centEquityUSD: capital.centEquityUSD,
        centAccountsCount: capital.centAccountsCount,
        centByCurrency: capital.centByCurrency,
        currencyBreakdown: capital.byCurrency,
        freshCurrencyBreakdown: capital.freshByCurrency,
        equityCurrencyBreakdown: capital.equityByCurrency,
        totalLots: Math.round(rangeLotSum * 100) / 100,
        nonIbLots,
        estimatedCommissionUSD,
        ibNetProfitUSD,
        centLotsStd,
        usdLotsStd,
        totalTrades: rangeTradeCount,
        totalLots30d: Math.round(d30LotSum * 100) / 100,
        totalTrades30d: d30TradeCount,
        staleAccounts,
        disconnectedAccounts,
        averageCommissionPerLot,
        effectiveCommissionPerLot,
        outOfIbActiveRatio,
        outOfIbActiveCount,
        totalActiveUsers,
        vipUsersWithoutFirstSync: [...activeUserSet, ...graceUserSet].filter(
            (userId) => !monitoredAccounts.some((account) => account.userId === userId && account.lastSync)
        ).length,
        activeToolUsers: activeToolUserCount,
        productAdoption,
        duplicateAccountWarnings,
        rangeLabel,
        rangeStartIso: rangeStart ? rangeStart.toISOString() : null,
        rangeEndIso: rangeEnd ? rangeEnd.toISOString() : null,
    };
}
