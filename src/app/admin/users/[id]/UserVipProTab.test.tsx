import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { UserVipProTab } from "./UserVipProTab";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/actions/vip-request", () => ({
    approveVipRequest: vi.fn(),
    rejectVipRequest: vi.fn(),
    grantGracePeriod: vi.fn(),
    revokeProAccess: vi.fn(),
    grantManualPro: vi.fn(),
}));

afterEach(() => {
    cleanup();
});

const baseUser = {
    id: "user-1",
    email: "trader@example.com",
    name: "Trader One",
    createdAt: "2026-12-01T00:00:00.000Z",
    tradingAccounts: [],
    proEntitlements: [],
};

describe("UserVipProTab", () => {
    it("renders Cancelled by User strip without Approve/Reject buttons for CANCELLED requests", () => {
        render(
            <UserVipProTab
                user={{
                    ...baseUser,
                    vipRequests: [
                        {
                            id: "req-cancelled-1",
                            broker: "EXNESS",
                            accountNumber: "123123123123",
                            balance: "200",
                            email: "trader@example.com",
                            telegramId: "keeloren1",
                            fullName: "Trader One",
                            country: "VN",
                            screenshotUrl: null,
                            status: "CANCELLED",
                            registrationType: "IB_TRANSFER",
                            adminNote:
                                "Cancelled by user (trading account deleted)",
                            rejectReason: null,
                            reviewedBy: null,
                            reviewedAt: null,
                            createdAt: "2026-12-06T00:00:00.000Z",
                        },
                    ],
                }}
            />
        );

        expect(screen.getByText("Cancelled by User")).toBeTruthy();
        expect(screen.getByText(/EXNESS #123123123123/i)).toBeTruthy();
        expect(
            screen.getByText(/Cancelled by user \(trading account deleted\)/i)
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Reject" })).toBeNull();
    });

    it("still renders Pending VIP Request and Approve/Reject buttons for PENDING requests", () => {
        render(
            <UserVipProTab
                user={{
                    ...baseUser,
                    vipRequests: [
                        {
                            id: "req-pending-1",
                            broker: "EXNESS",
                            accountNumber: "99887766",
                            balance: "500",
                            email: "trader@example.com",
                            telegramId: "keeloren1",
                            fullName: "Trader One",
                            country: "VN",
                            screenshotUrl: null,
                            status: "PENDING",
                            registrationType: "NEW_ACCOUNT",
                            adminNote: null,
                            rejectReason: null,
                            reviewedBy: null,
                            reviewedAt: null,
                            createdAt: "2026-12-06T00:00:00.000Z",
                        },
                    ],
                }}
            />
        );

        expect(screen.getByText(/Pending VIP Request/i)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Reject" })).toBeTruthy();
    });

    it("aligns PRO PLAN and FREE PLAN badges and places Set to Free Plan next to Set to Pro Plan", () => {
        const { rerender } = render(
            <UserVipProTab
                user={{
                    ...baseUser,
                    vipRequests: [],
                    proEntitlements: [
                        {
                            id: "ent-1",
                            status: "ACTIVE",
                            source: "MANUAL_ADMIN",
                            startsAt: "2026-12-01T00:00:00.000Z",
                            expiresAt: null,
                            tradingAccountId: null,
                            broker: null,
                            accountNumber: null,
                            accountNumberMasked: null,
                            adminNote: null,
                        },
                    ],
                }}
            />
        );

        const proBadge = screen.getByText("PRO PLAN");
        expect(proBadge.className).toContain("rounded-sm");
        expect(proBadge.className).toContain("h-6");
        expect(proBadge.className).toContain("border");
        expect(proBadge.className).toContain("font-bold");

        const setProBtn = screen.getByRole("button", { name: /set to pro plan/i });
        const setFreeBtn = screen.getByRole("button", { name: /set to free plan/i });
        expect(setProBtn.closest("form")).toBeTruthy();
        expect(setFreeBtn.closest("form")).toBe(setProBtn.closest("form"));

        // Expired trial -> FREE PLAN
        rerender(
            <UserVipProTab
                user={{
                    ...baseUser,
                    vipRequests: [],
                    createdAt: "2020-01-01T00:00:00.000Z",
                    proEntitlements: [],
                }}
            />
        );

        const freeBadge = screen.getByText("FREE PLAN");
        expect(freeBadge.className).toContain("rounded-sm");
        expect(freeBadge.className).toContain("h-6");
        expect(freeBadge.className).toContain("border");
        expect(freeBadge.className).toContain("font-bold");
        expect(screen.getByRole("button", { name: /set to pro plan/i })).toBeTruthy();
        expect(screen.queryByRole("button", { name: /set to free plan/i })).toBeNull();
    });
});
