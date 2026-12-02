import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TradingTipsSopPanel } from "./TradingTipsSopPanel";
import { TRADING_SOP_PILLARS } from "@/lib/strategies/trading-tips-sop";
import { createTradingRule } from "@/actions/rulebook";

vi.mock("@/actions/rulebook", () => ({
    createTradingRule: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
    },
}));

const BANNED_PHRASES = [
    "unlock your potential",
    "elevate your trading",
    "empowering traders",
    "seamlessly",
    "deep dive",
    "game-changing",
    "revolutionize",
];

describe("TradingTipsSopPanel", () => {
    it("renders all 4 pillars and 40 SOP rules without font-mono or banned copy", () => {
        expect(TRADING_SOP_PILLARS).toHaveLength(4);
        const total = TRADING_SOP_PILLARS.reduce((sum, p) => sum + p.items.length, 0);
        expect(total).toBe(40);

        const preExistingTitle =
            "Cap total risk strictly at 1% (max 2%) account equity per trade";
        const { container } = render(
            <TradingTipsSopPanel
                existingGlobalRuleTitles={[preExistingTitle]}
                onRuleAdded={vi.fn()}
            />
        );

        expect(screen.getByText("All (40)")).toBeTruthy();
        for (const pillar of TRADING_SOP_PILLARS) {
            expect(screen.getAllByText(pillar.title).length).toBeGreaterThanOrEqual(2);
            for (const item of pillar.items) {
                expect(screen.getByText(item.title)).toBeTruthy();
            }
        }

        expect(screen.getByText("In Rules")).toBeTruthy();
        expect(container.innerHTML).not.toContain("font-mono");
        expect(container.querySelectorAll("article")).toHaveLength(40);
        expect(container.querySelector(".lg\\:grid-cols-5")).toBeTruthy();

        const lowered = container.textContent?.toLowerCase() ?? "";
        for (const phrase of BANNED_PHRASES) {
            expect(lowered).not.toContain(phrase);
        }

        fireEvent.click(screen.getByRole("button", { name: "100-Trade Backtest SOP" }));
        expect(container.querySelectorAll("article")).toHaveLength(10);
    });

    it("creates a global trading rule on + Add Rule click and updates badge to In Rules", async () => {
        const onRuleAdded = vi.fn();
        render(
            <TradingTipsSopPanel
                existingGlobalRuleTitles={[]}
                onRuleAdded={onRuleAdded}
            />
        );

        const addButtons = screen.getAllByRole("button", { name: /Add Rule/i });
        expect(addButtons.length).toBeGreaterThan(5);

        fireEvent.click(addButtons[0]);

        await waitFor(() => {
            expect(createTradingRule).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: "Verify S/R zone is 100% Fresh (zero prior wick or body touches)",
                    category: "ENTRY",
                    severity: "HIGH",
                    isActive: true,
                    strategyId: null,
                    accountId: null,
                })
            );
            expect(onRuleAdded).toHaveBeenCalled();
            expect(screen.getByText("In Rules")).toBeTruthy();
        });
    });
});
