import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { redirect } from "next/navigation";
import { getAuthUser, verifyAdminSession } from "@/lib/auth-cache";
import { AdminNotificationBell } from "@/components/admin/AdminNotificationBell";
import { AdminButtonSizeProvider } from "@/components/providers/AdminButtonSizeProvider";

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const adminCheck = await verifyAdminSession();

    if (!adminCheck.ok) {
        if (adminCheck.status === 401) {
            redirect("/auth/login?next=/admin");
        }
        if (adminCheck.error.includes("MFA")) {
            redirect("/auth/verify-2fa?next=/admin");
        }
        redirect("/dashboard");
    }

    const user = await getAuthUser();
    if (!user) {
        redirect("/auth/login?next=/admin");
    }

    return (
        <AdminButtonSizeProvider>
            <DashboardShell user={user} bell={<AdminNotificationBell />}>
                {children}
            </DashboardShell>
        </AdminButtonSizeProvider>
    );
}
