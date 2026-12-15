import path from "path";
import { createRequire } from "module";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    listRealAccountsForBalanceRefresh,
    refreshSingleRealAccountBalance,
} from "./ib-balance-refresh";
import { prisma } from "@/lib/prisma";
import { verifyAdminSession } from "@/lib/auth-cache";
import { getInvestorPasswordForAccount } from "@/lib/credentials/investor-password.server";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        tradingAccount: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            update: vi.fn(),
        },
        mt5ImportJob: {
            create: vi.fn(),
            update: vi.fn(),
        },
        tradingAccountCapitalSnapshot: {
            create: vi.fn(),
        },
        journalEntry: {
            create: vi.fn(),
            createMany: vi.fn(),
            upsert: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            deleteMany: vi.fn(),
        },
    },
}));

vi.mock("@/lib/auth-cache", () => ({
    verifyAdminSession: vi.fn(),
}));

vi.mock("@/lib/credentials/investor-password.server", () => ({
    getInvestorPasswordForAccount: vi.fn(),
}));

const nodeRequire = createRequire(import.meta.url);
const cloudSyncModPath = path.join(process.cwd(), "mt5-cloud-sync", "index.js");
const { CloudSyncService } = nodeRequire(cloudSyncModPath) as {
    CloudSyncService: {
        getInstance: () => {
            step2GetHistoryAndSync: (params: Record<string, unknown>) => Promise<unknown>;
        };
    };
};

describe("Admin IB Balance Refresh Actions", () => {
    const mockStep2 = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(CloudSyncService, "getInstance").mockReturnValue({
            step2GetHistoryAndSync: mockStep2,
        });
    });

    describe("Admin authorization", () => {
        it("rejects listRealAccountsForBalanceRefresh when verifyAdminSession fails", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: false,
                status: 401,
                error: "Unauthorized",
            });

            const res = await listRealAccountsForBalanceRefresh();
            expect(res).toEqual({ ok: false, error: "Unauthorized" });
            expect(prisma.tradingAccount.findMany).not.toHaveBeenCalled();
        });

        it("rejects refreshSingleRealAccountBalance when verifyAdminSession fails", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: false,
                status: 403,
                error: "Forbidden: Admin access required",
            });

            const res = await refreshSingleRealAccountBalance("acc-1");
            expect(res).toEqual({ ok: false, error: "Unauthorized" });
            expect(prisma.tradingAccount.findUnique).not.toHaveBeenCalled();
        });
    });

    describe("listRealAccountsForBalanceRefresh", () => {
        it("excludes demo/contest accounts and skips fresh EA heartbeats", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });

            const now = Date.now();
            vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
                {
                    id: "acc-demo-type",
                    accountNumber: "1001",
                    broker: "Exness",
                    server: "Exness-MT5Real",
                    accountType: "DEMO",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
                {
                    id: "acc-demo-server",
                    accountNumber: "1002",
                    broker: "Exness",
                    server: "Exness-MT5Trial",
                    accountType: "REAL",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
                {
                    id: "acc-contest",
                    accountNumber: "1003",
                    broker: "Exness",
                    server: "Exness-MT5Real",
                    accountType: "CONTEST",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
                {
                    id: "acc-fresh-ea",
                    accountNumber: "2001",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                    accountType: "REAL",
                    syncSource: "EA",
                    lastHeartbeat: new Date(now - 5 * 60_000),
                },
                {
                    id: "acc-stale-ea",
                    accountNumber: "2002",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                    accountType: "REAL",
                    syncSource: "EA",
                    lastHeartbeat: new Date(now - 90 * 60_000),
                },
                {
                    id: "acc-cloud-recent",
                    accountNumber: "2003",
                    broker: "IC Markets",
                    server: "ICMarketsSC-MT5-2",
                    accountType: "REAL",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: new Date(now - 5 * 60_000),
                },
            ] as never);

            const res = await listRealAccountsForBalanceRefresh();
            expect(res.ok).toBe(true);
            if (!res.ok) return;

            expect(res.totalEligible).toBe(3);
            expect(res.skippedFreshEa).toBe(1);
            expect(res.accounts).toEqual([
                {
                    id: "acc-stale-ea",
                    accountNumber: "2002",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                },
                {
                    id: "acc-cloud-recent",
                    accountNumber: "2003",
                    broker: "IC Markets",
                    server: "ICMarketsSC-MT5-2",
                },
            ]);
        });
    });

    describe("refreshSingleRealAccountBalance", () => {
        it("rejects demo accounts without calling CloudSync or writing jobs", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
                id: "acc-demo",
                userId: "user-1",
                accountNumber: "555111",
                server: "Exness-MT5Demo",
                broker: "Exness",
                currency: "USD",
                accountType: "DEMO",
            } as never);

            const res = await refreshSingleRealAccountBalance("acc-demo");
            expect(res.ok).toBe(false);
            expect(getInvestorPasswordForAccount).not.toHaveBeenCalled();
            expect(prisma.mt5ImportJob.create).not.toHaveBeenCalled();
            expect(mockStep2).not.toHaveBeenCalled();
        });

        it("fails cleanly when investor password retrieval fails", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
                id: "acc-1",
                userId: "user-1",
                accountNumber: "888999",
                server: "Exness-MT5Real5",
                broker: "Exness",
                currency: "USD",
                accountType: "REAL",
            } as never);
            vi.mocked(getInvestorPasswordForAccount).mockResolvedValue({
                ok: false,
                reason: "NO_CREDENTIALS",
            });

            const res = await refreshSingleRealAccountBalance("acc-1");
            expect(res.ok).toBe(false);
            expect(prisma.mt5ImportJob.create).not.toHaveBeenCalled();
            expect(mockStep2).not.toHaveBeenCalled();
        });

        it("runs verifyOnly: true, updates balance & capital snapshot, preserves USC, and never writes JournalEntry", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
                id: "acc-cent",
                userId: "user-1",
                accountNumber: "777001",
                server: "Exness-MT5Real9",
                broker: "Exness",
                currency: "USC",
                accountType: "REAL",
            } as never);
            vi.mocked(getInvestorPasswordForAccount).mockResolvedValue({
                ok: true,
                password: "InvestorPassword1!",
            });
            vi.mocked(prisma.mt5ImportJob.create).mockResolvedValue({} as never);
            vi.mocked(prisma.tradingAccount.update).mockResolvedValue({} as never);
            vi.mocked(
                prisma.tradingAccountCapitalSnapshot.create
            ).mockResolvedValue({} as never);
            vi.mocked(prisma.mt5ImportJob.update).mockResolvedValue({} as never);

            mockStep2.mockResolvedValue({
                success: true,
                syncEnvelope: {
                    balance: 250000,
                    equity: 248500,
                    currency: "USD",
                    server: "Exness-MT5Real9",
                    broker: "Exness",
                    leverage: "1:500",
                    accountTradeMode: 2,
                    accountTradeModeSource: "MT5_NATIVE",
                },
            });

            const res = await refreshSingleRealAccountBalance("acc-cent");

            expect(res).toEqual({
                ok: true,
                accountId: "acc-cent",
                accountNumber: "777001",
                balance: 250000,
                equity: 248500,
                currency: "USC",
                resolvedAccountType: "REAL",
            });

            expect(mockStep2).toHaveBeenCalledWith(
                expect.objectContaining({
                    serverName: "Exness-MT5Real9",
                    login: "777001",
                    password: "InvestorPassword1!",
                    period: null,
                    limit: 1,
                    autoPush: false,
                    verifyOnly: true,
                })
            );

            expect(prisma.mt5ImportJob.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    id: expect.stringMatching(/^verify_adm_/),
                    userId: "user-1",
                    accountId: "acc-cent",
                    mode: "VERIFY_ONLY",
                    status: "PROCESSING",
                    progressPercent: 25,
                    message: "Admin live balance check...",
                }),
            });

            expect(prisma.tradingAccount.update).toHaveBeenCalledWith({
                where: { id: "acc-cent" },
                data: expect.objectContaining({
                    balance: 250000,
                    equity: 248500,
                    currency: "USC",
                    server: "Exness-MT5Real9",
                    accountType: "REAL",
                    status: "CONNECTED",
                    lastSync: expect.any(Date),
                    lastHeartbeat: expect.any(Date),
                }),
            });

            expect(
                prisma.tradingAccountCapitalSnapshot.create
            ).toHaveBeenCalledWith({
                data: {
                    tradingAccountId: "acc-cent",
                    balance: 250000,
                    equity: 248500,
                    currency: "USC",
                    source: "ADMIN_VERIFY_BALANCE",
                },
            });

            expect(prisma.mt5ImportJob.update).toHaveBeenCalledWith({
                where: { id: expect.stringMatching(/^verify_adm_/) },
                data: expect.objectContaining({
                    status: "COMPLETED",
                    progressPercent: 100,
                    dealsReceived: 0,
                    message: "Admin VERIFY_ONLY balance updated.",
                    completedAt: expect.any(Date),
                }),
            });

            // CRITICAL: NEVER write or delete JournalEntry rows
            expect(prisma.journalEntry.create).not.toHaveBeenCalled();
            expect(prisma.journalEntry.createMany).not.toHaveBeenCalled();
            expect(prisma.journalEntry.upsert).not.toHaveBeenCalled();
            expect(prisma.journalEntry.update).not.toHaveBeenCalled();
            expect(prisma.journalEntry.delete).not.toHaveBeenCalled();
            expect(prisma.journalEntry.deleteMany).not.toHaveBeenCalled();
        });

        it("persists FAILED mt5ImportJob when CloudSync verification fails", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
                id: "acc-fail",
                userId: "user-2",
                accountNumber: "999001",
                server: "ICMarketsSC-MT5-2",
                broker: "IC Markets",
                currency: "USD",
                accountType: "REAL",
            } as never);
            vi.mocked(getInvestorPasswordForAccount).mockResolvedValue({
                ok: true,
                password: "WrongPassword",
            });
            vi.mocked(prisma.mt5ImportJob.create).mockResolvedValue({} as never);
            vi.mocked(prisma.mt5ImportJob.update).mockResolvedValue({} as never);

            mockStep2.mockResolvedValue({
                success: false,
                errorCode: "AUTH_FAILED",
                error: "Invalid investor password",
            });

            const res = await refreshSingleRealAccountBalance("acc-fail");

            expect(res.ok).toBe(false);
            if (!res.ok) {
                expect(res.error).toContain("ICMarketsSC-MT5-2");
            }
            expect(prisma.mt5ImportJob.update).toHaveBeenCalledWith({
                where: { id: expect.stringMatching(/^verify_adm_/) },
                data: expect.objectContaining({
                    status: "FAILED",
                    errorCode: "AUTH_FAILED",
                    errorMessage: expect.stringContaining("ICMarketsSC-MT5-2"),
                    completedAt: expect.any(Date),
                }),
            });
            expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
            expect(
                prisma.tradingAccountCapitalSnapshot.create
            ).not.toHaveBeenCalled();
        });
    });
});
