import { prisma } from "@/lib/prisma";
import {
    type AdminEventPriority,
    type AdminTelegramEventKey,
    type AdminTelegramEventMap,
    mergeTelegramEvents,
} from "./admin-notification-events";

const TELEGRAM_API_BASE = "https://api.telegram.org";
const SEND_TIMEOUT_MS = 5_000;
const CONFIG_CACHE_TTL_MS = 60_000;
const DEDUPE_WINDOW_MS = 15 * 60 * 1000;

export type AdminTelegramSource = "security_alert_env" | "none";

export interface ResolvedAdminTelegramConfig {
    configured: boolean;
    enabled: boolean;
    botToken: string;
    chatId: string;
    source: AdminTelegramSource;
    events: AdminTelegramEventMap;
}

export interface AdminTelegramStatus {
    configured: boolean;
    enabled: boolean;
    source: AdminTelegramSource;
    chatIdMasked: string | null;
    events: AdminTelegramEventMap;
}

export interface AdminTelegramField {
    label: string;
    value: string;
}

export interface AdminTelegramPayload {
    eventKey: AdminTelegramEventKey | "smoke_test";
    dedupeKey: string;
    priority: AdminEventPriority;
    title: string;
    message: string;
    link?: string | null;
    fields?: AdminTelegramField[];
    isTest?: boolean;
}

export interface SendAdminTelegramOptions {
    bypassToggle?: boolean;
    bypassDedupe?: boolean;
}

export interface SendAdminTelegramResult {
    sent: boolean;
    skipped?: string;
    error?: string;
    source: AdminTelegramSource;
}

interface EaSettingsValue {
    telegramEvents?: unknown;
}

let cachedEvents: { expiresAt: number; value: AdminTelegramEventMap } | null = null;
const recentDeliveries = new Map<string, number>();

export function invalidateAdminTelegramConfigCache(): void {
    cachedEvents = null;
}

export function resetAdminTelegramTestState(): void {
    cachedEvents = null;
    recentDeliveries.clear();
}

export function escapeTelegramHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function maskChatId(chatId: string): string | null {
    const trimmed = chatId.trim();
    if (!trimmed) return null;
    if (trimmed.length <= 4) return "****";
    return `${trimmed.slice(0, 3)}***${trimmed.slice(-3)}`;
}

function resolveAppBaseUrl(): string {
    const raw =
        process.env.NEXT_PUBLIC_APP_URL ||
        process.env.APP_URL ||
        "https://thenexttrade.app";
    return raw.replace(/\/+$/, "");
}

function buildAdminLink(relativePath?: string | null): string | null {
    if (!relativePath || !relativePath.startsWith("/")) return null;
    return `${resolveAppBaseUrl()}${relativePath}`;
}

function formatIctTimestamp(date: Date = new Date()): string {
    try {
        return new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Ho_Chi_Minh",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
        }).format(date) + " ICT";
    } catch {
        return date.toISOString();
    }
}

export function formatAdminTelegramHtml(payload: AdminTelegramPayload): string {
    const priorityTag =
        payload.priority === "URGENT"
            ? "[URGENT]"
            : payload.priority === "HIGH"
              ? "[HIGH]"
              : "[INFO]";
    const prefix = payload.isTest ? "[TEST] " : "";
    const lines: string[] = [
        `<b>${escapeTelegramHtml(`${prefix}${priorityTag} ${payload.title}`)}</b>`,
        "",
        escapeTelegramHtml(payload.message),
    ];

    if (payload.fields && payload.fields.length > 0) {
        lines.push("");
        for (const field of payload.fields) {
            if (!field.value.trim()) continue;
            lines.push(
                `<b>${escapeTelegramHtml(field.label)}:</b> ${escapeTelegramHtml(field.value)}`
            );
        }
    }

    const fullUrl = buildAdminLink(payload.link);
    lines.push("");
    lines.push(`<b>Time:</b> ${escapeTelegramHtml(formatIctTimestamp())}`);
    if (fullUrl) {
        lines.push(`<a href="${escapeTelegramHtml(fullUrl)}">Open in Admin Panel</a>`);
    }

    return lines.join("\n");
}

function isDuplicateEvent(dedupeKey: string): boolean {
    const now = Date.now();
    const prev = recentDeliveries.get(dedupeKey);
    if (prev !== undefined && now - prev < DEDUPE_WINDOW_MS) {
        return true;
    }

    if (recentDeliveries.size > 500) {
        for (const [k, ts] of recentDeliveries) {
            if (now - ts >= DEDUPE_WINDOW_MS) {
                recentDeliveries.delete(k);
            }
        }
    }

    recentDeliveries.set(dedupeKey, now);
    return false;
}

export async function getAdminTelegramConfig(): Promise<ResolvedAdminTelegramConfig> {
    const now = Date.now();
    let events: AdminTelegramEventMap;

    if (cachedEvents && cachedEvents.expiresAt > now) {
        events = cachedEvents.value;
    } else {
        let eaSettings: EaSettingsValue | null = null;
        try {
            if (typeof prisma.systemSetting?.findUnique === "function") {
                const row = await prisma.systemSetting.findUnique({
                    where: { key: "ea_settings" },
                    select: { value: true },
                });
                if (row?.value && typeof row.value === "object") {
                    eaSettings = row.value as EaSettingsValue;
                }
            }
        } catch {
            // Non-blocking fallback to default event map if DB settings lookup fails
        }

        events = mergeTelegramEvents(eaSettings?.telegramEvents);
        cachedEvents = { expiresAt: now + CONFIG_CACHE_TTL_MS, value: events };
    }

    const botToken = (process.env.SECURITY_ALERT_TELEGRAM_BOT_TOKEN || "").trim();
    const chatId = (process.env.SECURITY_ALERT_TELEGRAM_CHAT_ID || "").trim();

    if (botToken && chatId) {
        return {
            configured: true,
            enabled: true,
            botToken,
            chatId,
            source: "security_alert_env",
            events,
        };
    }

    return {
        configured: false,
        enabled: false,
        botToken: "",
        chatId: "",
        source: "none",
        events,
    };
}

export async function getAdminTelegramStatus(): Promise<AdminTelegramStatus> {
    const config = await getAdminTelegramConfig();
    return {
        configured: config.configured,
        enabled: config.enabled,
        source: config.source,
        chatIdMasked: config.chatId ? maskChatId(config.chatId) : null,
        events: config.events,
    };
}

/**
 * Dispatches one Telegram message per admin event. Never throws so business actions
 * (signup, account connect, VIP request, feedback) never fail or block on Telegram.
 */
export async function sendAdminTelegramNotification(
    payload: AdminTelegramPayload,
    options: SendAdminTelegramOptions = {}
): Promise<SendAdminTelegramResult> {
    try {
        const config = await getAdminTelegramConfig();
        if (!config.configured || !config.botToken || !config.chatId) {
            return {
                sent: false,
                skipped:
                    "Telegram is not configured (missing SECURITY_ALERT_TELEGRAM_BOT_TOKEN / SECURITY_ALERT_TELEGRAM_CHAT_ID)",
                source: config.source,
            };
        }

        if (!options.bypassToggle && !config.enabled) {
            return {
                sent: false,
                skipped: "Telegram alerts are disabled",
                source: config.source,
            };
        }

        if (
            !options.bypassToggle &&
            payload.eventKey !== "smoke_test" &&
            config.events[payload.eventKey] === false
        ) {
            return {
                sent: false,
                skipped: `Telegram toggle disabled for ${payload.eventKey}`,
                source: config.source,
            };
        }

        if (!options.bypassDedupe && isDuplicateEvent(payload.dedupeKey)) {
            return {
                sent: false,
                skipped: "Duplicate event suppressed",
                source: config.source,
            };
        }

        const res = await fetch(
            `${TELEGRAM_API_BASE}/bot${config.botToken}/sendMessage`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    chat_id: config.chatId,
                    text: formatAdminTelegramHtml(payload),
                    parse_mode: "HTML",
                    disable_web_page_preview: true,
                }),
                signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
                cache: "no-store",
            }
        );

        if (!res.ok) {
            let errorDetail = `HTTP ${res.status}`;
            try {
                const body = (await res.json()) as { description?: string };
                if (body?.description) errorDetail = body.description;
            } catch {
                // ignore non-json error response
            }
            console.error("[AdminTelegram] Delivery failed:", errorDetail);
            return {
                sent: false,
                error: errorDetail,
                source: config.source,
            };
        }

        return {
            sent: true,
            source: config.source,
        };
    } catch (err) {
        const message =
            err instanceof Error ? err.message : "Telegram request failed";
        console.error("[AdminTelegram] Delivery exception:", message);
        return {
            sent: false,
            error: message,
            source: "none",
        };
    }
}
