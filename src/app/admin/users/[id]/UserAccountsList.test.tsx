import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { UserAccountsList, type TradingAccountItem } from "./UserAccountsList";

vi.mock("next/navigation", () => ({
    useRouter: () => ({
        refresh: vi.fn(),
        push: vi.fn(),
        replace: vi.fn(),
    }),
}));

vi.mock("@/app/admin/users/[id]/actions", () => ({
    updateTradingAccountIbAttribution: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/actions/cloud-sync", () => ({
    revealTradingAccountPassword: vi.fn().mockResolvedValue({ success: false }),
}));

function makeAccount(overrides: Partial<TradingAccountItem> = {}): TradingAccountItem {
    return {
        id: "acc-1",
        name: "Acc 1",
        broker: "Exness",
        balance: 7472,
        equity: 7472,
        currency: "USD",
        status: "CONNECTED",
        platform: "MT5",
        accountNumber: "452022125",
        accountType: "REAL",
        server: "Exness-MT5Real48",
        eaVersion: "2.4.0",
        lastHeartbeat: "2026-12-05T10:00:00.000Z",
        lastSync: "2026-12-05T10:00:00.000Z",
        totalTrades: 12,
        syncSource: "CLOUD_WORKER",
        ibAttribution: "UNKNOWN",
        hasSavedPassword: true,
        createdAt: "2026-12-01T00:00:00.000Z",
        ...overrides,
    };
}

describe("UserAccountsList", () => {
    it("hides Approve IB button and EA v2.4.0 badge for plain FREE Cloud Sync accounts", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[makeAccount()]}
                proEntitlements={[]}
                vipRequests={[]}
            />
        );

        expect(screen.getByText("Free")).toBeTruthy();
        expect(screen.getByText("IB: Unknown")).toBeTruthy();
        expect(screen.queryByRole("button", { name: /Approve IB/i })).toBeNull();
        expect(screen.queryByText(/Partner Request: Pending/i)).toBeNull();
        expect(screen.queryByText(/EA v2\.4\.0/i)).toBeNull();
    });

    it("shows Partner Request: Pending badge and Approve IB button when account has a pending VipRequest", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[makeAccount({ eaVersion: null })]}
                proEntitlements={[]}
                vipRequests={[
                    {
                        id: "vip-1",
                        tradingAccountId: "acc-1",
                        accountNumber: "452022125",
                        status: "PENDING",
                    },
                ]}
            />
        );

        expect(screen.getByText("Free")).toBeTruthy();
        expect(screen.getByText("Partner Request: Pending")).toBeTruthy();
        expect(screen.getByRole("button", { name: /Approve IB/i })).toBeTruthy();
    });

    it("renders EA version without font-mono for genuine EA_SYNC accounts", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        syncSource: "EA_SYNC",
                        eaVersion: "3.92",
                    }),
                ]}
                proEntitlements={[]}
                vipRequests={[]}
            />
        );

        const eaVersionBadge = screen.getByText("EA v3.92");
        expect(eaVersionBadge).toBeTruthy();
        expect(eaVersionBadge.className).toContain("tabular-nums");
        expect(eaVersionBadge.className).not.toContain("font-mono");
    });
});
