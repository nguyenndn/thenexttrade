import { describe, it, expect, vi, beforeEach } from "vitest";
import AdminLayout from "./layout";
import { getAuthUser, verifyAdminSession } from "@/lib/auth-cache";
import { redirect } from "next/navigation";

vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(),
    verifyAdminSession: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`REDIRECT_TO:${url}`);
    }),
}));

vi.mock("@/components/dashboard/DashboardShell", () => ({
    DashboardShell: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="dashboard-shell">{children}</div>
    ),
}));

vi.mock("@/components/admin/AdminNotificationBell", () => ({
    AdminNotificationBell: () => <div data-testid="admin-bell" />,
}));

vi.mock("@/components/providers/AdminButtonSizeProvider", () => ({
    AdminButtonSizeProvider: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="button-size-provider">{children}</div>
    ),
}));

describe("AdminLayout Fail-Closed Security Tests", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("redirects unauthenticated users immediately to /auth/login?next=/admin (Fail-Closed)", async () => {
        vi.mocked(verifyAdminSession).mockResolvedValue({
            ok: false,
            status: 401,
            error: "Unauthorized",
        });

        await expect(
            AdminLayout({ children: <div>Secret Admin Content</div> })
        ).rejects.toThrow("REDIRECT_TO:/auth/login?next=/admin");

        expect(redirect).toHaveBeenCalledWith("/auth/login?next=/admin");
    });

    it("redirects users with pending 2FA to /auth/verify-2fa?next=/admin", async () => {
        vi.mocked(verifyAdminSession).mockResolvedValue({
            ok: false,
            status: 403,
            error: "Forbidden: MFA verification required",
        });

        await expect(
            AdminLayout({ children: <div>Secret Admin Content</div> })
        ).rejects.toThrow("REDIRECT_TO:/auth/verify-2fa?next=/admin");

        expect(redirect).toHaveBeenCalledWith("/auth/verify-2fa?next=/admin");
    });

    it("redirects authenticated non-admin users to /dashboard", async () => {
        vi.mocked(verifyAdminSession).mockResolvedValue({
            ok: false,
            status: 403,
            error: "Forbidden: Admin access required",
        });

        await expect(
            AdminLayout({ children: <div>Secret Admin Content</div> })
        ).rejects.toThrow("REDIRECT_TO:/dashboard");

        expect(redirect).toHaveBeenCalledWith("/dashboard");
    });

    it("renders admin shell for verified ADMIN role", async () => {
        vi.mocked(verifyAdminSession).mockResolvedValue({
            ok: true,
            id: "user-admin",
        });
        vi.mocked(getAuthUser).mockResolvedValue({ id: "user-admin" } as any);

        const result = await AdminLayout({
            children: <div data-testid="admin-child">Admin Content</div>,
        });

        expect(redirect).not.toHaveBeenCalled();
        expect(result).toBeDefined();
    });
});
