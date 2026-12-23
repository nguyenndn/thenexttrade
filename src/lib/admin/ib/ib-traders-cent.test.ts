import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPaginatedTraderMonitorV2 } from "./ib-monitor.server-v2";
import { parseTraderFilters } from "./ib-monitor.server";
import { prisma } from "@/lib/prisma";
import { resolveProductSummariesForUsers } from "./product-usage.server";
import {
    formatAccountBalance,
    formatCapitalByCurrency,
} from "@/components/admin/ib/traders/formatters";
import type { ProductUsageSummary } from "./ib-monitor.types";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        user: {
            findMany: vi.fn(),
        },
        eABroker: {
            findMany: vi.fn(),
        },
        journalEntry: {
            groupBy: vi.fn(),
            findMany: vi.fn(),
        },
    },
}));

vi.mock("./product-usage.server", () => ({
    resolveProductSummariesForUsers: vi.fn(),
}));

interface MockAccountInput {
    id: string;
    broker?: string;
    server?: string | null;
    accountNumber?: string;
    balance: number;
    equity: number;
    currency: string | null;
    accountType?: string | null;
    status?: string;
    lastHeartbeat?: Date | null;
    lastSync?: Date | null;
    totalTrades?: number;
    fundingVerifiedAt?: Date | null;
    fundingGraceUntil?: Date | null;
}

function makeUser(params: {
    id: string;
    name: string;
    createdAt?: Date;
    accounts: MockAccountInput[];
}) {
    const now = new Date();
    return {
        id: params.id,
        name: params.name,
        email: `${params.id}@example.com`,
        createdAt: params.createdAt ?? new Date("2026-10-01T00:00:00.000Z"),
        settings: null,
        profile: { country: "VN" },
        tradingAccounts: params.accounts.map((acc) => ({
            id: acc.id,
            broker: acc.broker ?? "Exness",
            server: acc.server ?? "Exness-MT5RealCent",
            accountNumber: acc.accountNumber ?? acc.id,
            balance: acc.balance,
            equity: acc.equity,
            currency: acc.currency,
            platform: "MetaTrader 5",
            status: acc.status ?? "CONNECTED",
            syncSource: "EA_SYNC",
            eaVersion: "1.0.0",
            lastSync: acc.lastSync ?? now,
            lastHeartbeat: acc.lastHeartbeat ?? now,
            totalTrades: acc.totalTrades ?? 1,
            accountType: acc.accountType ?? "REAL",
            fundingVerifiedAt: acc.fundingVerifiedAt ?? now,
            fundingGraceUntil: acc.fundingGraceUntil ?? null,
            credential: null,
        })),
        proEntitlements: [
            {
                id: `ent-${params.id}`,
                status: "ACTIVE",
                expiresAt: null,
                startsAt: new Date("2026-10-01T00:00:00.000Z"),
            },
        ],
    };
}

describe("IB Traders Monitor — Cent vs USD Math & Formatting", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.eABroker.findMany).mockResolvedValue([
            { name: "Exness", slug: "exness" },
        ] as unknown as Awaited<ReturnType<typeof prisma.eABroker.findMany>>);
        vi.mocked(resolveProductSummariesForUsers).mockResolvedValue(
            new Map<string, ProductUsageSummary[]>()
        );
    });

    it("does not double-divide synced JournalEntry.lotSize on Cent accounts", async () => {
        const recentExit = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
        const traderPartialLots = makeUser({
            id: "cent-15",
            name: "Cent Trader 1.5",
            accounts: [
                {
                    id: "acc-cent-15",
                    balance: 101677,
                    equity: 101677,
                    currency: "USC",
                    server: "Exness-MT5RealCent",
                },
            ],
        });
        const traderActiveLots = makeUser({
            id: "cent-25",
            name: "Cent Trader 2.5",
            accounts: [
                {
                    id: "acc-cent-25",
                    balance: 101677,
                    equity: 101677,
                    currency: "USC",
                    server: "Exness-MT5RealCent",
                },
            ],
        });

        vi.mocked(prisma.user.findMany).mockResolvedValue([
            traderPartialLots,
            traderActiveLots,
        ] as unknown as Awaited<ReturnType<typeof prisma.user.findMany>>);

        vi.mocked(prisma.journalEntry.groupBy).mockResolvedValue([
            {
                userId: "cent-15",
                _count: { id: 1 },
                _sum: { lotSize: 1.5 },
                _max: { exitDate: recentExit },
            },
            {
                userId: "cent-25",
                _count: { id: 2 },
                _sum: { lotSize: 2.5 },
                _max: { exitDate: recentExit },
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.groupBy>>);

        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            {
                accountId: "acc-cent-15",
                exitDate: recentExit,
                lotSize: 1.5,
                pnl: 1500,
                commission: -100,
                swap: 0,
            },
            {
                accountId: "acc-cent-25",
                exitDate: recentExit,
                lotSize: 1.5,
                pnl: 2000,
                commission: 0,
                swap: 0,
            },
            {
                accountId: "acc-cent-25",
                exitDate: recentExit,
                lotSize: 1.0,
                pnl: 500,
                commission: 0,
                swap: 0,
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.findMany>>);

        const result = await getPaginatedTraderMonitorV2({});
        const row15 = result.rows.find((row) => row.userId === "cent-15");
        const row25 = result.rows.find((row) => row.userId === "cent-25");

        expect(row15).toBeDefined();
        expect(row15?.totalLotVolume30d).toBe(1.5);
        expect(row15?.policyReason).toContain("1.50 verified lots");
        expect(row15?.policyReason).not.toContain("0.02 verified lots");

        expect(row25).toBeDefined();
        expect(row25?.totalLotVolume30d).toBe(2.5);
        expect(row25?.policyState).toBe("ACTIVE");
        expect(row25?.policyReason).toBeNull();
    });

    it("filters by USD-equivalent capitalBand and sorts CAPITAL_DESC across USC and USD", async () => {
        const users = [
            makeUser({
                id: "u-500-usd",
                name: "USD 500",
                createdAt: new Date("2026-10-03T00:00:00.000Z"),
                accounts: [
                    {
                        id: "acc-500-usd",
                        balance: 500,
                        equity: 500,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                ],
            }),
            makeUser({
                id: "u-200k-usc",
                name: "USC 200k ($2000)",
                createdAt: new Date("2026-10-02T00:00:00.000Z"),
                accounts: [
                    {
                        id: "acc-200k-usc",
                        balance: 200000,
                        equity: 210000,
                        currency: "USC",
                        server: "Exness-MT5RealCent",
                    },
                ],
            }),
            makeUser({
                id: "u-5k-usd",
                name: "USD 5000",
                createdAt: new Date("2026-10-01T00:00:00.000Z"),
                accounts: [
                    {
                        id: "acc-5k-usd",
                        balance: 5000,
                        equity: 5000,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                ],
            }),
            makeUser({
                id: "u-150k-usc",
                name: "USC 150k ($1500)",
                createdAt: new Date("2026-10-04T00:00:00.000Z"),
                accounts: [
                    {
                        id: "acc-150k-usc",
                        balance: 150000,
                        equity: 150000,
                        currency: "USC",
                        server: "Exness-MT5RealCent",
                    },
                ],
            }),
        ];

        vi.mocked(prisma.user.findMany).mockResolvedValue(
            users as unknown as Awaited<ReturnType<typeof prisma.user.findMany>>
        );
        vi.mocked(prisma.journalEntry.groupBy).mockResolvedValue([]);
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([]);

        const bandResult = await getPaginatedTraderMonitorV2({
            capitalBand: "1K_10K",
            sort: "CAPITAL_DESC",
        });

        expect(bandResult.rows.map((row) => row.userId)).toEqual([
            "u-5k-usd",
            "u-200k-usc",
            "u-150k-usc",
        ]);
        expect(bandResult.rows.some((row) => row.userId === "u-500-usd")).toBe(
            false
        );

        const sortedAll = await getPaginatedTraderMonitorV2({
            sort: "CAPITAL_DESC",
        });

        expect(sortedAll.rows.map((row) => row.userId)).toEqual([
            "u-5k-usd",
            "u-200k-usc",
            "u-150k-usc",
            "u-500-usd",
        ]);
    });

    it("computes netProfit30dUsd by converting USC trades (/100) and USD trades (x1) while skipping unknown currencies", async () => {
        const recentExit = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const mixedTrader = makeUser({
            id: "u-mixed",
            name: "Mixed Trader",
            accounts: [
                {
                    id: "acc-usc",
                    balance: 101677,
                    equity: 101677,
                    currency: "USD",
                    server: "Exness-MT5RealCent",
                },
                {
                    id: "acc-usd",
                    balance: 500,
                    equity: 500,
                    currency: "USD",
                    server: "Exness-MT5Real",
                },
                {
                    id: "acc-unknown",
                    balance: 999,
                    equity: 999,
                    currency: null,
                    server: "SomeBroker-Live",
                },
            ],
        });

        vi.mocked(prisma.user.findMany).mockResolvedValue([
            mixedTrader,
        ] as unknown as Awaited<ReturnType<typeof prisma.user.findMany>>);
        vi.mocked(prisma.journalEntry.groupBy).mockResolvedValue([
            {
                userId: "u-mixed",
                _count: { id: 3 },
                _sum: { lotSize: 3.0 },
                _max: { exitDate: recentExit },
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.groupBy>>);
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            {
                accountId: "acc-usc",
                exitDate: recentExit,
                lotSize: 1.0,
                pnl: 1500,
                commission: -200,
                swap: -50,
            },
            {
                accountId: "acc-usd",
                exitDate: recentExit,
                lotSize: 1.0,
                pnl: 100,
                commission: -5,
                swap: -2,
            },
            {
                accountId: "acc-unknown",
                exitDate: recentExit,
                lotSize: 1.0,
                pnl: 5000,
                commission: 0,
                swap: 0,
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.findMany>>);

        const result = await getPaginatedTraderMonitorV2({});
        const row = result.rows[0];

        expect(row.netProfit30dUsd).toBe(105.5);
        expect(row.accounts.find((acc) => acc.id === "acc-usc")?.currency).toBe(
            "USC"
        );
        expect(
            row.accounts.find((acc) => acc.id === "acc-unknown")?.currency
        ).toBe("UNKNOWN");
    });

    it("formats Cent account balances and aggregated capital with USD equivalents", () => {
        expect(formatAccountBalance(101677, "USC")).toBe(
            "101,677 USC (~$1,016.77)"
        );
        expect(
            formatAccountBalance(101677, "USD", "Exness-MT5RealCent")
        ).toBe("101,677 USC (~$1,016.77)");
        expect(formatAccountBalance(1500, "USD", "Exness-MT5Real")).toBe(
            "$1,500.00"
        );
        expect(formatAccountBalance(1500, "UNKNOWN", "Exness-MT5Real")).toBe(
            "1,500"
        );

        expect(formatCapitalByCurrency({ USC: 101677 })).toBe(
            "101,677 USC (~$1,016.77)"
        );
        expect(formatCapitalByCurrency({ USD: 500, USC: 101677 })).toBe(
            "$500.00 (+101,677 USC (~$1,016.77))"
        );
    });

    it("applies Activity Policy only to PRO users and honors 30-day onboarding grace", async () => {
        const now = Date.now();
        const fiveDaysAgo = new Date(now - 5 * 24 * 60 * 60 * 1000);
        const fortyFiveDaysAgo = new Date(now - 45 * 24 * 60 * 60 * 1000);

        const freeTrader = {
            ...makeUser({
                id: "u-free",
                name: "Free Trader",
                accounts: [
                    {
                        id: "acc-free",
                        broker: "ICMarkets",
                        balance: 500,
                        equity: 500,
                        currency: "USD",
                        server: "ICMarkets-Live",
                    },
                ],
            }),
            proEntitlements: [],
        };

        const newlyApprovedVip = {
            ...makeUser({
                id: "u-new-vip",
                name: "New VIP",
                accounts: [
                    {
                        id: "acc-new-vip",
                        broker: "Exness",
                        balance: 1000,
                        equity: 1000,
                        currency: "USD",
                        server: "Exness-MT5Real",
                        totalTrades: 0,
                    },
                ],
            }),
            proEntitlements: [
                {
                    id: "ent-new-vip",
                    status: "ACTIVE",
                    expiresAt: null,
                    startsAt: fiveDaysAgo,
                    createdAt: fiveDaysAgo,
                },
            ],
        };

        const olderVipLowLots = {
            ...makeUser({
                id: "u-old-vip",
                name: "Old VIP Low Lots",
                accounts: [
                    {
                        id: "acc-old-vip",
                        broker: "Exness",
                        balance: 1000,
                        equity: 1000,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                ],
            }),
            proEntitlements: [
                {
                    id: "ent-old-vip",
                    status: "ACTIVE",
                    expiresAt: null,
                    startsAt: fortyFiveDaysAgo,
                    createdAt: fortyFiveDaysAgo,
                },
            ],
        };

        vi.mocked(prisma.user.findMany).mockResolvedValue([
            freeTrader,
            newlyApprovedVip,
            olderVipLowLots,
        ] as unknown as Awaited<ReturnType<typeof prisma.user.findMany>>);
        vi.mocked(prisma.journalEntry.groupBy).mockResolvedValue([
            {
                userId: "u-old-vip",
                _count: { id: 1 },
                _sum: { lotSize: 0.5 },
                _max: { exitDate: fiveDaysAgo },
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.groupBy>>);
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            {
                accountId: "acc-old-vip",
                exitDate: fiveDaysAgo,
                lotSize: 0.5,
                pnl: 25,
                commission: -2,
                swap: 0,
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.findMany>>);

        const result = await getPaginatedTraderMonitorV2({});
        const freeRow = result.rows.find((row) => row.userId === "u-free");
        const newVipRow = result.rows.find((row) => row.userId === "u-new-vip");
        const oldVipRow = result.rows.find((row) => row.userId === "u-old-vip");

        expect(freeRow?.vipStatus).toBe("NONE");
        expect(freeRow?.policyState).toBe("ACTIVE");
        expect(freeRow?.policyReason).toBeNull();

        expect(newVipRow?.vipStatus).toBe("ACTIVE");
        expect(newVipRow?.policyState).toBe("ACTIVE");
        expect(newVipRow?.policyReason).toBeNull();

        expect(oldVipRow?.vipStatus).toBe("ACTIVE");
        expect(oldVipRow?.policyState).toBe("PAUSED");
        expect(oldVipRow?.policyReason).toContain("0.50 verified lots");
    });
});

describe("parseTraderFilters — sort whitelist", () => {
    it("accepts every supported sort option and falls back to NEWEST", () => {
        expect(parseTraderFilters({ sort: "TRADES_ASC" }).sort).toBe("TRADES_ASC");
        expect(parseTraderFilters({ sort: "CAPITAL_ASC" }).sort).toBe("CAPITAL_ASC");
        expect(parseTraderFilters({ sort: "ACCOUNTS_ASC" }).sort).toBe("ACCOUNTS_ASC");
        expect(parseTraderFilters({ sort: "LOTS_DESC" }).sort).toBe("LOTS_DESC");
        expect(parseTraderFilters({ sort: "NET_PROFIT_ASC" }).sort).toBe("NET_PROFIT_ASC");
        expect(parseTraderFilters({ sort: "NOT_A_SORT" }).sort).toBe("NEWEST");
        expect(parseTraderFilters({}).sort).toBe("NEWEST");
    });
});

describe("IB Traders Monitor — Accounts & Capital and 30d Activity sorting", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.eABroker.findMany).mockResolvedValue([
            { name: "Exness", slug: "exness" },
        ] as unknown as Awaited<ReturnType<typeof prisma.eABroker.findMany>>);
        vi.mocked(resolveProductSummariesForUsers).mockResolvedValue(
            new Map<string, ProductUsageSummary[]>()
        );
    });

    function mockSortableTraders() {
        const recentExit = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const users = [
            makeUser({
                id: "u-a",
                name: "Trader A",
                createdAt: new Date("2026-10-01T00:00:00.000Z"),
                accounts: [
                    {
                        id: "acc-a1",
                        balance: 100,
                        equity: 100,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                ],
            }),
            makeUser({
                id: "u-b",
                name: "Trader B",
                createdAt: new Date("2026-10-02T00:00:00.000Z"),
                accounts: [
                    {
                        id: "acc-b1",
                        balance: 500,
                        equity: 500,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                    {
                        id: "acc-b2",
                        balance: 500,
                        equity: 500,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                    {
                        id: "acc-b3",
                        balance: 500,
                        equity: 500,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                ],
            }),
            makeUser({
                id: "u-c",
                name: "Trader C",
                createdAt: new Date("2026-10-03T00:00:00.000Z"),
                accounts: [
                    {
                        id: "acc-c1",
                        balance: 300,
                        equity: 300,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                    {
                        id: "acc-c2",
                        balance: 300,
                        equity: 300,
                        currency: "USD",
                        server: "Exness-MT5Real",
                    },
                ],
            }),
        ];

        vi.mocked(prisma.user.findMany).mockResolvedValue(
            users as unknown as Awaited<ReturnType<typeof prisma.user.findMany>>
        );
        vi.mocked(prisma.journalEntry.groupBy).mockResolvedValue([
            {
                userId: "u-a",
                _count: { id: 1 },
                _sum: { lotSize: 0.5 },
                _max: { exitDate: recentExit },
            },
            {
                userId: "u-b",
                _count: { id: 5 },
                _sum: { lotSize: 4.0 },
                _max: { exitDate: recentExit },
            },
            {
                userId: "u-c",
                _count: { id: 3 },
                _sum: { lotSize: 1.0 },
                _max: { exitDate: recentExit },
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.groupBy>>);
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            {
                accountId: "acc-a1",
                exitDate: recentExit,
                lotSize: 0.5,
                pnl: 12,
                commission: -2,
                swap: 0,
            },
            {
                accountId: "acc-b1",
                exitDate: recentExit,
                lotSize: 4.0,
                pnl: -20,
                commission: 0,
                swap: 0,
            },
            {
                accountId: "acc-c1",
                exitDate: recentExit,
                lotSize: 1.0,
                pnl: 50,
                commission: 0,
                swap: 0,
            },
        ] as unknown as Awaited<ReturnType<typeof prisma.journalEntry.findMany>>);
    }

    it("sorts Accounts & Capital by Capital (USD) in both directions", async () => {
        mockSortableTraders();

        const desc = await getPaginatedTraderMonitorV2({ sort: "CAPITAL_DESC" });
        expect(desc.rows.map((row) => row.userId)).toEqual(["u-b", "u-c", "u-a"]);

        const asc = await getPaginatedTraderMonitorV2({ sort: "CAPITAL_ASC" });
        expect(asc.rows.map((row) => row.userId)).toEqual(["u-a", "u-c", "u-b"]);
    });

    it("sorts Accounts & Capital by Accounts count in both directions", async () => {
        mockSortableTraders();

        const desc = await getPaginatedTraderMonitorV2({ sort: "ACCOUNTS_DESC" });
        expect(desc.rows.map((row) => row.userId)).toEqual(["u-b", "u-c", "u-a"]);

        const asc = await getPaginatedTraderMonitorV2({ sort: "ACCOUNTS_ASC" });
        expect(asc.rows.map((row) => row.userId)).toEqual(["u-a", "u-c", "u-b"]);
    });

    it("sorts 30d Activity by Trades in both directions", async () => {
        mockSortableTraders();

        const desc = await getPaginatedTraderMonitorV2({ sort: "TRADES_DESC" });
        expect(desc.rows.map((row) => row.userId)).toEqual(["u-b", "u-c", "u-a"]);

        const asc = await getPaginatedTraderMonitorV2({ sort: "TRADES_ASC" });
        expect(asc.rows.map((row) => row.userId)).toEqual(["u-a", "u-c", "u-b"]);
    });

    it("sorts 30d Activity by Lots in both directions", async () => {
        mockSortableTraders();

        const desc = await getPaginatedTraderMonitorV2({ sort: "LOTS_DESC" });
        expect(desc.rows.map((row) => row.userId)).toEqual(["u-b", "u-c", "u-a"]);

        const asc = await getPaginatedTraderMonitorV2({ sort: "LOTS_ASC" });
        expect(asc.rows.map((row) => row.userId)).toEqual(["u-a", "u-c", "u-b"]);
    });

    it("sorts 30d Activity by Net P&L in both directions", async () => {
        mockSortableTraders();

        const desc = await getPaginatedTraderMonitorV2({ sort: "NET_PROFIT_DESC" });
        expect(desc.rows.map((row) => row.userId)).toEqual(["u-c", "u-a", "u-b"]);

        const asc = await getPaginatedTraderMonitorV2({ sort: "NET_PROFIT_ASC" });
        expect(asc.rows.map((row) => row.userId)).toEqual(["u-b", "u-a", "u-c"]);
    });
});
