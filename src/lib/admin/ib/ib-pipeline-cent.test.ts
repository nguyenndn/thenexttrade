import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPipelineQueueV2 } from "./pipeline.server-v2";
import { prisma } from "@/lib/prisma";
import { resolveProductSummariesForUsers } from "./product-usage.server";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        vipRequest: {
            findMany: vi.fn(),
        },
    },
}));

vi.mock("./product-usage.server", () => ({
    resolveProductSummariesForUsers: vi.fn(),
}));

interface MockVipRequestRow {
    id: string;
    userId: string;
    fullName: string | null;
    email: string;
    country: string | null;
    telegramId: string;
    broker: string;
    accountNumber: string;
    balance: string;
    tradingAccountId: string | null;
    status: string;
    adminNote: string | null;
    screenshotUrl: string | null;
    registrationType: string;
    createdAt: Date;
    user: {
        id: string;
        name: string | null;
        email: string;
        profile: { country: string | null } | null;
        proEntitlements: Array<{ status: string; expiresAt: Date | null }>;
    } | null;
    tradingAccount: {
        id: string;
        balance: number;
        equity: number;
        currency: string | null;
        server: string | null;
        accountType: string | null;
        status: string;
        lastHeartbeat: Date | null;
        lastSync: Date | null;
        syncSource: string;
        totalTrades: number;
    } | null;
}

function makeVipRequest(
    overrides: Partial<MockVipRequestRow> = {}
): MockVipRequestRow {
    const now = new Date("2026-12-01T00:00:00.000Z");
    return {
        id: "req-1",
        userId: "user-1",
        fullName: "Cent Trader",
        email: "trader@example.com",
        country: "VN",
        telegramId: "@centtrader",
        broker: "Exness",
        accountNumber: "12345678",
        balance: "1000",
        tradingAccountId: "acc-1",
        status: "PENDING",
        adminNote: null,
        screenshotUrl: null,
        registrationType: "NEW_ACCOUNT",
        createdAt: now,
        user: {
            id: "user-1",
            name: "Cent Trader",
            email: "trader@example.com",
            profile: { country: "VN" },
            proEntitlements: [],
        },
        tradingAccount: {
            id: "acc-1",
            balance: 101677,
            equity: 101677,
            currency: "USC",
            server: "Exness-MT5Real",
            accountType: "REAL",
            status: "CONNECTED",
            lastHeartbeat: now,
            lastSync: now,
            syncSource: "EA_SYNC",
            totalTrades: 5,
        },
        ...overrides,
    };
}

describe("getPipelineQueueV2 — Cent currency normalization & capitalBand filtering", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(resolveProductSummariesForUsers).mockResolvedValue(new Map());
    });

    it("selects server and accountType on tradingAccount", async () => {
        vi.mocked(prisma.vipRequest.findMany).mockResolvedValue([]);

        await getPipelineQueueV2();

        const findManyArgs = vi.mocked(prisma.vipRequest.findMany).mock.calls[0]?.[0];
        const tradingAccountInclude = findManyArgs?.include?.tradingAccount;
        const selectedFields =
            tradingAccountInclude && typeof tradingAccountInclude === "object"
                ? tradingAccountInclude.select
                : undefined;
        expect(selectedFields).toMatchObject({
            server: true,
            accountType: true,
            currency: true,
            balance: true,
        });
    });

    it("matches a 101,677 USC linked account to capitalBand 1K_10K ($1,016.77 USD) and NOT 50K_PLUS", async () => {
        const uscRequest = makeVipRequest({
            id: "req-usc",
            tradingAccount: {
                id: "acc-usc",
                balance: 101677,
                equity: 101677,
                currency: "USC",
                server: "Exness-MT5Real",
                accountType: "REAL",
                status: "CONNECTED",
                lastHeartbeat: new Date(),
                lastSync: new Date(),
                syncSource: "EA_SYNC",
                totalTrades: 12,
            },
        });

        vi.mocked(prisma.vipRequest.findMany).mockResolvedValue(
            [uscRequest] as unknown as Awaited<ReturnType<typeof prisma.vipRequest.findMany>>
        );

        const match1k10k = await getPipelineQueueV2({ capitalBand: "1K_10K" });
        expect(match1k10k.total).toBe(1);
        expect(match1k10k.items[0]?.requestId).toBe("req-usc");
        expect(match1k10k.items[0]?.liveCurrency).toBe("USC");
        expect(match1k10k.items[0]?.liveBalance).toBe(101677);

        const match50kPlus = await getPipelineQueueV2({ capitalBand: "50K_PLUS" });
        expect(match50kPlus.total).toBe(0);
        expect(match50kPlus.items).toHaveLength(0);
    });

    it("normalizes Cent server (Exness-MT5RealCent) reporting raw currency USD and balance 200,000 to USC ($2,000) in 1K_10K, NOT 50K_PLUS", async () => {
        const centServerRequest = makeVipRequest({
            id: "req-cent-server",
            tradingAccount: {
                id: "acc-cent-server",
                balance: 200000,
                equity: 200500,
                currency: "USD",
                server: "Exness-MT5RealCent",
                accountType: "REAL",
                status: "CONNECTED",
                lastHeartbeat: new Date(),
                lastSync: new Date(),
                syncSource: "CLOUD_WORKER",
                totalTrades: 20,
            },
        });

        vi.mocked(prisma.vipRequest.findMany).mockResolvedValue(
            [centServerRequest] as unknown as Awaited<ReturnType<typeof prisma.vipRequest.findMany>>
        );

        const match1k10k = await getPipelineQueueV2({ capitalBand: "1K_10K" });
        expect(match1k10k.total).toBe(1);
        expect(match1k10k.items[0]?.requestId).toBe("req-cent-server");
        expect(match1k10k.items[0]?.liveCurrency).toBe("USC");

        const match50kPlus = await getPipelineQueueV2({ capitalBand: "50K_PLUS" });
        expect(match50kPlus.total).toBe(0);
    });

    it("converts EUC (100,000 EUC = $1,080 USD) into 1K_10K and prevents UNKNOWN currency from entering 50K_PLUS", async () => {
        const eucRequest = makeVipRequest({
            id: "req-euc",
            userId: "user-euc",
            tradingAccount: {
                id: "acc-euc",
                balance: 100000,
                equity: 100000,
                currency: "EURC",
                server: "RoboForex-Pro",
                accountType: "REAL",
                status: "CONNECTED",
                lastHeartbeat: new Date(),
                lastSync: new Date(),
                syncSource: "EA_SYNC",
                totalTrades: 3,
            },
        });

        const unknownCurrencyRequest = makeVipRequest({
            id: "req-unknown",
            userId: "user-unknown",
            tradingAccount: {
                id: "acc-unknown",
                balance: 200000,
                equity: 200000,
                currency: "UNKNOWN",
                server: "SomeBroker-Live",
                accountType: "REAL",
                status: "CONNECTED",
                lastHeartbeat: new Date(),
                lastSync: new Date(),
                syncSource: "EA_SYNC",
                totalTrades: 1,
            },
        });

        const usdWhaleRequest = makeVipRequest({
            id: "req-usd-whale",
            userId: "user-whale",
            tradingAccount: {
                id: "acc-whale",
                balance: 60000,
                equity: 60000,
                currency: "USD",
                server: "ICMarkets-Live",
                accountType: "REAL",
                status: "CONNECTED",
                lastHeartbeat: new Date(),
                lastSync: new Date(),
                syncSource: "EA_SYNC",
                totalTrades: 15,
            },
        });

        vi.mocked(prisma.vipRequest.findMany).mockResolvedValue(
            [eucRequest, unknownCurrencyRequest, usdWhaleRequest] as unknown as Awaited<
                ReturnType<typeof prisma.vipRequest.findMany>
            >
        );

        const match1k10k = await getPipelineQueueV2({ capitalBand: "1K_10K" });
        expect(match1k10k.items.map((item) => item.requestId)).toEqual(["req-euc"]);
        expect(match1k10k.items[0]?.liveCurrency).toBe("EUC");

        const match50kPlus = await getPipelineQueueV2({ capitalBand: "50K_PLUS" });
        expect(match50kPlus.items.map((item) => item.requestId)).toEqual(["req-usd-whale"]);
    });
});
