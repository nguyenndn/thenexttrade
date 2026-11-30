import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { format, startOfMonth } from "date-fns";

const {
    mockRedirect,
    mockCookiesGet,
    mockRouterPush,
    mockRouterReplace,
    mockPathname,
    state,
} = vi.hoisted(() => ({
    mockRedirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT:${url}`);
    }),
    mockCookiesGet: vi.fn(),
    mockRouterPush: vi.fn(),
    mockRouterReplace: vi.fn(),
    mockPathname: vi.fn(() => "/dashboard/journal"),
    state: {
        searchParams: new URLSearchParams(),
    },
}));

vi.mock("next/navigation", () => ({
    redirect: mockRedirect,
    useRouter: () => ({
        push: mockRouterPush,
        replace: mockRouterReplace,
    }),
    usePathname: () => mockPathname(),
    useSearchParams: () => state.searchParams,
}));

vi.mock("next/headers", () => ({
    cookies: vi.fn(async () => ({
        get: mockCookiesGet,
    })),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        tradingAccount: {
            findMany: vi.fn(async () => [
                {
                    id: "acc-1",
                    timezone: "Etc/UTC",
                    currency: "USD",
                    server: "ICMarketsSC-Demo",
                },
            ]),
        },
        journalEntry: {
            findMany: vi.fn(async () => []),
        },
        user: { findUnique: vi.fn() },
        userDashboard: { findMany: vi.fn(async () => []) },
        tradingReport: { findFirst: vi.fn() },
        coachActionPlan: { findFirst: vi.fn() },
    },
}));

vi.mock("@/lib/analytics-queries", () => ({
    getCachedDashboardStats: vi.fn(),
    getDailyPerformance: vi.fn(async () => []),
    getSymbolPerformance: vi.fn(async () => []),
    getTopTrades: vi.fn(async () => ({ best: [], worst: [] })),
    getLotDistribution: vi.fn(async () => []),
    getSessionPerformance: vi.fn(async () => []),
    getDayOfWeekPerformance: vi.fn(async () => []),
    getIntradayPerformance: vi.fn(async () => []),
}));

vi.mock("@/lib/smart-analytics", () => ({ getIntelligenceData: vi.fn() }));
vi.mock("@/lib/activation/activation.server", () => ({ getActivationState: vi.fn() }));
vi.mock("@/lib/coach/signal-engine.server", () => ({
    computeTraderSignals: vi.fn(),
    persistTraderSignals: vi.fn(),
}));
vi.mock("@/lib/coach/lesson-recommendations.server", () => ({
    getLearningRecommendations: vi.fn(),
}));
vi.mock("@/lib/onboarding/first-session.server", () => ({
    getFirstSessionState: vi.fn(),
}));
vi.mock("@/lib/milestones/milestones.server", () => ({
    checkAndTriggerMilestones: vi.fn(),
}));
vi.mock("@/lib/reports/weekly-review-eligibility", () => ({
    getWeeklyReviewEligibility: vi.fn(),
}));
vi.mock("@/lib/trader-growth/orchestrator.server", () => ({
    getTraderGrowthViewModel: vi.fn(),
}));
vi.mock("@/lib/coach/coach-notifications.server", () => ({
    triggerCoachNotifications: vi.fn(),
}));

vi.mock("@/components/providers/SampleModeProvider", () => ({
    useSampleMode: () => ({ isSampleMode: false }),
}));

vi.mock("@/components/dashboard/AccountSelector", () => ({
    AccountSelector: () => <div data-testid="account-selector-mock" />,
}));

import { resolveAccountAndDates } from "./dashboard-data.server";
import { DashboardFilter } from "@/components/dashboard/DashboardFilter";

describe("All Time date filter (range=all)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockCookiesGet.mockReturnValue(undefined);
        state.searchParams = new URLSearchParams();
        window.history.replaceState({}, "", "/dashboard/journal");
    });

    afterEach(() => {
        cleanup();
    });

    it("resolveAccountAndDates keeps All Time unbounded when range=all without redirecting", async () => {
        const result = await resolveAccountAndDates("user-1", {
            accountId: "acc-1",
            range: "all",
        });

        expect(mockRedirect).not.toHaveBeenCalled();
        expect(result).toMatchObject({
            accountId: "acc-1",
            currentAccountId: "acc-1",
            isAllTime: true,
            fromParam: undefined,
            toParam: undefined,
            startDate: undefined,
            endDate: undefined,
        });
    });

    it("resolveAccountAndDates defaults missing range/from/to to startOfMonth -> today redirect", async () => {
        const now = new Date();
        const expectedFrom = format(startOfMonth(now), "yyyy-MM-dd");
        const expectedTo = format(now, "yyyy-MM-dd");

        await expect(
            resolveAccountAndDates("user-1", { accountId: "acc-1" })
        ).rejects.toThrow(
            `NEXT_REDIRECT:/dashboard?accountId=acc-1&from=${expectedFrom}&to=${expectedTo}`
        );

        expect(mockRedirect).toHaveBeenCalledTimes(1);
    });

    it("DashboardFilter renders 'All Time' and does not inject from/to when mounted with range=all", () => {
        const query = "accountId=acc-1&range=all";
        state.searchParams = new URLSearchParams(query);
        window.history.replaceState({}, "", `/dashboard/journal?${query}`);

        render(<DashboardFilter currentAccountId="acc-1" />);

        expect(screen.getByText("All Time")).toBeTruthy();
        expect(mockRouterReplace).not.toHaveBeenCalled();
    });

    it("DashboardFilter writes range=all (and strips from/to) when 'All Time' preset is applied", () => {
        const query = "accountId=acc-1&from=2026-11-01&to=2026-11-30&page=3";
        state.searchParams = new URLSearchParams(query);
        window.history.replaceState({}, "", `/dashboard/journal?${query}`);

        render(<DashboardFilter currentAccountId="acc-1" />);

        // Open desktop DateRangePicker popover
        const trigger = screen
            .getAllByRole("button")
            .find((btn) => btn.textContent?.includes("Nov"));
        expect(trigger).toBeTruthy();
        fireEvent.click(trigger!);

        // Click the "All Time" static range preset, then Apply
        const allTimeButtons = screen.getAllByText("All Time");
        fireEvent.click(allTimeButtons[allTimeButtons.length - 1]);

        const applyButtons = screen.getAllByRole("button", { name: "Apply" });
        fireEvent.click(applyButtons[applyButtons.length - 1]);

        expect(mockRouterPush).toHaveBeenCalledTimes(1);
        const pushedUrl = mockRouterPush.mock.calls[0][0] as string;
        const pushedParams = new URLSearchParams(pushedUrl.replace(/^\?/, ""));
        expect(pushedParams.get("accountId")).toBe("acc-1");
        expect(pushedParams.get("range")).toBe("all");
        expect(pushedParams.has("from")).toBe(false);
        expect(pushedParams.has("to")).toBe(false);
        expect(pushedParams.get("page")).toBe("1");
    });
});
