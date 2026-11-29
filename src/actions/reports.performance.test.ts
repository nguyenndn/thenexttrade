import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { getUserProAccess } from "@/lib/pro-access";
import { generateWeeklyActionPlan } from "@/lib/coach/weekly-action-plan.server";
import { getReports } from "./reports";

vi.mock("@/lib/prisma", () => ({ prisma: {
    tradingReport: { findMany: vi.fn(), count: vi.fn() },
    coachActionPlan: { findMany: vi.fn() },
} }));
vi.mock("@/lib/auth-cache", () => ({ getAuthUser: vi.fn() }));
vi.mock("@/lib/pro-access", () => ({ getUserProAccess: vi.fn() }));
vi.mock("@/lib/edge-awards", () => ({ recordEdgeEventOnce: vi.fn() }));
vi.mock("@/lib/coach/weekly-action-plan.server", () => ({ generateWeeklyActionPlan: vi.fn() }));

const report = (id: string) => ({
    id, periodStart: new Date("2026-11-01T00:00:00Z"),
    periodEnd: new Date("2026-11-08T00:00:00Z"), createdAt: new Date("2026-11-08T00:00:00Z"),
});

describe("report loading concurrency and access gates", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue({ id: "owner" } as never);
        vi.mocked(prisma.tradingReport.findMany).mockResolvedValue([report("report-1"), report("report-2")] as never);
        vi.mocked(prisma.tradingReport.count).mockResolvedValue(2);
        vi.mocked(prisma.coachActionPlan.findMany).mockResolvedValue([]);
        vi.mocked(getUserProAccess).mockResolvedValue({ isPro: false } as never);
        vi.mocked(generateWeeklyActionPlan).mockResolvedValue(report("new-plan") as never);
    });

    it("starts the access check while reports are still loading and keeps free users out of AI generation", async () => {
        let resolveReports!: (rows: never[]) => void;
        vi.mocked(prisma.tradingReport.findMany).mockReturnValue(new Promise(resolve => { resolveReports = resolve; }) as never);
        const request = getReports("WEEKLY");
        await vi.waitFor(() => expect(getUserProAccess).toHaveBeenCalledWith("owner"));
        expect(prisma.coachActionPlan.findMany).not.toHaveBeenCalled();
        resolveReports([report("report-1")] as never[]);
        const result = await request;
        expect(result.reports).toHaveLength(1);
        expect(generateWeeklyActionPlan).not.toHaveBeenCalled();
        expect(prisma.tradingReport.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { userId: "owner", type: "WEEKLY" },
        }));
    });

    it("generates at most the newest missing weekly plan for Pro users", async () => {
        vi.mocked(getUserProAccess).mockResolvedValue({ isPro: true } as never);
        await getReports("WEEKLY");
        expect(generateWeeklyActionPlan).toHaveBeenCalledTimes(1);
        expect(generateWeeklyActionPlan).toHaveBeenCalledWith("owner", "report-1");
    });

    it("preserves pagination and authentication without triggering extra generation", async () => {
        vi.mocked(getUserProAccess).mockResolvedValue({ isPro: true } as never);
        await getReports("WEEKLY", 2, 10);
        expect(prisma.tradingReport.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10 }));
        expect(generateWeeklyActionPlan).not.toHaveBeenCalled();
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue(null);
        expect(await getReports("MONTHLY")).toEqual({ reports: [], total: 0 });
        expect(getUserProAccess).not.toHaveBeenCalled();
        expect(prisma.tradingReport.findMany).not.toHaveBeenCalled();
    });
});
