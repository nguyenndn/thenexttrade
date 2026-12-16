import { describe, it, expect, vi, beforeEach } from "vitest";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { getUserProAccess } from "@/lib/pro-access";
import { notifyAdminsOfNewAccount } from "@/lib/admin/admin-notification.server";
import {
    createTradingAccount,
    deleteTradingAccount,
    regenerateAccountKey,
    updateTradingAccount,
} from "./accounts";

const { mockSyncLicenseBackupOrQueue } = vi.hoisted(() => ({
    mockSyncLicenseBackupOrQueue: vi.fn(),
}));

vi.mock("@/lib/ea/license-github-sync-outbox.server", () => ({
    syncLicenseBackupOrQueue: mockSyncLicenseBackupOrQueue,
}));

vi.mock("@/lib/prisma", () => {
    const prismaMock: Record<string, unknown> = {
        $executeRaw: vi.fn(),
        tradingAccount: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            count: vi.fn(),
            delete: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
        },
        profile: {
            updateMany: vi.fn(),
        },
        proEntitlement: {
            deleteMany: vi.fn(),
            updateMany: vi.fn(),
        },
        vipRequest: {
            findMany: vi.fn(),
            updateMany: vi.fn(),
        },
        ibLead: {
            updateMany: vi.fn(),
        },
        importHistory: {
            updateMany: vi.fn(),
        },
        journalEntry: {
            count: vi.fn(),
            updateMany: vi.fn(),
        },
        traderInsightSnapshot: {
            deleteMany: vi.fn(),
        },
        improvementExperiment: {
            deleteMany: vi.fn(),
        },
        traderSignal: {
            deleteMany: vi.fn(),
        },
        coachActionPlan: {
            deleteMany: vi.fn(),
        },
        notification: {
            deleteMany: vi.fn(),
        },
        eALicense: {
            findFirst: vi.fn(),
            findMany: vi.fn(),
            count: vi.fn(),
            deleteMany: vi.fn(),
        },
        user: {
            findUnique: vi.fn(),
            update: vi.fn(),
        },
    };
    prismaMock.$transaction = vi.fn(
        async (
            arg:
                | Promise<unknown>[]
                | ((tx: typeof prismaMock) => Promise<unknown>)
        ) => (typeof arg === "function" ? arg(prismaMock) : Promise.all(arg))
    );
    return { prisma: prismaMock };
});

vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(),
}));

vi.mock("@/lib/pro-access", async () => {
    const actual = await vi.importActual<typeof import("@/lib/pro-access")>(
        "@/lib/pro-access"
    );
    return {
        ...actual,
        getUserProAccess: vi.fn(),
    };
});

vi.mock("@/lib/admin/admin-notification.server", () => ({
    notifyAdminsOfNewAccount: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
    revalidateTag: vi.fn(),
}));

describe("Trading Accounts Actions", () => {
    const mockUser = {
        id: "user-free-1",
        email: "free@example.com",
        name: "Free Trader",
    };

    beforeEach(() => {
        vi.clearAllMocks();
        (getAuthUser as any).mockResolvedValue(mockUser);
        (prisma.vipRequest.findMany as any).mockResolvedValue([]);
        mockSyncLicenseBackupOrQueue.mockResolvedValue({
            githubSynced: true,
            githubSkipped: false,
            sheetSynced: true,
            sheetSkipped: false,
        });
    });

    describe("createTradingAccount Quota Limits", () => {
        it("blocks creating a 4th Free account when user already has 3 accounts and is not Pro", async () => {
            (prisma.tradingAccount.count as any).mockResolvedValue(3);
            (getUserProAccess as any).mockResolvedValue({ isPro: false });

            const result = await createTradingAccount({
                name: "Fourth Account",
                broker: "IC Markets",
                server: "ICMarketsSC-Demo",
                accountNumber: "999888",
                balance: 1000,
                currency: "USD",
            });

            expect(result.error).toContain("Free tier is limited to 3 connected accounts");
            expect(prisma.tradingAccount.create).not.toHaveBeenCalled();
        });

        it("blocks creating a 4th account when user is on 7-Day Trial with 3 accounts", async () => {
            vi.mocked(prisma.tradingAccount.count).mockResolvedValue(3);
            vi.mocked(getUserProAccess).mockResolvedValue({
                isPro: true,
                status: "TRIAL",
                source: "PROMO",
                expiresAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
                trialInfo: {
                    isTrial: true,
                    daysRemaining: 5,
                    trialEndsAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
                },
                activeAccountCount: 3,
                accounts: [],
            });

            const result = await createTradingAccount({
                name: "Fourth Trial Account",
                broker: "IC Markets",
                server: "ICMarketsSC-Live",
                accountNumber: "999899",
                balance: 1000,
                currency: "USD",
            });

            expect(result.error).toContain("Free tier is limited to 3 connected accounts");
            expect(prisma.tradingAccount.create).not.toHaveBeenCalled();
        });

        it("allows creating an account when user has less than 3 accounts", async () => {
            (prisma.tradingAccount.count as any).mockResolvedValue(2);
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);
            (prisma.user.findUnique as any).mockResolvedValue({ syncApiKey: "EXISTING-SYNC-KEY" });

            const createdAccount = {
                id: "acc-3",
                userId: mockUser.id,
                name: "Third Account",
                broker: "IC Markets",
                balance: 500,
                createdAt: new Date(),
            };
            (prisma.tradingAccount.create as any).mockResolvedValue(createdAccount);

            const result = await createTradingAccount({
                name: "Third Account",
                broker: "IC Markets",
                server: "ICMarketsSC-Demo",
                accountNumber: "999889",
                balance: 500,
                currency: "USD",
            });

            expect(result.success).toBe(true);
            expect(prisma.tradingAccount.create).toHaveBeenCalled();
            expect(notifyAdminsOfNewAccount).toHaveBeenCalledWith(
                expect.objectContaining({
                    accountId: "acc-3",
                    userId: mockUser.id,
                    accountNumber: "999889",
                })
            );
        });

        it("allows creating a 4th Live account if user has Pro access", async () => {
            (prisma.tradingAccount.count as any).mockResolvedValue(3);
            (getUserProAccess as any).mockResolvedValue({ isPro: true });
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);
            (prisma.user.findUnique as any).mockResolvedValue({ syncApiKey: "EXISTING-SYNC-KEY" });

            const createdAccount = {
                id: "acc-4",
                userId: mockUser.id,
                name: "Fourth Account (Pro)",
                broker: "IC Markets",
                balance: 1000,
                createdAt: new Date(),
            };
            (prisma.tradingAccount.create as any).mockResolvedValue(createdAccount);

            const result = await createTradingAccount({
                name: "Fourth Account (Pro)",
                broker: "IC Markets",
                server: "ICMarketsSC-Live",
                accountNumber: "999890",
                balance: 1000,
                currency: "USD",
            });

            expect(result.success).toBe(true);
            expect(prisma.tradingAccount.create).toHaveBeenCalled();
        });

        it("blocks creating a 4th Demo account even when user has Pro access", async () => {
            (prisma.tradingAccount.count as any)
                .mockResolvedValueOnce(3)
                .mockResolvedValueOnce(3);
            (getUserProAccess as any).mockResolvedValue({ isPro: true });

            const result = await createTradingAccount({
                name: "Fourth Demo Account",
                broker: "IC Markets",
                server: "ICMarketsSC-Demo",
                accountNumber: "999891",
                balance: 1000,
                currency: "USD",
            });

            expect(result.error).toContain("3 active Demo accounts");
            expect(prisma.tradingAccount.create).not.toHaveBeenCalled();
        });

        it("rejects creating an account when user is not authenticated", async () => {
            (getAuthUser as any).mockResolvedValue(null);

            const result = await createTradingAccount({
                name: "Unauth Account",
                balance: 1000,
                currency: "USD",
            });

            expect(result.error).toBe("Unauthorized");
            expect(prisma.tradingAccount.create).not.toHaveBeenCalled();
        });

        it("rejects duplicate account number for the same user", async () => {
            (prisma.tradingAccount.count as any).mockResolvedValue(1);
            (prisma.tradingAccount.findFirst as any).mockResolvedValue({ id: "existing-acc" });

            const result = await createTradingAccount({
                name: "Duplicate Account",
                broker: "Exness",
                accountNumber: "123456",
                balance: 500,
                currency: "USD",
            });

            expect(result.error).toContain("An account with number 123456 already exists");
            expect(prisma.tradingAccount.create).not.toHaveBeenCalled();
        });

        it("rejects cross-user duplicate (broker, accountNumber) in createTradingAccount and acquires quota advisory lock", async () => {
            (prisma.tradingAccount.count as any).mockResolvedValue(1);
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce(null) // same-user check
                .mockResolvedValueOnce({ id: "other-user-acc" }); // cross-user check

            const result = await createTradingAccount({
                name: "Hijacked Exness",
                broker: "Exness",
                accountNumber: "452022125",
                balance: 500,
                currency: "USD",
            });

            expect(result.error).toContain("already registered by another user");
            expect(prisma.tradingAccount.create).not.toHaveBeenCalled();
            expect(
                (prisma as unknown as { $executeRaw: ReturnType<typeof vi.fn> })
                    .$executeRaw
            ).toHaveBeenCalledTimes(1);
        });

        it("blocks updateTradingAccount from switching a non-Demo account to a Demo server when 3 Demo accounts already exist", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValueOnce({
                id: "acc-non-demo",
                accountNumber: "111222",
                broker: "Exness",
                server: "Exness-MT5Real48",
                accountType: "REAL",
                currency: "USD",
                platform: "MT5",
                ibAttribution: "UNVERIFIED",
                totalTrades: 0,
                proEntitlement: null,
                _count: { journalEntries: 0 },
            });
            (prisma.eALicense.findFirst as any).mockResolvedValueOnce(null);
            (prisma.tradingAccount.count as any).mockResolvedValueOnce(3);

            const result = await updateTradingAccount("acc-non-demo", {
                name: "Converted Demo",
                broker: "Exness",
                server: "Exness-MT5Trial8",
                accountNumber: "111222",
                balance: 1000,
                currency: "USD",
            });

            expect(result.error).toContain("3 active Demo accounts");
            expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        });

        it("creates a new syncApiKey on user profile if user has none", async () => {
            (prisma.tradingAccount.count as any).mockResolvedValue(0);
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);
            (prisma.user.findUnique as any).mockResolvedValue({ syncApiKey: null });
            (prisma.user.update as any).mockResolvedValue({ id: mockUser.id });

            (prisma.tradingAccount.create as any).mockResolvedValue({
                id: "first-acc",
                userId: mockUser.id,
                name: "First Account",
                broker: "Vantage",
                balance: 100,
                createdAt: new Date(),
            });

            const result = await createTradingAccount({
                name: "First Account",
                broker: "Vantage",
                accountNumber: "111222",
                balance: 100,
                currency: "USD",
            });

            expect(result.success).toBe(true);
            expect(prisma.user.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: mockUser.id },
                    data: expect.objectContaining({
                        syncApiKey: expect.any(String),
                    }),
                })
            );
        });
    });

    describe("deleteTradingAccount", () => {
        it("returns Unauthorized when user is not authenticated", async () => {
            (getAuthUser as any).mockResolvedValue(null);

            const result = await deleteTradingAccount("acc-1");
            expect(result.error).toBe("Unauthorized");
            expect(prisma.tradingAccount.delete).not.toHaveBeenCalled();
        });

        it("deletes account belonging to user and purges stale coach artifacts when no accounts or closed trades remain", async () => {
            (prisma.tradingAccount.findUnique as any).mockResolvedValue({
                id: "acc-1",
                userId: mockUser.id,
            });
            (prisma.tradingAccount.count as any).mockResolvedValue(0);
            (prisma.journalEntry.count as any).mockResolvedValue(0);
            (prisma.tradingAccount.delete as any).mockResolvedValue({ id: "acc-1" });

            const result = await deleteTradingAccount("acc-1");
            expect(result.success).toBe(true);
            expect(prisma.tradingAccount.delete).toHaveBeenCalledWith({
                where: { id: "acc-1", userId: mockUser.id },
            });
            expect(prisma.traderInsightSnapshot.deleteMany).toHaveBeenCalledWith({
                where: { userId: mockUser.id },
            });
            expect(prisma.traderSignal.deleteMany).toHaveBeenCalledWith({
                where: { userId: mockUser.id },
            });
            expect(prisma.coachActionPlan.deleteMany).toHaveBeenCalledWith({
                where: { userId: mockUser.id },
            });
            expect(prisma.notification.deleteMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({ userId: mockUser.id }),
                })
            );
            expect(prisma.proEntitlement.deleteMany).not.toHaveBeenCalled();
            expect(prisma.proEntitlement.updateMany).toHaveBeenCalledWith({
                where: {
                    tradingAccountId: "acc-1",
                    status: { in: ["REVOKED", "EXPIRED"] },
                },
                data: { tradingAccountId: null },
            });
            expect(prisma.proEntitlement.updateMany).toHaveBeenCalledWith({
                where: {
                    tradingAccountId: "acc-1",
                    status: { in: ["ACTIVE", "GRACE"] },
                },
                data: { status: "REVOKED", tradingAccountId: null },
            });
        });

        it("deletes Google Sheet row when deleting a trading account with an APPROVED EALicense", async () => {
            (prisma.tradingAccount.findUnique as any).mockResolvedValue({
                id: "acc-approved",
                accountNumber: "600001145",
                broker: "Vantage",
                ibAttribution: "CONFIRMED",
                proEntitlement: { status: "ACTIVE" },
            });
            (prisma.eALicense.findMany as any).mockResolvedValue([
                { id: "lic-1", broker: "VANTAGE", status: "APPROVED" },
            ]);
            (prisma.eALicense.count as any).mockResolvedValue(0);
            (prisma.tradingAccount.count as any).mockResolvedValue(1);
            (prisma.journalEntry.count as any).mockResolvedValue(5);
            (prisma.tradingAccount.delete as any).mockResolvedValue({ id: "acc-approved" });

            const result = await deleteTradingAccount("acc-approved");
            expect(result.success).toBe(true);
            expect(mockSyncLicenseBackupOrQueue).toHaveBeenCalledWith(
                expect.objectContaining({
                    removedAccountNumber: "600001145",
                    removedBroker: "Vantage",
                    sheetOp: {
                        type: "delete",
                        accountNumber: "600001145",
                        broker: "Vantage",
                        note: "Trading account deleted by user",
                    },
                })
            );
        });

        it("sends Google Sheet delete when deleting an account with a matching EALicense and no remaining approved licenses", async () => {
            (prisma.tradingAccount.findUnique as any).mockResolvedValue({
                id: "acc-free",
                accountNumber: "253151099",
                broker: "Exness",
                ibAttribution: "UNVERIFIED",
                proEntitlement: null,
            });
            (prisma.eALicense.findMany as any).mockResolvedValue([
                { id: "lic-pending", broker: "EXNESS", status: "PENDING" },
            ]);
            (prisma.eALicense.count as any).mockResolvedValue(0);
            (prisma.tradingAccount.count as any).mockResolvedValue(1);
            (prisma.journalEntry.count as any).mockResolvedValue(0);
            (prisma.tradingAccount.delete as any).mockResolvedValue({ id: "acc-free" });

            const result = await deleteTradingAccount("acc-free");
            expect(result.success).toBe(true);
            expect(mockSyncLicenseBackupOrQueue).toHaveBeenCalledWith(
                expect.objectContaining({
                    removedAccountNumber: "253151099",
                    removedBroker: "Exness",
                    sheetOp: {
                        type: "delete",
                        accountNumber: "253151099",
                        broker: "Exness",
                        note: "Trading account deleted by user",
                    },
                })
            );
        });

        it("marks matching PENDING VipRequest (by tradingAccountId or same-broker accountNumber) as CANCELLED while preserving historical rows and revalidating admin routes", async () => {
            (prisma.tradingAccount.findUnique as any).mockResolvedValue({
                id: "acc-pending",
                accountNumber: "123123123123",
                broker: "EXNESS",
                ibAttribution: "UNVERIFIED",
                proEntitlement: null,
            });
            (prisma.eALicense.findMany as any).mockResolvedValue([]);
            (prisma.vipRequest.findMany as any).mockResolvedValue([
                {
                    id: "vip-linked",
                    tradingAccountId: "acc-pending",
                    broker: "EXNESS",
                },
                {
                    id: "vip-unlinked-same-broker",
                    tradingAccountId: null,
                    broker: "Exness",
                },
            ]);
            (prisma.tradingAccount.count as any).mockResolvedValue(1);
            (prisma.journalEntry.count as any).mockResolvedValue(0);
            (prisma.tradingAccount.delete as any).mockResolvedValue({
                id: "acc-pending",
            });

            const result = await deleteTradingAccount("acc-pending");

            expect(result.success).toBe(true);
            expect(prisma.vipRequest.updateMany).toHaveBeenCalledWith({
                where: {
                    id: { in: ["vip-linked", "vip-unlinked-same-broker"] },
                    status: "PENDING",
                },
                data: {
                    status: "CANCELLED",
                    tradingAccountId: null,
                    adminNote: "Cancelled by user (trading account deleted)",
                },
            });
            expect(prisma.vipRequest.updateMany).toHaveBeenCalledWith({
                where: { tradingAccountId: "acc-pending" },
                data: { tradingAccountId: null },
            });
            expect(revalidatePath).toHaveBeenCalledWith("/admin");
            expect(revalidatePath).toHaveBeenCalledWith("/admin/ib");
            expect(revalidatePath).toHaveBeenCalledWith("/admin/ib/pipeline");
            expect(revalidatePath).toHaveBeenCalledWith(
                `/admin/users/${mockUser.id}`
            );
        });

        it("does NOT cancel an unlinked PENDING VipRequest from a different broker when accountNumber collides", async () => {
            (prisma.tradingAccount.findUnique as any).mockResolvedValue({
                id: "acc-exness",
                accountNumber: "123123123123",
                broker: "Exness",
                ibAttribution: "UNVERIFIED",
                proEntitlement: null,
            });
            (prisma.eALicense.findMany as any).mockResolvedValue([]);
            (prisma.vipRequest.findMany as any).mockResolvedValue([
                {
                    id: "vip-vantage-other",
                    tradingAccountId: null,
                    broker: "Vantage",
                },
            ]);
            (prisma.tradingAccount.count as any).mockResolvedValue(1);
            (prisma.journalEntry.count as any).mockResolvedValue(0);
            (prisma.tradingAccount.delete as any).mockResolvedValue({
                id: "acc-exness",
            });

            const result = await deleteTradingAccount("acc-exness");

            expect(result.success).toBe(true);
            expect(prisma.vipRequest.updateMany).toHaveBeenCalledTimes(1);
            expect(prisma.vipRequest.updateMany).toHaveBeenCalledWith({
                where: { tradingAccountId: "acc-exness" },
                data: { tradingAccountId: null },
            });
        });
    });

    describe("regenerateAccountKey", () => {
        it("rejects unapproved accounts before mutating apiKey", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue({
                id: "acc-unapproved",
                accountNumber: "600001145",
                broker: "Vantage",
                ibAttribution: "UNVERIFIED",
                proEntitlement: null,
            });
            (prisma.eALicense.findMany as any).mockResolvedValue([]);

            const result = await regenerateAccountKey("acc-unapproved");

            expect(result).toEqual({
                error: "License key unlocks after Admin approval.",
            });
            expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        });

        it("rejects accounts with a revoked license even if ibAttribution is VERIFIED", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue({
                id: "acc-revoked",
                accountNumber: "600001146",
                broker: "Vantage",
                ibAttribution: "VERIFIED",
                proEntitlement: null,
            });
            (prisma.eALicense.findMany as any).mockResolvedValue([
                {
                    broker: "VANTAGE",
                    status: "SUSPENDED",
                    expiryDate: null,
                },
            ]);

            const result = await regenerateAccountKey("acc-revoked");

            expect(result).toEqual({
                error: "License key unlocks after Admin approval.",
            });
            expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        });

        it("regenerates apiKey for an approved account", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue({
                id: "acc-approved",
                accountNumber: "600001147",
                broker: "Vantage",
                ibAttribution: "UNVERIFIED",
                proEntitlement: null,
            });
            (prisma.eALicense.findMany as any).mockResolvedValue([
                {
                    broker: "VANTAGE",
                    status: "APPROVED",
                    expiryDate: null,
                },
            ]);
            (prisma.tradingAccount.update as any).mockResolvedValue({
                id: "acc-approved",
            });

            const result = await regenerateAccountKey("acc-approved");

            expect(result.success).toBe(true);
            expect(typeof result.apiKey).toBe("string");
            expect(prisma.tradingAccount.update).toHaveBeenCalledWith({
                where: { id: "acc-approved", userId: mockUser.id },
                data: { apiKey: expect.any(String) },
            });
        });
    });
});
