import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import React from "react";
import { PeriodReceiptCard, type PeriodReceiptData } from "./PeriodReceiptCard";
import { SharePeriodModal } from "./SharePeriodModal";

afterEach(() => {
    cleanup();
});

const SAMPLE_WEEK_DATA: PeriodReceiptData = {
    periodType: "week",
    periodLabel: "Week 14 · Mar 31 – Apr 6, 2026",
    dateRangeLabel: "Mar 31 – Apr 6, 2026",
    netPnL: 1840.5,
    profitPercent: 4.6,
    currency: "USD",
    winRate: 66.7,
    profitFactor: 2.35,
    totalTrades: 18,
    winCount: 12,
    lossCount: 6,
    expectancy: 102.25,
    expectancyR: 0.48,
    bestSetup: "London Breakout (75% WR)",
    disciplineStatus: "92% Plan Compliance",
};

const SAMPLE_MONTH_DATA: PeriodReceiptData = {
    periodType: "month",
    periodLabel: "April 2026",
    dateRangeLabel: "Apr 1 – Apr 30, 2026",
    netPnL: 5420.0,
    profitPercent: 11.4,
    currency: "USD",
    winRate: 62.5,
    profitFactor: 2.1,
    totalTrades: 64,
    winCount: 40,
    lossCount: 24,
    expectancy: 84.69,
    expectancyR: 0.41,
    bestSetup: "NY Open Reversal (68% WR)",
    disciplineStatus: "Trade Score 86/100",
};

describe("PeriodReceiptCard", () => {
    it("renders Post 4:5 and Story 9:16 aspect ratio layouts", () => {
        const { container: postContainer } = render(
            <PeriodReceiptCard data={SAMPLE_WEEK_DATA} aspectRatio="4:5" showMoney={true} />
        );
        const postCard = postContainer.firstElementChild as HTMLElement;
        expect(postCard.getAttribute("data-aspect")).toBe("4:5");
        expect(postCard.className).toContain("aspect-[4/5]");
        expect(screen.getByText(/4:5 · TheNextTrade/i)).toBeDefined();

        cleanup();

        const { container: storyContainer } = render(
            <PeriodReceiptCard data={SAMPLE_MONTH_DATA} aspectRatio="9:16" showMoney={true} />
        );
        const storyCard = storyContainer.firstElementChild as HTMLElement;
        expect(storyCard.getAttribute("data-aspect")).toBe("9:16");
        expect(storyCard.className).toContain("aspect-[9/16]");
        expect(screen.getByText(/9:16 · TheNextTrade/i)).toBeDefined();
    });

    it("displays Week and Month period metadata and execution stats", () => {
        const { container: weekContainer } = render(
            <PeriodReceiptCard data={SAMPLE_WEEK_DATA} aspectRatio="4:5" showMoney={true} />
        );
        expect((weekContainer.firstElementChild as HTMLElement).getAttribute("data-period")).toBe("week");
        expect(screen.getByText("Weekly Receipt")).toBeDefined();
        expect(screen.getByText("Week 14 · Mar 31 – Apr 6, 2026")).toBeDefined();
        expect(screen.getByText("66.7%")).toBeDefined();
        expect(screen.getByText("2.35")).toBeDefined();
        expect(screen.getByText("18")).toBeDefined();
        expect(screen.getByText("+$1,840.50")).toBeDefined();

        cleanup();

        const { container: monthContainer } = render(
            <PeriodReceiptCard data={SAMPLE_MONTH_DATA} aspectRatio="9:16" showMoney={true} />
        );
        expect((monthContainer.firstElementChild as HTMLElement).getAttribute("data-period")).toBe("month");
        expect(screen.getByText("Monthly Receipt")).toBeDefined();
        expect(screen.getByText("April 2026")).toBeDefined();
        expect(screen.getByText("+$5,420.00")).toBeDefined();
    });

    it("renders ZERO '$' dollar figures in the DOM when showMoney is false", () => {
        const { container } = render(
            <PeriodReceiptCard data={SAMPLE_WEEK_DATA} aspectRatio="4:5" showMoney={false} />
        );
        expect(container.textContent).not.toContain("$");
        expect(screen.getByText("+4.60%")).toBeDefined();
        expect(screen.getByText("+0.48R")).toBeDefined();
        expect(screen.getByText("66.7%")).toBeDefined();
        expect(screen.getByText("2.35")).toBeDefined();

        cleanup();

        const noPercentOrRData: PeriodReceiptData = {
            ...SAMPLE_MONTH_DATA,
            profitPercent: null,
            expectancyR: null,
            bestSetup: "Setup $100",
        };
        const { container: maskedContainer } = render(
            <PeriodReceiptCard data={noPercentOrRData} aspectRatio="9:16" showMoney={false} />
        );
        expect(maskedContainer.textContent).not.toContain("$");
        expect(screen.getAllByText("Hidden").length).toBeGreaterThanOrEqual(2);
    });
});

describe("SharePeriodModal", () => {
    it("switches period, aspect ratio, and hides dollar figures via Hide $ P&L toggle", () => {
        render(
            <SharePeriodModal
                open={true}
                onClose={() => {}}
                weekData={SAMPLE_WEEK_DATA}
                monthData={SAMPLE_MONTH_DATA}
                initialPeriod="week"
            />
        );

        expect(screen.getByText("Weekly Receipt")).toBeDefined();
        expect(screen.getByText("+$1,840.50")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "Month" }));
        expect(screen.getByText("Monthly Receipt")).toBeDefined();
        expect(screen.getByText("+$5,420.00")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: /Story 9:16/i }));
        expect(screen.getByText(/9:16 · TheNextTrade/i)).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: /Hide \$ P&L/i }));
        const card = document.querySelector("[data-aspect]") as HTMLElement;
        expect(card).toBeDefined();
        expect(card.textContent).not.toContain("$");
        expect(screen.getByText("+11.40%")).toBeDefined();
    });
});
