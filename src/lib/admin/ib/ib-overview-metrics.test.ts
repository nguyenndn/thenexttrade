import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    classifyProUsers,
    computeIbTargetMilestones,
    normalizeBrokerMatchKey,
    normalizeCommissionSymbol,
    resolveBrokerCommissionRate,
} from "./overview-math";
import { computeCapitalBreakdown } from "./capital.server";
import { getIbOverviewStats } from "@/actions/ib-lead";
import { prisma } from "@/lib/prisma";
import { verifyAdminSession } from "@/lib/auth-cache";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        ibLead: {
            count: vi.fn(),
        },
        vipRequest: {
            count: vi.fn(),
        },
        proEntitlement: {
            findMany: vi.fn(),
        },
        tradingAccount: {
            findMany: vi.fn(),
        },
        eAProductAccess: {
            findMany: vi.fn(),
        },
        eAProductUsageEvent: {
            findMany: vi.fn(),
        },
        journalEntry: {
            aggregate: vi.fn(),
            findMany: vi.fn(),
        },
        eABroker: {
            findMany: vi.fn(),
        },
    },
}));

vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(),
    verifyAdminSession: vi.fn(),
}));

describe("computeIbTargetMilestones", () => {
    it("computes milestone lots from targetRevenueUSD and commissionPerLot instead of hardcoded 1666.7", () => {
        const milestones = computeIbTargetMilestones(10000, 17);

        expect(milestones).toHaveLength(4);
        expect(milestones).toEqual([
            { label: "25%", usd: 2500, lots: 147.1, pct: 25 },
            { label: "50%", usd: 5000, lots: 294.1, pct: 50 },
            { label: "75%", usd: 7500, lots: 441.2, pct: 75 },
            { label: "100%", usd: 10000, lots: 588.2, pct: 100 },
        ]);
        expect(milestones[3].lots).toBeCloseTo(588.2, 1);
        expect(milestones[3].lots).not.toBe(1666.7);
    });

    it("falls back safely to $17/lot when commissionPerLot is non-positive", () => {
        const milestones = computeIbTargetMilestones(10000, 0);
        expect(milestones[3]).toEqual({
            label: "100%",
            usd: 10000,
            lots: 588.2,
            pct: 100,
        });
    });
});

describe("classifyProUsers", () => {
    it("distinguishes IB_VERIFIED and confirmed-IB users from PROMO/MANUAL_ADMIN and GRACE without double counting", () => {
        const result = classifyProUsers({
            activeEntitlements: [
                // User 1 has two active sources and is also in confirmedIbUserIds
                { userId: "u1", source: "IB_VERIFIED" },
                { userId: "u1", source: "PROMO" },
                // User 2 has PROMO entitlement but owns a CONFIRMED IB account
                { userId: "u2", source: "PROMO" },
                // User 3 has MANUAL_ADMIN only, not confirmed IB
                { userId: "u3", source: "MANUAL_ADMIN" },
                // User 4 has active PROMO and also appears in graceUserIds
                { userId: "u4", source: "PROMO" },
            ],
            graceUserIds: [
                "u4", // duplicate with active
                "u5", // grace-only, confirmed IB account
                "u6", // grace-only, non-IB trial/manual
            ],
            confirmedIbUserIds: [
                "u1",
                "u2",
                "u5",
                "u7-not-pro", // confirmed IB account but no active/grace Pro entitlement
            ],
        });

        expect(result).toEqual({
            verifiedUsers: 4, // u1, u2, u3, u4
            graceUsers: 3, // u4, u5, u6
            activeProUsers: 6, // u1, u2, u3, u4, u5, u6
            confirmedIbProUsers: 3, // u1, u2, u5
            trialOrManualProUsers: 3, // u3, u4, u6
        });
    });
});

describe("getIbOverviewStats", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(verifyAdminSession).mockResolvedValue({
            ok: true,
            user: { id: "admin-1", email: "admin@example.com" },
        } as unknown as Awaited<ReturnType<typeof verifyAdminSession>>);
    });

    it("enforces ibConfirmedOnly on IB volume, computes nonIbLots, classifies Pro users, and aggregates per-product adoption", async () => {
        vi.mocked(prisma.ibLead.count).mockResolvedValue(12);
        vi.mocked(prisma.vipRequest.count)
            .mockResolvedValueOnce(3)
            .mockResolvedValueOnce(5);

        // proEntitlement.findMany is called 3 times: ACTIVE, GRACE, REVOKED
        vi.mocked(prisma.proEntitlement.findMany)
            .mockResolvedValueOnce([
                { userId: "u1", source: "IB_VERIFIED" },
                { userId: "u1", source: "MANUAL_ADMIN" },
                { userId: "u2", source: "PROMO" },
                { userId: "u3", source: "MANUAL_ADMIN" },
            ] as unknown as Awaited<ReturnType<typeof prisma.proEntitlement.findMany>>)
            .mockResolvedValueOnce([
                { userId: "u4" },
            ] as unknown as Awaited<ReturnType<typeof prisma.proEntitlement.findMany>>)
            .mockResolvedValueOnce([
                { userId: "u-revoked" },
            ] as unknown as Awaited<ReturnType<typeof prisma.proEntitlement.findMany>>);

        const now = new Date();
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                userId: "u1",
                broker: "Exness",
                accountNumber: "1001",
                balance: 5000,
                equity: 5100,
                currency: "USD",
                accountType: "REAL",
                server: "Exness-Real",
                status: "CONNECTED",
                lastHeartbeat: now,
                lastSync: now,
                ibAttribution: "CONFIRMED",
            },
            {
                userId: "u3",
                broker: "ICMarkets",
                accountNumber: "2002",
                balance: 3000,
                equity: 3000,
                currency: "USD",
                accountType: "REAL",
                server: "ICMarkets-Live",
                status: "CONNECTED",
                lastHeartbeat: now,
                lastSync: now,
                ibAttribution: "OUTSIDE_IB",
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.tradingAccount.findMany>>);

        // Granted accesses across multiple matching shapes (id, slug, product.slug) + duplicate per user
        vi.mocked(prisma.eAProductAccess.findMany).mockResolvedValue([
            { userId: "u1", productId: "goldscalperninja", product: { slug: "goldscalperninja" } },
            { userId: "u1", productId: "goldscalperninja", product: { slug: "goldscalperninja" } },
            { userId: "u2", productId: "db-id-1", product: { slug: "goldscalperninja" } },
            { userId: "u3", productId: "trade-manager", product: null },
            { userId: "u1", productId: "shadow-matrix", product: { slug: "shadow-matrix" } },
            { userId: "u4", productId: "764eef7e-4400-4411-801d-98a3d1127421", product: { slug: "snr-system" } },
        ] as unknown as Awaited<ReturnType<typeof prisma.eAProductAccess.findMany>>);

        // Usage events in last 24h (u1 active on two tools, duplicate events for goldscalperninja)
        vi.mocked(prisma.eAProductUsageEvent.findMany).mockResolvedValue([
            { userId: "u1", productId: "db-id-1", product: { slug: "goldscalperninja" } },
            { userId: "u1", productId: "goldscalperninja", product: { slug: "goldscalperninja" } },
            { userId: "u2", productId: "goldscalperninja", product: { slug: "goldscalperninja" } },
            { userId: "u1", productId: "gsn-phoenix-grid", product: { slug: "shadow-matrix" } },
        ] as unknown as Awaited<ReturnType<typeof prisma.eAProductUsageEvent.findMany>>);

        // journalEntry.aggregate is called 3 times:
        // 1) tradeStatsRange (ibConfirmedOnly: true)
        // 2) allLiveTradeStatsRange (ibConfirmedOnly omitted)
        // 3) tradeStats30d (ibConfirmedOnly: true)
        vi.mocked(prisma.journalEntry.aggregate)
            .mockResolvedValueOnce({
                _sum: { lotSize: 120.45 },
                _count: { _all: 40 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>)
            .mockResolvedValueOnce({
                _sum: { lotSize: 185.75 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>)
            .mockResolvedValueOnce({
                _sum: { lotSize: 210.5 },
                _count: { _all: 72 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>);

        vi.mocked(prisma.eABroker.findMany).mockResolvedValue([
            { name: "Exness", slug: "exness", commissionPerLot: 17 },
        ] as unknown as Awaited<ReturnType<typeof prisma.eABroker.findMany>>);

        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            {
                lotSize: 120.45,
                pnl: 250,
                commission: -50,
                swap: 0,
                account: {
                    broker: "Exness",
                    currency: "USD",
                    server: "Exness-Real",
                    accountType: "REAL",
                },
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.findMany>>);

        const stats = await getIbOverviewStats("30d");
        expect(stats).not.toBeNull();
        if (!stats) return;

        // Verify journalEntry.aggregate where clauses
        const aggregateCalls = vi.mocked(prisma.journalEntry.aggregate).mock.calls;
        expect(aggregateCalls).toHaveLength(3);
        const rangeIbWhere = aggregateCalls[0][0].where as { account?: { ibAttribution?: string } };
        const allLiveWhere = aggregateCalls[1][0].where as { account?: { ibAttribution?: string } };
        const d30IbWhere = aggregateCalls[2][0].where as { account?: { ibAttribution?: string } };
        expect(rangeIbWhere.account?.ibAttribution).toBe("CONFIRMED");
        expect(allLiveWhere.account?.ibAttribution).toBeUndefined();
        expect(d30IbWhere.account?.ibAttribution).toBe("CONFIRMED");

        // Volume & non-IB breakdown
        expect(stats.totalLots).toBe(120.45);
        expect(stats.nonIbLots).toBe(65.3);
        expect(stats.totalTrades).toBe(40);
        expect(stats.totalLots30d).toBe(210.5);
        expect(stats.totalTrades30d).toBe(72);

        // Pro user classification:
        // active: u1 (IB_VERIFIED), u2 (PROMO), u3 (MANUAL_ADMIN); grace: u4
        // confirmedIbUserIds: u1 -> confirmedIbProUsers = 1, trialOrManualProUsers = 3
        expect(stats.verifiedUsers).toBe(3);
        expect(stats.graceUsers).toBe(1);
        expect(stats.activeProUsers).toBe(4);
        expect(stats.confirmedIbProUsers).toBe(1);
        expect(stats.trialOrManualProUsers).toBe(3);

        // Distinct active tool users across all products (u1, u2)
        expect(stats.activeToolUsers).toBe(2);

        // Per-product adoption breakdown
        expect(stats.productAdoption).toEqual([
            {
                id: "goldscalperninja",
                slug: "goldscalperninja",
                name: "GoldScalperNinja",
                description: "Flagship Gold XAUUSD EA",
                grantedUsers: 2,
                activeUsers24h: 2,
            },
            {
                id: "trade-manager",
                slug: "trade-manager",
                name: "Trade Manager",
                description: "Execution & Risk Management Utility",
                grantedUsers: 1,
                activeUsers24h: 0,
            },
            {
                id: "gsn-phoenix-grid",
                slug: "shadow-matrix",
                name: "Shadow Matrix",
                description: "Asymmetric Dual-Grid & Counter-Hedge EA",
                grantedUsers: 1,
                activeUsers24h: 1,
            },
            {
                id: "764eef7e-4400-4411-801d-98a3d1127421",
                slug: "snr-system",
                name: "SNR System",
                description: "Malaysian SNR & ICT OTE Semi-Auto EA",
                grantedUsers: 1,
                activeUsers24h: 0,
            },
        ]);

        // Range ISO bounds present for 30d
        expect(typeof stats.rangeStartIso).toBe("string");
        expect(typeof stats.rangeEndIso).toBe("string");
    });

    it("returns null rangeStartIso/rangeEndIso when range is 'all'", async () => {
        vi.mocked(prisma.ibLead.count).mockResolvedValue(0);
        vi.mocked(prisma.vipRequest.count).mockResolvedValue(0);
        vi.mocked(prisma.proEntitlement.findMany).mockResolvedValue([]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductAccess.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductUsageEvent.findMany).mockResolvedValue([]);
        vi.mocked(prisma.journalEntry.aggregate).mockResolvedValue({
            _sum: { lotSize: 0 },
            _count: { _all: 0 },
        } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>);
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eABroker.findMany).mockResolvedValue([]);

        const stats = await getIbOverviewStats("all");
        expect(stats?.rangeStartIso).toBeNull();
        expect(stats?.rangeEndIso).toBeNull();
        expect(stats?.nonIbLots).toBe(0);
    });

    it("matches canonical products across legacy slug aliases via buildCandidateProductSlugs", async () => {
        vi.mocked(prisma.ibLead.count).mockResolvedValue(0);
        vi.mocked(prisma.vipRequest.count).mockResolvedValue(0);
        vi.mocked(prisma.proEntitlement.findMany).mockResolvedValue([]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductAccess.findMany).mockResolvedValue([
            { userId: "u10", productId: "p1", product: { slug: "gsn-ea" } },
            { userId: "u11", productId: "p2", product: { slug: "gsn-trade-manager" } },
            { userId: "u12", productId: "p3", product: { slug: "gsn-shadow-matrix" } },
            { userId: "u13", productId: "p4", product: { slug: "gsn-snr-system" } },
        ] as unknown as Awaited<ReturnType<typeof prisma.eAProductAccess.findMany>>);
        vi.mocked(prisma.eAProductUsageEvent.findMany).mockResolvedValue([
            { userId: "u10", productId: "p1", product: { slug: "goldscalperninja-ea" } },
            { userId: "u12", productId: "p3", product: { slug: "gsn-phoenix-grid" } },
        ] as unknown as Awaited<ReturnType<typeof prisma.eAProductUsageEvent.findMany>>);
        vi.mocked(prisma.journalEntry.aggregate).mockResolvedValue({
            _sum: { lotSize: 0 },
            _count: { _all: 0 },
        } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>);
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eABroker.findMany).mockResolvedValue([]);

        const stats = await getIbOverviewStats("30d");
        expect(stats?.productAdoption).toEqual([
            expect.objectContaining({ slug: "goldscalperninja", grantedUsers: 1, activeUsers24h: 1 }),
            expect.objectContaining({ slug: "trade-manager", grantedUsers: 1, activeUsers24h: 0 }),
            expect.objectContaining({ slug: "shadow-matrix", grantedUsers: 1, activeUsers24h: 1 }),
            expect.objectContaining({ slug: "snr-system", grantedUsers: 1, activeUsers24h: 0 }),
        ]);
    });

    it("deduplicates accounts before capital sum, computes broker-weighted commission, and converts Cent P&L without double-dividing standard lots", async () => {
        const now = new Date();
        vi.mocked(prisma.ibLead.count).mockResolvedValue(2);
        vi.mocked(prisma.vipRequest.count).mockResolvedValue(0);
        vi.mocked(prisma.proEntitlement.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductAccess.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductUsageEvent.findMany).mockResolvedValue([]);

        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                userId: "u1",
                broker: "Exness",
                accountNumber: "55501",
                balance: 100000, // 100,000 USC = $1,000
                equity: 101000,
                currency: "USD",
                accountType: "REAL",
                server: "Exness-MT5RealCent",
                status: "CONNECTED",
                lastHeartbeat: now,
                lastSync: now,
                ibAttribution: "CONFIRMED",
            },
            // Duplicate of u1:Exness:55501 must NOT double-count capital
            {
                userId: "u1",
                broker: "Exness",
                accountNumber: "55501",
                balance: 100000,
                equity: 101000,
                currency: "USD",
                accountType: "REAL",
                server: "Exness-MT5RealCent",
                status: "CONNECTED",
                lastHeartbeat: now,
                lastSync: now,
                ibAttribution: "CONFIRMED",
            },
            {
                userId: "u2",
                broker: "Vantage",
                accountNumber: "88801",
                balance: 2500,
                equity: 2600,
                currency: "USD",
                accountType: "REAL",
                server: "Vantage-Live",
                status: "CONNECTED",
                lastHeartbeat: now,
                lastSync: now,
                ibAttribution: "CONFIRMED",
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.tradingAccount.findMany>>);

        vi.mocked(prisma.eABroker.findMany).mockResolvedValue([
            { name: "Exness", slug: "exness", commissionPerLot: 20 },
            { name: "Vantage", slug: "vantage", commissionPerLot: 10 },
        ] as unknown as Awaited<ReturnType<typeof prisma.eABroker.findMany>>);

        vi.mocked(prisma.journalEntry.aggregate)
            .mockResolvedValueOnce({
                _sum: { lotSize: 3.5 },
                _count: { _all: 2 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>)
            .mockResolvedValueOnce({
                _sum: { lotSize: 3.5 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>)
            .mockResolvedValueOnce({
                _sum: { lotSize: 3.5 },
                _count: { _all: 2 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>);

        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            {
                lotSize: 1.5, // Already normalized standard lots on ingest
                pnl: 15000, // 15,000 USC = $150
                commission: -500, // -500 USC = -$5
                swap: 0,
                account: {
                    broker: "exness",
                    currency: "USD",
                    server: "Exness-MT5RealCent",
                    accountType: "REAL",
                },
            },
            {
                lotSize: 2.0,
                pnl: 300,
                commission: -14,
                swap: -6,
                account: {
                    broker: "Vantage",
                    currency: "USD",
                    server: "Vantage-Live",
                    accountType: "REAL",
                },
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.findMany>>);

        const stats = await getIbOverviewStats("30d");
        expect(stats).not.toBeNull();
        if (!stats) return;

        // Capital: $1,000 (deduped Cent) + $2,500 (USD) = $3,500 (never $4,500)
        expect(stats.reportedCapitalUSD).toBe(3500);
        expect(stats.freshCapitalUSD).toBe(3500);
        expect(stats.duplicateAccountWarnings).toBe(1);

        // Lots: 1.5 Cent-std + 2.0 USD-std = 3.5 (never divided by 100 again)
        expect(stats.totalLots).toBe(3.5);
        expect(stats.centLotsStd).toBe(1.5);
        expect(stats.usdLotsStd).toBe(2.0);

        // Commission: (1.5 * 20) + (2.0 * 10) = 30 + 20 = 50
        expect(stats.estimatedCommissionUSD).toBe(50);

        // Net P&L: (14500 * 0.01) + (280 * 1) = 145 + 280 = 425
        expect(stats.ibNetProfitUSD).toBe(425);
    });

    it("computes Total Capital IB-only from CONFIRMED accounts while keeping health/out-of-IB metrics on all monitored accounts", async () => {
        const now = new Date();
        const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);

        vi.mocked(prisma.ibLead.count).mockResolvedValue(0);
        vi.mocked(prisma.vipRequest.count).mockResolvedValue(0);
        vi.mocked(prisma.proEntitlement.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductAccess.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductUsageEvent.findMany).mockResolvedValue([]);

        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                userId: "u1",
                broker: "Exness",
                accountNumber: "1001",
                balance: 5000,
                equity: 5100,
                currency: "USD",
                accountType: "REAL",
                server: "Exness-Real",
                status: "CONNECTED",
                lastHeartbeat: now,
                lastSync: now,
                ibAttribution: "CONFIRMED",
            },
            {
                userId: "u2",
                broker: "Exness",
                accountNumber: "2002",
                balance: 100000,
                equity: 100000,
                currency: "USC",
                accountType: "REAL",
                server: "Exness-MT5RealCent",
                status: "CONNECTED",
                lastHeartbeat: now,
                lastSync: now,
                ibAttribution: "CONFIRMED",
            },
            {
                userId: "u3",
                broker: "ICMarkets",
                accountNumber: "3003",
                balance: 3000,
                equity: 3000,
                currency: "USD",
                accountType: "REAL",
                server: "ICMarkets-Live",
                status: "CONNECTED",
                lastHeartbeat: twoDaysAgo,
                lastSync: twoDaysAgo,
                ibAttribution: "UNKNOWN",
            },
            {
                userId: "u4",
                broker: "Vantage",
                accountNumber: "4004",
                balance: 2000,
                equity: 2000,
                currency: "USD",
                accountType: "REAL",
                server: "Vantage-Live",
                status: "CONNECTED",
                lastHeartbeat: now,
                lastSync: now,
                ibAttribution: "NOT_OURS",
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.tradingAccount.findMany>>);

        vi.mocked(prisma.eABroker.findMany).mockResolvedValue([]);
        vi.mocked(prisma.journalEntry.aggregate).mockResolvedValue({
            _sum: { lotSize: 0 },
            _count: { _all: 0 },
        } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>);
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([]);

        const stats = await getIbOverviewStats("30d");
        expect(stats).not.toBeNull();
        if (!stats) return;

        // IB-only capital: u1 (USD 5,000) + u2 (USC 100,000 = $1,000). u3/u4 excluded.
        expect(stats.reportedCapitalUSD).toBe(6000);
        expect(stats.freshCapitalUSD).toBe(6000);
        expect(stats.reportedEquityUSD).toBe(6100);
        expect(stats.standardCapitalUSD).toBe(5000);
        expect(stats.standardEquityUSD).toBe(5100);
        expect(stats.standardAccountsCount).toBe(1);
        expect(stats.centCapitalUSD).toBe(1000);
        expect(stats.centEquityUSD).toBe(1000);
        expect(stats.centAccountsCount).toBe(1);
        expect(stats.centByCurrency).toEqual({ USC: 100000 });

        // Capital card account counts reflect only IB-confirmed accounts.
        expect(stats.accountCounts).toEqual({
            allAccounts: 2,
            liveAccounts: 2,
            demoAccounts: 0,
            connectedLiveAccounts24h: 2,
        });

        // Other overview metrics still cover all monitored accounts.
        expect(stats.staleAccounts).toBe(1);
        expect(stats.totalActiveUsers).toBe(4);
        expect(stats.outOfIbActiveCount).toBe(2);
    });

    it("resolves symbol-level BrokerCommissionRate with fuzzy broker names and computes effectiveCommissionPerLot", async () => {
        const now = new Date();
        const olderDate = new Date("2026-11-01T00:00:00.000Z");
        const newerDate = new Date("2026-12-05T00:00:00.000Z");

        vi.mocked(prisma.ibLead.count).mockResolvedValue(0);
        vi.mocked(prisma.vipRequest.count).mockResolvedValue(0);
        vi.mocked(prisma.proEntitlement.findMany).mockResolvedValue([]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductAccess.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductUsageEvent.findMany).mockResolvedValue([]);

        vi.mocked(prisma.eABroker.findMany).mockResolvedValue([
            {
                id: "b-exness",
                name: "Exness",
                slug: "exness",
                commissionPerLot: 14,
                commissionCurrency: "USD",
                commissionRates: [
                    {
                        symbol: "XAUUSD",
                        commissionPerLot: 17,
                        currency: "USD",
                        effectiveFrom: newerDate,
                    },
                    {
                        symbol: "XAUUSD",
                        commissionPerLot: 15,
                        currency: "USD",
                        effectiveFrom: olderDate,
                    },
                    {
                        symbol: "EURUSD",
                        commissionPerLot: 7,
                        currency: "USD",
                        effectiveFrom: olderDate,
                    },
                ],
            },
            {
                id: "b-vt",
                name: "VTMarkets",
                slug: "vtmarkets",
                commissionPerLot: 16,
                commissionCurrency: "USD",
                commissionRates: [],
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.eABroker.findMany>>);

        vi.mocked(prisma.journalEntry.aggregate)
            .mockResolvedValueOnce({
                _sum: { lotSize: 4.0 },
                _count: { _all: 3 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>)
            .mockResolvedValueOnce({
                _sum: { lotSize: 4.0 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>)
            .mockResolvedValueOnce({
                _sum: { lotSize: 4.0 },
                _count: { _all: 3 },
            } as unknown as Awaited<ReturnType<typeof prisma.journalEntry.aggregate>>);

        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            {
                symbol: "XAUUSDc",
                lotSize: 1.0,
                pnl: 1000,
                commission: 0,
                swap: 0,
                exitDate: now,
                entryDate: now,
                account: {
                    broker: "Exness Technologies Ltd",
                    currency: "USC",
                    server: "Exness-MT5RealCent",
                    accountType: "REAL",
                },
            },
            {
                symbol: "EURUSDm",
                lotSize: 2.0,
                pnl: 50,
                commission: 0,
                swap: 0,
                exitDate: now,
                entryDate: now,
                account: {
                    broker: "Exness",
                    currency: "USD",
                    server: "Exness-MT5Real",
                    accountType: "REAL",
                },
            },
            {
                symbol: "XAUUSD.pro",
                lotSize: 1.0,
                pnl: 40,
                commission: 0,
                swap: 0,
                exitDate: now,
                entryDate: now,
                account: {
                    broker: "VT Markets",
                    currency: "USD",
                    server: "VTMarkets-Live",
                    accountType: "REAL",
                },
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.findMany>>);

        const stats = await getIbOverviewStats("30d");
        expect(stats).not.toBeNull();
        if (!stats) return;

        // 1.0 * $17 (Exness XAUUSDc) + 2.0 * $7 (Exness EURUSDm) + 1.0 * $16 (VT Markets fallback) = $47
        expect(stats.estimatedCommissionUSD).toBe(47);
        // 47 / 4.0 lots = 11.75
        expect(stats.effectiveCommissionPerLot).toBe(11.75);
        expect(stats.averageCommissionPerLot).toBe(15);
    });
});

describe("Broker & symbol commission rate helpers", () => {
    it("normalizes broker names and strips MT5 suffixes without breaking BTCUSDC", () => {
        expect(normalizeBrokerMatchKey("Exness Technologies Ltd")).toBe("exness");
        expect(normalizeBrokerMatchKey("VT Markets")).toBe("vtmarkets");
        expect(normalizeBrokerMatchKey("Vantage International")).toBe("vantage");
        expect(normalizeBrokerMatchKey("Ultima Markets Ltd")).toBe("ultimamarkets");

        expect(normalizeCommissionSymbol("XAUUSDc")).toBe("XAUUSD");
        expect(normalizeCommissionSymbol("XAUUSDm")).toBe("XAUUSD");
        expect(normalizeCommissionSymbol("EURUSD.pro")).toBe("EURUSD");
        expect(normalizeCommissionSymbol("GOLD")).toBe("XAUUSD");
        expect(normalizeCommissionSymbol("BTCUSDC")).toBe("BTCUSDC");
    });

    it("prefers symbol rate honoring effectiveFrom, then broker default, then fallbackRate", () => {
        const brokers = [
            {
                name: "Exness",
                slug: "exness",
                commissionPerLot: 14,
                commissionCurrency: "USD",
                commissionRates: [
                    {
                        symbol: "XAUUSD",
                        commissionPerLot: 17,
                        currency: "USD",
                        effectiveFrom: "2026-12-01T00:00:00.000Z",
                    },
                    {
                        symbol: "XAUUSD",
                        commissionPerLot: 15,
                        currency: "USD",
                        effectiveFrom: "2026-10-01T00:00:00.000Z",
                    },
                ],
            },
        ];

        expect(
            resolveBrokerCommissionRate({
                brokerName: "Exness Technologies Ltd",
                symbol: "XAUUSDm",
                tradeDate: "2026-12-09T00:00:00.000Z",
                brokers,
                fallbackRate: 14.3,
            })
        ).toBe(17);

        expect(
            resolveBrokerCommissionRate({
                brokerName: "Exness Technologies Ltd",
                symbol: "XAUUSDm",
                tradeDate: "2026-11-15T00:00:00.000Z",
                brokers,
                fallbackRate: 14.3,
            })
        ).toBe(15);

        expect(
            resolveBrokerCommissionRate({
                brokerName: "Exness",
                symbol: "GBPUSD",
                brokers,
                fallbackRate: 14.3,
            })
        ).toBe(14);

        expect(
            resolveBrokerCommissionRate({
                brokerName: "Unknown Broker",
                symbol: "XAUUSD",
                brokers,
                fallbackRate: 14.3,
            })
        ).toBe(14.3);
    });
});

describe("computeCapitalBreakdown", () => {
    it("sums only REAL accounts (including stale >24h CONNECTED Real accounts from VERIFY_ONLY and USC Cent at 0.01) while excluding DEMO and Trial servers", () => {
        const now = new Date();
        const staleVerifyOnlyDate = new Date(
            now.getTime() - 72 * 60 * 60 * 1000
        );

        const result = computeCapitalBreakdown([
            {
                balance: 2500,
                equity: 2600,
                currency: "USD",
                accountType: "REAL",
                server: "Vantage-Live",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
            {
                // Stale >24h CONNECTED Real account (e.g. VERIFY_ONLY cloud sync)
                balance: 1500,
                equity: 1550,
                currency: "USD",
                accountType: "REAL",
                server: "Exness-MT5Real7",
                lastHeartbeat: null,
                lastSync: staleVerifyOnlyDate,
                status: "CONNECTED",
            },
            {
                // Stale >24h CONNECTED Real Cent account: 100,000 USC * 0.01 = $1,000.00
                balance: 100000,
                equity: 105000,
                currency: "USC",
                accountType: "REAL",
                server: "Exness-MT5RealCent",
                lastHeartbeat: staleVerifyOnlyDate,
                lastSync: staleVerifyOnlyDate,
                status: "CONNECTED",
            },
            {
                // Explicit DEMO account must be excluded
                balance: 50000,
                equity: 50000,
                currency: "USD",
                accountType: "DEMO",
                server: "Exness-MT5Demo",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
            {
                // Trial server account must be excluded even if accountType says REAL
                balance: 25000,
                equity: 25000,
                currency: "USD",
                accountType: "REAL",
                server: "Exness-MT5Trial14",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
        ]);

        expect(result.usdBalanceTotal).toBe(5000);
        expect(result.usdFreshBalanceTotal).toBe(2500);
        expect(result.usdEquityTotal).toBe(5200);
        expect(result.byCurrency).toEqual({ USD: 4000, USC: 100000 });
        expect(result.freshByCurrency).toEqual({ USD: 2500 });
        expect(result.isMixedCurrency).toBe(true);
    });
});
