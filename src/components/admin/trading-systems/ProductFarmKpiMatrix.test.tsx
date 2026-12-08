import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ProductFarmStats } from "@/lib/admin/trading-systems/ea-farm-stats.server";
import {
    ProductFarmKpiMatrix,
    formatUsdMoney,
} from "./ProductFarmKpiMatrix";

afterEach(() => {
    cleanup();
});

const DEMO_ONLY_STATS: ProductFarmStats = {
    confirmedFarmBalanceUSD: 0,
    confirmedFarmEquityUSD: 0,
    confirmedFreshBalanceUSD: 0,
    userPoolBalanceUSD: 0,
    userPoolEquityUSD: 0,
    confirmedAccountsCount: 2,
    onlineAccountsCount: 2,
    totalAccountsCount: 2,
    liveAccountsCount: 0,
    demoAccountsCount: 2,
    uniqueTradersCount: 1,
};

const LIVE_ONLY_STATS: ProductFarmStats = {
    confirmedFarmBalanceUSD: 12500.5,
    confirmedFarmEquityUSD: 12450.25,
    confirmedFreshBalanceUSD: 10000,
    userPoolBalanceUSD: 18750,
    userPoolEquityUSD: 18600.75,
    confirmedAccountsCount: 3,
    onlineAccountsCount: 0,
    totalAccountsCount: 4,
    liveAccountsCount: 4,
    demoAccountsCount: 0,
    uniqueTradersCount: 2,
};

describe("ProductFarmKpiMatrix", () => {
    it("formats USD currency with two decimal places", () => {
        expect(formatUsdMoney(0)).toBe("$0.00");
        expect(formatUsdMoney(12500.5)).toBe("$12,500.50");
        expect(formatUsdMoney(-42.1)).toBe("-$42.10");
        expect(formatUsdMoney(Number.NaN)).toBe("$0.00");
    });

    it("renders full variant with all 4 aligned metrics including demo suffix", () => {
        const { container } = render(
            <ProductFarmKpiMatrix
                variant="full"
                farmStats={DEMO_ONLY_STATS}
                allocationsCount={2}
            />
        );

        expect(screen.getByText("Confirmed EA Farm Capital")).toBeTruthy();
        expect(screen.getByText("Eq: $0.00 · 2 linked accts")).toBeTruthy();

        expect(screen.getByText("User Pool Capital")).toBeTruthy();
        expect(
            screen.getByText("Eq: $0.00 · 2 total accts (2 demo)")
        ).toBeTruthy();

        expect(screen.getByText("Online Telemetry (24h)")).toBeTruthy();
        expect(screen.getByText("2 / 2")).toBeTruthy();
        expect(screen.getByText("(0 live)")).toBeTruthy();
        expect(screen.getByText("Fresh capital: $0.00")).toBeTruthy();
        expect(container.querySelector(".animate-ping")).toBeTruthy();

        expect(screen.getByText("Licensed Traders")).toBeTruthy();
        expect(screen.getByText("1")).toBeTruthy();
        expect(screen.getByText("2 account allocations")).toBeTruthy();
    });

    it("renders compact variant with parity metrics including demo suffix", () => {
        const { container } = render(
            <ProductFarmKpiMatrix
                variant="compact"
                farmStats={DEMO_ONLY_STATS}
                allocationsCount={2}
            />
        );

        expect(screen.getByText("Farm Capital")).toBeTruthy();
        expect(screen.getByText("Eq $0.00 · 2 linked")).toBeTruthy();

        expect(screen.getByText("User Pool")).toBeTruthy();
        expect(
            screen.getByText("Eq $0.00 · 2 total (2 demo)")
        ).toBeTruthy();

        expect(screen.getByText("Online (24h)")).toBeTruthy();
        expect(screen.getByText("2 / 2")).toBeTruthy();
        expect(screen.getByText("(0 live)")).toBeTruthy();
        expect(screen.getByText("Fresh: $0.00")).toBeTruthy();
        expect(container.querySelector(".animate-ping")).toBeTruthy();

        expect(screen.getByText("Licensed Traders")).toBeTruthy();
        expect(screen.getByText("1")).toBeTruthy();
        expect(screen.getByText("2 allocations")).toBeTruthy();
    });

    it("omits demo suffix and pulsing dot when demo and online counts are zero", () => {
        const { container } = render(
            <ProductFarmKpiMatrix
                variant="compact"
                farmStats={LIVE_ONLY_STATS}
                allocationsCount={1}
            />
        );

        expect(screen.getByText("$12,500.50")).toBeTruthy();
        expect(screen.getByText("Eq $12,450.25 · 3 linked")).toBeTruthy();

        expect(screen.getByText("$18,750.00")).toBeTruthy();
        expect(screen.getByText("Eq $18,600.75 · 4 total")).toBeTruthy();
        expect(container.textContent).not.toContain("demo");

        expect(screen.getByText("0 / 4")).toBeTruthy();
        expect(screen.getByText("(4 live)")).toBeTruthy();
        expect(screen.getByText("Fresh: $10,000.00")).toBeTruthy();
        expect(container.querySelector(".animate-ping")).toBeNull();
        expect(container.querySelector(".bg-gray-400")).toBeTruthy();

        expect(screen.getByText("2")).toBeTruthy();
        expect(screen.getByText("1 allocation")).toBeTruthy();
    });

    it("invokes onClick via mouse click, Enter key, and Space key on compact variant", () => {
        const handleClick = vi.fn();
        render(
            <ProductFarmKpiMatrix
                variant="compact"
                farmStats={DEMO_ONLY_STATS}
                allocationsCount={2}
                onClick={handleClick}
                title="Click to inspect users & EA Farm telemetry"
            />
        );

        const trigger = screen.getByRole("button");
        expect(trigger.getAttribute("title")).toBe(
            "Click to inspect users & EA Farm telemetry"
        );

        fireEvent.click(trigger);
        expect(handleClick).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(trigger, { key: "Enter" });
        expect(handleClick).toHaveBeenCalledTimes(2);

        fireEvent.keyDown(trigger, { key: " " });
        expect(handleClick).toHaveBeenCalledTimes(3);

        fireEvent.keyDown(trigger, { key: "Escape" });
        expect(handleClick).toHaveBeenCalledTimes(3);
    });
});
