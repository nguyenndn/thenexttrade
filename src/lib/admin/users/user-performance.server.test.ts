import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    mockTradingAccountFindMany,
    mockJournalEntryCount,
    mockJournalEntryFindMany,
    mockQueryRaw,
} = vi.hoisted(() => ({
    mockTradingAccountFindMany: vi.fn(),
    mockJournalEntryCount: vi.fn(),
    mockJournalEntryFindMany: vi.fn(),
    mockQueryRaw: vi.fn(),
}));

vi.mock("next/cache", () => ({
    unstable_cache: (fn: unknown) => fn,
    revalidateTag: vi.fn(),
    revalidatePath: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        tradingAccount: {
            findMany: mockTradingAccountFindMany,
        },
        journalEntry: {
            count: mockJournalEntryCount,
            findMany: mockJournalEntryFindMany,
        },
        $queryRaw: mockQueryRaw,
    },
}));

import {
    getAdminUserTradesPerformance,
    getUserActivitySummaryForClassify,
} from "./user-performance.server";

const USER_ID = "11111111-2222-3333-4444-555555555555";

const LIVE_USD_ACCOUNT = {
    id: "acc-live-usd",
    name: "Exness Standard",
    broker: "Exness",
    server: "Exness-MT5Real12",
    accountNumber: "100200300",
    accountType: "PERSONAL",
    status: "CONNECTED",
    currency: "USD",
    balance: 5000,
    equity: 4800,
    lastSync: new Date("2026-12-07T10:00:00Z"),
    lastHeartbeat: null,
    appLastHeartbeat: null,
};

const LIVE_CENT_ACCOUNT = {
    id: "acc-live-cent",
    name: "Exness Cent",
    broker: "Exness",
    server: "Exness-MT5RealCent",
    accountNumber: "99887766",
    accountType: "CENT",
    status: "CONNECTED",
    currency: "USC",
    balance: 100_000, // $1,000 USD
    equity: 95_000, // $950 USD -> -$50 floating USD
    lastSync: new Date("2026-12-07T10:00:00Z"),
    lastHeartbeat: null,
    appLastHeartbeat: null,
};

const DEMO_ACCOUNT = {
    id: "acc-demo",
    name: "ICMarkets Demo",
    broker: "ICMarkets",
    server: "ICMarketsSC-Demo",
    accountNumber: "55443322",
    accountType: "DEMO",
    status: "CONNECTED",
    currency: "USD",
    balance: 10_000,
    equity: 10_250,
    lastSync: new Date("2026-12-07T10:00:00Z"),
    lastHeartbeat: null,
    appLastHeartbeat: null,
};

function setupDefaultQueryMocks(overrides?: {
    kpi?: Record<string, unknown>;
    symbols?: Array<Record<string, unknown>>;
    syncSources?: Array<Record<string, unknown>>;
    openCount?: number;
    openPositions?: Array<Record<string, unknown>>;
    totalTrades?: number;
    trades?: Array<Record<string, unknown>>;
}) {
    mockQueryRaw
        .mockResolvedValueOnce([
            overrides?.kpi ?? {
                closedTrades: BigInt(40),
                wins: BigInt(26),
                losses: BigInt(12),
                breakevens: BigInt(2),
                netPnlUsd: 1600,
                grossProfitUsd: 2800,
                grossLossUsd: 1200,
                maxSingleLossUsd: -220,
                totalLotsStd: 18.5,
                slCount: BigInt(36),
                eaCount: BigInt(10),
                buyCount: BigInt(24),
                avgHoldMinutes: 75.5,
            },
        ])
        .mockResolvedValueOnce(
            overrides?.symbols ?? [
                {
                    symbol: "XAUUSD",
                    trades: BigInt(25),
                    wins: BigInt(17),
                    netPnlUsd: 1100,
                    totalLotsStd: 12.5,
                },
                {
                    symbol: "EURUSD",
                    trades: BigInt(15),
                    wins: BigInt(9),
                    netPnlUsd: 500,
                    totalLotsStd: 6.0,
                },
            ]
        )
        .mockResolvedValueOnce(
            overrides?.syncSources ?? [
                { syncSource: "CLOUD_WORKER", trades: BigInt(18) },
                { syncSource: "CLOUD_SYNC", trades: BigInt(7) },
                { syncSource: "EA_HISTORY", trades: BigInt(10) },
                { syncSource: "MANUAL", trades: BigInt(5) },
            ]
        );

    mockJournalEntryCount
        .mockResolvedValueOnce(overrides?.openCount ?? 1)
        .mockResolvedValueOnce(overrides?.totalTrades ?? 40);

    mockJournalEntryFindMany
        .mockResolvedValueOnce(overrides?.openPositions ?? [])
        .mockResolvedValueOnce(overrides?.trades ?? []);
}

describe("getAdminUserTradesPerformance", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("defaults to real scope, excludes demo accounts, normalizes Cent floating P&L, and aggregates sync sources", async () => {
        mockTradingAccountFindMany.mockResolvedValue([
            LIVE_USD_ACCOUNT,
            LIVE_CENT_ACCOUNT,
            DEMO_ACCOUNT,
        ]);
        setupDefaultQueryMocks();

        const result = await getAdminUserTradesPerformance(USER_ID);

        expect(result.effectiveScope).toBe("real");
        expect(result.fallbackToDemo).toBe(false);
        expect(result.period).toBe("30d");
        expect(result.accountId).toBeNull();
        expect(result.accounts).toHaveLength(3);
        expect(result.accounts.find((a) => a.id === "acc-demo")?.isDemo).toBe(
            true
        );
        expect(
            result.accounts.find((a) => a.id === "acc-live-cent")?.isCent
        ).toBe(true);

        // Floating P&L: LIVE_USD (-$200) + LIVE_CENT (-5,000 USC = -$50) = -$250 (Demo +$250 excluded!)
        expect(result.kpis.floatingPnlUsd).toBe(-250);
        expect(result.kpis.hasCentAccounts).toBe(true);
        expect(result.kpis.closedTrades).toBe(40);
        expect(result.kpis.winRate).toBe(65);
        expect(result.kpis.profitFactor).toBe(2.33);
        expect(result.kpis.isProfitFactorInfinite).toBe(false);
        expect(result.kpis.expectancyUsd).toBe(40);
        expect(result.kpis.avgWinUsd).toBe(107.69);
        expect(result.kpis.avgLossUsd).toBe(100);
        expect(result.kpis.payoffRatio).toBe(1.08);
        expect(result.kpis.normalizedExpectancy).toBe(0.4);
        expect(result.kpis.slCoveragePct).toBe(90);
        expect(result.kpis.eaTradePct).toBe(25);
        expect(result.kpis.buyPct).toBe(60);
        expect(result.verdict.tier).toBe("STRONG");

        // Sync sources merged canonically: CLOUD_WORKER(18) + CLOUD_SYNC(7) = 25 (62.5%)
        expect(result.syncSources).toEqual([
            {
                source: "CLOUD_SYNC",
                label: "Cloud Sync",
                trades: 25,
                pct: 62.5,
            },
            {
                source: "EA_SYNC",
                label: "Trade Manager",
                trades: 10,
                pct: 25,
            },
            {
                source: "MANUAL",
                label: "Manual Entry",
                trades: 5,
                pct: 12.5,
            },
        ]);

        // Top symbols
        expect(result.topSymbols[0]).toEqual({
            symbol: "XAUUSD",
            trades: 25,
            wins: 17,
            winRate: 68,
            netPnlUsd: 1100,
            totalLotsStd: 12.5,
        });
    });

    it("auto-falls back to demo with fallbackToDemo=true ONLY when user has 0 real accounts", async () => {
        mockTradingAccountFindMany.mockResolvedValue([DEMO_ACCOUNT]);
        setupDefaultQueryMocks({
            kpi: {
                closedTrades: BigInt(20),
                wins: BigInt(12),
                losses: BigInt(8),
                breakevens: BigInt(0),
                netPnlUsd: 400,
                grossProfitUsd: 1000,
                grossLossUsd: 600,
                maxSingleLossUsd: -120,
                totalLotsStd: 5,
                slCount: BigInt(18),
                eaCount: BigInt(0),
                buyCount: BigInt(10),
                avgHoldMinutes: 45,
            },
        });

        const result = await getAdminUserTradesPerformance(USER_ID);

        expect(result.effectiveScope).toBe("demo");
        expect(result.fallbackToDemo).toBe(true);
        expect(result.kpis.floatingPnlUsd).toBe(250);
        expect(result.verdict.flags).toContain("Demo only");
    });

    it("short-circuits SQL queries cleanly when user has 0 accounts in real scope", async () => {
        mockTradingAccountFindMany.mockResolvedValue([]);

        const result = await getAdminUserTradesPerformance(USER_ID);

        expect(result.effectiveScope).toBe("real");
        expect(result.fallbackToDemo).toBe(false);
        expect(result.kpis.closedTrades).toBe(0);
        expect(result.verdict.tier).toBe("INSUFFICIENT_DATA");
        expect(mockQueryRaw).not.toHaveBeenCalled();
        expect(mockJournalEntryFindMany).not.toHaveBeenCalled();
    });

    it("normalizes Cent trade rows (netPnl = pnl + commission + swap -> USD; Cent lot scaling ONLY on MANUAL)", async () => {
        mockTradingAccountFindMany.mockResolvedValue([LIVE_CENT_ACCOUNT]);
        setupDefaultQueryMocks({
            openCount: 0,
            totalTrades: 2,
            trades: [
                {
                    id: "t-ea-cent",
                    symbol: "XAUUSDc",
                    type: "BUY",
                    status: "CLOSED",
                    lotSize: 0.5, // already normalized on EA ingest
                    entryPrice: 2650.0,
                    exitPrice: 2660.0,
                    stopLoss: 2640.0,
                    takeProfit: 2670.0,
                    pnl: 5000, // 5,000 USC = $50.00
                    commission: -300, // -300 USC = -$3.00
                    swap: -200, // -200 USC = -$2.00
                    entryDate: new Date("2026-12-06T08:00:00Z"),
                    exitDate: new Date("2026-12-06T10:30:00Z"),
                    syncSource: "EA_HISTORY",
                    syncedAt: new Date("2026-12-06T10:31:00Z"),
                    externalTicket: "12345678",
                    magicNumber: 777,
                    accountId: "acc-live-cent",
                    strategy: "Breakout",
                    notes: "Clean setup",
                    emotionBefore: "Calm",
                    emotionAfter: "Confident",
                    notesPsychology: null,
                    images: [],
                },
                {
                    id: "t-manual-cent",
                    symbol: "EURUSDc",
                    type: "SELL",
                    status: "CLOSED",
                    lotSize: 20, // raw MANUAL cent lots -> 0.2 std lots
                    entryPrice: 1.08,
                    exitPrice: 1.081,
                    stopLoss: null,
                    takeProfit: null,
                    pnl: -1000, // -1,000 USC = -$10.00
                    commission: 0,
                    swap: 0,
                    entryDate: new Date("2026-12-05T08:00:00Z"),
                    exitDate: new Date("2026-12-05T09:00:00Z"),
                    syncSource: "MANUAL",
                    syncedAt: null,
                    externalTicket: null,
                    magicNumber: null,
                    accountId: "acc-live-cent",
                    strategy: null,
                    notes: null,
                    emotionBefore: null,
                    emotionAfter: null,
                    notesPsychology: null,
                    images: [],
                },
            ],
        });

        const result = await getAdminUserTradesPerformance(USER_ID, {
            accountId: "acc-live-cent",
            limit: 500, // should clamp to 100
        });

        expect(result.pagination.limit).toBe(100);
        expect(result.trades).toHaveLength(2);

        const eaTrade = result.trades[0];
        expect(eaTrade.lotSize).toBe(0.5); // NOT divided by 100 again
        expect(eaTrade.netPnlNative).toBe(4500);
        expect(eaTrade.netPnlUsd).toBe(45);
        expect(eaTrade.currency).toBe("USC");
        expect(eaTrade.isCent).toBe(true);
        expect(eaTrade.result).toBe("WIN");
        expect(eaTrade.syncSource).toBe("EA_SYNC");
        expect(eaTrade.rawSyncSource).toBe("EA_HISTORY");
        expect(eaTrade.holdMinutes).toBe(150);

        const manualTrade = result.trades[1];
        expect(manualTrade.lotSize).toBe(0.2); // MANUAL on Cent divided by 100
        expect(manualTrade.netPnlUsd).toBe(-10);
        expect(manualTrade.result).toBe("LOSS");
    });

    it("resolves Cent rate and currency when detected ONLY via accountType (currency='USD', server='Exness-MT5Real12', accountType='CENT')", async () => {
        const accountTypeCentUsd = {
            id: "acc-type-cent-usd",
            name: "Exness Cent via Type",
            broker: "Exness",
            server: "Exness-MT5Real12",
            accountNumber: "77700011",
            accountType: "CENT",
            status: "CONNECTED",
            currency: "USD",
            balance: 50_000, // $500 USD
            equity: 42_500, // $425 USD -> -$75 floating USD (not -$7,500!)
            lastSync: new Date("2026-12-07T10:00:00Z"),
            lastHeartbeat: null,
            appLastHeartbeat: null,
        };
        const accountTypeCentEur = {
            id: "acc-type-cent-eur",
            name: "Broker EUR Cent via Type",
            broker: "Broker",
            server: "Broker-Live01",
            accountNumber: "77700012",
            accountType: "CENT",
            status: "CONNECTED",
            currency: "EUR",
            balance: 10_000,
            equity: 10_000,
            lastSync: new Date("2026-12-07T10:00:00Z"),
            lastHeartbeat: null,
            appLastHeartbeat: null,
        };

        mockTradingAccountFindMany.mockResolvedValue([
            accountTypeCentUsd,
            accountTypeCentEur,
        ]);
        setupDefaultQueryMocks({
            openCount: 1,
            openPositions: [
                {
                    id: "open-type-cent",
                    symbol: "XAUUSD",
                    type: "BUY",
                    lotSize: 0.2,
                    entryPrice: 2650,
                    stopLoss: 2640,
                    takeProfit: 2670,
                    pnl: -7500, // -7,500 USC = -$75.00
                    commission: 0,
                    swap: 0,
                    entryDate: new Date("2026-12-07T08:00:00Z"),
                    syncSource: "EA_SYNC",
                    externalTicket: "88881111",
                    magicNumber: 0,
                    accountId: "acc-type-cent-usd",
                },
            ],
            totalTrades: 2,
            trades: [
                {
                    id: "closed-type-cent-usd",
                    symbol: "XAUUSD",
                    type: "BUY",
                    status: "CLOSED",
                    lotSize: 0.5,
                    entryPrice: 2640,
                    exitPrice: 2650,
                    stopLoss: 2630,
                    takeProfit: 2660,
                    pnl: 2500, // +2,500 USC
                    commission: -100, // -100 USC
                    swap: 0,
                    entryDate: new Date("2026-12-06T08:00:00Z"),
                    exitDate: new Date("2026-12-06T09:00:00Z"),
                    syncSource: "CLOUD_SYNC",
                    syncedAt: new Date("2026-12-06T09:01:00Z"),
                    externalTicket: "88882222",
                    magicNumber: 0,
                    accountId: "acc-type-cent-usd",
                    strategy: null,
                    notes: null,
                    emotionBefore: null,
                    emotionAfter: null,
                    notesPsychology: null,
                    images: [],
                },
                {
                    id: "closed-type-cent-eur",
                    symbol: "EURUSD",
                    type: "SELL",
                    status: "CLOSED",
                    lotSize: 0.3,
                    entryPrice: 1.08,
                    exitPrice: 1.07,
                    stopLoss: 1.09,
                    takeProfit: 1.06,
                    pnl: 1000, // +1,000 EUC * 0.0108 = $10.80
                    commission: 0,
                    swap: 0,
                    entryDate: new Date("2026-12-06T07:00:00Z"),
                    exitDate: new Date("2026-12-06T08:00:00Z"),
                    syncSource: "CLOUD_SYNC",
                    syncedAt: new Date("2026-12-06T08:01:00Z"),
                    externalTicket: "88883333",
                    magicNumber: 0,
                    accountId: "acc-type-cent-eur",
                    strategy: null,
                    notes: null,
                    emotionBefore: null,
                    emotionAfter: null,
                    notesPsychology: null,
                    images: [],
                },
            ],
        });

        const result = await getAdminUserTradesPerformance(USER_ID);

        // Account options reflect Cent currency codes matching buildRatesCteSql
        expect(result.accounts[0].currency).toBe("USC");
        expect(result.accounts[0].isCent).toBe(true);
        expect(result.accounts[1].currency).toBe("EUC");
        expect(result.accounts[1].isCent).toBe(true);

        // Floating P&L normalized by 0.01 (not -$7,500!)
        expect(result.kpis.floatingPnlUsd).toBe(-75);

        // Open position normalized by 0.01
        expect(result.openPositions[0].currency).toBe("USC");
        expect(result.openPositions[0].isCent).toBe(true);
        expect(result.openPositions[0].pnlNative).toBe(-7500);
        expect(result.openPositions[0].pnlUsd).toBe(-75);

        // Closed trades normalized by 0.01 (USC) and 0.0108 (EUC)
        expect(result.trades[0].currency).toBe("USC");
        expect(result.trades[0].isCent).toBe(true);
        expect(result.trades[0].netPnlNative).toBe(2400);
        expect(result.trades[0].netPnlUsd).toBe(24);

        expect(result.trades[1].currency).toBe("EUC");
        expect(result.trades[1].isCent).toBe(true);
        expect(result.trades[1].netPnlUsd).toBe(10.8);
    });

    it("handles infinite profit factor cleanly when grossLossUsd === 0 && grossProfitUsd > 0", async () => {
        mockTradingAccountFindMany.mockResolvedValue([LIVE_USD_ACCOUNT]);
        setupDefaultQueryMocks({
            kpi: {
                closedTrades: BigInt(30),
                wins: BigInt(30),
                losses: BigInt(0),
                breakevens: BigInt(0),
                netPnlUsd: 3000,
                grossProfitUsd: 3000,
                grossLossUsd: 0,
                maxSingleLossUsd: 0,
                totalLotsStd: 10,
                slCount: BigInt(30),
                eaCount: BigInt(0),
                buyCount: BigInt(15),
                avgHoldMinutes: 60,
            },
        });

        const result = await getAdminUserTradesPerformance(USER_ID);
        expect(result.kpis.isProfitFactorInfinite).toBe(true);
        expect(result.kpis.profitFactor).toBeNull();
        expect(result.kpis.payoffRatio).toBeNull();
        expect(result.kpis.normalizedExpectancy).toBe(1);
        expect(result.verdict.tier).toBe("STRONG");
    });
});

describe("getUserActivitySummaryForClassify", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns the exact computedActivity shape with trend, daysSinceLastTrade, and loss streak", async () => {
        const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
        const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);

        mockQueryRaw
            .mockResolvedValueOnce([
                {
                    totalTrades: BigInt(420),
                    closedTrades30: BigInt(32),
                    activeDays30: BigInt(12),
                    activeDaysPrev30: BigInt(6),
                    lastTradeAt: twoDaysAgo,
                    lastSyncAt: oneDayAgo,
                },
            ])
            .mockResolvedValueOnce([
                {
                    maxWinStreak: BigInt(3),
                    maxLossStreak: BigInt(5),
                },
            ]);

        const summary = await getUserActivitySummaryForClassify(USER_ID);

        expect(summary.totalTrades).toBe(420);
        expect(summary.closedTrades30).toBe(32);
        expect(summary.activeDays30).toBe(12);
        expect(summary.activeDaysPrev30).toBe(6);
        expect(summary.trend).toBe("UP");
        expect(summary.daysSinceLastTrade).toBe(2);
        expect(summary.lastTradeAt?.getTime()).toBe(twoDaysAgo.getTime());
        expect(summary.lastSyncAt?.getTime()).toBe(oneDayAgo.getTime());
        expect(summary.stayedAfterLoss).toBeNull();
        expect(summary.streakType).toBe("LOSS");
        expect(summary.maxStreak).toBe(5);
    });

    it("returns NONE streak and STEADY trend when user has no activity", async () => {
        mockQueryRaw
            .mockResolvedValueOnce([
                {
                    totalTrades: BigInt(0),
                    closedTrades30: BigInt(0),
                    activeDays30: BigInt(0),
                    activeDaysPrev30: BigInt(0),
                    lastTradeAt: null,
                    lastSyncAt: null,
                },
            ])
            .mockResolvedValueOnce([
                {
                    maxWinStreak: BigInt(0),
                    maxLossStreak: BigInt(0),
                },
            ]);

        const summary = await getUserActivitySummaryForClassify(USER_ID);

        expect(summary.totalTrades).toBe(0);
        expect(summary.trend).toBe("STEADY");
        expect(summary.daysSinceLastTrade).toBeNull();
        expect(summary.streakType).toBe("NONE");
        expect(summary.maxStreak).toBe(0);
    });
});
