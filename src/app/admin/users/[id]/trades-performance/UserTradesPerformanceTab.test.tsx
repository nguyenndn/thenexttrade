import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type {
    AdminAccountOption,
    AdminUserTradesResponse,
} from "@/lib/admin/users/user-performance.types";
import { UserTradesPerformanceTab } from "./UserTradesPerformanceTab";

const BASE_ACCOUNTS: AdminAccountOption[] = [
    {
        id: "acc-real",
        name: "Exness Cent Live",
        broker: "Exness",
        accountNumber: "100200",
        isDemo: false,
        isCent: true,
        currency: "USC",
        balance: 50000,
        equity: 49500,
    },
    {
        id: "acc-demo",
        name: "Demo Test",
        broker: "Exness",
        accountNumber: "999888",
        isDemo: true,
        isCent: false,
        currency: "USD",
        balance: 10000,
        equity: 10000,
    },
];

function makeResponse(
    overrides: Partial<AdminUserTradesResponse> = {}
): AdminUserTradesResponse {
    return {
        effectiveScope: "real",
        fallbackToDemo: false,
        period: "30d",
        accountId: null,
        accounts: BASE_ACCOUNTS,
        verdict: {
            tier: "STRONG",
            label: "Strong",
            headline: "Consistent positive expectancy with controlled downside.",
            reasons: ["PF 2.10 across 42 closed trades"],
            flags: [],
        },
        kpis: {
            closedTrades: 42,
            openTrades: 1,
            wins: 28,
            losses: 12,
            breakevens: 2,
            winRate: 66.7,
            profitFactor: 2.1,
            isProfitFactorInfinite: false,
            netPnlUsd: 845.5,
            grossProfitUsd: 1615.5,
            grossLossUsd: 770,
            expectancyUsd: 20.13,
            normalizedExpectancy: 0.41,
            avgWinUsd: 57.7,
            avgLossUsd: 64.17,
            payoffRatio: 0.9,
            maxSingleLossUsd: 120,
            totalLotsStd: 14.5,
            floatingPnlUsd: -18.25,
            slCoveragePct: 72,
            eaTradePct: 40,
            buyPct: 58,
            avgHoldMinutes: 135,
            hasCentAccounts: true,
        },
        topSymbols: [
            {
                symbol: "XAUUSD",
                trades: 24,
                wins: 17,
                winRate: 70.8,
                netPnlUsd: 610.25,
                totalLotsStd: 9.2,
            },
            {
                symbol: "EURUSD",
                trades: 18,
                wins: 11,
                winRate: 61.1,
                netPnlUsd: 235.25,
                totalLotsStd: 5.3,
            },
        ],
        syncSources: [
            { source: "CLOUD_SYNC", label: "Cloud Sync", trades: 35, pct: 83.3 },
            { source: "EA_SYNC", label: "EA Sync", trades: 7, pct: 16.7 },
        ],
        openPositions: [],
        trades: [],
        pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
        ...overrides,
    };
}

describe("UserTradesPerformanceTab", () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it("fetches summaryOnly=1 for default real/30d scope, renders Verdict + KPIs + summaries without font-mono, and omits trade list controls", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => makeResponse(),
        });

        const { container } = render(
            <UserTradesPerformanceTab userId="user-1" initialAccounts={BASE_ACCOUNTS} />
        );

        await waitFor(() => {
            expect(screen.getByText("Strong")).toBeTruthy();
        });

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringContaining("/api/admin/users/user-1/trades?scope=real&period=30d&summaryOnly=1"),
            expect.any(Object)
        );

        expect(screen.getByText("66.7%")).toBeTruthy();
        expect(screen.getByText("28W / 12L / 2BE")).toBeTruthy();
        expect(screen.getByText("2.10")).toBeTruthy();
        expect(screen.getByText("+$845.50")).toBeTruthy();
        expect(screen.getByText("Top Symbols")).toBeTruthy();
        expect(screen.getByText("XAUUSD")).toBeTruthy();
        expect(screen.getByText("Cloud Sync: 35 (83%)")).toBeTruthy();
        expect(screen.queryByText("Click row to filter")).toBeNull();
        expect(screen.queryByText(/Status:/)).toBeNull();
        expect(screen.queryByText(/Result:/)).toBeNull();
        expect(screen.queryByRole("button", { name: /Inspect/i })).toBeNull();
        expect(container.innerHTML).not.toContain("font-mono");
    });

    it("renders DEMO DATA banner on fallbackToDemo and colors HIGH_RISK Win Rate in rose (not emerald)", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () =>
                makeResponse({
                    effectiveScope: "demo",
                    fallbackToDemo: true,
                    verdict: {
                        tier: "HIGH_RISK",
                        label: "High Risk",
                        headline: "High win rate with asymmetric tail losses.",
                        reasons: ["Payoff 0.22x"],
                        flags: ["Martingale / Grid skew risk"],
                    },
                    kpis: {
                        ...makeResponse().kpis,
                        winRate: 88.5,
                        profitFactor: 0.72,
                        isProfitFactorInfinite: false,
                    },
                }),
        });

        render(
            <UserTradesPerformanceTab userId="user-1" initialAccounts={[BASE_ACCOUNTS[1]]} />
        );

        await waitFor(() => {
            expect(screen.getByText("DEMO DATA")).toBeTruthy();
        });

        expect(screen.getByText("Martingale / Grid skew risk")).toBeTruthy();
        const wrEl = screen.getByText("88.5%");
        expect(wrEl.className).toContain("text-rose-600");
        expect(wrEl.className).not.toContain("text-emerald-600");
    });

    it("displays infinity symbol when Profit Factor is infinite", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () =>
                makeResponse({
                    kpis: {
                        ...makeResponse().kpis,
                        profitFactor: null,
                        isProfitFactorInfinite: true,
                    },
                }),
        });

        render(
            <UserTradesPerformanceTab userId="user-1" initialAccounts={BASE_ACCOUNTS} />
        );

        await waitFor(() => {
            expect(screen.getByText("∞")).toBeTruthy();
        });
    });

    it("switches period and scope while keeping summaryOnly=1", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            json: async () => makeResponse(),
        });

        render(
            <UserTradesPerformanceTab userId="user-1" initialAccounts={BASE_ACCOUNTS} />
        );

        await waitFor(() => {
            expect(screen.getByText("Top Symbols")).toBeTruthy();
        });

        fireEvent.click(screen.getByRole("button", { name: "90D" }));
        await waitFor(() => {
            const url = String(fetchMock.mock.calls.at(-1)?.[0] ?? "");
            expect(url).toContain("period=90d");
            expect(url).toContain("summaryOnly=1");
        });

        fireEvent.click(screen.getByRole("button", { name: /Demo \(1\)/i }));
        await waitFor(() => {
            const url = String(fetchMock.mock.calls.at(-1)?.[0] ?? "");
            expect(url).toContain("scope=demo");
            expect(url).toContain("summaryOnly=1");
        });
    });

    it("shows error alert and retries on failed API request", async () => {
        fetchMock
            .mockResolvedValueOnce({ ok: false, status: 500 })
            .mockResolvedValueOnce({ ok: true, json: async () => makeResponse() });

        render(
            <UserTradesPerformanceTab userId="user-1" initialAccounts={BASE_ACCOUNTS} />
        );

        await waitFor(() => {
            expect(screen.getByRole("alert")).toBeTruthy();
        });

        fireEvent.click(screen.getByRole("button", { name: /Retry/i }));

        await waitFor(() => {
            expect(screen.getByText("Strong")).toBeTruthy();
        });
    });
});
