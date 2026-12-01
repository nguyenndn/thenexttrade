import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import React from "react";
import JournalStats from "./JournalStats";

describe("JournalStats Component", () => {
    it("renders all metric cards including Total Commission and Total Swap", () => {
        const mockStats = {
            totalTrades: 12,
            winRate: 33.3,
            totalPnL: -646.42,
            winCount: 4,
            lossCount: 8,
            totalLots: 3.74,
            totalCommission: -45.5,
            totalSwap: -12.3,
        };

        render(<JournalStats stats={mockStats} />);

        // Verify titles exist
        expect(screen.getByText(/Total Trades/i)).toBeDefined();
        expect(screen.getByText(/Win Rate/i)).toBeDefined();
        expect(screen.getByText(/Net Profit/i)).toBeDefined();
        expect(screen.getByText(/Total Commission/i)).toBeDefined();
        expect(screen.getByText(/Total Swap/i)).toBeDefined();
        expect(screen.getByText(/W\/L Ratio/i)).toBeDefined();
        expect(screen.getByText(/Total Lots/i)).toBeDefined();

        // Verify values
        expect(screen.getByText("12")).toBeDefined();
        expect(screen.getByText("33.3%")).toBeDefined();
        expect(screen.getByText("-$646.42")).toBeDefined();
        expect(screen.getByText("-$45.50")).toBeDefined();
        expect(screen.getByText("-$12.30")).toBeDefined();
        expect(screen.getByText("4 / 8")).toBeDefined();
        expect(screen.getByText("3.74")).toBeDefined();
    });

    it("handles zero or undefined totalCommission and totalSwap gracefully", () => {
        const mockStats = {
            totalTrades: 5,
            winRate: 80.0,
            totalPnL: 500.0,
            winCount: 4,
            lossCount: 1,
            totalLots: 1.0,
        };

        render(<JournalStats stats={mockStats} />);

        expect(screen.getByText(/Total Commission/i)).toBeDefined();
        expect(screen.getByText(/Total Swap/i)).toBeDefined();
        expect(screen.getAllByText("$0.00").length).toBeGreaterThanOrEqual(2);
        expect(screen.queryByText(/MT5:/i)).toBeNull();
        expect(
            screen.queryByLabelText(/View Net Profit breakdown with broker adjustments/i)
        ).toBeNull();
    });

    it("renders top-right breakdown tooltip trigger without extra MT5 text line when broker adjustments are non-zero", () => {
        const mockStats = {
            totalTrades: 10232,
            winRate: 43.1,
            totalPnL: -23874.98,
            brokerAdjustments: 103.09,
            mt5TotalPnL: -23771.89,
            brokerAdjustmentsBreakdown: [
                { type: "SO_COMPENSATION", label: "SO Compensation", amount: 103.07, count: 1 },
                { type: "DIVIDEND", label: "Dividend", amount: 0.04, count: 2 },
                { type: "TAX", label: "Dividend Tax", amount: -0.02, count: 2 },
            ],
            winCount: 4408,
            lossCount: 3905,
            totalLots: 2915.09,
            totalCommission: -3612.44,
            totalSwap: -706.73,
        };

        render(<JournalStats stats={mockStats} />);

        expect(screen.getByText("-$23,874.98")).toBeDefined();
        expect(screen.queryByText(/MT5:/i)).toBeNull();
        expect(
            screen.getAllByLabelText(/View Net Profit breakdown with broker adjustments/i)
                .length
        ).toBeGreaterThanOrEqual(1);
    });
});
