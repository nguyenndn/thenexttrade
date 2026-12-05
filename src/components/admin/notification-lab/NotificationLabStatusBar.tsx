"use client";

import { AlertTriangle, CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { AdminTelegramStatus } from "@/lib/admin/admin-telegram.server";

export type NotificationTestChannel = "both" | "telegram" | "web";

interface NotificationLabStatusBarProps {
    status: AdminTelegramStatus;
    channel: NotificationTestChannel;
    isSendingSmoke: boolean;
    smokeResult?: {
        success: boolean;
        message: string;
        timestamp: string;
    };
    onChannelChange: (channel: NotificationTestChannel) => void;
    onSendSmokeTest: () => void;
}

const CHANNEL_OPTIONS: Array<{ id: NotificationTestChannel; label: string }> = [
    { id: "both", label: "Web + Telegram" },
    { id: "telegram", label: "Telegram Only" },
    { id: "web", label: "Web Only" },
];

export function NotificationLabStatusBar({
    status,
    channel,
    isSendingSmoke,
    smokeResult,
    onChannelChange,
    onSendSmokeTest,
}: NotificationLabStatusBarProps) {
    const sourceLabel =
        status.source === "security_alert_env"
            ? "Security Alert Env (Same as IP Block)"
            : "Not Configured";

    return (
        <div className="space-y-3">
            <div className="bg-white dark:bg-[#1E2028] border border-dashboard rounded-xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                        {status.configured && status.enabled ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                <CheckCircle2 size={14} />
                                Telegram Connected
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-gold border border-amber-500/20">
                                <AlertTriangle size={14} />
                                {status.configured
                                    ? "Telegram Paused"
                                    : "Telegram Not Configured"}
                            </span>
                        )}
                        <span className="text-xs text-gray-600 dark:text-gray-300 font-medium">
                            Source: {sourceLabel}
                            {status.chatIdMasked
                                ? ` · Chat ${status.chatIdMasked}`
                                : ""}
                        </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        {status.configured && status.enabled
                            ? "Uses the same Telegram bot and channel as IP-block security alerts (SECURITY_ALERT_TELEGRAM_BOT_TOKEN / SECURITY_ALERT_TELEGRAM_CHAT_ID)."
                            : "Set SECURITY_ALERT_TELEGRAM_BOT_TOKEN and SECURITY_ALERT_TELEGRAM_CHAT_ID in your environment (same config as IP-block alerts), then restart the server."}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center rounded-lg border border-dashboard bg-gray-50/80 dark:bg-[#151925] p-1 gap-1">
                        {CHANNEL_OPTIONS.map((opt) => (
                            <Button
                                key={opt.id}
                                type="button"
                                size="sm"
                                variant={channel === opt.id ? "gold" : "ghost"}
                                onClick={() => onChannelChange(opt.id)}
                                className="h-auto px-2.5 py-1.5 rounded-lg text-xs font-bold"
                            >
                                {opt.label}
                            </Button>
                        ))}
                    </div>

                    <Button
                        type="button"
                        variant="outline"
                        size="smd"
                        isLoading={isSendingSmoke}
                        onClick={onSendSmokeTest}
                        className="rounded-lg text-xs font-bold flex items-center gap-1.5"
                    >
                        <Send size={13} />
                        <span>Send Test Ping</span>
                    </Button>
                </div>
            </div>

            {smokeResult && (
                <div
                    className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2 ${
                        smokeResult.success
                            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400"
                    }`}
                >
                    <span>{smokeResult.message}</span>
                    <span className="tabular-nums opacity-75">
                        {smokeResult.timestamp}
                    </span>
                </div>
            )}
        </div>
    );
}
