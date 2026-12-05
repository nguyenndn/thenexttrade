import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    checkUserQuota,
    reserveAiRequest,
    scopeAiRequestId,
    sweepStaleAiRequests,
    STALE_REQUEST_THRESHOLD_MS,
} from "./quota-service";
import { prisma } from "@/lib/prisma";
import { getUserProAccess } from "@/lib/pro-access";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        aiRequest: {
            count: vi.fn(),
            updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        $transaction: vi.fn(),
    },
}));

vi.mock("@/lib/pro-access", () => ({
    getUserProAccess: vi.fn(),
}));

describe("Quota Service", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("allows request if under quota (free user)", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: false });
        (prisma.aiRequest.count as any).mockResolvedValue(2);

        const res = await checkUserQuota("user-1");
        expect(res.hasQuota).toBe(true);
        expect(res.isPro).toBe(false);
        expect(res.dailyLimit).toBe(10);
        expect(res.usedToday).toBe(2);
        expect(res.remainingToday).toBe(8);
    });

    it("rejects request if over quota (free user)", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: false });
        (prisma.aiRequest.count as any).mockResolvedValue(10);

        const res = await checkUserQuota("user-1");
        expect(res.hasQuota).toBe(false);
        expect(res.remainingToday).toBe(0);
    });

    it("allows request if under quota (pro user)", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: true });
        (prisma.aiRequest.count as any).mockResolvedValue(49);

        const res = await checkUserQuota("user-1");
        expect(res.hasQuota).toBe(true);
        expect(res.isPro).toBe(true);
        expect(res.dailyLimit).toBe(50);
        expect(res.usedToday).toBe(49);
        expect(res.remainingToday).toBe(1);
    });

    it("rejects request if over quota (pro user)", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: true });
        (prisma.aiRequest.count as any).mockResolvedValue(50);

        const res = await checkUserQuota("user-1");
        expect(res.hasQuota).toBe(false);
        expect(res.remainingToday).toBe(0);
    });

    it("gives trial users the normal Pro daily limit", async () => {
        (getUserProAccess as any).mockResolvedValue({
            isPro: true,
            status: "TRIAL",
            trialInfo: { isTrial: true },
        });
        (prisma.aiRequest.count as any).mockResolvedValue(49);

        const res = await checkUserQuota("user-trial");
        expect(res.hasQuota).toBe(true);
        expect(res.isPro).toBe(true);
        expect(res.dailyLimit).toBe(50);
        expect(res.usedToday).toBe(49);
        expect(res.remainingToday).toBe(1);
    });

    it("counts only requests that consumed quota", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: false });
        (prisma.aiRequest.count as any).mockResolvedValue(0);

        await checkUserQuota("user-filter");

        expect(prisma.aiRequest.count).toHaveBeenCalledWith({
            where: expect.objectContaining({
                userId: "user-filter",
                OR: [
                    {
                        status: {
                            in: ["ROUTING", "CALLING_PROVIDER", "COMPLETED"],
                        },
                    },
                    { status: "REJECTED", errorCode: "SAFETY_REJECTED" },
                    {
                        status: "FAILED",
                        attempts: { some: { latencyMs: { gt: 0 } } },
                    },
                ],
            }),
        });
    });

    it("acquires a database lock before reserving quota", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: false });
        const tx = {
            $executeRaw: vi.fn().mockResolvedValue(1),
            aiRequest: {
                findUnique: vi.fn().mockResolvedValue(null),
                updateMany: vi.fn().mockResolvedValue({ count: 0 }),
                count: vi.fn().mockResolvedValue(9),
                create: vi.fn().mockResolvedValue({ id: "db-request-1" }),
            },
        };
        (prisma.$transaction as any).mockImplementation(async (callback: any) =>
            callback(tx)
        );

        const result = await reserveAiRequest({
            requestId: "request-lock",
            userId: "user-lock",
            symbol: "XAUUSD",
            timeframe: "M15",
            analysisMode: "SCALPING",
            promptVersion: "1.0",
        });

        expect(tx.$executeRaw).toHaveBeenCalledOnce();
        expect(tx.aiRequest.count).toHaveBeenCalledOnce();
        expect(tx.aiRequest.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                requestId: "request-lock",
                taskKey: "TRADE_ANALYSIS",
                status: "ROUTING",
            }),
        });
        expect(result).toMatchObject({
            status: "RESERVED",
            quota: { usedToday: 10, remainingToday: 0 },
        });
    });

    it("self-heals stale ROUTING requests before counting quota", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: false });
        const tx = {
            $executeRaw: vi.fn().mockResolvedValue(1),
            aiRequest: {
                findUnique: vi.fn().mockResolvedValue(null),
                updateMany: vi.fn().mockResolvedValue({ count: 3 }),
                count: vi.fn().mockResolvedValue(2),
                create: vi.fn().mockResolvedValue({ id: "db-request-heal" }),
            },
        };
        (prisma.$transaction as any).mockImplementation(async (callback: any) =>
            callback(tx)
        );

        const result = await reserveAiRequest({
            requestId: "request-heal",
            userId: "user-heal",
            symbol: "XAUUSD",
            timeframe: "M15",
            analysisMode: "SCALPING",
            promptVersion: "1.0",
        });

        // Stale ROUTING/CALLING_PROVIDER rows for THIS user, older than the
        // threshold, are marked FAILED before the count that consumes quota.
        expect(tx.aiRequest.updateMany).toHaveBeenCalledWith({
            where: expect.objectContaining({
                userId: "user-heal",
                status: { in: ["ROUTING", "CALLING_PROVIDER"] },
                createdAt: { lt: expect.any(Date) },
            }),
            data: expect.objectContaining({
                status: "FAILED",
                errorCode: "STALE_ORPHANED_REQUEST",
            }),
        });
        // The count runs AFTER the sweep and sees the freed slot.
        expect(tx.aiRequest.count).toHaveBeenCalledOnce();
        expect(result).toMatchObject({
            status: "RESERVED",
            quota: { usedToday: 3, remainingToday: 7 },
        });
    });

    it("sweepStaleAiRequests marks stale in-flight rows globally as FAILED", async () => {
        (prisma.aiRequest.updateMany as any).mockResolvedValueOnce({
            count: 5,
        });

        const cleared = await sweepStaleAiRequests();

        expect(cleared).toBe(5);
        expect(prisma.aiRequest.updateMany).toHaveBeenCalledWith({
            where: expect.objectContaining({
                status: { in: ["ROUTING", "CALLING_PROVIDER"] },
                createdAt: { lt: expect.any(Date) },
            }),
            data: expect.objectContaining({
                status: "FAILED",
                errorCode: "STALE_ORPHANED_REQUEST",
            }),
        });
        // A user-scoped sweep passes the userId through.
        (prisma.aiRequest.updateMany as any).mockResolvedValueOnce({
            count: 1,
        });
        await sweepStaleAiRequests("user-scoped");
        expect(prisma.aiRequest.updateMany).toHaveBeenLastCalledWith({
            where: expect.objectContaining({ userId: "user-scoped" }),
            data: expect.objectContaining({ status: "FAILED" }),
        });
        expect(STALE_REQUEST_THRESHOLD_MS).toBe(15 * 60 * 1000);
    });

    it("returns QUOTA_EXCEEDED when daily limit is reached", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: false });
        const tx = {
            $executeRaw: vi.fn().mockResolvedValue(1),
            aiRequest: {
                findUnique: vi.fn().mockResolvedValue(null),
                updateMany: vi.fn().mockResolvedValue({ count: 0 }),
                count: vi.fn().mockResolvedValue(10),
                create: vi.fn(),
            },
        };
        (prisma.$transaction as any).mockImplementation(async (callback: any) =>
            callback(tx)
        );

        const result = await reserveAiRequest({
            requestId: "request-over-limit",
            userId: "user-limit",
            symbol: "XAUUSD",
            timeframe: "M15",
            analysisMode: "SCALPING",
            promptVersion: "1.0",
            taskKey: "TRADE_ANALYSIS",
        });

        expect(result).toMatchObject({
            status: "QUOTA_EXCEEDED",
            quota: { isPro: false, dailyLimit: 10, usedToday: 10, remainingToday: 0 },
        });
        expect(tx.aiRequest.create).not.toHaveBeenCalled();
    });

    it("namespaces clientRequestId per user when namespaceByUser is enabled", async () => {
        (getUserProAccess as any).mockResolvedValue({ isPro: false });
        const seenIds = new Set<string>();
        const tx = {
            $executeRaw: vi.fn().mockResolvedValue(1),
            aiRequest: {
                findUnique: vi.fn(async ({ where }: { where: { requestId: string } }) =>
                    seenIds.has(where.requestId)
                        ? { id: "existing", requestId: where.requestId }
                        : null
                ),
                updateMany: vi.fn().mockResolvedValue({ count: 0 }),
                count: vi.fn().mockResolvedValue(0),
                create: vi.fn(async ({ data }: { data: { requestId: string } }) => {
                    seenIds.add(data.requestId);
                    return { id: `row:${data.requestId}` };
                }),
            },
        };
        (prisma.$transaction as any).mockImplementation(async (callback: any) =>
            callback(tx)
        );

        expect(scopeAiRequestId("user-a", "req-1")).toBe("user-a:req-1");
        expect(scopeAiRequestId("user-a", "user-a:req-1")).toBe("user-a:req-1");

        const resA = await reserveAiRequest({
            requestId: "shared-client-id",
            userId: "user-a",
            symbol: "XAUUSD",
            analysisMode: "MANUAL",
            promptVersion: "1.1",
            namespaceByUser: true,
        });
        const resB = await reserveAiRequest({
            requestId: "shared-client-id",
            userId: "user-b",
            symbol: "XAUUSD",
            analysisMode: "MANUAL",
            promptVersion: "1.1",
            namespaceByUser: true,
        });
        const resADup = await reserveAiRequest({
            requestId: "shared-client-id",
            userId: "user-a",
            symbol: "XAUUSD",
            analysisMode: "MANUAL",
            promptVersion: "1.1",
            namespaceByUser: true,
        });

        expect(resA.status).toBe("RESERVED");
        expect(resB.status).toBe("RESERVED");
        expect(resADup.status).toBe("DUPLICATE");
        expect(tx.aiRequest.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                requestId: "user-a:shared-client-id",
            }),
        });
        expect(tx.aiRequest.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                requestId: "user-b:shared-client-id",
            }),
        });
    });
});
