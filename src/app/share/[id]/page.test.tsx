import { describe, it, expect, vi, beforeEach } from "vitest";
import SharePage from "./page";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        journalEntry: {
            findUnique: vi.fn(),
        },
        coachActionPlan: {
            findFirst: vi.fn(),
        },
    },
}));

vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
}));

let lastCapturedEntry: unknown = null;

vi.mock("@/components/journal/TradeShareCard", () => ({
    TradeShareCard: ({ entry, trade }: { entry?: any; trade?: any }) => {
        lastCapturedEntry = entry ?? trade ?? null;
        return (
            <div
                data-testid="trade-share-card"
                data-trade={JSON.stringify(entry ?? trade)}
            />
        );
    },
}));

describe("SharePage (/share/[id]) Security Tests", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        lastCapturedEntry = null;
    });

    it("triggers notFound() if the trade does not exist", async () => {
        vi.mocked(prisma.journalEntry.findUnique).mockResolvedValue(null);

        await expect(
            SharePage({ params: Promise.resolve({ id: "trade-non-existent" }) })
        ).rejects.toThrow("NEXT_NOT_FOUND");

        expect(notFound).toHaveBeenCalled();
    });

    it("triggers notFound() if the trade shareMode is private or none", async () => {
        vi.mocked(prisma.journalEntry.findUnique).mockResolvedValue({
            id: "trade-private",
            shareMode: "private",
            userId: "user-1",
        } as any);

        await expect(
            SharePage({ params: Promise.resolve({ id: "trade-private" }) })
        ).rejects.toThrow("NEXT_NOT_FOUND");

        expect(notFound).toHaveBeenCalled();
    });

    it("triggers notFound() if the trade shareMode is empty or invalid", async () => {
        vi.mocked(prisma.journalEntry.findUnique).mockResolvedValue({
            id: "trade-no-share",
            shareMode: null,
            userId: "user-1",
        } as any);

        await expect(
            SharePage({ params: Promise.resolve({ id: "trade-no-share" }) })
        ).rejects.toThrow("NEXT_NOT_FOUND");

        expect(notFound).toHaveBeenCalled();
    });

    it("does NOT query coachActionPlan and strips psychological/private notes on valid public share", async () => {
        const mockTrade = {
            id: "trade-public-123",
            symbol: "XAUUSD",
            shareMode: "basic",
            userId: "user-victim",
            notesPsychology: "I felt extreme greed and broke my rules",
            notes: "Secret private notes",
            emotionBefore: "FOMO",
            emotionAfter: "Depressed",
            thesis: "Insider tip",
            invalidation: "My secret plan",
            postTradeLesson: "Do not revenge trade",
            entryReason: "Impulse",
            exitReason: "Panicked",
            user: {
                name: "John Trader",
                image: null,
                profile: {
                    isPublicProfile: true,
                    username: "johntrader",
                    showRealName: false,
                    showMoney: false,
                    showBroker: false,
                    showAccountNumber: false,
                    showPercentMetrics: true,
                },
            },
            account: {
                accountType: "REAL",
                name: "Exness Real",
                accountNumber: "123456789",
            },
        };

        vi.mocked(prisma.journalEntry.findUnique).mockResolvedValue(mockTrade as any);

        const pageResult = await SharePage({
            params: Promise.resolve({ id: "trade-public-123" }),
        });

        // 1. Verify coachActionPlan was never queried (anti-leak)
        expect(prisma.coachActionPlan.findFirst).not.toHaveBeenCalled();

        // 2. Verify page returned valid React element without notFound
        expect(notFound).not.toHaveBeenCalled();
        expect(pageResult).toBeDefined();

        // 3. Verify private fields & internal IDs are NOT leaked in serialized TradeShareCard props
        const { render } = await import("@testing-library/react");
        render(pageResult);
        const json = JSON.stringify(lastCapturedEntry);
        expect(json).not.toContain("user-victim");
        expect(json).not.toContain("Secret private notes");
        expect(json).not.toContain("I felt extreme greed");
        expect(json).not.toContain("123456789");
        expect(json).not.toContain("isPublicProfile");
    });

    it("strips userId, accountId, externalTicket, images, and user.profile on explicit share payload", async () => {
        vi.mocked(prisma.journalEntry.findUnique).mockResolvedValue({
            id: "trade-public-allowlist",
            symbol: "EURUSD",
            type: "BUY",
            status: "CLOSED",
            entryPrice: 1.1,
            exitPrice: 1.11,
            entryDate: new Date("2026-10-01T10:00:00Z"),
            exitDate: new Date("2026-10-01T12:00:00Z"),
            stopLoss: 1.09,
            takeProfit: 1.11,
            lotSize: 0.5,
            pnl: 500,
            commission: -5,
            swap: 0,
            shareMode: "basic",
            shareDescription: "Clean breakout",
            userId: "secret-uuid-999",
            accountId: "secret-acc-888",
            externalTicket: "MT5-TICKET-777",
            images: ["https://cdn.example.com/private-chart.png"],
            strategy: "SecretScalp",
            tags: ["private-tag"],
            user: {
                name: "Hidden Name",
                image: null,
                profile: {
                    isPublicProfile: false,
                    username: "publictrader",
                    showRealName: false,
                    showMoney: false,
                    showBroker: false,
                    showAccountNumber: false,
                    showPercentMetrics: true,
                },
            },
            account: {
                accountType: "REAL",
                name: "Exness VIP",
                accountNumber: "99887766",
                initialBalance: 10000,
                balance: 10500,
                currency: "USD",
                server: "Exness-Real",
            },
        } as any);

        const pageResult = await SharePage({
            params: Promise.resolve({ id: "trade-public-allowlist" }),
        });

        const { render } = await import("@testing-library/react");
        render(pageResult);
        const serialized = JSON.stringify(lastCapturedEntry);
        expect(serialized).not.toContain("secret-uuid-999");
        expect(serialized).not.toContain("secret-acc-888");
        expect(serialized).not.toContain("MT5-TICKET-777");
        expect(serialized).not.toContain("private-chart.png");
        expect(serialized).not.toContain("SecretScalp");
        expect(serialized).not.toContain("private-tag");
        expect(serialized).not.toContain("Hidden Name");
        expect(serialized).not.toContain("isPublicProfile");
        expect(serialized).not.toContain("99887766");
    });
});
