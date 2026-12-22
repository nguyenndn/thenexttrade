import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import AdminUsersPage from "./page";

vi.mock("@/lib/auth-cache", () => ({ getAuthUser: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`REDIRECT_TO:${url}`);
    }),
}));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        user: { findMany: vi.fn(), count: vi.fn() },
        profile: { findUnique: vi.fn(), groupBy: vi.fn() },
        tradingAccount: { findMany: vi.fn() },
        userProgress: { findMany: vi.fn() },
    },
}));
vi.mock("@/components/admin/AdminPageHeader", () => ({
    AdminPageHeader: () => null,
}));
vi.mock("@/components/admin/users/UserStatsClient", () => ({
    UserStatsClient: () => null,
}));
vi.mock("@/components/admin/users/UserCharts", () => ({
    UserCharts: () => null,
}));
vi.mock("@/components/admin/users/UserList", () => ({
    UserList: () => null,
}));
vi.mock("@/components/admin/users/UserPageActions", () => ({
    UserPageActions: () => null,
}));

describe("AdminUsersPage search", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue({ id: "admin-1" } as never);
        vi.mocked(prisma.profile.findUnique).mockResolvedValue({ role: "ADMIN" } as never);
        vi.mocked(prisma.user.findMany).mockResolvedValue([] as never);
        vi.mocked(prisma.user.count).mockResolvedValue(0);
        vi.mocked(prisma.profile.groupBy).mockResolvedValue([] as never);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([] as never);
        vi.mocked(prisma.userProgress.findMany).mockResolvedValue([] as never);
    });

    it("matches name, email, trading account number and VIP request account number", async () => {
        await AdminUsersPage({ searchParams: Promise.resolve({ q: "  998877  " }) });

        const args = vi.mocked(prisma.user.findMany).mock.calls[0]?.[0];
        expect(args?.where).toEqual({
            OR: [
                { name: { contains: "998877", mode: "insensitive" } },
                { email: { contains: "998877", mode: "insensitive" } },
                {
                    tradingAccounts: {
                        some: { accountNumber: { contains: "998877", mode: "insensitive" } },
                    },
                },
                {
                    vipRequests: {
                        some: { accountNumber: { contains: "998877", mode: "insensitive" } },
                    },
                },
            ],
        });
    });

    it("leaves the filter open when the query is empty", async () => {
        await AdminUsersPage({ searchParams: Promise.resolve({ q: "   " }) });

        const args = vi.mocked(prisma.user.findMany).mock.calls[0]?.[0];
        expect(args?.where).toEqual({});
    });
});
