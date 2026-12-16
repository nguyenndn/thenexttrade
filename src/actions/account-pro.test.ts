import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { verifyTurnstile } from "@/lib/turnstile";
import {
    notifyAdminsOfExnessAutoApprove,
    notifyAdminsOfNewAccount,
    notifyAdminsOfVipRequest,
} from "@/lib/admin/admin-notification.server";
import { tryAutoApproveExnessRealAccount } from "@/lib/ea/exness-auto-approve.server";
import { getUserProAccess } from "@/lib/pro-access";
import { revalidatePath } from "next/cache";
import {
    createPartnerProAccount,
    saveOptionalVipTelegramId,
    upgradeToPartnerPro,
} from "./account-pro";

vi.mock("@/lib/prisma", () => {
    const prismaMock: Record<string, unknown> = {
        $executeRaw: vi.fn(),
        tradingAccount: {
            findFirst: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            count: vi.fn(),
        },
        proEntitlement: {
            findFirst: vi.fn(),
            update: vi.fn(),
            create: vi.fn(),
        },
        vipRequest: {
            findFirst: vi.fn(),
            create: vi.fn(),
        },
        profile: {
            upsert: vi.fn(),
        },
    };
    prismaMock.$transaction = vi.fn(
        async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock)
    );
    return { prisma: prismaMock };
});

vi.mock("@/lib/pro-access", async () => {
    const actual = await vi.importActual<typeof import("@/lib/pro-access")>(
        "@/lib/pro-access"
    );
    return {
        ...actual,
        getUserProAccess: vi.fn(),
    };
});

vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(),
}));

vi.mock("@/lib/turnstile", () => ({
    verifyTurnstile: vi.fn(),
}));

vi.mock("@/lib/admin/admin-notification.server", () => ({
    notifyAdminsOfExnessAutoApprove: vi.fn().mockResolvedValue(undefined),
    notifyAdminsOfNewAccount: vi.fn().mockResolvedValue(undefined),
    notifyAdminsOfVipRequest: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/ea/exness-auto-approve.server", () => ({
    tryAutoApproveExnessRealAccount: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
}));

vi.mock("@/lib/utils/api-key", () => ({
    generateApiKey: vi.fn().mockReturnValue("MOCK-API-KEY"),
}));

vi.mock("@/actions/ib-lead", () => ({
    linkIbLeadToVipRequest: vi.fn().mockResolvedValue(undefined),
}));

describe("Partner Pro Account Actions", () => {
    const mockUser = {
        id: "user-123",
        email: "trader@example.com",
        name: "Trader Test",
    };

    beforeEach(() => {
        vi.clearAllMocks();
        (getAuthUser as any).mockResolvedValue(mockUser);
        (verifyTurnstile as any).mockResolvedValue({ success: true });
        (tryAutoApproveExnessRealAccount as any).mockReset();
        (tryAutoApproveExnessRealAccount as any).mockResolvedValue({
            outcome: "SKIPPED",
            reason: "UNCONFIGURED",
        });
        (getUserProAccess as any).mockResolvedValue({
            isPro: false,
            status: "NONE",
            source: null,
            expiresAt: null,
            policyState: "PAUSED",
            activeAccountCount: 0,
            accounts: [],
        });
    });

    describe("createPartnerProAccount", () => {
        it("returns Unauthorized when user is not logged in", async () => {
            (getAuthUser as any).mockResolvedValue(null);

            const formData = new FormData();
            formData.set("broker", "ULTIMAMARKETS");
            formData.set("accountNumber", "924399");

            const result = await createPartnerProAccount(formData);
            expect(result.error).toBe("Unauthorized");
        });

        it("fails when Cloudflare Turnstile verification fails", async () => {
            (verifyTurnstile as any).mockResolvedValue({
                success: false,
                error: "Captcha failed",
            });

            const formData = new FormData();
            formData.set("broker", "ULTIMAMARKETS");
            formData.set("accountNumber", "924399");
            formData.set("cf-turnstile-response", "invalid-token");

            const result = await createPartnerProAccount(formData);
            expect(result.error).toContain("Captcha failed");
        });

        it("rejects if account number is already registered under another user", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue({
                id: "other-user-acc",
                userId: "other-user-999",
            });

            const formData = new FormData();
            formData.set("broker", "ULTIMAMARKETS");
            formData.set("accountNumber", "924399");
            formData.set("balance", "1000");
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("fullName", "Trader Test");
            formData.set("country", "VN");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await createPartnerProAccount(formData);
            expect(result.error).toContain("already registered by another user");
        });

        it("allows creating a new Partner Pro account when user has an unlinked Pro for a DIFFERENT account", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);
            (prisma.proEntitlement.findFirst as any).mockResolvedValue(null);
            (prisma.vipRequest.findFirst as any).mockResolvedValue(null);

            (prisma.tradingAccount.create as any).mockResolvedValue({
                id: "new-account-id",
                userId: mockUser.id,
                broker: "ULTIMAMARKETS",
                accountNumber: "924399",
                createdAt: new Date(),
            });

            (prisma.vipRequest.create as any).mockResolvedValue({
                id: "vip-req-id",
            });

            const formData = new FormData();
            formData.set("broker", "ULTIMAMARKETS");
            formData.set("accountNumber", "924399");
            formData.set("balance", "100000");
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("fullName", "Trader Test");
            formData.set("country", "VN");
            formData.set("registrationType", "NEW_ACCOUNT");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await createPartnerProAccount(formData);

            expect(result.error).toBeUndefined();
            expect(result.success).toBe(true);
            expect(result.accountId).toBe("new-account-id");
            expect(prisma.vipRequest.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        registrationType: "NEW_ACCOUNT",
                    }),
                })
            );
            expect(notifyAdminsOfVipRequest).toHaveBeenCalledOnce();
            expect(notifyAdminsOfNewAccount).toHaveBeenCalledOnce();
        });

        it("persists IB_TRANSFER registrationType when submitting an existing-account IB transfer", async () => {
            const formData = new FormData();
            formData.set("broker", "EXNESS");
            formData.set("accountNumber", "881122");
            formData.set("balance", "500");
            formData.set("email", "transfer@example.com");
            formData.set("telegramId", "@transfer");
            formData.set("fullName", "Transfer Trader");
            formData.set("country", "VN");
            formData.set("registrationType", "IB_TRANSFER");
            formData.set("cf-turnstile-response", "mock-token");

            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);
            (prisma.proEntitlement.findFirst as any).mockResolvedValue(null);
            (prisma.vipRequest.findFirst as any).mockResolvedValue(null);
            (prisma.tradingAccount.create as any).mockResolvedValue({
                id: "transfer-acc-id",
                userId: mockUser.id,
                broker: "EXNESS",
                accountNumber: "881122",
                createdAt: new Date(),
            });
            (prisma.vipRequest.create as any).mockResolvedValue({
                id: "vip-transfer-req-id",
            });

            const transferResult = await createPartnerProAccount(formData);
            expect(transferResult.success).toBe(true);
            expect(prisma.vipRequest.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        registrationType: "IB_TRANSFER",
                    }),
                })
            );
        });

        it("auto-links entitlement immediately when adding an account matching an unlinked approved Pro record", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);

            (prisma.proEntitlement.findFirst as any).mockResolvedValue({
                id: "unlinked-pro-ent-id",
                status: "ACTIVE",
                broker: "ULTIMAMARKETS",
                accountNumber: "924399",
            });
            (prisma.vipRequest.findFirst as any).mockResolvedValue(null);

            (prisma.tradingAccount.create as any).mockResolvedValue({
                id: "created-acc-id",
                userId: mockUser.id,
                broker: "ULTIMAMARKETS",
                accountNumber: "924399",
            });

            (prisma.proEntitlement.update as any).mockResolvedValue({
                id: "unlinked-pro-ent-id",
                tradingAccountId: "created-acc-id",
            });

            const formData = new FormData();
            formData.set("broker", "ULTIMAMARKETS");
            formData.set("accountNumber", "924399");
            formData.set("balance", "50000");
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("fullName", "Trader Test");
            formData.set("country", "VN");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await createPartnerProAccount(formData);

            expect(result.success).toBe(true);
            expect(result.accountId).toBe("created-acc-id");
            expect(prisma.vipRequest.create).not.toHaveBeenCalled();
            expect(notifyAdminsOfNewAccount).toHaveBeenCalledOnce();
            expect(notifyAdminsOfVipRequest).not.toHaveBeenCalled();
            expect(prisma.proEntitlement.update).toHaveBeenCalledWith({
                where: { id: "unlinked-pro-ent-id" },
                data: { tradingAccountId: "created-acc-id" },
            });
        });

        it("blocks duplicate pending VipRequest for the same broker & account number", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);
            (prisma.proEntitlement.findFirst as any).mockResolvedValue(null);

            (prisma.vipRequest.findFirst as any).mockResolvedValue({
                id: "existing-pending-id",
                status: "PENDING",
            });

            const formData = new FormData();
            formData.set("broker", "ULTIMAMARKETS");
            formData.set("accountNumber", "924399");
            formData.set("balance", "50000");
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("fullName", "Trader Test");
            formData.set("country", "VN");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await createPartnerProAccount(formData);

            expect(result.error).toContain("pending verification request");
        });

        it("blocks Demo server submissions in createPartnerProAccount without creating TradingAccount or VipRequest", async () => {
            const formData = new FormData();
            formData.set("broker", "ULTIMAMARKETS");
            formData.set("accountNumber", "924399");
            formData.set("balance", "10000");
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("fullName", "Trader Test");
            formData.set("country", "VN");
            formData.set("server", "UltimaMarkets-Demo");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await createPartnerProAccount(formData);

            expect(result.error).toContain("Demo accounts are not eligible for Partner Pro");
            expect(prisma.tradingAccount.create).not.toHaveBeenCalled();
            expect(prisma.vipRequest.create).not.toHaveBeenCalled();
            expect(tryAutoApproveExnessRealAccount).not.toHaveBeenCalled();
        });

        it("auto-approves Exness REAL account and notifies admins via notifyAdminsOfExnessAutoApprove", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);
            (prisma.proEntitlement.findFirst as any).mockResolvedValue(null);
            (prisma.vipRequest.findFirst as any).mockResolvedValue(null);
            (prisma.tradingAccount.create as any).mockResolvedValue({
                id: "exness-acc-1",
                userId: mockUser.id,
                broker: "EXNESS",
                accountNumber: "452022125",
            });
            (prisma.vipRequest.create as any).mockResolvedValue({
                id: "vip-exness-1",
            });
            (tryAutoApproveExnessRealAccount as any).mockResolvedValueOnce({
                outcome: "APPROVED",
                licenseId: "lic-exness-1",
                tradingAccountId: "exness-acc-1",
                vipRequestId: "vip-exness-1",
                verification: {
                    outcome: "FOUND",
                    source: "CLIENT_ACCOUNTS_REPORT",
                    accountNumber: "452022125",
                    partnerCode: "p_123",
                    clientUid: "uid_9",
                    clientAccountType: "Standard",
                    volumeLots: 12.5,
                    rewardUsd: 45,
                },
            });

            const formData = new FormData();
            formData.set("broker", "EXNESS");
            formData.set("accountNumber", "452022125");
            formData.set("balance", "1000");
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("fullName", "Trader Test");
            formData.set("country", "VN");
            formData.set("server", "Exness-MT5Real48");
            formData.set("verifiedAccountType", "REAL");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await createPartnerProAccount(formData);

            expect(result).toEqual({
                success: true,
                accountId: "exness-acc-1",
                apiKey: "MOCK-API-KEY",
                isNewAccount: true,
                autoApproved: true,
                exnessStatus: "APPROVED",
            });
            expect(tryAutoApproveExnessRealAccount).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: mockUser.id,
                    accountNumber: "452022125",
                    broker: "EXNESS",
                    server: "Exness-MT5Real48",
                    accountType: "REAL",
                    tradingAccountId: "exness-acc-1",
                    vipRequestId: "vip-exness-1",
                })
            );
            expect(notifyAdminsOfExnessAutoApprove).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: mockUser.id,
                    accountNumber: "452022125",
                    broker: "EXNESS",
                    partnerCode: "p_123",
                    volumeLots: 12.5,
                    rewardAmount: 45,
                    vipRequestId: "vip-exness-1",
                    sourceFlow: "vip_request",
                })
            );
            expect(notifyAdminsOfVipRequest).not.toHaveBeenCalled();
            expect(revalidatePath).toHaveBeenCalledWith("/admin/trading-systems");
            expect(revalidatePath).toHaveBeenCalledWith("/admin/trading-systems/accounts");
            expect(revalidatePath).toHaveBeenCalledWith("/admin/ib/traders");
        });

        it("ignores client-supplied verifiedAccountType=REAL when existing DB account is DEMO", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({
                    id: "existing-demo-acc",
                    server: "Exness-MT5Real48",
                    accountType: "DEMO",
                });

            const formData = new FormData();
            formData.set("broker", "EXNESS");
            formData.set("accountNumber", "452022125");
            formData.set("balance", "1000");
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("fullName", "Trader Test");
            formData.set("country", "VN");
            formData.set("verifiedAccountType", "REAL");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await createPartnerProAccount(formData);
            expect(result.error).toContain("Demo accounts are not eligible");
            expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
            expect(prisma.vipRequest.create).not.toHaveBeenCalled();
            expect(tryAutoApproveExnessRealAccount).not.toHaveBeenCalled();
        });

        it("keeps Exness REAL request PENDING and passes exnessStatusNote when Exness API returns NOT_FOUND", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);
            (prisma.proEntitlement.findFirst as any).mockResolvedValue(null);
            (prisma.vipRequest.findFirst as any).mockResolvedValue(null);
            (prisma.tradingAccount.create as any).mockResolvedValue({
                id: "exness-acc-2",
                userId: mockUser.id,
                broker: "EXNESS",
                accountNumber: "999888777",
            });
            (prisma.vipRequest.create as any).mockResolvedValue({
                id: "vip-exness-2",
            });
            (tryAutoApproveExnessRealAccount as any).mockResolvedValueOnce({
                outcome: "NOT_FOUND",
                note: "Exness API: NOT FOUND",
                verification: {
                    outcome: "NOT_FOUND",
                    accountNumber: "999888777",
                },
            });

            const formData = new FormData();
            formData.set("broker", "EXNESS");
            formData.set("accountNumber", "999888777");
            formData.set("balance", "500");
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("fullName", "Trader Test");
            formData.set("country", "VN");
            formData.set("server", "Exness-MT5Real48");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await createPartnerProAccount(formData);

            expect(result).toEqual({
                success: true,
                accountId: "exness-acc-2",
                apiKey: "MOCK-API-KEY",
                isNewAccount: true,
                autoApproved: false,
                exnessStatus: "NOT_FOUND",
            });
            expect(notifyAdminsOfExnessAutoApprove).not.toHaveBeenCalled();
            expect(notifyAdminsOfVipRequest).toHaveBeenCalledWith(
                expect.objectContaining({
                    vipRequestId: "vip-exness-2",
                    exnessStatusNote: "Exness API: NOT FOUND",
                })
            );
        });
    });

    describe("upgradeToPartnerPro", () => {
        it("returns Unauthorized when user is not logged in", async () => {
            (getAuthUser as any).mockResolvedValue(null);

            const formData = new FormData();
            const result = await upgradeToPartnerPro("acc-1", formData);
            expect(result.error).toBe("Unauthorized");
        });

        it("returns error when target trading account does not exist", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue(null);

            const formData = new FormData();
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("non-existent-acc", formData);
            expect(result.error).toBe("Account not found");
        });

        it("returns error when target trading account is missing a supported broker", async () => {
            (prisma.tradingAccount.findFirst as any).mockResolvedValue({
                id: "acc-missing-info",
                broker: null,
                accountNumber: null,
            });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("acc-missing-info", formData);
            expect(result.error).toContain("missing a supported broker");
        });

        it("returns error when target account already has active Partner Pro access", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce({
                    id: "acc-already-pro",
                    broker: "Exness",
                    accountNumber: "257342963",
                })
                .mockResolvedValueOnce(null);

            (prisma.proEntitlement.findFirst as any).mockResolvedValueOnce({
                id: "existing-active-ent",
                status: "ACTIVE",
            });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("acc-already-pro", formData);
            expect(result.error).toContain("already has active Pro access");
        });

        it("rejects upgradeToPartnerPro when (broker, accountNumber) is registered by another user", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce({
                    id: "acc-dupe-upgrade",
                    broker: "Exness",
                    accountNumber: "257342963",
                    balance: 500,
                })
                .mockResolvedValueOnce({
                    id: "other-user-exness-acc",
                });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("acc-dupe-upgrade", formData);
            expect(result.error).toContain("already registered by another user");
            expect(prisma.vipRequest.create).not.toHaveBeenCalled();
        });

        it("auto-links unlinked Pro record when upgrading an account", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce({
                    id: "existing-free-acc-id",
                    broker: "Vantage",
                    accountNumber: "12345678",
                    balance: 500,
                })
                .mockResolvedValueOnce(null);

            (prisma.proEntitlement.findFirst as any)
                .mockResolvedValueOnce(null) // existingPro check
                .mockResolvedValueOnce({
                    id: "unlinked-ent-1",
                    status: "ACTIVE",
                    broker: "VANTAGE",
                    accountNumber: "12345678",
                }); // unlinkedPro check

            (prisma.proEntitlement.update as any).mockResolvedValue({
                id: "unlinked-ent-1",
                tradingAccountId: "existing-free-acc-id",
            });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("existing-free-acc-id", formData);

            expect(result.success).toBe(true);
            expect(result.accountId).toBe("existing-free-acc-id");
            expect(prisma.vipRequest.create).not.toHaveBeenCalled();
            expect(notifyAdminsOfNewAccount).toHaveBeenCalledOnce();
            expect(notifyAdminsOfVipRequest).not.toHaveBeenCalled();
            expect(prisma.proEntitlement.update).toHaveBeenCalledWith({
                where: { id: "unlinked-ent-1" },
                data: { tradingAccountId: "existing-free-acc-id" },
            });
        });

        it("creates a new VIP request when upgrading an account with no pre-existing entitlement", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce({
                    id: "free-acc-upgrade",
                    broker: "Exness",
                    accountNumber: "998877",
                    balance: 1000,
                })
                .mockResolvedValueOnce(null);

            (prisma.proEntitlement.findFirst as any)
                .mockResolvedValueOnce(null) // existingPro check
                .mockResolvedValueOnce(null); // unlinkedPro check

            (prisma.vipRequest.findFirst as any).mockResolvedValue(null);

            (prisma.vipRequest.create as any).mockResolvedValue({
                id: "new-vip-request-id",
            });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("free-acc-upgrade", formData);

            expect(result.success).toBe(true);
            expect(result.accountId).toBe("free-acc-upgrade");
            expect(
                (prisma as unknown as { $executeRaw: ReturnType<typeof vi.fn> })
                    .$executeRaw
            ).toHaveBeenCalledTimes(1);
            expect(prisma.vipRequest.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        registrationType: "IB_TRANSFER",
                    }),
                })
            );
            expect(notifyAdminsOfVipRequest).toHaveBeenCalledOnce();
            expect(notifyAdminsOfNewAccount).not.toHaveBeenCalled();
        });

        it("auto-approves Exness REAL account on upgradeToPartnerPro", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce({
                    id: "free-exness-real",
                    broker: "Exness",
                    server: "Exness-MT5Real12",
                    accountType: "REAL",
                    accountNumber: "452022126",
                    balance: 2500,
                })
                .mockResolvedValueOnce(null);
            (prisma.proEntitlement.findFirst as any)
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(null);
            (prisma.vipRequest.findFirst as any).mockResolvedValue(null);
            (prisma.vipRequest.create as any).mockResolvedValue({
                id: "vip-upgrade-approved",
            });
            (tryAutoApproveExnessRealAccount as any).mockResolvedValueOnce({
                outcome: "APPROVED",
                licenseId: "lic-up-1",
                tradingAccountId: "free-exness-real",
                vipRequestId: "vip-upgrade-approved",
                verification: {
                    outcome: "FOUND",
                    source: "AFFILIATION",
                    accountNumber: "452022126",
                    partnerCode: "p_999",
                    clientUid: "uid_11",
                },
            });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("free-exness-real", formData);

            expect(result).toEqual({
                success: true,
                accountId: "free-exness-real",
                apiKey: undefined,
                isNewAccount: false,
                autoApproved: true,
                exnessStatus: "APPROVED",
            });
            expect(notifyAdminsOfExnessAutoApprove).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: mockUser.id,
                    accountNumber: "452022126",
                    broker: "EXNESS",
                    partnerCode: "p_999",
                    vipRequestId: "vip-upgrade-approved",
                    sourceFlow: "vip_request",
                })
            );
            expect(notifyAdminsOfVipRequest).not.toHaveBeenCalled();
        });

        it("keeps Exness REAL upgrade PENDING with exnessStatusNote when NOT_FOUND", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce({
                    id: "free-exness-not-found",
                    broker: "Exness",
                    server: "Exness-MT5Real12",
                    accountType: "REAL",
                    accountNumber: "111222333",
                    balance: 500,
                })
                .mockResolvedValueOnce(null);
            (prisma.proEntitlement.findFirst as any)
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(null);
            (prisma.vipRequest.findFirst as any).mockResolvedValue(null);
            (prisma.vipRequest.create as any).mockResolvedValue({
                id: "vip-upgrade-nf",
            });
            (tryAutoApproveExnessRealAccount as any).mockResolvedValueOnce({
                outcome: "NOT_FOUND",
                note: "Exness API: NOT FOUND",
                verification: {
                    outcome: "NOT_FOUND",
                    accountNumber: "111222333",
                },
            });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro(
                "free-exness-not-found",
                formData
            );

            expect(result).toEqual({
                success: true,
                accountId: "free-exness-not-found",
                apiKey: undefined,
                isNewAccount: false,
                autoApproved: false,
                exnessStatus: "NOT_FOUND",
            });
            expect(notifyAdminsOfExnessAutoApprove).not.toHaveBeenCalled();
            expect(notifyAdminsOfVipRequest).toHaveBeenCalledWith(
                expect.objectContaining({
                    vipRequestId: "vip-upgrade-nf",
                    exnessStatusNote: "Exness API: NOT FOUND",
                })
            );
        });

        it("rejects Demo accounts in upgradeToPartnerPro without creating VipRequest or calling Exness API", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce({
                    id: "free-exness-demo",
                    broker: "Exness",
                    server: "Exness-MT5Trial7",
                    accountType: "DEMO",
                    accountNumber: "555666777",
                    balance: 10000,
                });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("free-exness-demo", formData);

            expect(result.error).toContain("Demo accounts are not eligible for Partner Pro");
            expect(prisma.vipRequest.create).not.toHaveBeenCalled();
            expect(tryAutoApproveExnessRealAccount).not.toHaveBeenCalled();
            expect(notifyAdminsOfVipRequest).not.toHaveBeenCalled();
        });

        it("rejects upgradeToPartnerPro when submitted server indicates a Demo server", async () => {
            (prisma.tradingAccount.findFirst as any)
                .mockResolvedValueOnce({
                    id: "acc-unverified-server",
                    broker: "Vantage",
                    server: null,
                    accountType: null,
                    accountNumber: "555666778",
                    balance: 1000,
                });

            const formData = new FormData();
            formData.set("email", "trader@example.com");
            formData.set("telegramId", "@trader123");
            formData.set("server", "VantageInternational-Demo");
            formData.set("cf-turnstile-response", "mock-token");

            const result = await upgradeToPartnerPro("acc-unverified-server", formData);

            expect(result.error).toContain("Demo accounts are not eligible for Partner Pro");
            expect(prisma.vipRequest.create).not.toHaveBeenCalled();
        });
    });

    describe("saveOptionalVipTelegramId policy gating", () => {
        it("returns VIP_TELEGRAM_URL only when proAccess.isPro && proAccess.policyState !== PAUSED", async () => {
            const origUrl = process.env.VIP_TELEGRAM_URL;
            process.env.VIP_TELEGRAM_URL = "https://t.me/+vip-test";
            try {
                (prisma.profile.upsert as any).mockResolvedValue({ id: "prof-1" });
                (getUserProAccess as any).mockResolvedValueOnce({
                    isPro: true,
                    policyState: "PAUSED",
                });
                const pausedRes = await saveOptionalVipTelegramId("@paused_user");
                expect(pausedRes).toEqual({ success: true, vipLink: null });

                (getUserProAccess as any).mockResolvedValueOnce({
                    isPro: true,
                    policyState: "ACTIVE",
                });
                const activeRes = await saveOptionalVipTelegramId("@active_user");
                expect(activeRes).toEqual({
                    success: true,
                    vipLink: "https://t.me/+vip-test",
                });
            } finally {
                if (origUrl === undefined) {
                    delete process.env.VIP_TELEGRAM_URL;
                } else {
                    process.env.VIP_TELEGRAM_URL = origUrl;
                }
            }
        });
    });
});
