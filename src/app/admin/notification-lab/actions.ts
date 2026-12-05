"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { NotificationPriority, NotificationType } from "@prisma/client";
import { verifyAdminSession } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import {
    ADMIN_NOTIFICATION_EVENTS,
    ADMIN_TELEGRAM_EVENT_KEYS,
    type AdminTelegramEventKey,
    mergeTelegramEvents,
} from "@/lib/admin/admin-notification-events";
import {
    type AdminTelegramPayload,
    type AdminTelegramStatus,
    getAdminTelegramStatus,
    invalidateAdminTelegramConfigCache,
    sendAdminTelegramNotification,
} from "@/lib/admin/admin-telegram.server";
import { NOTIFICATION_ROUTES } from "@/lib/notification-routes";

const sendTestSchema = z.object({
    eventKey: z.enum([
        "smoke_test",
        ...(ADMIN_TELEGRAM_EVENT_KEYS as [
            AdminTelegramEventKey,
            ...AdminTelegramEventKey[],
        ]),
    ]),
    channel: z.enum(["both", "telegram", "web"]).default("both"),
});

const toggleEventSchema = z.object({
    eventKey: z.enum(
        ADMIN_TELEGRAM_EVENT_KEYS as [
            AdminTelegramEventKey,
            ...AdminTelegramEventKey[],
        ]
    ),
    enabled: z.boolean(),
});

export interface SendNotificationLabTestResult {
    success: boolean;
    message: string;
    webSent?: boolean;
    telegramSent?: boolean;
}

function buildSamplePayload(
    eventKey: AdminTelegramEventKey | "smoke_test"
): AdminTelegramPayload {
    const uniqueSuffix = Date.now().toString(36);
    if (eventKey === "smoke_test") {
        return {
            eventKey: "smoke_test",
            dedupeKey: `admin-lab-smoke-${uniqueSuffix}`,
            priority: "NORMAL",
            title: "Telegram Connection Check",
            message:
                "Test ping from Admin Notification Lab. Web Admin and Telegram delivery are configured.",
            link: "/admin/notification-lab",
            fields: [
                { label: "Source", value: "Notification Lab" },
                { label: "Status", value: "Connection OK" },
            ],
            isTest: true,
        };
    }

    const meta = ADMIN_NOTIFICATION_EVENTS.find((e) => e.key === eventKey)!;
    switch (eventKey) {
        case "new_user":
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: "NORMAL",
                title: "New User Registered: Sample Trader",
                message:
                    "Sample Trader (trader@example.com) registered via Email OTP.",
                link: "/admin/users",
                fields: [
                    { label: "Trader", value: "Sample Trader" },
                    { label: "Email", value: "trader@example.com" },
                    { label: "Method", value: "Email OTP" },
                    { label: "Country", value: "VN" },
                ],
                isTest: true,
            };
        case "new_trading_account":
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: "NORMAL",
                title: "New Trading Account: Exness (452022125)",
                message:
                    "Sample Trader connected a new trading account (Exness #452022125) • Server: Exness-MT5Real48.",
                link: "/admin/users",
                fields: [
                    { label: "Trader", value: "Sample Trader" },
                    { label: "Broker", value: "Exness" },
                    { label: "Account", value: "#452022125" },
                    { label: "Server", value: "Exness-MT5Real48" },
                ],
                isTest: true,
            };
        case "vip_request":
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: "HIGH",
                title: "New VIP Request: VantageMarkets (8891204)",
                message:
                    "Sample Trader requested VIP Partner Pro for VantageMarkets account 8891204 • Balance: $1,250.",
                link: "/admin/ib/pipeline",
                fields: [
                    { label: "Trader", value: "Sample Trader" },
                    { label: "Broker", value: "VantageMarkets" },
                    { label: "Account", value: "#8891204" },
                    { label: "Balance", value: "$1,250" },
                ],
                isTest: true,
            };
        case "license_request":
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: "HIGH",
                title: "New License Request: Exness (452022125)",
                message:
                    "Sample Trader requested an EA license for Exness account 452022125.",
                link: NOTIFICATION_ROUTES.EA_PENDING_ADMIN,
                fields: [
                    { label: "Trader", value: "Sample Trader" },
                    { label: "Broker", value: "Exness" },
                    { label: "Account", value: "#452022125" },
                ],
                isTest: true,
            };
        case "loyalty_claim":
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: "HIGH",
                title: "New Loyalty Claim: Level 3 (Gold)",
                message:
                    "Sample Trader requested $100 USDT Bonus (Exness #452022125) for USDT dispatch review.",
                link: "/admin/loyalty",
                fields: [
                    { label: "Trader", value: "Sample Trader" },
                    { label: "Tier", value: "Level 3 (Gold)" },
                    { label: "Reward", value: "$100 USDT Bonus" },
                    { label: "Account", value: "Exness #452022125" },
                ],
                isTest: true,
            };
        case "contact_message":
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: "NORMAL",
                title: "New Contact Inquiry: IB Transfer Question",
                message:
                    "Minho Tran (minho@example.com) sent a message via the Contact form.",
                link: "/admin/messages",
                fields: [
                    { label: "Sender", value: "Minho Tran" },
                    { label: "Email", value: "minho@example.com" },
                    { label: "Subject", value: "IB Transfer Question" },
                ],
                isTest: true,
            };
        case "feedback":
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: "NORMAL",
                title: "New Feedback: Bug Report",
                message:
                    "Sample Trader: Sync chart tooltip overlaps on mobile screens.",
                link: NOTIFICATION_ROUTES.FEEDBACK_ADMIN,
                fields: [
                    { label: "Type", value: "Bug Report" },
                    { label: "Trader", value: "Sample Trader" },
                    {
                        label: "Message",
                        value: "Sync chart tooltip overlaps on mobile screens.",
                    },
                ],
                isTest: true,
            };
        case "sync_failure":
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: "URGENT",
                title: "Cloud Sync 5x Timeout: Exness #452022125",
                message:
                    "Account #452022125 (Exness-MT5Real48) on Exness failed 5 connection attempts. Reason: MT5 server handshake timeout",
                link: "/admin/cloud-sync-logs",
                fields: [
                    { label: "Broker", value: "Exness" },
                    { label: "Account", value: "#452022125" },
                    { label: "Server", value: "Exness-MT5Real48" },
                    { label: "Error", value: "MT5 server handshake timeout" },
                ],
                isTest: true,
            };
        default:
            return {
                eventKey,
                dedupeKey: `admin-lab-${eventKey}-${uniqueSuffix}`,
                priority: meta.defaultPriority,
                title: meta.label,
                message: meta.sampleSummary,
                link: meta.adminPath,
                isTest: true,
            };
    }
}

export async function sendNotificationLabTest(input: {
    eventKey: AdminTelegramEventKey | "smoke_test";
    channel?: "both" | "telegram" | "web";
}): Promise<SendNotificationLabTestResult> {
    const admin = await verifyAdminSession();
    if (!admin.ok) {
        return { success: false, message: admin.error };
    }

    const parsed = sendTestSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, message: "Invalid test event parameters." };
    }

    const { eventKey, channel } = parsed.data;
    const payload = buildSamplePayload(eventKey);
    const sendWeb = channel === "both" || channel === "web";
    const sendTg = channel === "both" || channel === "telegram";

    let webSent = false;
    if (sendWeb) {
        await prisma.notification.create({
            data: {
                userId: admin.id,
                type:
                    eventKey === "feedback"
                        ? NotificationType.FEEDBACK_RECEIVED
                        : NotificationType.ANNOUNCEMENT,
                title: `[TEST] ${payload.title}`,
                message: payload.message,
                link: payload.link || "/admin/notification-lab",
                priority:
                    payload.priority === "URGENT"
                        ? NotificationPriority.URGENT
                        : payload.priority === "HIGH"
                          ? NotificationPriority.HIGH
                          : NotificationPriority.NORMAL,
                dedupeKey: `${payload.dedupeKey}-${admin.id}`,
            },
        });
        webSent = true;
    }

    let telegramSent = false;
    if (sendTg) {
        const tgRes = await sendAdminTelegramNotification(payload, {
            bypassToggle: true,
            bypassDedupe: true,
        });
        telegramSent = tgRes.sent;
        if (!tgRes.sent) {
            return {
                success: false,
                webSent,
                telegramSent: false,
                message:
                    tgRes.error ||
                    tgRes.skipped ||
                    "Telegram delivery did not succeed.",
            };
        }
    }

    return {
        success: true,
        webSent,
        telegramSent,
        message:
            channel === "both"
                ? "Delivered to Web Admin bell and Telegram channel."
                : channel === "telegram"
                  ? "Delivered to Telegram channel."
                  : "Delivered to Web Admin bell.",
    };
}

export async function toggleAdminTelegramEvent(input: {
    eventKey: AdminTelegramEventKey;
    enabled: boolean;
}): Promise<{
    success: boolean;
    message?: string;
    status?: AdminTelegramStatus;
}> {
    const admin = await verifyAdminSession();
    if (!admin.ok) {
        return { success: false, message: admin.error };
    }

    const parsed = toggleEventSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false, message: "Invalid toggle payload." };
    }

    const existing = ((
        await prisma.systemSetting.findUnique({
            where: { key: "ea_settings" },
            select: { value: true },
        })
    )?.value ?? {}) as Record<string, unknown>;

    const nextEvents = mergeTelegramEvents(existing.telegramEvents);
    nextEvents[parsed.data.eventKey] = parsed.data.enabled;

    await prisma.systemSetting.upsert({
        where: { key: "ea_settings" },
        update: {
            value: {
                ...existing,
                telegramEvents: nextEvents,
            },
        },
        create: {
            key: "ea_settings",
            value: {
                ...existing,
                telegramEvents: nextEvents,
            },
        },
    });

    invalidateAdminTelegramConfigCache();
    revalidatePath("/admin/notification-lab");
    revalidatePath("/admin/trading-systems/settings");

    return {
        success: true,
        status: await getAdminTelegramStatus(),
    };
}
