import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    mockQueryRaw,
    mockProfileFindMany,
    mockSystemSettingFindUnique,
    mockCompetitionFindFirst,
    mockCompetitionUpdateMany,
    mockUserFindMany,
    mockUserFindUnique,
    mockUserFindFirst,
    mockUserCount,
} = vi.hoisted(() => ({
    mockQueryRaw: vi.fn(),
    mockProfileFindMany: vi.fn(),
    mockSystemSettingFindUnique: vi.fn(),
    mockCompetitionFindFirst: vi.fn(),
    mockCompetitionUpdateMany: vi.fn(),
    mockUserFindMany: vi.fn(),
    mockUserFindUnique: vi.fn(),
    mockUserFindFirst: vi.fn(),
    mockUserCount: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        $queryRaw: mockQueryRaw,
        profile: {
            findMany: mockProfileFindMany,
        },
        user: {
            findMany: mockUserFindMany,
            findUnique: mockUserFindUnique,
            findFirst: mockUserFindFirst,
            count: mockUserCount,
        },
        tradingAccount: {
            findFirst: vi.fn().mockResolvedValue(null),
        },
        competitionParticipant: {
            findUnique: vi.fn().mockResolvedValue(null),
        },
        systemSetting: {
            findUnique: mockSystemSettingFindUnique,
        },
        competition: {
            findFirst: mockCompetitionFindFirst,
            updateMany: mockCompetitionUpdateMany,
        },
    },
}));

import {
    getLatestEndedCompetitionInternal,
    loadLeaderboardForUser,
} from "./leaderboard-preload.server";

function flattenSqlFragment(sqlInput: unknown): string {
    if (Array.isArray(sqlInput)) {
        return sqlInput.join("");
    }
    if (!sqlInput || typeof sqlInput !== "object") {
        return String(sqlInput ?? "");
    }

    const fragment = sqlInput as {
        strings?: readonly string[];
        values?: readonly unknown[];
    };
    const parts: string[] = [];
    const strings = fragment.strings ?? [];
    const values = fragment.values ?? [];

    for (let i = 0; i < strings.length; i += 1) {
        parts.push(strings[i]);
        if (i < values.length) {
            const val = values[i];
            if (
                val &&
                typeof val === "object" &&
                "strings" in (val as Record<string, unknown>)
            ) {
                parts.push(flattenSqlFragment(val));
            } else {
                parts.push("?");
            }
        }
    }

    return parts.join("");
}

function flattenTaggedQueryCall(callArgs: unknown[]): string {
    const strings = callArgs[0];
    if (!Array.isArray(strings)) {
        return flattenSqlFragment(strings);
    }

    const values = callArgs.slice(1);
    const parts: string[] = [];
    for (let i = 0; i < strings.length; i += 1) {
        parts.push(String(strings[i]));
        if (i < values.length) {
            const val = values[i];
            if (
                val &&
                typeof val === "object" &&
                "strings" in (val as Record<string, unknown>)
            ) {
                parts.push(flattenSqlFragment(val));
            } else {
                parts.push("?");
            }
        }
    }
    return parts.join("");
}

describe("loadLeaderboardForUser — trading SQL column mapping", () => {
    beforeEach(() => {
        mockQueryRaw.mockReset();
        mockQueryRaw.mockResolvedValue([]);
        mockProfileFindMany.mockReset();
        mockProfileFindMany.mockResolvedValue([]);
        mockSystemSettingFindUnique.mockReset();
        mockCompetitionFindFirst.mockReset();
        mockCompetitionUpdateMany.mockReset();
        mockCompetitionUpdateMany.mockResolvedValue({ count: 0 });
        mockUserFindMany.mockReset();
        mockUserFindMany.mockResolvedValue([]);
        mockUserFindUnique.mockReset();
        mockUserFindUnique.mockResolvedValue(null);
        mockUserFindFirst.mockReset();
        mockUserFindFirst.mockResolvedValue(null);
        mockUserCount.mockReset();
        mockUserCount.mockResolvedValue(0);
    });

    it("joins ea_licenses against mapped column ta.account_number instead of ta.\"accountNumber\"", async () => {
        await loadLeaderboardForUser("trading", 50, "currency", "30D", null, null);

        expect(mockQueryRaw).toHaveBeenCalledTimes(1);
        const sqlText = flattenTaggedQueryCall(mockQueryRaw.mock.calls[0] ?? []);

        expect(sqlText).toContain('el."accountNumber" = ta.account_number');
        expect(sqlText).not.toContain('ta."accountNumber"');
        expect(sqlText).toContain('ta.broker AS "broker"');
        expect(sqlText).toContain('ta.balance AS "accountBalance"');
        expect(sqlText).toContain('ta.initial_balance AS "initialBalance"');
        expect(sqlText).toContain("trading_account_capital_snapshots");
        expect(sqlText).toContain('"preCutoffSnapshotBalance"');
        expect(sqlText).toContain('"inPeriodFirstSnapshotBalance"');
        expect(sqlText).toContain('"endWindowSnapshotBalance"');
        expect(sqlText).toContain('"rawPriorPnl"');
        expect(sqlText).toContain('"rawAfterEndPnl"');
        expect(sqlText).toContain("NOT EXISTS (");
        expect(sqlText).toContain('FROM "profiles" p');
        expect(sqlText).toContain('p."userId" = u.id');
        expect(sqlText).toContain("p.role = 'ADMIN'");
    });

    it("uses mapped ta.account_number in sprint leaderboard mode as well", async () => {
        await loadLeaderboardForUser(
            "sprint",
            50,
            "currency",
            "30D",
            {
                id: "comp-1",
                title: "Sprint",
                description: null,
                startDate: new Date("2026-12-01T00:00:00Z"),
                endDate: new Date("2026-12-31T00:00:00Z"),
                minTrades: 10,
                scoringMetric: "currency",
                eligibleBrokers: "ALL",
                prizePool: null,
            } as unknown as Parameters<typeof loadLeaderboardForUser>[4],
            null
        );

        expect(mockQueryRaw).toHaveBeenCalledTimes(1);
        const sqlText = flattenTaggedQueryCall(mockQueryRaw.mock.calls[0] ?? []);

        expect(sqlText).toContain('el."accountNumber" = ta.account_number');
        expect(sqlText).not.toContain('ta."accountNumber"');
        expect(sqlText).toContain("NOT EXISTS (");
        expect(sqlText).toContain('FROM "profiles" p');
        expect(sqlText).toContain('p."userId" = u.id');
        expect(sqlText).toContain("p.role = 'ADMIN'");
    });

    it("ranks by Return % with USC cent normalization, missing initialBalance fallback, and null-last ordering", async () => {
        mockQueryRaw
            .mockResolvedValueOnce([
                // User 1: Cent USC account: 100,000 USC initial (= $1,000 USD), +25,000 USC PnL (= +$250 USD) => +25.0%
                {
                    userId: "user-cent",
                    name: "Cent Trader",
                    image: null,
                    xp: 500,
                    level: 3,
                    updatedAt: new Date("2026-12-05T00:00:00Z"),
                    currency: "USC",
                    server: "Exness-MT5RealCent",
                    broker: "Exness",
                    accountBalance: 125000,
                    initialBalance: 100000,
                    wins: BigInt(14),
                    winLossCount: BigInt(20),
                    totalTrades: BigInt(20),
                    rawNetPnl: 25000,
                },
                // User 2: Standard USD account with missing initialBalance:
                // currentBalance $1,500, pnl +$500 => inferred starting = $1,000 => +50.0%
                {
                    userId: "user-inferred",
                    name: "Inferred Trader",
                    image: null,
                    xp: 800,
                    level: 4,
                    updatedAt: new Date("2026-12-06T00:00:00Z"),
                    currency: "USD",
                    server: "ICMarkets-Live",
                    broker: "IC Markets",
                    accountBalance: 1500,
                    initialBalance: null,
                    wins: BigInt(10),
                    winLossCount: BigInt(15),
                    totalTrades: BigInt(15),
                    rawNetPnl: 500,
                },
                // User 3: Standard USD account with small balance (< $50) => returnPct = null (must sort last)
                {
                    userId: "user-tiny",
                    name: "Tiny Balance",
                    image: null,
                    xp: 100,
                    level: 1,
                    updatedAt: new Date("2026-12-07T00:00:00Z"),
                    currency: "USD",
                    server: "Vantage-Live",
                    broker: "Vantage",
                    accountBalance: 30,
                    initialBalance: 20,
                    wins: BigInt(8),
                    winLossCount: BigInt(10),
                    totalTrades: BigInt(10),
                    rawNetPnl: 10,
                },
                // User 4: Multi-account trader: Broker A (4 trades), Broker B (10 trades) => primary broker = Broker B
                // Initial $5,000 + $5,000 = $10,000; PnL $500 + $500 = $1,000 => +10.0%
                {
                    userId: "user-multi",
                    name: "Multi Account",
                    image: null,
                    xp: 300,
                    level: 2,
                    updatedAt: new Date("2026-12-04T00:00:00Z"),
                    currency: "USD",
                    server: "XM-Live",
                    broker: "XM",
                    accountBalance: 5500,
                    initialBalance: 5000,
                    wins: BigInt(3),
                    winLossCount: BigInt(4),
                    totalTrades: BigInt(4),
                    rawNetPnl: 500,
                },
                {
                    userId: "user-multi",
                    name: "Multi Account",
                    image: null,
                    xp: 300,
                    level: 2,
                    updatedAt: new Date("2026-12-08T00:00:00Z"),
                    currency: "USD",
                    server: "Pepperstone-Live",
                    broker: "Pepperstone",
                    accountBalance: 5500,
                    initialBalance: 5000,
                    wins: BigInt(7),
                    winLossCount: BigInt(10),
                    totalTrades: BigInt(10),
                    rawNetPnl: 500,
                },
            ])
            .mockResolvedValueOnce([]); // getEnrichedStats

        mockProfileFindMany.mockResolvedValueOnce([
            {
                userId: "user-inferred",
                showRealName: true,
                showMoney: false,
                showPercentMetrics: true,
                username: "inf_trader",
                country: "Vietnam",
            },
            {
                userId: "user-cent",
                showRealName: true,
                showMoney: true,
                showPercentMetrics: true,
                username: "cent_pro",
                country: "SG",
            },
            {
                userId: "user-multi",
                showRealName: false,
                showMoney: false,
                showPercentMetrics: false,
                username: "stealth_fx",
                country: "de",
            },
            {
                userId: "user-tiny",
                showRealName: true,
                showMoney: true,
                showPercentMetrics: true,
                username: "tiny_acc",
                country: null,
            },
        ]);

        const res = await loadLeaderboardForUser(
            "trading",
            50,
            "return",
            "30D",
            null,
            "viewer-user-id"
        );

        expect(res.total).toBe(4);
        expect(res.data.map((d) => d.userId)).toEqual([
            "user-inferred",
            "user-cent",
            "user-multi",
            "user-tiny",
        ]);

        // #1: showMoney: false masks pnl to null, but preserves returnPct (+50.0%) and normalized country
        expect(res.data[0].returnPct).toBe(50);
        expect(res.data[0].pnl).toBeNull();
        expect(res.data[0].value).toBe(50);
        expect(res.data[0].label).toBe("%");
        expect(res.data[0].broker).toBe("IC Markets");
        expect(res.data[0].countryCode).toBe("VN");
        expect(res.data[0].countryName).toBe("Vietnam");

        // #2: Cent USC account normalized to +25.0% and $250 USD
        expect(res.data[1].returnPct).toBe(25);
        expect(res.data[1].pnl).toBe(250);
        expect(res.data[1].broker).toBe("Exness");
        expect(res.data[1].countryCode).toBe("SG");
        expect(res.data[1].countryName).toBe("Singapore");

        // #3: showPercentMetrics: false masks returnPct to null and label to Hidden, keeps primary broker with more trades
        expect(res.data[2].name).toBe("stealth_fx");
        expect(res.data[2].returnPct).toBeNull();
        expect(res.data[2].pnl).toBeNull();
        expect(res.data[2].label).toBe("Hidden");
        expect(res.data[2].broker).toBe("Pepperstone");
        expect(res.data[2].countryCode).toBe("DE");
        expect(res.data[2].countryName).toBe("Germany");

        // #4: Insufficient starting balance (< $50) has returnPct null and ranks last
        expect(res.data[3].returnPct).toBeNull();
        expect(res.data[3].broker).toBe("Vantage");
        expect(res.data[3].countryCode).toBeNull();
        expect(res.data[3].countryName).toBeNull();
    });

    it("supports ENDED preloadedCompetition in sprint mode and populates myRank.returnPct", async () => {
        mockQueryRaw
            .mockResolvedValueOnce([
                {
                    userId: "user-me",
                    name: "Past Winner",
                    image: null,
                    xp: 900,
                    level: 5,
                    updatedAt: new Date("2026-11-22T00:00:00Z"),
                    currency: "USD",
                    server: "Exness-Live",
                    broker: "Exness",
                    accountBalance: 2600,
                    initialBalance: 2000,
                    wins: BigInt(12),
                    winLossCount: BigInt(16),
                    totalTrades: BigInt(16),
                    rawNetPnl: 600,
                },
            ])
            .mockResolvedValueOnce([]); // getEnrichedStats

        const res = await loadLeaderboardForUser(
            "sprint",
            50,
            "return",
            "30D",
            {
                id: "comp-ended-nov",
                title: "November Sprint",
                description: null,
                status: "ENDED",
                startDate: new Date("2026-11-01T00:00:00Z"),
                endDate: new Date("2026-11-22T23:59:59Z"),
                minTrades: 10,
                scoringMetric: "return",
                eligibleBrokers: "ALL",
                prizePool: "$1,000",
            } as unknown as Parameters<typeof loadLeaderboardForUser>[4],
            "user-me"
        );

        expect(res.data).toHaveLength(1);
        expect(res.myRank).not.toBeNull();
        expect(res.myRank?.returnPct).toBe(30);
        expect(res.myRank?.value).toBe(30);
        expect(res.myRank?.pnl).toBe(600);
    });

    it("getLatestEndedCompetitionInternal queries ENDED competitions ordered by endDate desc and respects feature flag", async () => {
        mockSystemSettingFindUnique.mockResolvedValueOnce({
            key: "feature_competitions",
            value: { enabled: false },
        });
        const disabledResult = await getLatestEndedCompetitionInternal();
        expect(disabledResult).toBeNull();
        expect(mockCompetitionFindFirst).not.toHaveBeenCalled();

        const endedComp = {
            id: "comp-ended-1",
            title: "October Sprint",
            status: "ENDED",
            endDate: new Date("2026-10-31T23:59:59Z"),
            _count: { participants: 24 },
        };
        mockSystemSettingFindUnique.mockResolvedValueOnce({
            key: "feature_competitions",
            value: { enabled: true },
        });
        mockCompetitionFindFirst.mockResolvedValueOnce(endedComp);

        const result = await getLatestEndedCompetitionInternal();
        expect(result).toEqual(endedComp);
        expect(mockCompetitionUpdateMany).toHaveBeenCalledTimes(2);
        expect(mockCompetitionFindFirst).toHaveBeenCalledWith({
            where: { status: "ENDED" },
            include: { _count: { select: { participants: true } } },
            orderBy: { endDate: "desc" },
        });
    });

    it("uses preCutoffSnapshotBalance and historical prior PnL in 30D mode while blocking deposit/withdrawal distortion", async () => {
        mockQueryRaw
            .mockResolvedValueOnce([
                // Compounded trader: opened at $1,000, earned $4,000 before 30D window, preCutoffSnapshot = $5,000
                // Earned +$500 in 30D => true 30D Return % is +10.0% (not +50.0% on $1k!)
                {
                    userId: "user-snapshot",
                    accountId: "acc-1",
                    name: "Snapshot Trader",
                    image: null,
                    xp: 600,
                    level: 4,
                    updatedAt: new Date("2026-12-08T00:00:00Z"),
                    currency: "USD",
                    server: "Exness-Real",
                    broker: "Exness",
                    accountBalance: 5500,
                    initialBalance: 1000,
                    preCutoffSnapshotBalance: 5000,
                    inPeriodFirstSnapshotBalance: 5000,
                    endWindowSnapshotBalance: 5500,
                    wins: BigInt(9),
                    winLossCount: BigInt(12),
                    totalTrades: BigInt(12),
                    rawNetPnl: 500,
                    rawPriorPnl: 4000,
                    rawAfterEndPnl: 0,
                },
                // Mid-period withdrawal trader: started at $1,000, earned +$200, withdrew $900 => current balance = $300
                // Withdrawal guard keeps denominator at $1,000 => +20.0% (higher than +10.0%, instead of fake +200%)
                {
                    userId: "user-withdraw",
                    accountId: "acc-2",
                    name: "Withdraw Guard",
                    image: null,
                    xp: 400,
                    level: 3,
                    updatedAt: new Date("2026-12-07T00:00:00Z"),
                    currency: "USD",
                    server: "Vantage-Live",
                    broker: "Vantage",
                    accountBalance: 300,
                    initialBalance: 1000,
                    preCutoffSnapshotBalance: 1000,
                    inPeriodFirstSnapshotBalance: 1000,
                    endWindowSnapshotBalance: 300,
                    wins: BigInt(8),
                    winLossCount: BigInt(11),
                    totalTrades: BigInt(11),
                    rawNetPnl: 200,
                    rawPriorPnl: 0,
                    rawAfterEndPnl: 0,
                },
                // Mid-period deposit trader (no snapshots): started at $1,000, prior PnL $0,
                // deposited +$5,000 mid-period and made +$1,200 => currentBalance $7,200 => effective capital $6,000 => +20.0%
                {
                    userId: "user-deposit",
                    accountId: "acc-3",
                    name: "Deposit Guard",
                    image: null,
                    xp: 350,
                    level: 3,
                    updatedAt: new Date("2026-12-06T00:00:00Z"),
                    currency: "USD",
                    server: "ICMarkets-Live",
                    broker: "IC Markets",
                    accountBalance: 7200,
                    initialBalance: 1000,
                    preCutoffSnapshotBalance: null,
                    inPeriodFirstSnapshotBalance: null,
                    endWindowSnapshotBalance: null,
                    wins: BigInt(7),
                    winLossCount: BigInt(10),
                    totalTrades: BigInt(10),
                    rawNetPnl: 1200,
                    rawPriorPnl: 0,
                    rawAfterEndPnl: 0,
                },
            ])
            .mockResolvedValueOnce([]); // getEnrichedStats

        mockProfileFindMany.mockResolvedValueOnce([
            {
                userId: "user-withdraw",
                showRealName: true,
                showMoney: true,
                showPercentMetrics: true,
                username: "w_guard",
                country: "VN",
            },
            {
                userId: "user-deposit",
                showRealName: true,
                showMoney: true,
                showPercentMetrics: true,
                username: "d_guard",
                country: "SG",
            },
            {
                userId: "user-snapshot",
                showRealName: true,
                showMoney: true,
                showPercentMetrics: true,
                username: "snap_pro",
                country: "JP",
            },
        ]);

        const res = await loadLeaderboardForUser("trading", 50, "return", "30D", null, "viewer-id");

        expect(res.data.map((d) => ({ id: d.userId, ret: d.returnPct }))).toEqual([
            { id: "user-deposit", ret: 20 },
            { id: "user-withdraw", ret: 20 },
            { id: "user-snapshot", ret: 10 },
        ]);
    });

    it("excludes ADMIN accounts from streak leaderboard, total, rank, and rivals queries", async () => {
        const expectedAdminFilter = {
            NOT: {
                profile: {
                    is: {
                        role: "ADMIN",
                    },
                },
            },
        };

        mockUserFindMany.mockResolvedValueOnce([
            {
                id: "trader-1",
                name: "Trader One",
                image: null,
                streak: 12,
                xp: 500,
                level: 3,
            },
        ]);
        mockUserCount
            .mockResolvedValueOnce(1) // total
            .mockResolvedValueOnce(0) // myRank in getStreakLeaderboard
            .mockResolvedValueOnce(0); // myRank in getRivals
        mockUserFindUnique.mockResolvedValueOnce({
            streak: 12,
            xp: 500,
            profile: { role: "USER" },
        });

        const res = await loadLeaderboardForUser(
            "streak",
            50,
            "return",
            "30D",
            null,
            "trader-1"
        );

        expect(res.data).toHaveLength(1);
        expect(res.total).toBe(1);
        expect(res.myRank?.rank).toBe(1);

        expect(mockUserFindMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    showOnLeaderboard: true,
                    streak: { gt: 0 },
                    ...expectedAdminFilter,
                }),
            })
        );

        expect(mockUserCount).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({
                where: expect.objectContaining({
                    streak: { gt: 0 },
                    ...expectedAdminFilter,
                }),
            })
        );

        expect(mockUserCount).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                where: expect.objectContaining({
                    streak: { gt: 12 },
                    ...expectedAdminFilter,
                }),
            })
        );

        expect(mockUserCount).toHaveBeenNthCalledWith(
            3,
            expect.objectContaining({
                where: expect.objectContaining({
                    streak: { gt: 12 },
                    ...expectedAdminFilter,
                }),
            })
        );

        expect(mockUserFindFirst).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({
                where: expect.objectContaining({
                    streak: { gt: 12 },
                    showOnLeaderboard: true,
                    id: { not: "trader-1" },
                    ...expectedAdminFilter,
                }),
            })
        );

        expect(mockUserFindFirst).toHaveBeenNthCalledWith(
            2,
            expect.objectContaining({
                where: expect.objectContaining({
                    streak: { lt: 12 },
                    showOnLeaderboard: true,
                    id: { not: "trader-1" },
                    ...expectedAdminFilter,
                }),
            })
        );
    });

    it("returns null myRank and rivals without querying rank/rivals when streak viewer is ADMIN", async () => {
        mockUserFindMany.mockResolvedValueOnce([]);
        mockUserCount.mockResolvedValueOnce(0);
        mockUserFindUnique.mockResolvedValueOnce({
            streak: 30,
            xp: 9000,
            profile: { role: "ADMIN" },
        });

        const res = await loadLeaderboardForUser(
            "streak",
            50,
            "return",
            "30D",
            null,
            "admin-user-id"
        );

        expect(res.data).toEqual([]);
        expect(res.myRank).toBeNull();
        expect(res.rivals).toBeNull();
        expect(mockUserCount).toHaveBeenCalledTimes(1);
        expect(mockUserFindFirst).not.toHaveBeenCalled();
    });
});
