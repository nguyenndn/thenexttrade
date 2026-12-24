import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import {
    getSystemCapitalOverview,
    summarizeSystemCapital,
} from "./capital.server";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        tradingAccount: {
            findMany: vi.fn(),
        },
    },
}));

const HOUR = 60 * 60 * 1000;

function account(overrides: {
    userId: string;
    broker: string;
    accountNumber: string;
    balance: number;
    equity?: number;
    currency?: string;
    accountType?: string;
    server?: string;
    status?: string;
    lastHeartbeat?: Date | null;
    lastSync?: Date | null;
}) {
    return {
        userId: overrides.userId,
        broker: overrides.broker,
        accountNumber: overrides.accountNumber,
        balance: overrides.balance,
        equity: overrides.equity ?? overrides.balance,
        currency: overrides.currency ?? "USD",
        leverage: null,
        accountType: overrides.accountType ?? "REAL",
        server: overrides.server ?? "Exness-Real",
        status: overrides.status ?? "CONNECTED",
        lastHeartbeat: overrides.lastHeartbeat ?? null,
        lastSync: overrides.lastSync ?? null,
    };
}

describe("summarizeSystemCapital", () => {
    it("sums all live accounts across users (any IB attribution), dedupes, splits USD/CENT, and excludes demo accounts", () => {
        const now = new Date();
        const fresh = new Date(now.getTime() - 2 * HOUR);
        const stale = new Date(now.getTime() - 72 * HOUR);

        const result = summarizeSystemCapital(
            [
                account({
                    userId: "u1",
                    broker: "Exness",
                    accountNumber: "1001",
                    balance: 1500,
                    equity: 1600,
                    lastHeartbeat: fresh,
                    lastSync: fresh,
                }),
                // Duplicate row must not double-count capital or account counts.
                account({
                    userId: "u1",
                    broker: "Exness",
                    accountNumber: "1001",
                    balance: 1500,
                    equity: 1600,
                    lastHeartbeat: fresh,
                    lastSync: fresh,
                }),
                account({
                    userId: "u2",
                    broker: "Exness",
                    accountNumber: "2002",
                    balance: 50000,
                    equity: 55000,
                    currency: "USC",
                    server: "Exness-MT5RealCent",
                    lastHeartbeat: fresh,
                    lastSync: fresh,
                }),
                account({
                    userId: "u3",
                    broker: "Vantage",
                    accountNumber: "3003",
                    balance: 700,
                    equity: 650,
                    lastHeartbeat: stale,
                    lastSync: stale,
                }),
                account({
                    userId: "u4",
                    broker: "Exness",
                    accountNumber: "4004",
                    balance: 99999,
                    accountType: "DEMO",
                    server: "Exness-MT5Demo",
                    lastHeartbeat: fresh,
                    lastSync: fresh,
                }),
            ],
            now.getTime()
        );

        expect(result.reportedCapitalUSD).toBe(2700);
        expect(result.freshCapitalUSD).toBe(2000);
        expect(result.reportedEquityUSD).toBe(2800);
        expect(result.standardCapitalUSD).toBe(2200);
        expect(result.standardEquityUSD).toBe(2250);
        expect(result.standardAccountsCount).toBe(2);
        expect(result.centCapitalUSD).toBe(500);
        expect(result.centEquityUSD).toBe(550);
        expect(result.centAccountsCount).toBe(1);
        expect(result.centByCurrency).toEqual({ USC: 50000 });
        expect(result.currencyBreakdown).toEqual({ USD: 2200, USC: 50000 });
        expect(result.accountCounts).toEqual({
            allAccounts: 4,
            liveAccounts: 3,
            demoAccounts: 1,
            connectedLiveAccounts24h: 2,
        });
    });
});

describe("getSystemCapitalOverview", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("queries all non-pending/rejected/suspended trading accounts and summarizes them", async () => {
        const now = new Date();
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            account({
                userId: "u1",
                broker: "Exness",
                accountNumber: "1001",
                balance: 1200,
                lastHeartbeat: now,
                lastSync: now,
            }),
        ] as unknown as Awaited<ReturnType<typeof prisma.tradingAccount.findMany>>);

        const result = await getSystemCapitalOverview();

        const call = vi.mocked(prisma.tradingAccount.findMany).mock.calls[0][0];
        expect(call?.where).toEqual({
            status: { notIn: ["PENDING", "REJECTED", "SUSPENDED"] },
        });
        expect(result.reportedCapitalUSD).toBe(1200);
        expect(result.reportedEquityUSD).toBe(1200);
        expect(result.accountCounts.liveAccounts).toBe(1);
    });
});
