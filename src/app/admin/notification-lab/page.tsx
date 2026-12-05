import { Metadata } from "next";
import { redirect } from "next/navigation";
import { verifyAdminSession } from "@/lib/auth-cache";
import { getAdminTelegramStatus } from "@/lib/admin/admin-telegram.server";
import { NotificationLabClient } from "./NotificationLabClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Notification Lab | Admin Terminal",
    description:
        "Test Web Admin and Telegram channel notifications across all 8 platform events.",
};

export default async function NotificationLabPage() {
    const admin = await verifyAdminSession();
    if (!admin.ok) {
        if (admin.status === 401) {
            redirect("/auth/login?next=/admin/notification-lab");
        }
        if (admin.error.includes("MFA")) {
            redirect("/auth/verify-2fa?next=/admin/notification-lab");
        }
        redirect("/dashboard");
    }

    const status = await getAdminTelegramStatus();

    return (
        <div className="w-full max-w-full py-6 pr-6">
            <NotificationLabClient initialStatus={status} />
        </div>
    );
}
