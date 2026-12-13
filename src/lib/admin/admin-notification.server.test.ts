import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    notifyAdminsOfNewAccount,
    notifyAdminsOfVipRequest,
    notifyAdminsOfSyncFailure,
    notifyAdminsOfLoyaltyClaim,
    notifyAdminsOfContactMessage,
    notifyAdminsOfCompetitionJoin,
    notifyAdminsOfExnessAutoApprove,
} from "./admin-notification.server";
import { sendAdminTelegramNotification } from "./admin-telegram.server";
import { prisma } from "@/lib/prisma";
import { NotificationType, NotificationPriority } from "@prisma/client";
import { NOTIFICATION_ROUTES } from "@/lib/notification-routes";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        profile: {
            findMany: vi.fn(),
        },
        notification: {
            createMany: vi.fn(),
        },
        securityLog: {
            create: vi.fn(),
        },
    },
}));

vi.mock("./admin-telegram.server", () => ({
    sendAdminTelegramNotification: vi.fn().mockResolvedValue({
        sent: true,
        source: "security_alert_env",
    }),
}));

describe("notifyAdminsOfVipRequest", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("does nothing if no admins exist", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([]);

        await notifyAdminsOfVipRequest({
            vipRequestId: "req-1",
            userId: "user-1",
            broker: "EXNESS",
            accountNumber: "123456",
        });

        expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });

    it("creates in-app notifications for all admins with correct fields", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
            { userId: "admin-1" },
            { userId: "admin-2" },
        ] as any);

        await notifyAdminsOfVipRequest({
            vipRequestId: "req-123",
            userId: "user-456",
            broker: "ULTIMAMARKETS",
            accountNumber: "1610076507",
            balance: "17000",
            userEmail: "trader@example.com",
            userName: "Trader Joe",
        });

        expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
        const callArg = vi.mocked(prisma.notification.createMany).mock.calls[0][0];

        expect(callArg?.skipDuplicates).toBe(true);
        expect(callArg?.data).toHaveLength(2);

        const first = (callArg?.data as any[])[0];
        expect(first.userId).toBe("admin-1");
        expect(first.type).toBe(NotificationType.ANNOUNCEMENT);
        expect(first.priority).toBe(NotificationPriority.HIGH);
        expect(first.title).toContain("ULTIMAMARKETS (1610076507)");
        expect(first.message).toContain("Trader Joe");
        expect(first.message).toContain("$17000");
        expect(first.link).toBe(`${NOTIFICATION_ROUTES.ADMIN_USERS}/user-456?tab=vip-broker`);
        expect(first.dedupeKey).toBe("admin-vip-req-req-123-admin-1");
    });
});

describe("notifyAdminsOfNewAccount", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("does nothing if no admins exist", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([]);

        await notifyAdminsOfNewAccount({
            accountId: "acc-1",
            userId: "user-1",
        });

        expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });

    it("creates in-app notifications for all admins with account details", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
            { userId: "admin-1" },
            { userId: "admin-2" },
        ] as any);

        await notifyAdminsOfNewAccount({
            accountId: "acc-123",
            userId: "user-456",
            broker: "ULTIMAMARKETS",
            accountNumber: "924399",
            server: "UltimaMarkets-Demo",
            userEmail: "trader@example.com",
            userName: "Kee",
        });

        expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
        const callArg = vi.mocked(prisma.notification.createMany).mock.calls[0][0];

        expect(callArg?.skipDuplicates).toBe(true);
        expect(callArg?.data).toHaveLength(2);

        const first = (callArg?.data as any[])[0];
        expect(first.userId).toBe("admin-1");
        expect(first.type).toBe(NotificationType.ANNOUNCEMENT);
        expect(first.priority).toBe(NotificationPriority.NORMAL);
        expect(first.title).toBe("New Trading Account: ULTIMAMARKETS (924399)");
        expect(first.message).toContain("Kee");
        expect(first.message).toContain("ULTIMAMARKETS #924399");
        expect(first.message).toContain("UltimaMarkets-Demo");
        expect(first.link).toBe(`${NOTIFICATION_ROUTES.ADMIN_USERS}/user-456?tab=accounts`);
        expect(first.dedupeKey).toBe("admin-new-account-acc-123-admin-1");
    });

    it("retries delivery and records a durable failure without throwing", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
            { userId: "admin-1" },
        ] as any);
        vi.mocked(prisma.notification.createMany)
            .mockRejectedValueOnce(new Error("temporary outage"))
            .mockRejectedValueOnce(new Error("temporary outage"))
            .mockRejectedValueOnce(new Error("temporary outage"));

        await expect(
            notifyAdminsOfNewAccount({
                accountId: "acc-123",
                userId: "user-456",
                broker: "EXNESS",
                accountNumber: "924399",
            })
        ).resolves.toBeUndefined();

        expect(prisma.notification.createMany).toHaveBeenCalledTimes(3);
        expect(prisma.securityLog.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    type: "ADMIN_NOTIFICATION_FAILED",
                }),
            })
        );
    });
});

describe("notifyAdminsOfLoyaltyClaim", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("creates HIGH priority notifications for all admins when a user submits a loyalty claim", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
            { userId: "admin-1" },
        ] as any);

        await notifyAdminsOfLoyaltyClaim({
            claimId: "claim-99",
            userId: "user-456",
            userName: "Playwright Trader",
            level: 1,
            tierName: "Rookie Scalper",
            rewardTitle: "$10 USDT Cash Reward",
            accountNumber: "88990011",
            broker: "VANTAGE",
        });

        expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
        const callArg = vi.mocked(prisma.notification.createMany).mock.calls[0][0];
        const first = (callArg?.data as any[])[0];

        expect(first.userId).toBe("admin-1");
        expect(first.priority).toBe(NotificationPriority.HIGH);
        expect(first.title).toBe("New Loyalty Claim: Level 1 (Rookie Scalper)");
        expect(first.message).toContain("Playwright Trader");
        expect(first.message).toContain("VANTAGE #88990011");
        expect(first.link).toBe("/admin/loyalty");
        expect(first.dedupeKey).toBe("admin-loyalty-claim-claim-99-admin-1");
    });
});

describe("notifyAdminsOfContactMessage", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("creates NORMAL priority notifications for all admins when a visitor submits the contact form", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
            { userId: "admin-1" },
        ] as any);

        await notifyAdminsOfContactMessage({
            messageId: "msg-77",
            senderName: "Playwright Trader",
            senderEmail: "playwright.trader.613741@gmail.com",
            subject: "Semi-Auto Mode Inquiry",
        });

        expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
        const callArg = vi.mocked(prisma.notification.createMany).mock.calls[0][0];
        const first = (callArg?.data as any[])[0];

        expect(first.userId).toBe("admin-1");
        expect(first.priority).toBe(NotificationPriority.NORMAL);
        expect(first.title).toBe("New Contact Inquiry: Semi-Auto Mode Inquiry");
        expect(first.link).toBe("/admin/messages");
        expect(first.dedupeKey).toBe("admin-contact-msg-msg-77-admin-1");
    });
});

describe("notifyAdminsOfSyncFailure", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("creates URGENT notifications linking to /admin/cloud-sync-logs?q=<accountNumber>", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
            { userId: "admin-1" },
        ] as any);

        await notifyAdminsOfSyncFailure({
            jobId: "job-55",
            userId: "user-456",
            broker: "VANTAGE",
            accountNumber: "88990011",
            server: "VantageInternational-Live",
            errorMessage: "Investor password invalid",
        });

        expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
        const callArg = vi.mocked(prisma.notification.createMany).mock.calls[0][0];
        const first = (callArg?.data as any[])[0];

        expect(first.userId).toBe("admin-1");
        expect(first.priority).toBe(NotificationPriority.URGENT);
        expect(first.link).toBe("/admin/cloud-sync-logs?q=88990011");
        expect(first.dedupeKey).toBe("admin-sync-fail-job-55-admin-1");
    });
});

describe("notifyAdminsOfCompetitionJoin", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("creates NORMAL notifications linking to /admin/competitions when a trader joins a sprint", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
            { userId: "admin-1" },
        ] as any);

        await notifyAdminsOfCompetitionJoin({
            participantId: "part-101",
            competitionId: "comp-1",
            competitionTitle: "10-Trade Gold Sprint",
            userId: "user-456",
            userName: "Playwright Trader",
            userEmail: "playwright.trader@gmail.com",
            accountNumber: "88990011",
            broker: "VANTAGE",
        });

        expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
        const callArg = vi.mocked(prisma.notification.createMany).mock.calls[0][0];
        const first = (callArg?.data as any[])[0];

        expect(first.userId).toBe("admin-1");
        expect(first.priority).toBe(NotificationPriority.NORMAL);
        expect(first.title).toBe("Competition Entry: 10-Trade Gold Sprint");
        expect(first.link).toBe("/admin/competitions");
        expect(first.dedupeKey).toBe("admin-comp-join-part-101-88990011-admin-1");
    });
});

describe("notifyAdminsOfExnessAutoApprove", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("dispatches HIGH priority Telegram and admin in-app notifications with Exness method and stats", async () => {
        vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
            { userId: "admin-1" },
        ] as any);

        await notifyAdminsOfExnessAutoApprove({
            userId: "user-456",
            accountNumber: "252774127",
            broker: "EXNESS",
            accountType: "REAL",
            userEmail: "trader@example.com",
            userName: "Ahmed Naushad",
            partnerCode: "1ewjh1ww32",
            volumeLots: "125.75",
            rewardAmount: "781.17",
            licenseId: "lic-1",
            sourceFlow: "license_request",
            triggeredBy: "admin_verify",
        });

        expect(sendAdminTelegramNotification).toHaveBeenCalledWith(
            expect.objectContaining({
                eventKey: "license_request",
                priority: "HIGH",
                title: "Exness IB Auto-Approved: EXNESS (252774127)",
                fields: expect.arrayContaining([
                    {
                        label: "Method",
                        value: "Exness Partner API (Admin Verify)",
                    },
                    { label: "Account", value: "#252774127 (REAL)" },
                    { label: "Partner Code", value: "1ewjh1ww32" },
                    { label: "Volume", value: "125.75 lots" },
                    { label: "Reward", value: "$781.17" },
                ]),
            })
        );

        expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
        const callArg = vi.mocked(prisma.notification.createMany).mock.calls[0][0];
        const first = (callArg?.data as any[])[0];
        expect(first.priority).toBe(NotificationPriority.HIGH);
        expect(first.title).toBe("Exness IB Auto-Approved: EXNESS (252774127)");
        expect(first.dedupeKey).toBe("admin-exness-auto-approve-lic-1-admin-1");
    });
});
