import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    AccountStatus,
    NotificationPriority,
    NotificationType,
    ToolAccessSource,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
    EXNESS_NOT_FOUND_MARKER,
    SYSTEM_EXNESS_APPROVED_BY,
    isExnessPartnerApiConfigured,
    verifyExnessIbRealAccount,
} from "./exness-partner-api.server";
import { tryAutoApproveExnessRealAccount } from "./exness-auto-approve.server";

const {
    mockEnsureTradingAccountLicenseKey,
    mockGrantUserProductAccess,
    mockSyncLicenseBackupOrQueue,
    mockResolveLicenseUserIdentity,
    mockSendEmailWithDetails,
    mockBuildEALicenseEmailHtml,
} = vi.hoisted(() => ({
    mockEnsureTradingAccountLicenseKey: vi.fn(),
    mockGrantUserProductAccess: vi.fn(),
    mockSyncLicenseBackupOrQueue: vi.fn(),
    mockResolveLicenseUserIdentity: vi.fn(),
    mockSendEmailWithDetails: vi.fn(),
    mockBuildEALicenseEmailHtml: vi.fn(),
}));

vi.mock("@/lib/ea/exness-partner-api.server", async (importOriginal) => {
    const actual =
        await importOriginal<
            typeof import("@/lib/ea/exness-partner-api.server")
        >();
    return {
        ...actual,
        isExnessPartnerApiConfigured: vi.fn(),
        verifyExnessIbRealAccount: vi.fn(),
    };
});

vi.mock("@/lib/ea/github-license-sync.server", () => ({
    ensureTradingAccountLicenseKey: mockEnsureTradingAccountLicenseKey,
}));

vi.mock("@/lib/admin/ib/product-usage.server", () => ({
    grantUserProductAccess: mockGrantUserProductAccess,
}));

vi.mock("@/lib/ea/license-github-sync-outbox.server", () => ({
    syncLicenseBackupOrQueue: mockSyncLicenseBackupOrQueue,
}));

vi.mock("@/lib/ea/license-note.server", async (importOriginal) => {
    const actual =
        await importOriginal<typeof import("@/lib/ea/license-note.server")>();
    return {
        ...actual,
        resolveLicenseUserIdentity: mockResolveLicenseUserIdentity,
    };
});

vi.mock("@/lib/services/email.service", () => ({
    sendEmailWithDetails: mockSendEmailWithDetails,
    buildEALicenseEmailHtml: mockBuildEALicenseEmailHtml,
}));

const mockTx = {
    tradingAccount: {
        findMany: vi.fn(),
        update: vi.fn(),
    },
    proEntitlement: {
        upsert: vi.fn(),
    },
    eALicense: {
        findMany: vi.fn(),
        update: vi.fn(),
        upsert: vi.fn(),
    },
    vipRequest: {
        update: vi.fn(),
    },
    notification: {
        create: vi.fn(),
    },
    auditLog: {
        create: vi.fn(),
    },
};

vi.mock("@/lib/prisma", () => ({
    prisma: {
        tradingAccount: {
            findMany: vi.fn(),
        },
        tradingAccountCredential: {
            findFirst: vi.fn(),
        },
        eALicense: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            update: vi.fn(),
        },
        vipRequest: {
            findUnique: vi.fn(),
            update: vi.fn(),
        },
        user: {
            findUnique: vi.fn(),
        },
        auditLog: {
            create: vi.fn(),
        },
        $transaction: vi.fn(
            async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)
        ),
    },
}));

describe("exness-auto-approve.server", () => {
    const userId = "11111111-1111-4111-8111-111111111111";
    const adminId = "99999999-9999-4999-8999-999999999999";
    const baseNow = new Date("2026-12-13T10:00:00.000Z");

    beforeEach(() => {
        vi.clearAllMocks();
        (isExnessPartnerApiConfigured as ReturnType<typeof vi.fn>).mockReturnValue(
            true
        );
        (prisma.tradingAccount.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(
            []
        );
        (
            prisma.tradingAccountCredential.findFirst as ReturnType<
                typeof vi.fn
            >
        ).mockResolvedValue(null);
        (prisma.eALicense.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(
            []
        );
        mockTx.tradingAccount.findMany.mockResolvedValue([]);
        mockTx.eALicense.findMany.mockResolvedValue([]);
        (prisma.eALicense.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
            null
        );
        (prisma.vipRequest.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(
            null
        );
        (prisma.user.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
            email: "trader@example.com",
            name: "Exness Trader",
        });
        (prisma.auditLog.create as ReturnType<typeof vi.fn>).mockResolvedValue({
            id: "audit-1",
        });

        mockResolveLicenseUserIdentity.mockResolvedValue({
            telegramId: "exness_tg",
            username: "exness_user",
        });
        mockEnsureTradingAccountLicenseKey.mockResolvedValue({
            tradingAccountId: "ta-exn-1",
            licenseKey: "tnt_live_key_1234",
        });
        mockTx.tradingAccount.update.mockResolvedValue({ id: "ta-exn-1" });
        mockTx.proEntitlement.upsert.mockResolvedValue({ id: "pro-1" });
        mockTx.eALicense.upsert.mockResolvedValue({ id: "lic-exn-1" });
        mockTx.eALicense.update.mockResolvedValue({ id: "lic-exn-1" });
        mockTx.vipRequest.update.mockResolvedValue({ id: "vip-1" });
        mockTx.notification.create.mockResolvedValue({ id: "notif-1" });
        mockTx.auditLog.create.mockResolvedValue({ id: "audit-tx-1" });
        mockGrantUserProductAccess.mockResolvedValue(undefined);
        mockSyncLicenseBackupOrQueue.mockResolvedValue({
            githubSynced: true,
            githubSkipped: false,
            sheetSynced: true,
            sheetSkipped: false,
        });
        mockBuildEALicenseEmailHtml.mockReturnValue("<html>approved</html>");
        mockSendEmailWithDetails.mockResolvedValue({ success: true });
    });

    describe("pre-API strict guards", () => {
        it("skips non-Exness brokers without calling Exness API", async () => {
            const res = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Vantage",
            });
            expect(res).toEqual({ outcome: "SKIPPED", reason: "NOT_EXNESS" });
            expect(verifyExnessIbRealAccount).not.toHaveBeenCalled();
        });

        it("skips Demo accounts (param or DB server) and NEVER calls Exness API", async () => {
            const resParam = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
                server: "Exness-MT5Trial7",
                accountType: "DEMO",
            });
            expect(resParam).toEqual({
                outcome: "SKIPPED",
                reason: "DEMO_ACCOUNT",
            });

            (
                prisma.tradingAccount.findMany as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce([
                {
                    id: "ta-demo",
                    userId,
                    broker: "Exness",
                    accountType: "PERSONAL",
                    server: "Exness-MT5Trial8",
                },
            ]);
            const resDb = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
                accountType: "REAL",
            });
            expect(resDb).toEqual({
                outcome: "SKIPPED",
                reason: "DEMO_ACCOUNT",
            });
            expect(verifyExnessIbRealAccount).not.toHaveBeenCalled();
        });

        it("skips invalid account numbers without calling Exness API", async () => {
            const res = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "ABC-12",
                broker: "Exness",
            });
            expect(res).toEqual({
                outcome: "SKIPPED",
                reason: "INVALID_ACCOUNT",
            });
            expect(verifyExnessIbRealAccount).not.toHaveBeenCalled();
        });

        it("skips when Exness Partner API is unconfigured", async () => {
            (
                isExnessPartnerApiConfigured as ReturnType<typeof vi.fn>
            ).mockReturnValue(false);
            const res = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
            });
            expect(res).toEqual({ outcome: "SKIPPED", reason: "UNCONFIGURED" });
            expect(verifyExnessIbRealAccount).not.toHaveBeenCalled();
        });

        it("skips cross-user duplicate accounts or licenses", async () => {
            (
                prisma.tradingAccount.findMany as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce([
                {
                    id: "ta-other",
                    userId: "22222222-2222-4222-8222-222222222222",
                    broker: "Exness",
                    accountType: "REAL",
                    server: "Exness-MT5Real7",
                },
            ]);

            const res = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
            });
            expect(res).toEqual({
                outcome: "SKIPPED",
                reason: "DUPLICATE_ACCOUNT",
            });
            expect(verifyExnessIbRealAccount).not.toHaveBeenCalled();
        });

        it("skips SUSPENDED licenses without calling Exness API", async () => {
            (
                prisma.eALicense.findMany as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce([
                {
                    id: "lic-susp",
                    userId,
                    broker: "Exness",
                    status: AccountStatus.SUSPENDED,
                    note: "Abuse",
                    startDate: null,
                },
            ]);

            const res = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
            });
            expect(res).toEqual({ outcome: "SKIPPED", reason: "SUSPENDED" });
            expect(verifyExnessIbRealAccount).not.toHaveBeenCalled();
        });
    });

    describe("FOUND outcome", () => {
        it("atomically approves TradingAccount, ProEntitlement (reviewedBy: null), EALicense, VipRequest, grants 3 products, syncs backup & sends email", async () => {
            (
                verifyExnessIbRealAccount as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                outcome: "FOUND",
                source: "CLIENT_ACCOUNTS_REPORT",
                accountNumber: "12345678",
                partnerCode: "p-123",
                clientUid: "uid-456",
                clientAccountType: "standard",
                volumeLots: 5.5,
                rewardUsd: 18.2,
            });

            const res = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
                server: "Exness-MT5Real7",
                accountType: "REAL",
                email: "trader@example.com",
                fullName: "Exness Trader",
                vipRequestId: "vip-1",
                now: baseNow,
            });

            expect(res).toMatchObject({
                outcome: "APPROVED",
                licenseId: "lic-exn-1",
                tradingAccountId: "ta-exn-1",
                vipRequestId: "vip-1",
            });

            expect(mockEnsureTradingAccountLicenseKey).toHaveBeenCalledWith(
                {
                    userId,
                    broker: "Exness",
                    accountNumber: "12345678",
                    accountType: "REAL",
                    isApproved: true,
                    approvedBy: undefined,
                },
                mockTx
            );

            expect(mockTx.tradingAccount.update).toHaveBeenCalledWith({
                where: { id: "ta-exn-1" },
                data: expect.objectContaining({
                    ibAttribution: "CONFIRMED",
                    ibAttributionSource: "EXNESS_PARTNER_API",
                    accountType: "REAL",
                }),
            });

            expect(mockTx.proEntitlement.upsert).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { tradingAccountId: "ta-exn-1" },
                    create: expect.objectContaining({
                        status: "ACTIVE",
                        source: "IB_VERIFIED",
                        reviewedBy: null,
                        adminNote:
                            "Exness Partner API (CLIENT_ACCOUNTS_REPORT) | partner_code=p-123 | client_uid=uid-456",
                    }),
                    update: expect.objectContaining({
                        status: "ACTIVE",
                        source: "IB_VERIFIED",
                        reviewedBy: null,
                    }),
                })
            );

            expect(mockTx.eALicense.upsert).toHaveBeenCalledWith(
                expect.objectContaining({
                    create: expect.objectContaining({
                        status: AccountStatus.APPROVED,
                        approvedBy: SYSTEM_EXNESS_APPROVED_BY,
                        isVerified: true,
                        note: "Approved via TheNextTrade | REAL | TG: @exness_tg | User: @exness_user",
                    }),
                })
            );

            expect(mockTx.vipRequest.update).toHaveBeenCalledWith({
                where: { id: "vip-1" },
                data: expect.objectContaining({
                    status: "APPROVED",
                    tradingAccountId: "ta-exn-1",
                    reviewedBy: SYSTEM_EXNESS_APPROVED_BY,
                    reviewedAt: baseNow,
                }),
            });

            expect(mockTx.notification.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    userId,
                    type: NotificationType.LICENSE_APPROVED,
                    priority: NotificationPriority.HIGH,
                }),
            });

            expect(mockTx.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    adminId: userId,
                    action: "EXNESS_API_IB_AUTO_APPROVED",
                    targetType: "EALicense",
                    targetId: "lic-exn-1",
                }),
            });

            expect(mockGrantUserProductAccess).toHaveBeenCalledTimes(3);
            expect(mockGrantUserProductAccess).toHaveBeenNthCalledWith(1, {
                adminUserId: userId,
                targetUserId: userId,
                productSlug: "goldscalperninja",
                tradingAccountId: "ta-exn-1",
                source: ToolAccessSource.IB_VERIFIED,
            });
            expect(mockGrantUserProductAccess).toHaveBeenNthCalledWith(2, {
                adminUserId: userId,
                targetUserId: userId,
                productSlug: "trade-manager",
                tradingAccountId: "ta-exn-1",
                source: ToolAccessSource.IB_VERIFIED,
            });
            expect(mockGrantUserProductAccess).toHaveBeenNthCalledWith(3, {
                adminUserId: userId,
                targetUserId: userId,
                productSlug: "gsn-phoenix-grid",
                tradingAccountId: "ta-exn-1",
                source: ToolAccessSource.IB_VERIFIED,
            });

            expect(mockSyncLicenseBackupOrQueue).toHaveBeenCalledWith(
                expect.objectContaining({
                    sheetOp: expect.objectContaining({
                        type: "upsert",
                        accountNumber: "12345678",
                        accountType: "REAL",
                        startDay: "2026-12-01",
                    }),
                })
            );
            expect(mockSendEmailWithDetails).toHaveBeenCalledWith(
                expect.objectContaining({
                    to: "trader@example.com",
                    html: "<html>approved</html>",
                })
            );
        });

        it("uses triggeredByAdminId for AuditLog/product grant and remains non-fatal if backup sync or email throws", async () => {
            (
                verifyExnessIbRealAccount as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                outcome: "FOUND",
                source: "AFFILIATION",
                accountNumber: "12345678",
            });
            mockSyncLicenseBackupOrQueue.mockRejectedValueOnce(
                new Error("Sheet down")
            );
            mockSendEmailWithDetails.mockRejectedValueOnce(
                new Error("SMTP down")
            );

            const res = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
                triggeredByAdminId: adminId,
                bypassRateLimit: true,
                now: baseNow,
            });

            expect(res.outcome).toBe("APPROVED");
            expect(verifyExnessIbRealAccount).toHaveBeenCalledWith({
                accountNumber: "12345678",
                email: "trader@example.com",
                mt5OwnershipVerified: false,
                userIdForRateLimit: userId,
                bypassRateLimit: true,
            });
            expect(mockTx.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    adminId,
                }),
            });
            expect(mockGrantUserProductAccess).toHaveBeenCalledWith(
                expect.objectContaining({
                    adminUserId: adminId,
                })
            );
        });
    });

    describe("NOT_FOUND & ERROR outcomes", () => {
        it("keeps PENDING on NOT_FOUND, stamps EXNESS_NOT_FOUND_MARKER onto EALicense.note and VipRequest.adminNote, and logs AuditLog", async () => {
            (
                verifyExnessIbRealAccount as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                outcome: "NOT_FOUND",
                accountNumber: "12345678",
            });
            (
                prisma.eALicense.findUnique as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                id: "lic-pend-1",
                userId,
                broker: "Exness",
                status: AccountStatus.PENDING,
                note: "User submitted",
                startDate: null,
            });
            (
                prisma.vipRequest.findUnique as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                id: "vip-pend-1",
                adminNote: null,
            });

            const res = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
                licenseId: "lic-pend-1",
                vipRequestId: "vip-pend-1",
            });

            expect(res).toEqual({
                outcome: "NOT_FOUND",
                note: EXNESS_NOT_FOUND_MARKER,
                verification: {
                    outcome: "NOT_FOUND",
                    accountNumber: "12345678",
                },
            });

            expect(prisma.eALicense.update).toHaveBeenCalledWith({
                where: { id: "lic-pend-1" },
                data: {
                    note: `${EXNESS_NOT_FOUND_MARKER} | User submitted`,
                },
            });
            expect(prisma.vipRequest.update).toHaveBeenCalledWith({
                where: { id: "vip-pend-1" },
                data: {
                    adminNote: EXNESS_NOT_FOUND_MARKER,
                },
            });
            expect(prisma.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    adminId: userId,
                    action: "EXNESS_API_NOT_FOUND",
                }),
            });

            // Never auto-rejects or mutates ProEntitlement
            expect(mockTx.proEntitlement.upsert).not.toHaveBeenCalled();
            expect(mockSyncLicenseBackupOrQueue).not.toHaveBeenCalled();
        });

        it("leaves PENDING untouched and does NOT stamp NOT FOUND on API ERROR or RATE_LIMITED", async () => {
            (
                verifyExnessIbRealAccount as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                outcome: "ERROR",
                error: "Upstream timeout",
                statusCode: 504,
            });

            const errRes = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
                licenseId: "lic-pend-1",
                vipRequestId: "vip-pend-1",
            });

            expect(errRes).toMatchObject({
                outcome: "ERROR",
                reason: "API_ERROR",
                error: "Upstream timeout",
            });
            expect(prisma.eALicense.update).not.toHaveBeenCalled();
            expect(prisma.vipRequest.update).not.toHaveBeenCalled();
            expect(prisma.auditLog.create).not.toHaveBeenCalled();

            (
                verifyExnessIbRealAccount as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                outcome: "RATE_LIMITED",
                error: "Rate limit exceeded",
                retryAfterSeconds: 300,
            });

            const rlRes = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
                licenseId: "lic-pend-1",
            });
            expect(rlRes).toMatchObject({
                outcome: "ERROR",
                reason: "RATE_LIMITED",
            });
            expect(prisma.eALicense.update).not.toHaveBeenCalled();
        });

        it("computes effectiveMt5OwnershipVerified from verified DB credential only and prevents cross-user tx race collision", async () => {
            (
                prisma.tradingAccount.findMany as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce([
                {
                    id: "ta-unverified",
                    userId,
                    broker: "Exness",
                    accountType: "REAL",
                    server: "Exness-MT5Real7",
                    status: "PENDING",
                    syncSource: "CLOUD_WORKER",
                    lastSync: null,
                    credential: { encryptedPassword: "enc" },
                },
            ]);
            (
                verifyExnessIbRealAccount as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                outcome: "NOT_FOUND",
                accountNumber: "12345678",
            });

            const unverifiedRes = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
            });
            expect(unverifiedRes.outcome).toBe("NOT_FOUND");
            expect(verifyExnessIbRealAccount).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    mt5OwnershipVerified: false,
                })
            );

            (
                prisma.tradingAccount.findMany as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce([
                {
                    id: "ta-verified",
                    userId,
                    broker: "Exness",
                    accountType: "REAL",
                    server: "Exness-MT5Real7",
                    status: "CONNECTED",
                    syncSource: "CLOUD_WORKER",
                    lastSync: baseNow,
                    credential: { encryptedPassword: "enc" },
                },
            ]);
            (
                verifyExnessIbRealAccount as ReturnType<typeof vi.fn>
            ).mockResolvedValueOnce({
                outcome: "FOUND",
                source: "CLIENT_ACCOUNTS_REPORT",
                accountNumber: "12345678",
            });
            mockTx.eALicense.findMany.mockResolvedValueOnce([
                {
                    id: "lic-other-user",
                    userId: "22222222-2222-4222-8222-222222222222",
                    broker: "Exness",
                },
            ]);

            const raceRes = await tryAutoApproveExnessRealAccount({
                userId,
                accountNumber: "12345678",
                broker: "Exness",
            });
            expect(verifyExnessIbRealAccount).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    mt5OwnershipVerified: true,
                })
            );
            expect(raceRes).toEqual({
                outcome: "SKIPPED",
                reason: "DUPLICATE_ACCOUNT",
            });
            expect(mockEnsureTradingAccountLicenseKey).not.toHaveBeenCalled();
            expect(mockTx.proEntitlement.upsert).not.toHaveBeenCalled();
        });
    });
});
