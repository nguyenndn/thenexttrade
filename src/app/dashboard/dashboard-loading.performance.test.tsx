import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthUser } from "@/lib/auth-cache";
import { getUserTradingDataState } from "@/lib/trading-data-state";
import { getUserDashboards } from "@/actions/dashboard";
import { resolveAccountAndDates, getEmptyDashboardData, getFullDashboardData } from "./dashboard-data.server";
import { getKeyStats, getDailyPerformance } from "@/lib/analytics-queries";
import { calculatePsychologyDiagnostic } from "@/lib/analytics/psychology-engine.server";
import DashboardPage from "./page";
import AnalyticsPage from "./analytics/page";

vi.mock("@/lib/auth-cache", () => ({ getAuthUser: vi.fn() }));
vi.mock("@/lib/trading-data-state", () => ({ getUserTradingDataState: vi.fn() }));
vi.mock("@/actions/dashboard", () => ({ getUserDashboards: vi.fn() }));
vi.mock("./dashboard-data.server", () => ({ resolveAccountAndDates: vi.fn(), getEmptyDashboardData: vi.fn(), getFullDashboardData: vi.fn() }));
vi.mock("./DashboardClient", () => ({ default: () => null }));
vi.mock("@/components/analytics/AnalyticsDashboard", () => ({ AnalyticsDashboard: () => null, AnalyticsLoadingSkeleton: () => null }));
vi.mock("@/components/analytics/TradingPsychologyPanel", () => ({ TradingPsychologyPanel: () => null }));
vi.mock("@/components/analytics/IntradayHeatmapChart", () => ({ IntradayHeatmapChart: () => null }));
vi.mock("@/lib/analytics/psychology-engine.server", () => ({ calculatePsychologyDiagnostic: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {
    tradingAccount: { findMany: vi.fn(async () => []) },
    journalEntry: { findMany: vi.fn(async () => []) },
} }));
vi.mock("@/lib/analytics-queries", () => ({
    getKeyStats: vi.fn(), getDailyPerformance: vi.fn(),
    getSymbolPerformance: vi.fn(async () => []), getDayOfWeekPerformance: vi.fn(async () => []),
    getCurrentStreak: vi.fn(async () => ({ currentStreak: 0, maxWinStreak: 0, maxLossStreak: 0 })),
}));

function loadAsyncChild(tree: ReactNode, name: string): Promise<ReactNode> {
    let loader: ReactElement<Record<string, unknown>> | undefined;
    const visit = (node: ReactNode) => Children.forEach(node, child => {
        if (!isValidElement<Record<string, unknown>>(child)) return;
        if (typeof child.type === "function" && child.type.name === name) loader = child;
        else visit(child.props.children as ReactNode);
    });
    visit(tree);
    if (!loader || typeof loader.type !== "function") throw new Error(`Missing loader: ${name}`);
    return (loader.type as (props: Record<string, unknown>) => Promise<ReactNode>)(loader.props);
}

describe("dashboard route query scheduling", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue({ id: "owner" } as never);
        vi.mocked(getUserTradingDataState).mockResolvedValue({ tradeCount: 0, hasTradeData: false } as never);
        vi.mocked(getUserDashboards).mockResolvedValue([]);
        vi.mocked(getEmptyDashboardData).mockResolvedValue({} as never);
        vi.mocked(getKeyStats).mockResolvedValue({ totalTrades: 20, totalPnL: 100, grossProfit: 120, avgWin: 10, avgLoss: 5 } as never);
        vi.mocked(getDailyPerformance).mockResolvedValue([]);
        vi.mocked(calculatePsychologyDiagnostic).mockResolvedValue({ heatmap: [] } as never);
    });

    it("starts dashboard state and layouts before account resolution finishes", async () => {
        let resolveAccount!: (value: never) => void;
        vi.mocked(resolveAccountAndDates).mockReturnValue(new Promise(resolve => { resolveAccount = resolve; }));
        const tree = await DashboardPage({ searchParams: Promise.resolve({}) });
        const request = loadAsyncChild(tree, "DashboardLoader");
        await vi.waitFor(() => expect(getUserDashboards).toHaveBeenCalledTimes(1));
        expect(getUserTradingDataState).toHaveBeenCalledWith("owner");
        expect(getEmptyDashboardData).not.toHaveBeenCalled();
        resolveAccount({ accountId: "all" } as never);
        await request;
        expect(getEmptyDashboardData).toHaveBeenCalledTimes(1);
        expect(getFullDashboardData).not.toHaveBeenCalled();
    });

    it("starts psychology as soon as counts are ready while performance series are still loading", async () => {
        let resolveDaily!: (value: never[]) => void;
        vi.mocked(getDailyPerformance).mockReturnValue(new Promise(resolve => { resolveDaily = resolve; }));
        const tree = await AnalyticsPage({ searchParams: Promise.resolve({ accountId: "all" }) });
        const request = loadAsyncChild(tree, "AnalyticsDataWrapper");
        await vi.waitFor(() => expect(calculatePsychologyDiagnostic).toHaveBeenCalledTimes(1));
        expect(getKeyStats).toHaveBeenCalledTimes(1);
        resolveDaily([]);
        await expect(request).resolves.toBeDefined();
    });

    it("does not request psychology diagnostics for an empty account", async () => {
        vi.mocked(getKeyStats).mockResolvedValue({ totalTrades: 0 } as never);
        const tree = await AnalyticsPage({ searchParams: Promise.resolve({ accountId: "all" }) });
        await loadAsyncChild(tree, "AnalyticsDataWrapper");
        expect(calculatePsychologyDiagnostic).not.toHaveBeenCalled();
    });
});
