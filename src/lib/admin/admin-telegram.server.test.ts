import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationPriority, NotificationType } from "@prisma/client";

const { mockFindUnique, mockFindMany, mockCreateMany } = vi.hoisted(() => ({
    mockFindUnique: vi.fn(),
    mockFindMany: vi.fn(),
    mockCreateMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        systemSetting: {
            findUnique: mockFindUnique,
        },
        profile: {
            findMany: mockFindMany,
        },
        notification: {
            createMany: mockCreateMany,
        },
        securityLog: {
            create: vi.fn(),
        },
    },
}));

import {
    formatAdminTelegramHtml,
    getAdminTelegramConfig,
    resetAdminTelegramTestState,
    sendAdminTelegramNotification,
} from "./admin-telegram.server";
import {
    notifyAdminsOfFeedback,
    notifyAdminsOfNewUser,
} from "./admin-notification.server";
import { ADMIN_NOTIFICATION_EVENTS } from "./admin-notification-events";

describe("admin-telegram.server", () => {
    const origEnv = { ...process.env };
    const origFetch = globalThis.fetch;

    beforeEach(() => {
        vi.clearAllMocks();
        resetAdminTelegramTestState();
        process.env = { ...origEnv };
        delete process.env.ADMIN_ALERT_TELEGRAM_BOT_TOKEN;
        delete process.env.ADMIN_ALERT_TELEGRAM_CHAT_ID;
        delete process.env.SECURITY_ALERT_TELEGRAM_BOT_TOKEN;
        delete process.env.SECURITY_ALERT_TELEGRAM_CHAT_ID;
        process.env.NEXT_PUBLIC_APP_URL = "https://thenexttrade.app";
    });

    afterEach(() => {
        process.env = origEnv;
        globalThis.fetch = origFetch;
    });

    it("uses SECURITY_ALERT_TELEGRAM_* directly even when ea_settings disables Telegram or sets another token", async () => {
        process.env.SECURITY_ALERT_TELEGRAM_BOT_TOKEN = "sec-token";
        process.env.SECURITY_ALERT_TELEGRAM_CHAT_ID = "-100999";

        mockFindUnique.mockResolvedValueOnce({
            value: {
                telegramEnabled: false,
                telegramBotToken: "db-bot-token",
                telegramChatId: "-100123456",
                telegramEvents: { new_user: false },
            },
        });

        const cfg = await getAdminTelegramConfig();
        expect(cfg.configured).toBe(true);
        expect(cfg.enabled).toBe(true);
        expect(cfg.source).toBe("security_alert_env");
        expect(cfg.botToken).toBe("sec-token");
        expect(cfg.chatId).toBe("-100999");
        expect(cfg.events.new_user).toBe(false);
        expect(cfg.events.vip_request).toBe(true);
    });

    it("returns unconfigured when SECURITY_ALERT_TELEGRAM_* env vars are missing", async () => {
        mockFindUnique.mockResolvedValueOnce({
            value: {
                telegramEnabled: true,
                telegramBotToken: "db-bot-token",
                telegramChatId: "-100123456",
            },
        });

        const cfg = await getAdminTelegramConfig();
        expect(cfg.configured).toBe(false);
        expect(cfg.enabled).toBe(false);
        expect(cfg.source).toBe("none");
        expect(cfg.botToken).toBe("");
        expect(cfg.chatId).toBe("");

        const res = await sendAdminTelegramNotification({
            eventKey: "new_user",
            dedupeKey: "missing-env-1",
            priority: "NORMAL",
            title: "Test",
            message: "msg",
        });
        expect(res.sent).toBe(false);
        expect(res.source).toBe("none");
        expect(res.skipped).toContain("SECURITY_ALERT_TELEGRAM_BOT_TOKEN");
    });

    it("escapes HTML safely in formatted messages and constructs admin deep link", () => {
        const html = formatAdminTelegramHtml({
            eventKey: "new_user",
            dedupeKey: "k1",
            priority: "HIGH",
            title: "New User <script>alert(1)</script>",
            message: "Trader A & B signed up",
            link: "/admin/users/u-1",
            fields: [{ label: "Email", value: "a<b@c.com" }],
        });

        expect(html).not.toContain("<script>");
        expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
        expect(html).toContain("Trader A &amp; B signed up");
        expect(html).toContain("a&lt;b@c.com");
        expect(html).toContain(
            '<a href="https://thenexttrade.app/admin/users/u-1">Open in Admin Panel</a>'
        );
    });

    it("deduplicates identical events and respects per-event toggles unless bypassed", async () => {
        process.env.SECURITY_ALERT_TELEGRAM_BOT_TOKEN = "sec-bot-1";
        process.env.SECURITY_ALERT_TELEGRAM_CHAT_ID = "-100555";

        const mockFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
        });
        globalThis.fetch = mockFetch as unknown as typeof fetch;

        mockFindUnique.mockResolvedValue({
            value: {
                telegramEvents: { feedback: false },
            },
        });

        const disabledRes = await sendAdminTelegramNotification({
            eventKey: "feedback",
            dedupeKey: "fb-1",
            priority: "NORMAL",
            title: "New Feedback",
            message: "msg",
        });
        expect(disabledRes.sent).toBe(false);
        expect(disabledRes.skipped).toContain("feedback");
        expect(mockFetch).not.toHaveBeenCalled();

        const sent1 = await sendAdminTelegramNotification({
            eventKey: "vip_request",
            dedupeKey: "vip-1",
            priority: "HIGH",
            title: "VIP Req",
            message: "vip",
        });
        const dup2 = await sendAdminTelegramNotification({
            eventKey: "vip_request",
            dedupeKey: "vip-1",
            priority: "HIGH",
            title: "VIP Req",
            message: "vip",
        });

        expect(sent1.sent).toBe(true);
        expect(dup2.sent).toBe(false);
        expect(dup2.skipped).toContain("Duplicate");
        expect(mockFetch).toHaveBeenCalledTimes(1);

        const bypassed = await sendAdminTelegramNotification(
            {
                eventKey: "feedback",
                dedupeKey: "vip-1",
                priority: "NORMAL",
                title: "Test Feedback",
                message: "msg",
            },
            { bypassToggle: true, bypassDedupe: true }
        );
        expect(bypassed.sent).toBe(true);
        expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it("defines exactly all 8 admin notification events", () => {
        expect(ADMIN_NOTIFICATION_EVENTS.map((e) => e.key)).toEqual([
            "new_user",
            "new_trading_account",
            "vip_request",
            "license_request",
            "loyalty_claim",
            "contact_message",
            "feedback",
            "sync_failure",
        ]);
    });
});

describe("notifyAdminsOfNewUser & notifyAdminsOfFeedback", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        resetAdminTelegramTestState();
        mockFindUnique.mockResolvedValue(null);
        mockCreateMany.mockResolvedValue({ count: 1 });
    });

    it("persists Web Admin notifications for new user signup with dedupeKey", async () => {
        mockFindMany.mockResolvedValueOnce([{ userId: "admin-1" }]);

        await notifyAdminsOfNewUser({
            userId: "user-99",
            email: "newtrader@example.com",
            name: "New Trader",
            country: "VN",
            source: "Email OTP",
        });

        expect(mockCreateMany).toHaveBeenCalledWith({
            data: [
                expect.objectContaining({
                    userId: "admin-1",
                    type: NotificationType.ANNOUNCEMENT,
                    priority: NotificationPriority.NORMAL,
                    link: "/admin/users/user-99",
                    dedupeKey: "admin-new-user-user-99-admin-1",
                }),
            ],
            skipDuplicates: true,
        });
    });

    it("persists Web Admin feedback notifications with BUG flagged as HIGH priority", async () => {
        mockFindMany.mockResolvedValueOnce([{ userId: "admin-1" }]);

        await notifyAdminsOfFeedback({
            feedbackId: "fb-42",
            userId: "user-12",
            type: "BUG",
            message: "Chart fails to resize",
            userName: "Trader",
        });

        expect(mockCreateMany).toHaveBeenCalledWith({
            data: [
                expect.objectContaining({
                    userId: "admin-1",
                    type: NotificationType.FEEDBACK_RECEIVED,
                    priority: NotificationPriority.HIGH,
                    dedupeKey: "admin-feedback-fb-42-admin-1",
                }),
            ],
            skipDuplicates: true,
        });
    });

    it("forwards Page field to Telegram payload when pagePath is passed", async () => {
        const origEnv = { ...process.env };
        const origFetch = globalThis.fetch;

        process.env.SECURITY_ALERT_TELEGRAM_BOT_TOKEN = "sec-bot-fb";
        process.env.SECURITY_ALERT_TELEGRAM_CHAT_ID = "-100777";
        process.env.NEXT_PUBLIC_APP_URL = "https://thenexttrade.app";

        const mockFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
        });
        globalThis.fetch = mockFetch as unknown as typeof fetch;
        mockFindMany.mockResolvedValueOnce([{ userId: "admin-1" }]);

        try {
            await notifyAdminsOfFeedback({
                feedbackId: "fb-page-1",
                userId: "user-12",
                type: "BUG",
                message: "Analytics filter throws error",
                pagePath: "/dashboard/analytics",
                userName: "Trader",
            });

            await vi.waitFor(() => {
                expect(mockFetch).toHaveBeenCalledTimes(1);
            });

            const [, fetchInit] = mockFetch.mock.calls[0] as [
                string,
                RequestInit,
            ];
            const payload = JSON.parse(String(fetchInit.body)) as {
                text: string;
            };
            expect(payload.text).toContain(
                "<b>Page:</b> /dashboard/analytics"
            );
        } finally {
            process.env = origEnv;
            globalThis.fetch = origFetch;
        }
    });
});
