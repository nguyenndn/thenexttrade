"use client";

import { CheckCircle2, Send, XCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/switch";
import type { AdminNotificationEventMeta } from "@/lib/admin/admin-notification-events";

interface NotificationEventCardProps {
    event: AdminNotificationEventMeta;
    enabled: boolean;
    isToggling: boolean;
    isSending: boolean;
    result?: {
        success: boolean;
        message: string;
        timestamp: string;
    };
    onToggle: (enabled: boolean) => void;
    onSendTest: () => void;
}

export function NotificationEventCard({
    event,
    enabled,
    isToggling,
    isSending,
    result,
    onToggle,
    onSendTest,
}: NotificationEventCardProps) {
    const priorityBadgeClass =
        event.defaultPriority === "URGENT"
            ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20"
            : event.defaultPriority === "HIGH"
              ? "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20"
              : "bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-300 border-dashboard";

    return (
        <div className="bg-white dark:bg-[#1E2028] border border-dashboard rounded-xl p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-amber-500/30 transition-colors">
            <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-gray-900 dark:text-white leading-snug">
                                {event.label}
                            </h3>
                            <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${priorityBadgeClass}`}
                            >
                                {event.defaultPriority}
                            </span>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                            {event.description}
                        </p>
                    </div>
                    <Switch
                        checked={enabled}
                        disabled={isToggling}
                        onCheckedChange={onToggle}
                        aria-label={`Toggle Telegram relay for ${event.label}`}
                    />
                </div>

                <div className="rounded-lg border border-dashboard bg-gray-50/80 dark:bg-[#151925] px-3 py-2 text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                    {event.sampleSummary}
                </div>
            </div>

            <div className="pt-3 border-t border-dashboard space-y-2.5">
                <Button
                    type="button"
                    variant="gold"
                    size="smd"
                    isLoading={isSending}
                    onClick={onSendTest}
                    className="w-full rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                >
                    <Send size={13} />
                    <span>Send Test Notification</span>
                </Button>

                {result && (
                    <div
                        className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-medium ${
                            result.success
                                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400"
                        }`}
                    >
                        {result.success ? (
                            <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
                        ) : (
                            <XCircle size={14} className="shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                            <p className="leading-snug">{result.message}</p>
                            <p className="opacity-75 tabular-nums mt-0.5">
                                {result.timestamp}
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
