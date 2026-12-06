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
});
