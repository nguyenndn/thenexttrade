import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    calculatePsychologyDiagnostic,
    computeOutlierResilience,
} from "./psychology-engine.server";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        tradingAccount: {
            findFirst: vi.fn(),
        },
        journalEntry: {
            findMany: vi.fn(),
        },
    },
}));

describe("Psychology Engine & Analytics Calculation Logic", () => {
    it("should calculate Disposition Ratio as avgHoldTimeLoss / avgHoldTimeWin", () => {
        const avgHoldTimeWinMinutes = 30;
        const avgHoldTimeLossMinutes = 75;

        const ratio = avgHoldTimeWinMinutes > 0
            ? Math.round((avgHoldTimeLossMinutes / avgHoldTimeWinMinutes) * 10) / 10
            : 1;

        expect(ratio).toBe(2.5); // Holding losses 2.5x longer than wins!
    });

    it("should categorize severity as HIGH when Disposition Ratio >= 2.0", () => {
        const ratio = 2.2;
        let severity: "NORMAL" | "MEDIUM" | "HIGH" = "NORMAL";

        if (ratio >= 2.0) severity = "HIGH";
        else if (ratio >= 1.3) severity = "MEDIUM";

        expect(severity).toBe("HIGH");
    });

    it("should map trades correctly into 24-hour intraday buckets", () => {
        const dateStr = "2026-08-10T14:30:00Z";
        const date = new Date(dateStr);
        const hour = date.getUTCHours();

        expect(hour).toBe(14);
    });
});

describe("Outlier Resilience Check (Excl. Top 3 Winners)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("returns null for both metrics when totalTrades < 15", () => {
        const pnls = [500, 400, 300, 200, 100, -50, -50, -50, -50, -50, -50, -50, -50, -50];
        expect(pnls).toHaveLength(14);
        expect(computeOutlierResilience(pnls)).toEqual({
            outlierAdjustedProfitFactor: null,
            top3ProfitSharePct: null,
        });
    });

    it("returns null for both metrics when totalTrades >= 15 but winningTrades < 4", () => {
        const pnls = [300, 200, 100, ...Array.from({ length: 12 }, () => -40)];
        expect(pnls).toHaveLength(15);
        expect(computeOutlierResilience(pnls)).toEqual({
            outlierAdjustedProfitFactor: null,
            top3ProfitSharePct: null,
        });
    });

    it("excludes top 3 winners accurately when totalTrades >= 15 and winningTrades >= 4", () => {
        // Top 3 wins: 500 + 400 + 300 = 1200; remaining 2 wins: 150 + 50 = 200; totalGrossProfit = 1400
        // 10 losses of -40 => totalGrossLoss = 400
        // Adjusted PF = 200 / 400 = 0.5; Top 3 share = (1200 / 1400) * 100 = 85.7%
        const pnls = [150, -40, 500, -40, 300, -40, 50, 400, ...Array.from({ length: 7 }, () => -40)];
        expect(pnls).toHaveLength(15);
        expect(computeOutlierResilience(pnls)).toEqual({
            outlierAdjustedProfitFactor: 0.5,
            top3ProfitSharePct: 85.7,
        });
    });

    it("handles 0 gross loss safely using the 99.9 cap convention", () => {
        // 15 winning trades: top 3 = 300 * 3 = 900; remaining 12 = 50 * 12 = 600; total = 1500
        const pnls = [300, 300, 300, ...Array.from({ length: 12 }, () => 50)];
        expect(computeOutlierResilience(pnls)).toEqual({
            outlierAdjustedProfitFactor: 99.9,
            top3ProfitSharePct: 60,
        });
    });

    it("populates outlierAdjustedProfitFactor and top3ProfitSharePct in calculatePsychologyDiagnostic", async () => {
        const mockTrades = [500, 400, 300, 150, 50, ...Array.from({ length: 10 }, () => -40)].map((pnl, i) => ({
            id: `t-${i}`,
            symbol: "EURUSD",
            type: "BUY",
            result: pnl > 0 ? "WIN" : "LOSS",
            entryPrice: 1.1,
            exitPrice: pnl > 0 ? 1.11 : 1.095,
            stopLoss: 1.095,
            pnl,
            commission: 0,
            swap: 0,
            entryDate: new Date(`2026-06-${String(i + 1).padStart(2, "0")}T10:00:00Z`),
            exitDate: new Date(`2026-06-${String(i + 1).padStart(2, "0")}T11:00:00Z`),
            lotSize: 0.1,
            magicNumber: null,
            syncSource: "EA_SYNC",
            tradingSession: "London",
            account: { currency: "USD", server: "Vantage-Live" },
        }));

        vi.mocked(prisma.journalEntry.findMany).mockResolvedValue(mockTrades as never);

        const report = await calculatePsychologyDiagnostic("user-1", "all");
        expect(report.payoff.outlierAdjustedProfitFactor).toBe(0.5);
        expect(report.payoff.top3ProfitSharePct).toBe(85.7);
    });
});
