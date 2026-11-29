import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { getKeyStats, getDayOfWeekPerformance, getSymbolPerformance } from "@/lib/analytics-queries";
import { getIntelligenceData, getScoreHistory } from "./smart-analytics";

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: vi.fn(), tradingAccount: { findMany: vi.fn() } } }));
vi.mock("@/lib/analytics-queries", async importOriginal => ({
    ...await importOriginal<typeof import("@/lib/analytics-queries")>(),
    getKeyStats: vi.fn(), getDayOfWeekPerformance: vi.fn(), getSymbolPerformance: vi.fn(),
}));

describe("intelligence minimum-sample query gates", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getKeyStats).mockResolvedValue({ totalTrades: 0 } as never);
    });

    it("reads only the weekly counts for 12 empty or under-sampled weeks", async () => {
        vi.mocked(getKeyStats).mockResolvedValue({ totalTrades: 4 } as never);
        const history = await getScoreHistory("owner", undefined, 12);
        expect(history).toHaveLength(12);
        expect(history.every(week => week.score === -1 && week.label === "N/A" && week.trades === 4)).toBe(true);
        expect(getKeyStats).toHaveBeenCalledTimes(12);
        expect(prisma.$queryRaw).not.toHaveBeenCalled();
        expect(prisma.tradingAccount.findMany).not.toHaveBeenCalled();
    });

    it("preserves the insufficient-data response without running seven unused analyses", async () => {
        vi.mocked(getKeyStats).mockResolvedValue({ totalTrades: 19 } as never);
        const result = await getIntelligenceData("owner", "account");
        expect(result).toMatchObject({ totalAnalyzed: 19, hasEnoughData: false,
            tradeScore: { score: 0, label: "N/A" }, issues: [], strengths: [] });
        expect(prisma.$queryRaw).not.toHaveBeenCalled();
        expect(getDayOfWeekPerformance).not.toHaveBeenCalled();
        expect(getSymbolPerformance).not.toHaveBeenCalled();
    });

    it("reuses precomputed counts before deciding whether diagnostics are needed", async () => {
        const result = await getIntelligenceData("owner", undefined, undefined, undefined, "Etc/UTC", {
            stats: { totalTrades: 0 } as never,
        });
        expect(result.hasEnoughData).toBe(false);
        expect(getKeyStats).not.toHaveBeenCalled();
        expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it("still executes the full analysis at the 20-trade threshold", async () => {
        vi.mocked(getKeyStats).mockResolvedValue({
            totalTrades: 20, winRate: 50, avgWin: 10, avgLoss: 5,
            grossProfit: 100, totalPnL: 50, avgHoldMinutes: 30,
        } as never);
        vi.mocked(getDayOfWeekPerformance).mockResolvedValue([]);
        vi.mocked(getSymbolPerformance).mockResolvedValue([]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([]);
        vi.mocked(prisma.$queryRaw).mockResolvedValue([]);
        const result = await getIntelligenceData("owner");
        expect(result.hasEnoughData).toBe(true);
        expect(result.totalAnalyzed).toBe(20);
        expect(result.tradeScore.score).toBeGreaterThanOrEqual(0);
        expect(prisma.$queryRaw).toHaveBeenCalledTimes(5);
        expect(getDayOfWeekPerformance).toHaveBeenCalledTimes(1);
        expect(getSymbolPerformance).toHaveBeenCalledTimes(1);
    });
});
