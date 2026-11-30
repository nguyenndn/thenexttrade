import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { deleteVipRequest } from "./vip-request";

const { mockSyncLicenseBackupOrQueue, mockRevokeUserProductAccess } = vi.hoisted(
    () => ({
        mockSyncLicenseBackupOrQueue: vi.fn(),
        mockRevokeUserProductAccess: vi.fn(),
    })
);

vi.mock("@/lib/ea/license-github-sync-outbox.server", () => ({
    syncLicenseBackupOrQueue: mockSyncLicenseBackupOrQueue,
}));

vi.mock("@/lib/admin/ib/product-usage.server", () => ({
    revokeUserProductAccess: mockRevokeUserProductAccess,
}));

vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        profile: {
            findUnique: vi.fn(),
        },
        vipRequest: {
            findUnique: vi.fn(),
            delete: vi.fn(),
        },
        proEntitlement: {
            deleteMany: vi.fn(),
        },
        eAProductAccess: {
            updateMany: vi.fn(),
        },
        eALicense: {
            updateMany: vi.fn(),
        },
        tradingAccount: {
            updateMany: vi.fn(),
        },
    },
}));

describe("deleteVipRequest sync behavior", () => {
    const adminUser = { id: "admin-1", email: "admin@thenexttrade.app" };

    beforeEach(() => {
        vi.clearAllMocks();
        (getAuthUser as any).mockResolvedValue(adminUser);
        (prisma.profile.findUnique as any).mockResolvedValue({ role: "ADMIN" });
        mockRevokeUserProductAccess.mockResolvedValue(undefined);
        mockSyncLicenseBackupOrQueue.mockResolvedValue({
            githubSynced: true,
            githubSkipped: false,
            sheetSynced: true,
            sheetSkipped: false,
        });
    });

    it("suspends EALicense and sends Google Sheet revoke when deleting an APPROVED request", async () => {
        (prisma.vipRequest.findUnique as any).mockResolvedValue({
            id: "req-approved-1",
            userId: "user-1",
            tradingAccountId: "ta-1",
            broker: "VANTAGE",
            accountNumber: "600001145",
            status: "APPROVED",
        });

        const res = await deleteVipRequest("req-approved-1");
        expect(res).toEqual({ success: true });

        expect(prisma.eALicense.updateMany).toHaveBeenCalledWith({
            where: {
                userId: "user-1",
                accountNumber: "600001145",
            },
            data: {
                status: "SUSPENDED",
                isVerified: false,
                rejectReason: "VIP Request deleted by Admin",
            },
        });
        expect(mockSyncLicenseBackupOrQueue).toHaveBeenCalledWith(
            expect.objectContaining({
                removedAccountNumber: "600001145",
                removedBroker: "VANTAGE",
                sheetOp: {
                    type: "revoke",
                    accountNumber: "600001145",
                    note: "VIP Request deleted by Admin",
                },
            })
        );
        expect(prisma.vipRequest.delete).toHaveBeenCalledWith({
            where: { id: "req-approved-1" },
        });
    });

    it("does NOT sync or revoke Google Sheet when deleting a PENDING request", async () => {
        (prisma.vipRequest.findUnique as any).mockResolvedValue({
            id: "req-pending-1",
            userId: "user-1",
            tradingAccountId: "ta-1",
            broker: "EXNESS",
            accountNumber: "253151099",
            status: "PENDING",
        });

        const res = await deleteVipRequest("req-pending-1");
        expect(res).toEqual({ success: true });
        expect(mockSyncLicenseBackupOrQueue).not.toHaveBeenCalled();
        expect(prisma.eALicense.updateMany).not.toHaveBeenCalled();
    });
});
