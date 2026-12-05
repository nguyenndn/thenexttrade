"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bell } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import {
    ADMIN_NOTIFICATION_EVENTS,
    type AdminTelegramEventKey,
} from "@/lib/admin/admin-notification-events";
import type { AdminTelegramStatus } from "@/lib/admin/admin-telegram.server";
import { NotificationEventCard } from "@/components/admin/notification-lab/NotificationEventCard";
import {
    NotificationLabStatusBar,
    type NotificationTestChannel,
} from "@/components/admin/notification-lab/NotificationLabStatusBar";
import {
    sendNotificationLabTest,
    toggleAdminTelegramEvent,
} from "./actions";

interface NotificationLabClientProps {
    initialStatus: AdminTelegramStatus;
}

export function NotificationLabClient({
    initialStatus,
}: NotificationLabClientProps) {
    const [status, setStatus] = useState<AdminTelegramStatus>(initialStatus);
    const [channel, setChannel] = useState<NotificationTestChannel>("both");
    const [sendingKey, setSendingKey] = useState<string | null>(null);
    const [togglingKey, setTogglingKey] = useState<AdminTelegramEventKey | null>(
        null
    );
    const [results, setResults] = useState<
        Record<string, { success: boolean; message: string; timestamp: string }>
    >({});

    const enabledCount = Object.values(status.events).filter(Boolean).length;

    const handleSendTest = async (
        eventKey: AdminTelegramEventKey | "smoke_test"
    ) => {
        setSendingKey(eventKey);
        try {
            const res = await sendNotificationLabTest({ eventKey, channel });
            const timestamp = new Date().toLocaleTimeString();
            setResults((prev) => ({
                ...prev,
                [eventKey]: {
                    success: res.success,
                    message: res.message,
                    timestamp,
                },
            }));
            if (res.success) {
                toast.success(res.message);
            } else {
                toast.error(res.message);
            }
        } catch (err) {
            toast.error(
                err instanceof Error ? err.message : "Test delivery failed."
            );
        } finally {
            setSendingKey(null);
        }
    };

    const handleToggle = async (
        eventKey: AdminTelegramEventKey,
        enabled: boolean
    ) => {
        setTogglingKey(eventKey);
        try {
            const res = await toggleAdminTelegramEvent({ eventKey, enabled });
            if (!res.success || !res.status) {
                toast.error(res.message || "Failed to update toggle.");
                return;
            }
            setStatus(res.status);
            toast.success("Notification preference saved.");
        } catch (err) {
            toast.error(
                err instanceof Error ? err.message : "Failed to update toggle."
            );
        } finally {
            setTogglingKey(null);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Notification Lab"
                description="Test live delivery to both the Admin web bell and your Telegram channel across all 8 event types."
                showOnMobile
            >
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#1E2028] border border-dashboard text-xs font-semibold text-gray-600 dark:text-gray-300">
                    <Bell size={14} className="text-gold shrink-0" />
                    <span className="tabular-nums font-bold text-gray-900 dark:text-white">
                        {enabledCount}/{ADMIN_NOTIFICATION_EVENTS.length}
                    </span>
                    <span>Telegram Active</span>
                </div>
            </PageHeader>

            <NotificationLabStatusBar
                status={status}
                channel={channel}
                isSendingSmoke={sendingKey === "smoke_test"}
                smokeResult={results.smoke_test}
                onChannelChange={setChannel}
                onSendSmokeTest={() => handleSendTest("smoke_test")}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {ADMIN_NOTIFICATION_EVENTS.map((ev) => (
                    <NotificationEventCard
                        key={ev.key}
                        event={ev}
                        enabled={status.events[ev.key]}
                        isToggling={togglingKey === ev.key}
                        isSending={sendingKey === ev.key}
                        result={results[ev.key]}
                        onToggle={(next) => handleToggle(ev.key, next)}
                        onSendTest={() => handleSendTest(ev.key)}
                    />
                ))}
            </div>
        </div>
    );
}
