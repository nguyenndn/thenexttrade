import { describe, it, expect, vi, beforeEach } from "vitest";

const {
    mockVerifyAdminSession,
    mockUserFindMany,
    mockJournalFindMany,
    mockTraderSignalFindMany,
    mockGetBatchProductAdoption,
    mockGetBatchLastActivity,
} = vi.hoisted(() => ({
    mockVerifyAdminSession: vi.fn(),
    mockUserFindMany: vi.fn(),
    mockJournalFindMany: vi.fn(),
    mockTraderSignalFindMany: vi.fn(),
    mockGetBatchProductAdoption: vi.fn(),
    mockGetBatchLastActivity: vi.fn(),
}));

vi.mock("@/lib/auth-cache", () => ({
    verifyAdminSession: mockVerifyAdminSession,
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        user: {
            findMany: mockUserFindMany,
        },
        journalEntry: {
            findMany: mockJournalFindMany,
        },
        traderSignal: {
            findMany: mockTraderSignalFindMany,
        },
    },
}));

vi.mock("@/lib/admin/behavior/activity.server", () => ({
    getBatchProductAdoption: mockGetBatchProductAdoption,
    getBatchLastActivity: mockGetBatchLastActivity,
}));

import { getBehaviorSegments } from "@/app/admin/users/behavior/actions";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): Date {
    return new Date(Date.now() - days * DAY_MS);
}

describe("getBehaviorSegments", () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockVerifyAdminSession.mockResolvedValue({
            ok: true,
            userId: "admin-1",
        });

        const users = [
            {
                id: "u-critical",
                name: "Critical Trader",
                email: "critical@example.com",
                image: null,
                createdAt: daysAgo(45),
                tradingAccounts: [
                    {
                        id: "acc-1",
                        accountType: "REAL",
                        server: "VTMarkets-Live",
                        status: "CONNECTED",
                        broker: "VTMarkets",
                    },
                ],
                _count: { journalEntries: 5 },
            },
            {
                id: "u-never-synced",
                name: "Never Synced",
                email: "neversynced@example.com",
                image: null,
                createdAt: daysAgo(10),
                tradingAccounts: [
                    {
                        id: "acc-2",
                        accountType: "REAL",
                        server: "Exness-Real",
                        status: "CONNECTED",
                        broker: "Exness",
                    },
                ],
                _count: { journalEntries: 0 },
            },
            {
                id: "u-value-steady",
                name: "Value Steady",
                email: "steady@example.com",
                image: null,
                createdAt: daysAgo(60),
                tradingAccounts: [
                    {
                        id: "acc-3",
                        accountType: "REAL",
                        server: "ICMarkets-Live",
                        status: "CONNECTED",
                        broker: "ICMarkets",
                    },
                ],
                _count: { journalEntries: 12 },
            },
            {
                id: "u-value-winstreak",
                name: "Value Win Streak",
                email: "winstreak@example.com",
                image: null,
                createdAt: daysAgo(35),
                tradingAccounts: [
                    {
                        id: "acc-4",
                        accountType: "REAL",
                        server: "Vantage-Live",
                        status: "CONNECTED",
                        broker: "Vantage",
                    },
                ],
                _count: { journalEntries: 5 },
            },
            {
                id: "u-demo-neutral",
                name: "Demo Neutral",
                email: "demo@example.com",
                image: null,
                createdAt: daysAgo(30),
                tradingAccounts: [
                    {
                        id: "acc-5",
                        accountType: "DEMO",
                        server: "Vantage-Demo",
                        status: "CONNECTED",
                        broker: "Vantage",
                    },
                ],
                _count: { journalEntries: 6 },
            },
        ];

        const journals = [
            // u-critical: 5 consecutive losses on a single day 16 days ago -> CRITICAL, activeDays30 = 1
            ...Array.from({ length: 5 }, (_, idx) => ({
                id: `j-crit-${idx}`,
                userId: "u-critical",
                status: "CLOSED",
                result: "LOSS",
                pnl: -40,
                commission: 0,
                swap: 0,
                entryDate: daysAgo(16),
                createdAt: daysAgo(16),
                syncSource: "EA",
                lotSize: 0.1,
            })),
            // u-value-steady: 9 distinct days in last 30d, alternating WIN/LOSS so maxStreak < 3 -> TRADING_WELL
            ...Array.from({ length: 9 }, (_, idx) => ({
                id: `j-steady-${idx}`,
                userId: "u-value-steady",
                status: "CLOSED",
                result: idx % 2 === 0 ? "WIN" : "LOSS",
                pnl: idx % 2 === 0 ? 80 : -25,
                commission: 0,
                swap: 0,
                entryDate: daysAgo(idx * 2 + 1),
                createdAt: daysAgo(idx * 2 + 1),
                syncSource: "EA",
                lotSize: 0.2,
            })),
            // u-value-winstreak: 5 wins across 5 distinct days -> WINNING_STREAK (MONITOR), hasLiveAccount + activeDays30=5
            ...Array.from({ length: 5 }, (_, idx) => ({
                id: `j-win-${idx}`,
                userId: "u-value-winstreak",
                status: "CLOSED",
                result: "WIN",
                pnl: 60,
                commission: 0,
                swap: 0,
                entryDate: daysAgo(idx * 3 + 2),
                createdAt: daysAgo(idx * 3 + 2),
                syncSource: "EA",
                lotSize: 0.1,
            })),
            // u-demo-neutral: 6 distinct days on DEMO account -> NEUTRAL (MONITOR), hasLiveAccount=false
            ...Array.from({ length: 6 }, (_, idx) => ({
                id: `j-demo-${idx}`,
                userId: "u-demo-neutral",
                status: "CLOSED",
                result: idx % 2 === 0 ? "WIN" : "LOSS",
                pnl: idx % 2 === 0 ? 30 : -15,
                commission: 0,
                swap: 0,
                entryDate: daysAgo(idx * 2 + 1),
                createdAt: daysAgo(idx * 2 + 1),
                syncSource: "EA",
                lotSize: 0.1,
            })),
        ];

        mockUserFindMany.mockResolvedValue(users);
        mockJournalFindMany.mockResolvedValue(journals);
        mockTraderSignalFindMany.mockResolvedValue([]);

        mockGetBatchProductAdoption.mockResolvedValue(
            new Map([
                ["u-value-steady", { count: 4, features: ["Journal", "Trade Plan", "Goals", "Strategies"] }],
                ["u-value-winstreak", { count: 2, features: ["Journal", "Goals"] }],
            ])
        );
        mockGetBatchLastActivity.mockResolvedValue(
            new Map([
                ["u-critical", daysAgo(16)],
                ["u-value-steady", daysAgo(1)],
                ["u-value-winstreak", daysAgo(2)],
                ["u-demo-neutral", daysAgo(1)],
            ])
        );
    });

    it("filters needs-attention tab to CRITICAL and ATTENTION matching needsAttentionCount", async () => {
        const res = await getBehaviorSegments({
            tab: "needs-attention",
            groupFilter: "ALL",
            page: 1,
            pageSize: 20,
        });

        expect(res.success).toBe(true);
        expect(res.data).toBeDefined();
        expect(res.data!.metricsSummary.needsAttentionCount).toBe(2);
        expect(res.data!.totalCount).toBe(2);
        expect(res.data!.items.map((i) => i.userId)).toEqual([
            "u-critical",
            "u-never-synced",
        ]);
        for (const item of res.data!.items) {
            expect(["CRITICAL", "ATTENTION"]).toContain(
                item.classification.severity
            );
        }
    });

    it("filters value tab to hasLiveAccount && activeDays30 >= 4 matching valueTradersCount", async () => {
        const res = await getBehaviorSegments({
            tab: "value",
            groupFilter: "ALL",
            page: 1,
            pageSize: 20,
        });

        expect(res.success).toBe(true);
        expect(res.data).toBeDefined();
        expect(res.data!.metricsSummary.valueTradersCount).toBe(2);
        expect(res.data!.totalCount).toBe(2);
        expect(res.data!.items.map((i) => i.userId)).toEqual([
            "u-value-steady",
            "u-value-winstreak",
        ]);
        for (const item of res.data!.items) {
            expect(item.classification.metrics.hasLiveAccount).toBe(true);
            expect(item.classification.metrics.activeDays30).toBeGreaterThanOrEqual(4);
        }
    });

    it("overrides tab filtering when an explicit groupFilter is selected", async () => {
        const res = await getBehaviorSegments({
            tab: "needs-attention",
            groupFilter: "NEUTRAL",
            page: 1,
            pageSize: 20,
        });

        expect(res.success).toBe(true);
        expect(res.data).toBeDefined();
        // Summary counts are still computed across all users
        expect(res.data!.metricsSummary.needsAttentionCount).toBe(2);
        expect(res.data!.metricsSummary.valueTradersCount).toBe(2);
        // Filtered list reflects the explicit groupFilter
        expect(res.data!.totalCount).toBe(1);
        expect(res.data!.items[0].userId).toBe("u-demo-neutral");
        expect(res.data!.items[0].classification.group).toBe("NEUTRAL");
    });

    it("clamps out-of-bounds page numbers when switching tabs", async () => {
        const res = await getBehaviorSegments({
            tab: "value",
            groupFilter: "ALL",
            page: 5,
            pageSize: 1,
        });

        expect(res.success).toBe(true);
        expect(res.data).toBeDefined();
        expect(res.data!.totalCount).toBe(2);
        expect(res.data!.totalPages).toBe(2);
        expect(res.data!.page).toBe(2);
        expect(res.data!.items).toHaveLength(1);
        expect(res.data!.items[0].userId).toBe("u-value-winstreak");
    });

    it("contains zero 'telemetry' strings in classification outputs", async () => {
        mockTraderSignalFindMany.mockResolvedValue([
            {
                id: "sig-sync-1",
                userId: "u-demo-neutral",
                signalType: "SYNC_STALE",
                severity: "HIGH",
                title: "Sync Stale",
                summary: "Sync connection is stale",
                metadata: null,
            },
        ]);

        const allGroups = [
            "LOSING_STREAK",
            "REGISTERED_NEVER_TRADED",
            "TRADING_WELL",
            "WINNING_STREAK",
            "NEUTRAL",
        ];

        for (const group of allGroups) {
            const res = await getBehaviorSegments({
                tab: "needs-attention",
                groupFilter: group,
                page: 1,
                pageSize: 20,
            });
            expect(res.success).toBe(true);
            for (const item of res.data!.items) {
                const serialized = JSON.stringify({
                    reasons: item.classification.reasons,
                    actionSuggestion: item.classification.actionSuggestion,
                    narrativeParagraphs: item.classification.narrativeParagraphs,
                    chips: item.classification.chips,
                }).toLowerCase();
                expect(serialized).not.toContain("telemetry");
            }
        }
    });
});
