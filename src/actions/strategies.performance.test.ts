import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { getStrategyPerformance } from "./strategies";

vi.mock("@/lib/prisma", () => ({ prisma: {
    tradingAccount: { findMany: vi.fn() },
    journalEntry: { findMany: vi.fn() },
    strategy: { findMany: vi.fn() },
} }));
vi.mock("@/lib/auth-cache", () => ({ getAuthUser: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

describe("strategy performance history reuse", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue({ id: "owner" } as never);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            { id: "cent", currency: "USC", server: "Exness-MT5Cent" },
            { id: "usd", currency: "USD", server: "ICMarkets-Live" },
        ] as never);
        vi.mocked(prisma.strategy.findMany).mockResolvedValue([
            { name: "Playbook", color: "#00C888", isPlaybook: true },
        ] as never);
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            { accountId: "cent", strategy: "Playbook", pnl: 10000, commission: -100, swap: 0 },
            { accountId: "usd", strategy: "Playbook", pnl: -10, commission: -1, swap: 0 },
            { accountId: "usd", strategy: "", pnl: 20, commission: 0, swap: -2 },
            { accountId: "usd", strategy: null, pnl: -3, commission: 0, swap: 0 },
            { accountId: "usd", strategy: "Deleted", pnl: 5, commission: 0, swap: 0 },
            { accountId: "usd", strategy: " ", pnl: 2, commission: 0, swap: 0 },
            { accountId: "usd", strategy: "Manual", pnl: 7, commission: 0, swap: 0 },
        ] as never);
    });

    it("reads history once while preserving cent conversion, fees, untagged and deleted strategy trades", async () => {
        const result = await getStrategyPerformance("all");
        expect(prisma.journalEntry.findMany).toHaveBeenCalledTimes(1);
        expect(prisma.journalEntry.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { userId: "owner", status: "CLOSED" },
        }));
        expect(result.currency).toBe("USD");
        expect(result.performance?.find(row => row.strategy === "Playbook")).toMatchObject({
            totalTrades: 2, winRate: 50, totalPnL: 88, profitFactor: 9,
        });
        expect(result.performance?.some(row => row.strategy === null)).toBe(false);
        // The existing summary classifies all non-empty strategy names as tagged,
        // including deleted names; preserve that convention when sharing history.
        expect(result.summary?.playbook).toMatchObject({ totalTrades: 4, totalPnL: 100 });
        expect(result.summary?.discretionary).toMatchObject({ totalTrades: 3, totalPnL: 17 });
    });

    it("keeps the history query scoped to an owned account and its native currency", async () => {
        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue([
            { accountId: "cent", strategy: "Playbook", pnl: 10000, commission: -100, swap: 0 },
        ] as never);
        const result = await getStrategyPerformance("cent");
        expect(prisma.journalEntry.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { userId: "owner", status: "CLOSED", accountId: "cent" },
        }));
        expect(result.currency).toBe("USC");
        expect(result.summary?.playbook.totalPnL).toBe(9900);
    });

    it("does not read another user's account or query history without authentication", async () => {
        await getStrategyPerformance("foreign-account");
        expect(prisma.journalEntry.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { userId: "owner", status: "CLOSED" },
        }));
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue(null);
        expect(await getStrategyPerformance()).toEqual({ error: "Unauthorized" });
        expect(prisma.journalEntry.findMany).not.toHaveBeenCalled();
    });
});
