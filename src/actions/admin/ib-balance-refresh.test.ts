import path from "path";
import { createRequire } from "module";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    listRealAccountsForBalanceRefresh,
    refreshSingleRealAccountBalance,
    getBalanceRefreshJobStatus,
    startBalanceRefreshBackgroundJob,
    stopBalanceRefreshBackgroundJob,
} from "./ib-balance-refresh";
import { resetBalanceRefreshJobForTest } from "@/lib/admin/ib-balance-refresh-state";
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

    beforeEach(async () => {
        vi.clearAllMocks();
        await resetBalanceRefreshJobForTest();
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

        it("auto-heals poisoned DB currency USD to USC for RoboForex-Pro 1:2000 with balance > 10000", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
                id: "acc-robo-cent",
                userId: "user-1",
                accountNumber: "6600123",
                server: "RoboForex-Pro",
                broker: "RoboForex",
                currency: "USD",
                leverage: "1:2000",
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
                    balance: 32944.04,
                    equity: 32944.04,
                    currency: "USD",
                    server: "RoboForex-Pro",
                    broker: "RoboForex Ltd",
                    leverage: 2000,
                    accountTradeMode: 2,
                    accountTradeModeSource: "MT5_NATIVE",
                },
            });

            const res = await refreshSingleRealAccountBalance("acc-robo-cent");

            expect(res).toEqual({
                ok: true,
                accountId: "acc-robo-cent",
                accountNumber: "6600123",
                balance: 32944.04,
                equity: 32944.04,
                currency: "USC",
                resolvedAccountType: "REAL",
            });

            expect(prisma.tradingAccount.update).toHaveBeenCalledWith({
                where: { id: "acc-robo-cent" },
                data: expect.objectContaining({
                    currency: "USC",
                    balance: 32944.04,
                    equity: 32944.04,
                }),
            });

            expect(
                prisma.tradingAccountCapitalSnapshot.create
            ).toHaveBeenCalledWith({
                data: {
                    tradingAccountId: "acc-robo-cent",
                    balance: 32944.04,
                    equity: 32944.04,
                    currency: "USC",
                    source: "ADMIN_VERIFY_BALANCE",
                },
            });
        });

        it("does not heal RoboForex-Pro to USC when balance <= 10000 even at leverage 2000", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
                id: "acc-robo-std",
                userId: "user-1",
                accountNumber: "6600456",
                server: "RoboForex-Pro",
                broker: "RoboForex",
                currency: "USD",
                leverage: "1:2000",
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
                    balance: 5000,
                    equity: 5000,
                    currency: "USD",
                    server: "RoboForex-Pro",
                    broker: "RoboForex Ltd",
                    leverage: 2000,
                    accountTradeMode: 2,
                    accountTradeModeSource: "MT5_NATIVE",
                },
            });

            const res = await refreshSingleRealAccountBalance("acc-robo-std");

            expect(res).toMatchObject({
                ok: true,
                currency: "USD",
            });
            expect(prisma.tradingAccount.update).toHaveBeenCalledWith({
                where: { id: "acc-robo-std" },
                data: expect.objectContaining({
                    currency: "USD",
                }),
            });
        });
    });

    describe("background job execution", () => {
        function createDeferred<T>() {
            let resolve!: (value: T) => void;
            const promise = new Promise<T>((r) => {
                resolve = r;
            });
            return { promise, resolve };
        }

        async function flushMicrotasks(rounds = 10) {
            for (let i = 0; i < rounds; i += 1) {
                await Promise.resolve();
            }
        }

        it("rejects background job actions when verifyAdminSession fails", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: false,
                status: 401,
                error: "Unauthorized",
            });

            expect(await getBalanceRefreshJobStatus()).toEqual({
                ok: false,
                error: "Unauthorized",
            });
            expect(await startBalanceRefreshBackgroundJob()).toEqual({
                ok: false,
                error: "Unauthorized",
            });
            expect(await stopBalanceRefreshBackgroundJob()).toEqual({
                ok: false,
                error: "Unauthorized",
            });
            expect(prisma.tradingAccount.findMany).not.toHaveBeenCalled();
        });

        it("marks COMPLETED immediately when no eligible accounts exist", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([] as never);

            const res = await startBalanceRefreshBackgroundJob();
            expect(res.ok).toBe(true);
            if (!res.ok) return;

            expect(res.alreadyRunning).toBe(false);
            expect(res.job.status).toBe("COMPLETED");
            expect(res.job.total).toBe(0);
            expect(res.job.completedAt).toEqual(expect.any(String));
        });

        it("returns immediately while accounts execute detached without calling verifyAdminSession per account", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
                {
                    id: "acc-bg-1",
                    accountNumber: "11001",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                    accountType: "REAL",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
                {
                    id: "acc-bg-2",
                    accountNumber: "11002",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                    accountType: "REAL",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
            ] as never);

            vi.mocked(prisma.tradingAccount.findUnique).mockImplementation(
                (async (args: { where: { id: string } }) => ({
                    id: args.where.id,
                    userId: "user-1",
                    accountNumber: args.where.id === "acc-bg-1" ? "11001" : "11002",
                    server: "Exness-MT5Real5",
                    broker: "Exness",
                    currency: "USD",
                    accountType: "REAL",
                })) as never
            );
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

            const d1 = createDeferred<{
                success: boolean;
                syncEnvelope?: Record<string, unknown>;
                errorCode?: string;
                error?: string;
            }>();
            const d2 = createDeferred<{
                success: boolean;
                syncEnvelope?: Record<string, unknown>;
                errorCode?: string;
                error?: string;
            }>();

            mockStep2
                .mockImplementationOnce(() => d1.promise)
                .mockImplementationOnce(() => d2.promise);

            const startRes = await startBalanceRefreshBackgroundJob();
            expect(startRes.ok).toBe(true);
            if (!startRes.ok) return;

            expect(startRes.alreadyRunning).toBe(false);
            expect(startRes.job.status).toBe("RUNNING");
            expect(startRes.job.total).toBe(2);
            expect(startRes.job.checked).toBe(0);
            expect(startRes.job.completedAt).toBeNull();

            // Wait for both detached workers to reach step2GetHistoryAndSync
            await vi.waitFor(() => {
                expect(mockStep2).toHaveBeenCalledTimes(2);
            });

            // verifyAdminSession must only have been called once (for startBalanceRefreshBackgroundJob), NEVER per account
            expect(verifyAdminSession).toHaveBeenCalledTimes(1);

            d1.resolve({
                success: true,
                syncEnvelope: {
                    balance: 1000,
                    equity: 1000,
                    currency: "USD",
                    server: "Exness-MT5Real5",
                    broker: "Exness",
                    accountTradeMode: 2,
                    accountTradeModeSource: "MT5_NATIVE",
                },
            });
            d2.resolve({
                success: false,
                errorCode: "AUTH_FAILED",
                error: "Invalid password",
            });

            await vi.waitFor(async () => {
                const statusRes = await getBalanceRefreshJobStatus();
                expect(statusRes.ok).toBe(true);
                if (!statusRes.ok) return;
                expect(statusRes.job.status).toBe("COMPLETED");
            });

            const finalRes = await getBalanceRefreshJobStatus();
            expect(finalRes.ok).toBe(true);
            if (!finalRes.ok) return;

            expect(finalRes.job.checked).toBe(2);
            expect(finalRes.job.ok).toBe(1);
            expect(finalRes.job.err).toBe(1);
            expect(finalRes.job.completedAt).toEqual(expect.any(String));
        });

        it("returns alreadyRunning: true idempotently when a job is already running", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
                {
                    id: "acc-idem-1",
                    accountNumber: "12001",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                    accountType: "REAL",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
            ] as never);
            vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
                id: "acc-idem-1",
                userId: "user-1",
                accountNumber: "12001",
                server: "Exness-MT5Real5",
                broker: "Exness",
                currency: "USD",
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

            const deferred = createDeferred<Record<string, unknown>>();
            mockStep2.mockImplementationOnce(() => deferred.promise);

            const first = await startBalanceRefreshBackgroundJob();
            expect(first.ok).toBe(true);
            if (!first.ok) return;
            expect(first.alreadyRunning).toBe(false);

            const second = await startBalanceRefreshBackgroundJob();
            expect(second.ok).toBe(true);
            if (!second.ok) return;
            expect(second.alreadyRunning).toBe(true);
            expect(second.job.runId).toBe(first.job.runId);
            expect(prisma.tradingAccount.findMany).toHaveBeenCalledTimes(1);

            deferred.resolve({
                success: true,
                syncEnvelope: {
                    balance: 500,
                    equity: 500,
                    currency: "USD",
                    server: "Exness-MT5Real5",
                    broker: "Exness",
                    accountTradeMode: 2,
                    accountTradeModeSource: "MT5_NATIVE",
                },
            });
            await flushMicrotasks(15);
        });

        it("cancels mid-run via stopBalanceRefreshBackgroundJob and stops picking remaining accounts", async () => {
            vi.mocked(verifyAdminSession).mockResolvedValue({
                ok: true,
                id: "admin-1",
            });
            vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
                {
                    id: "acc-stop-1",
                    accountNumber: "13001",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                    accountType: "REAL",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
                {
                    id: "acc-stop-2",
                    accountNumber: "13002",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                    accountType: "REAL",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
                {
                    id: "acc-stop-3",
                    accountNumber: "13003",
                    broker: "Exness",
                    server: "Exness-MT5Real5",
                    accountType: "REAL",
                    syncSource: "CLOUD_WORKER",
                    lastHeartbeat: null,
                },
            ] as never);

            vi.mocked(prisma.tradingAccount.findUnique).mockImplementation(
                (async (args: { where: { id: string } }) => ({
                    id: args.where.id,
                    userId: "user-1",
                    accountNumber: args.where.id,
                    server: "Exness-MT5Real5",
                    broker: "Exness",
                    currency: "USD",
                    accountType: "REAL",
                })) as never
            );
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

            const d1 = createDeferred<Record<string, unknown>>();
            const d2 = createDeferred<Record<string, unknown>>();
            mockStep2
                .mockImplementationOnce(() => d1.promise)
                .mockImplementationOnce(() => d2.promise);

            const startRes = await startBalanceRefreshBackgroundJob();
            expect(startRes.ok).toBe(true);

            // Wait for 2 concurrent workers to pick up first 2 accounts
            await vi.waitFor(() => {
                expect(mockStep2).toHaveBeenCalledTimes(2);
            });

            const stopRes = await stopBalanceRefreshBackgroundJob();
            expect(stopRes.ok).toBe(true);
            if (!stopRes.ok) return;
            expect(stopRes.job.status).toBe("STOPPING");

            const envelope = {
                success: true,
                syncEnvelope: {
                    balance: 250,
                    equity: 250,
                    currency: "USD",
                    server: "Exness-MT5Real5",
                    broker: "Exness",
                    accountTradeMode: 2,
                    accountTradeModeSource: "MT5_NATIVE",
                },
            };
            d1.resolve(envelope);
            d2.resolve(envelope);

            await vi.waitFor(async () => {
                const statusRes = await getBalanceRefreshJobStatus();
                expect(statusRes.ok).toBe(true);
                if (!statusRes.ok) return;
                expect(statusRes.job.status).toBe("STOPPED");
            });

            const finalRes = await getBalanceRefreshJobStatus();
            expect(finalRes.ok).toBe(true);
            if (!finalRes.ok) return;

            expect(finalRes.job.total).toBe(3);
            expect(finalRes.job.checked).toBe(2);
            expect(finalRes.job.ok).toBe(2);
            expect(finalRes.job.err).toBe(0);
            expect(finalRes.job.completedAt).toEqual(expect.any(String));
            expect(mockStep2).toHaveBeenCalledTimes(2);
        });
    });
});
