"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import {
    Save,
    ShieldAlert,
    Bell,
    MessageCircle,
    Loader2,
    ArrowRight,
} from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/switch";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
    ADMIN_NOTIFICATION_EVENTS,
    DEFAULT_TELEGRAM_EVENTS,
    mergeTelegramEvents,
} from "@/lib/admin/admin-notification-events";
import axios from "axios";

const telegramEventsSchema = z.object({
    new_user: z.boolean(),
    new_trading_account: z.boolean(),
    vip_request: z.boolean(),
    license_request: z.boolean(),
    loyalty_claim: z.boolean(),
    contact_message: z.boolean(),
    feedback: z.boolean(),
    sync_failure: z.boolean(),
});

const settingsSchema = z
    .object({
        maintenanceMode: z.boolean(),
        autoApproveLicenses: z.boolean(),
        adminAlertEmail: z
            .string()
            .email("Invalid email address")
            .or(z.literal("")),
        sendUserWelcomeEmail: z.boolean(),
        telegramEnabled: z.boolean(),
        telegramBotToken: z.string().optional(),
        telegramChatId: z.string().optional(),
        telegramEvents: telegramEventsSchema,
    })
    .refine(
        (data) => {
            // Require bot token and chat ID if telegram is enabled
            if (data.telegramEnabled) {
                return !!data.telegramBotToken && !!data.telegramChatId;
            }
            return true;
        },
        {
            message:
                "Bot Token and Chat ID are required when Telegram is enabled",
            path: ["telegramEnabled"],
        }
    );

type EASettingsForm = z.infer<typeof settingsSchema>;

export default function EASettingsPage() {
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const {
        register,
        handleSubmit,
        control,
        reset,
        watch,
        formState: { errors, isValid },
    } = useForm<EASettingsForm>({
        resolver: zodResolver(settingsSchema),
        defaultValues: {
            maintenanceMode: false,
            autoApproveLicenses: false,
            adminAlertEmail: "",
            sendUserWelcomeEmail: true,
            telegramEnabled: false,
            telegramBotToken: "",
            telegramChatId: "",
            telegramEvents: DEFAULT_TELEGRAM_EVENTS,
        },
        mode: "onChange",
    });

    const isTelegramEnabled = watch("telegramEnabled");

    useEffect(() => {
        async function fetchSettings() {
            try {
                const { data } = await axios.get("/api/admin/ea/settings");
                reset({
                    ...data,
                    telegramEvents: mergeTelegramEvents(data?.telegramEvents),
                });
            } catch (error) {
                toast.error("Failed to load settings");
                console.error(error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchSettings();
    }, [reset]);

    const onSubmit = async (data: EASettingsForm) => {
        setIsSaving(true);
        try {
            await axios.put("/api/admin/ea/settings", data);
            toast.success("Settings saved successfully!");
        } catch (error) {
            toast.error("Failed to save settings");
            console.error(error);
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center items-center py-20">
                <Loader2 className="animate-spin text-primary" size={32} />
            </div>
        );
    }

    return (
        <div className="w-full">
            <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-6 pb-10 max-w-4xl"
            >
                <AdminPageHeader
                    title="EA Settings"
                    description="Configure EA system settings and notifications."
                    backHref="/admin/trading-systems"
                >
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={isSaving || !isValid}
                        className="flex items-center gap-2"
                    >
                        {isSaving ? (
                            <Loader2 size={18} className="animate-spin" />
                        ) : (
                            <Save size={18} />
                        )}
                        {isSaving ? "Saving..." : "Save Changes"}
                    </Button>
                </AdminPageHeader>

                {/* General Settings */}
                <div className="bg-white dark:bg-[#1E2028] rounded-xl p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-sm">
                    <h2 className="text-lg font-bold text-gray-700 dark:text-white flex items-center gap-2 border-b border-gray-200 dark:border-white/10 pb-4 mb-6">
                        <ShieldAlert className="text-rose-500" size={20} />
                        General Configuration
                    </h2>

                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-gray-700 dark:text-white">
                                    Maintenance Mode
                                </h3>
                                <p className="text-sm text-gray-600">
                                    Temporarily disable EA registration and API
                                    access.
                                </p>
                            </div>
                            <Controller
                                control={control}
                                name="maintenanceMode"
                                render={({ field }) => (
                                    <Switch
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                    />
                                )}
                            />
                        </div>

                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-gray-700 dark:text-white">
                                    Auto-Approve Licenses
                                </h3>
                                <p className="text-sm text-gray-600">
                                    Automatically grant access without admin
                                    review.
                                </p>
                            </div>
                            <Controller
                                control={control}
                                name="autoApproveLicenses"
                                render={({ field }) => (
                                    <Switch
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                    />
                                )}
                            />
                        </div>
                    </div>
                </div>

                {/* Email Notifications */}
                <div className="bg-white dark:bg-[#1E2028] rounded-xl p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-sm">
                    <h2 className="text-lg font-bold text-gray-700 dark:text-white flex items-center gap-2 border-b border-gray-200 dark:border-white/10 pb-4 mb-6">
                        <Bell className="text-amber-600 dark:text-gold" size={20} />
                        Email Notifications
                    </h2>

                    <div className="space-y-6">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
                                Admin Alert Email
                            </label>
                            <Input
                                {...register("adminAlertEmail")}
                                className="max-w-md"
                            />
                            {errors.adminAlertEmail && (
                                <p className="text-rose-500 text-xs mt-1">
                                    {errors.adminAlertEmail.message}
                                </p>
                            )}
                            <p className="text-xs text-gray-600 mt-2">
                                Where to send new pending request alerts.
                            </p>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-white/10">
                            <div>
                                <h3 className="font-bold text-gray-700 dark:text-white">
                                    Send Welcome Emails
                                </h3>
                                <p className="text-sm text-gray-600">
                                    Notify users automatically when approved.
                                </p>
                            </div>
                            <Controller
                                control={control}
                                name="sendUserWelcomeEmail"
                                render={({ field }) => (
                                    <Switch
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                    />
                                )}
                            />
                        </div>
                    </div>
                </div>

                {/* Telegram Webhook */}
                <div className="bg-white dark:bg-[#1E2028] rounded-xl p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-sm mb-10">
                    <h2 className="text-lg font-bold text-gray-700 dark:text-white flex items-center gap-2 border-b border-gray-200 dark:border-white/10 pb-4 mb-6">
                        <MessageCircle className="text-amber-600 dark:text-gold" size={20} />
                        Telegram Webhook
                    </h2>

                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-gray-700 dark:text-white">
                                    Enable Telegram Alerts
                                </h3>
                                <p className="text-sm text-gray-600">
                                    Push notifications to a Telegram group or
                                    channel.
                                </p>
                            </div>
                            <Controller
                                control={control}
                                name="telegramEnabled"
                                render={({ field }) => (
                                    <Switch
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                    />
                                )}
                            />
                        </div>

                        {isTelegramEnabled && (
                            <div className="space-y-6 pt-4 border-t border-gray-200 dark:border-white/10 animate-in slide-in-from-top-2">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
                                            Bot Token
                                        </label>
                                        <Input
                                            {...register("telegramBotToken")}
                                            aria-label="Telegram Bot Token"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
                                            Chat ID
                                        </label>
                                        <Input
                                            {...register("telegramChatId")}
                                            aria-label="Telegram Chat ID"
                                        />
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-gray-200 dark:border-white/10 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h3 className="font-bold text-gray-700 dark:text-white text-sm">
                                                Subscribed Admin Events
                                            </h3>
                                            <p className="text-xs text-gray-500">
                                                Choose which Admin alerts also relay to Telegram.
                                            </p>
                                        </div>
                                        <Link
                                            href="/admin/notification-lab"
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-bold text-amber-600 dark:text-gold hover:bg-amber-500/10 transition-colors"
                                        >
                                            <span>Open Notification Lab</span>
                                            <ArrowRight size={13} />
                                        </Link>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {ADMIN_NOTIFICATION_EVENTS.map((ev) => (
                                            <div
                                                key={ev.key}
                                                className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] px-3.5 py-2.5"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-gray-800 dark:text-white truncate">
                                                        {ev.label}
                                                    </p>
                                                    <p className="text-[11px] text-gray-500 truncate">
                                                        {ev.defaultPriority}
                                                    </p>
                                                </div>
                                                <Controller
                                                    control={control}
                                                    name={`telegramEvents.${ev.key}`}
                                                    render={({ field }) => (
                                                        <Switch
                                                            checked={Boolean(
                                                                field.value
                                                            )}
                                                            onCheckedChange={
                                                                field.onChange
                                                            }
                                                            aria-label={`Toggle Telegram alert for ${ev.label}`}
                                                        />
                                                    )}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                        {errors.telegramEnabled && isTelegramEnabled && (
                            <p className="text-rose-500 text-sm mt-2">
                                {errors.telegramEnabled.message}
                            </p>
                        )}
                    </div>
                </div>

                <div className="py-4"></div>
            </form>
        </div>
    );
}
