import { describe, it, expect, vi, beforeEach } from "vitest";
import { AccountStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
    DEMO_ADD_COOLDOWN_MS,
    DEMO_AUTO_APPROVE_AUDIT_ACTION,
    MAX_DEMO_ACCOUNTS_PER_USER,
    SYSTEM_DEMO_APPROVED_BY,
    autoApproveVerifiedDemoAccount,
    checkDemoAccountEligibility,
} from "./demo-auto-approve.server";

const { mockSyncLicenseBackupOrQueue, mockRevalidatePath } = vi.hoisted(() => ({
    mockSyncLicenseBackupOrQueue: vi.fn(),
    mockRevalidatePath: vi.fn(),
}));

vi.mock("@/lib/ea/license-github-sync-outbox.server", () => ({
    syncLicenseBackupOrQueue: mockSyncLicenseBackupOrQueue,
}));

vi.mock("next/cache", () => ({
    revalidatePath: mockRevalidatePath,
}));

vi.mock("@/lib/prisma", () => {
    const prismaMock: Record<string, unknown> = {
        $executeRaw: vi.fn(),
        eALicense: {
            count: vi.fn(),
            findFirst: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
        },
        tradingAccount: {
            count: vi.fn(),
            findFirst: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
        },
        auditLog: {
            findFirst: vi.fn(),
            create: vi.fn(),
        },
        proEntitlement: {
            create: vi.fn(),
            upsert: vi.fn(),
            update: vi.fn(),
        },
        eAProductAccess: {
            upsert: vi.fn(),
            create: vi.fn(),
        },
        profile: {
            findUnique: vi.fn(),
        },
        vipRequest: {
            findFirst: vi.fn(),
        },
    };
    prismaMock.$transaction = vi.fn(
        async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock)
    );
    return { prisma: prismaMock };
});

describe("demo-auto-approve.server", () => {
    const userId = "11111111-1111-4111-8111-111111111111";
    const baseNow = new Date("2026-04-15T12:00:00.000Z");

    beforeEach(() => {
        vi.clearAllMocks();
        (prisma.eALicense.count as ReturnType<typeof vi.fn>).mockResolvedValue(0);
        (prisma.tradingAccount.count as ReturnType<typeof vi.fn>).mockResolvedValue(0);
        (prisma.auditLog.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
        (prisma.eALicense.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
        (prisma.tradingAccount.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
        (prisma.eALicense.create as ReturnType<typeof vi.fn>).mockResolvedValue({
            id: "lic-demo-1",
        });
        (prisma.eALicense.update as ReturnType<typeof vi.fn>).mockResolvedValue({
            id: "lic-demo-1",
        });
        (prisma.auditLog.create as ReturnType<typeof vi.fn>).mockResolvedValue({
            id: "audit-1",
        });
        (prisma.profile.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
        (prisma.vipRequest.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
        mockSyncLicenseBackupOrQueue.mockResolvedValue({
            githubSynced: true,
            githubSkipped: false,
            sheetSynced: true,
            sheetSkipped: false,
        });
    });

    describe("checkDemoAccountEligibility", () => {
        it("allows first Demo account when under limit and no prior cooldown", async () => {
            const res = await checkDemoAccountEligibility(userId, { now: baseNow });
            expect(res).toEqual({ allowed: true, activeDemoCount: 0 });
            expect(MAX_DEMO_ACCOUNTS_PER_USER).toBe(3);
            expect(DEMO_ADD_COOLDOWN_MS).toBe(30 * 60 * 1000);
        });

        it("blocks a 4th Demo account when user already has 3 active Demo licenses", async () => {
            (prisma.eALicense.count as ReturnType<typeof vi.fn>).mockResolvedValue(3);
            (prisma.tradingAccount.count as ReturnType<typeof vi.fn>).mockResolvedValue(3);

            const res = await checkDemoAccountEligibility(userId, { now: baseNow });
            expect(res.allowed).toBe(false);
            if (!res.allowed) {
                expect(res.code).toBe("DEMO_LIMIT_REACHED");
                expect(res.error).toContain("3 active Demo accounts");
            }
        });

        it("blocks a 4th Demo account when user has 3 Demo TradingAccounts even with fewer licenses", async () => {
            (prisma.eALicense.count as ReturnType<typeof vi.fn>).mockResolvedValue(1);
            (prisma.tradingAccount.count as ReturnType<typeof vi.fn>).mockResolvedValue(3);

            const res = await checkDemoAccountEligibility(userId, { now: baseNow });
            expect(res.allowed).toBe(false);
            if (!res.allowed) {
                expect(res.code).toBe("DEMO_LIMIT_REACHED");
            }
        });

        it("excludes the just-created tradingAccountId so Demo #3 passes re-check", async () => {
            (prisma.eALicense.count as ReturnType<typeof vi.fn>).mockResolvedValue(2);
            (prisma.tradingAccount.count as ReturnType<typeof vi.fn>).mockResolvedValue(2);

            const res = await checkDemoAccountEligibility(userId, {
                excludeTradingAccountId: "ta-demo-3",
                now: baseNow,
            });
            expect(res).toEqual({ allowed: true, activeDemoCount: 2 });
            expect(prisma.tradingAccount.count).toHaveBeenCalledWith({
                where: expect.objectContaining({
                    userId,
                    id: { not: "ta-demo-3" },
                    OR: expect.arrayContaining([
                        { accountType: { equals: "DEMO", mode: "insensitive" } },
                        { server: { contains: "demo", mode: "insensitive" } },
                    ]),
                }),
            });
        });

        it("enforces 30-minute DB cooldown via AuditLog even after Demo #1 is deleted", async () => {
            // Demo #1 was deleted -> 0 active Demo accounts and 0 EALicenses
            (prisma.eALicense.count as ReturnType<typeof vi.fn>).mockResolvedValue(0);
            (prisma.tradingAccount.count as ReturnType<typeof vi.fn>).mockResolvedValue(0);
            (prisma.eALicense.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
            // AuditLog still records Demo #1 approval 10 minutes ago
            const tenMinAgo = new Date(baseNow.getTime() - 10 * 60 * 1000);
            (prisma.auditLog.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
                createdAt: tenMinAgo,
            });

            const res = await checkDemoAccountEligibility(userId, { now: baseNow });
            expect(res.allowed).toBe(false);
            if (!res.allowed) {
                expect(res.code).toBe("DEMO_COOLDOWN");
                expect(res.retryAfterMinutes).toBe(20);
                expect(res.error).toContain("20 minute(s)");
            }
        });

        it("enforces 30-minute cooldown via EALicense.approvedAt if AuditLog is absent", async () => {
            const fiveMinAgo = new Date(baseNow.getTime() - 5 * 60 * 1000);
            (prisma.eALicense.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
                approvedAt: fiveMinAgo,
                createdAt: fiveMinAgo,
            });

            const res = await checkDemoAccountEligibility(userId, { now: baseNow });
            expect(res.allowed).toBe(false);
            if (!res.allowed) {
                expect(res.code).toBe("DEMO_COOLDOWN");
                expect(res.retryAfterMinutes).toBe(25);
            }
        });

        it("allows Demo #2 once 30 minutes have elapsed since Demo #1", async () => {
            const thirtyOneMinAgo = new Date(baseNow.getTime() - 31 * 60 * 1000);
            (prisma.eALicense.count as ReturnType<typeof vi.fn>).mockResolvedValue(1);
            (prisma.tradingAccount.count as ReturnType<typeof vi.fn>).mockResolvedValue(1);
            (prisma.auditLog.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
                createdAt: thirtyOneMinAgo,
            });
            (prisma.eALicense.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
                approvedAt: thirtyOneMinAgo,
                createdAt: thirtyOneMinAgo,
            });

            const res = await checkDemoAccountEligibility(userId, { now: baseNow });
            expect(res).toEqual({ allowed: true, activeDemoCount: 1 });
        });
    });

    describe("autoApproveVerifiedDemoAccount", () => {
        it("creates APPROVED EALicense (SYSTEM_DEMO_AUTO), logs AuditLog, syncs GitHub+Sheet DEMO upsert, and NEVER touches ProEntitlement or ibAttribution", async () => {
            const res = await autoApproveVerifiedDemoAccount({
                userId,
                userName: "Demo Trader",
                userEmail: "demo@example.com",
                tradingAccountId: "ta-demo-1",
                accountNumber: "50123456",
                broker: "Exness",
                server: "Exness-MT5Trial7",
                now: baseNow,
            });

            expect(res).toEqual({
                success: true,
                licenseId: "lic-demo-1",
                githubSynced: true,
                githubSkipped: false,
                sheetSynced: true,
                sheetSkipped: false,
                note: "Approved via TheNextTrade | DEMO",
            });

            expect(prisma.eALicense.create).toHaveBeenCalledWith({
                data: {
                    userId,
                    broker: "Exness",
                    accountNumber: "50123456",
                    status: AccountStatus.APPROVED,
                    isVerified: true,
                    verifiedAt: baseNow,
                    approvedAt: baseNow,
                    approvedBy: SYSTEM_DEMO_APPROVED_BY,
                    startDate: baseNow,
                    expiryDate: null,
                    note: "Approved via TheNextTrade | DEMO",
                },
                select: { id: true },
            });

            // Security invariant: Demo must NEVER grant ProEntitlement, EAProductAccess, or IB attribution
            expect(prisma.proEntitlement.create).not.toHaveBeenCalled();
            expect(prisma.proEntitlement.upsert).not.toHaveBeenCalled();
            expect(prisma.proEntitlement.update).not.toHaveBeenCalled();
            expect(prisma.eAProductAccess.upsert).not.toHaveBeenCalled();
            expect(prisma.eAProductAccess.create).not.toHaveBeenCalled();
            expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
            expect(prisma.tradingAccount.updateMany).not.toHaveBeenCalled();

            // Durable 30-min cooldown audit log written
            expect(prisma.auditLog.create).toHaveBeenCalledWith({
                data: {
                    adminId: userId,
                    action: DEMO_AUTO_APPROVE_AUDIT_ACTION,
                    targetType: "EALicense",
                    targetId: "lic-demo-1",
                    details: {
                        tradingAccountId: "ta-demo-1",
                        accountNumber: "50123456",
                        broker: "Exness",
                        server: "Exness-MT5Trial7",
                        approvedBy: SYSTEM_DEMO_APPROVED_BY,
                    },
                },
            });

            // Immediate GitHub CSV + Google Sheet DEMO upsert sync
            expect(mockSyncLicenseBackupOrQueue).toHaveBeenCalledWith(
                expect.objectContaining({
                    sheetOp: {
                        type: "upsert",
                        accountNumber: "50123456",
                        accountType: "DEMO",
                        status: true,
                        startDay: "2026-12-01",
                        expiryDate: "",
                        note: "Approved via TheNextTrade | DEMO",
                        name: "Demo Trader",
                        broker: "Exness",
                    },
                })
            );
        });

        it("includes TG: @... | User: @... in both EALicense.note and sheetOp.note when profile has telegramId & username", async () => {
            (prisma.profile.findUnique as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
                telegramId: "https://t.me/demo_tg_handle",
                username: "@demo_user",
            });

            const res = await autoApproveVerifiedDemoAccount({
                userId,
                userName: "Demo Trader",
                userEmail: "demo@example.com",
                tradingAccountId: "ta-demo-2",
                accountNumber: "50654321",
                broker: "Exness",
                server: "Exness-MT5Trial7",
                now: baseNow,
            });

            const expectedNote =
                "Approved via TheNextTrade | DEMO | TG: @demo_tg_handle | User: @demo_user";

            expect(res.success).toBe(true);
            if (res.success) {
                expect(res.note).toBe(expectedNote);
            }

            expect(prisma.eALicense.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    note: expectedNote,
                }),
                select: { id: true },
            });

            expect(mockSyncLicenseBackupOrQueue).toHaveBeenCalledWith(
                expect.objectContaining({
                    sheetOp: expect.objectContaining({
                        type: "upsert",
                        accountNumber: "50654321",
                        note: expectedNote,
                        name: "@demo_tg_handle",
                    }),
                })
            );
        });

        it("blocks auto-approval if Demo account was SUSPENDED by Admin", async () => {
            (prisma.eALicense.findFirst as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
                id: "lic-susp-1",
                userId,
                broker: "Exness",
                accountNumber: "50123456",
                status: AccountStatus.SUSPENDED,
                rejectReason: "Abuse detected",
            });

            const res = await autoApproveVerifiedDemoAccount({
                userId,
                tradingAccountId: "ta-demo-1",
                accountNumber: "50123456",
                broker: "Exness",
                server: "Exness-MT5Trial7",
                now: baseNow,
            });

            expect(res).toEqual({
                success: false,
                code: "ACCOUNT_BLOCKED",
                error: "Abuse detected",
            });
            expect(prisma.eALicense.create).not.toHaveBeenCalled();
            expect(prisma.eALicense.update).not.toHaveBeenCalled();
            expect(mockSyncLicenseBackupOrQueue).not.toHaveBeenCalled();
        });

        it("blocks auto-approval if another user owns the same (broker, accountNumber)", async () => {
            (prisma.eALicense.findFirst as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
                id: "lic-other",
                userId: "22222222-2222-4222-8222-222222222222",
                broker: "Exness",
                accountNumber: "50123456",
                status: AccountStatus.APPROVED,
            });

            const res = await autoApproveVerifiedDemoAccount({
                userId,
                accountNumber: "50123456",
                broker: "Exness",
                now: baseNow,
            });

            expect(res.success).toBe(false);
            if (!res.success) {
                expect(res.code).toBe("DUPLICATE_ACCOUNT");
            }
            expect(prisma.eALicense.create).not.toHaveBeenCalled();
            expect(mockSyncLicenseBackupOrQueue).not.toHaveBeenCalled();
        });

        it("blocks auto-approval when 30-min cooldown is active", async () => {
            const fifteenMinAgo = new Date(baseNow.getTime() - 15 * 60 * 1000);
            (prisma.auditLog.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
                createdAt: fifteenMinAgo,
            });

            const res = await autoApproveVerifiedDemoAccount({
                userId,
                tradingAccountId: "ta-demo-2",
                accountNumber: "50999999",
                broker: "Vantage",
                server: "VantageInternational-Demo",
                now: baseNow,
            });

            expect(res.success).toBe(false);
            if (!res.success) {
                expect(res.code).toBe("DEMO_COOLDOWN");
                expect(res.retryAfterMinutes).toBe(15);
            }
            expect(prisma.eALicense.create).not.toHaveBeenCalled();
            expect(prisma.auditLog.create).not.toHaveBeenCalled();
            expect(mockSyncLicenseBackupOrQueue).not.toHaveBeenCalled();
        });

        it("acquires per-user pg_advisory_xact_lock inside $transaction before checking Demo eligibility", async () => {
            await autoApproveVerifiedDemoAccount({
                userId,
                tradingAccountId: "ta-demo-lock",
                accountNumber: "50777888",
                broker: "Exness",
                server: "Exness-MT5Trial7",
                now: baseNow,
            });

            const prismaWithRaw = prisma as unknown as {
                $transaction: ReturnType<typeof vi.fn>;
                $executeRaw: ReturnType<typeof vi.fn>;
            };
            expect(prismaWithRaw.$transaction).toHaveBeenCalledTimes(1);
            expect(prismaWithRaw.$executeRaw).toHaveBeenCalledTimes(1);
        });
    });
});
