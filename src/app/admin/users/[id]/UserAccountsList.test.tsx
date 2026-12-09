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

    it("normalizes Cent account balance and equity to USD in summary badge and displays USD equivalent", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        currency: "USC",
                        balance: 7472,
                        equity: 7472,
                    }),
                ]}
                proEntitlements={[]}
                vipRequests={[]}
            />
        );

        expect(screen.getByText(/\$74\.72 Bal · \$74\.72 Eq/)).toBeTruthy();
        expect(screen.queryByText(/\$7,472\.00 Bal/)).toBeNull();
        expect(screen.getByText("7,472.00 USC")).toBeTruthy();
        expect(screen.getByText("≈ $74.72 USD")).toBeTruthy();
    });

    it("aggregates mixed USD, Cent, and Demo accounts in normalized USD excluding Demo", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        id: "acc-usd",
                        name: "Standard USD",
                        currency: "USD",
                        balance: 100,
                        equity: 100,
                        accountType: "REAL",
                    }),
                    makeAccount({
                        id: "acc-cent",
                        name: "Exness Cent",
                        currency: "USC",
                        balance: 7472,
                        equity: 7472,
                        accountType: "REAL",
                    }),
                    makeAccount({
                        id: "acc-demo",
                        name: "Demo Test",
                        currency: "USD",
                        balance: 5000,
                        equity: 5000,
                        accountType: "DEMO",
                        server: "Exness-MT5Trial",
                    }),
                ]}
                proEntitlements={[]}
                vipRequests={[]}
            />
        );

        expect(screen.getByText("3 Total (2 Real)")).toBeTruthy();
        expect(screen.getByText(/\$174\.72 Bal · \$174\.72 Eq/)).toBeTruthy();
    });

    it("renders Direct Link badge for NEW_ACCOUNT pending request and IB Transfer badge for IB_TRANSFER pending request", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({ id: "acc-new", name: "Direct Acc", accountNumber: "111111" }),
                    makeAccount({ id: "acc-tx", name: "Transfer Acc", accountNumber: "222222" }),
                ]}
                proEntitlements={[]}
                vipRequests={[
                    {
                        id: "vip-new",
                        tradingAccountId: "acc-new",
                        accountNumber: "111111",
                        status: "PENDING",
                        registrationType: "NEW_ACCOUNT",
                    },
                    {
                        id: "vip-tx",
                        tradingAccountId: "acc-tx",
                        accountNumber: "222222",
                        status: "PENDING",
                        registrationType: "IB_TRANSFER",
                    },
                ]}
            />
        );

        expect(screen.getByText("Direct Link")).toBeTruthy();
        expect(screen.getByText("IB Transfer")).toBeTruthy();
    });

    it("shows Demo: Verified and hides PRO / Approve IB / IB: Unknown for verified Demo accounts even when user has global Pro", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        id: "acc-demo-verified",
                        name: "Manual Trade",
                        broker: "StarTrader",
                        accountNumber: "1610076507",
                        accountType: "DEMO",
                        server: "STARTRADERFinancial-Demo",
                        ibAttribution: "UNKNOWN",
                    }),
                ]}
                proEntitlements={[
                    {
                        id: "global-pro-1",
                        tradingAccountId: null,
                        accountNumber: null,
                        status: "ACTIVE",
                        source: "IB_VERIFIED",
                    },
                ]}
                eaLicenses={[
                    {
                        id: "lic-demo-1",
                        broker: "StarTrader",
                        accountNumber: "1610076507",
                        status: "APPROVED",
                        approvedBy: "SYSTEM_DEMO_AUTO",
                    },
                ]}
            />
        );

        expect(screen.getByText("Demo")).toBeTruthy();
        expect(screen.getByText("Free")).toBeTruthy();
        expect(screen.getByText("Demo: Verified")).toBeTruthy();
        expect(screen.queryByText("PRO")).toBeNull();
        expect(screen.queryByText("IB: Unknown")).toBeNull();
        expect(screen.queryByRole("button", { name: /Approve IB/i })).toBeNull();
    });

    it("shows Demo: Unverified and hides Approve IB / IB: Unknown for unverified Demo accounts", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        id: "acc-demo-unverified",
                        name: "Unverified Demo",
                        broker: "UltimaMarkets",
                        accountNumber: "924399",
                        accountType: "PERSONAL",
                        server: "UltimaMarkets-Demo",
                        lastSync: null,
                        ibAttribution: "UNKNOWN",
                    }),
                ]}
                eaLicenses={[]}
            />
        );

        expect(screen.getByText("Demo")).toBeTruthy();
        expect(screen.getByText("Free")).toBeTruthy();
        expect(screen.getByText("Demo: Unverified")).toBeTruthy();
        expect(screen.queryByText("IB: Unknown")).toBeNull();
        expect(screen.queryByRole("button", { name: /Approve IB/i })).toBeNull();
    });

    it("keeps Demo: Verified for synced MT5 Demo account even when EA license was removed", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        id: "acc-demo-removed-lic",
                        name: "ULTIMAMARKETS BOT",
                        broker: "UltimaMarkets",
                        accountNumber: "924399",
                        accountType: "DEMO",
                        server: "UltimaMarkets-Demo",
                        lastSync: "2026-12-07T08:44:19.455Z",
                        ibAttribution: "UNVERIFIED",
                    }),
                ]}
                eaLicenses={[]}
            />
        );

        expect(screen.getByText("Demo: Verified")).toBeTruthy();
        expect(screen.getByTitle("Verified MT5 Demo (no active EA license)")).toBeTruthy();
        expect(screen.queryByRole("button", { name: /Approve IB/i })).toBeNull();
    });

    it("shows Demo: Suspended when verified MT5 Demo account has a SUSPENDED EA license", () => {
        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        id: "acc-demo-suspended",
                        name: "Suspended Demo",
                        broker: "UltimaMarkets",
                        accountNumber: "924399",
                        accountType: "DEMO",
                        server: "UltimaMarkets-Demo",
                        lastSync: "2026-12-07T08:44:19.455Z",
                        ibAttribution: "UNVERIFIED",
                    }),
                ]}
                eaLicenses={[
                    {
                        id: "lic-demo-susp",
                        broker: "UltimaMarkets",
                        accountNumber: "924399",
                        status: "SUSPENDED",
                        approvedBy: "SYSTEM_DEMO_AUTO",
                    },
                ]}
            />
        );

        expect(screen.getByText("Demo: Suspended")).toBeTruthy();
        expect(screen.queryByText("Demo: Verified")).toBeNull();
    });

    it("hides EA badges for IB-granted eaProductAccesses with null telemetry on a Cloud-Synced account", () => {
        const recent = new Date().toISOString();

        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        id: "acc-cloud",
                        syncSource: "CLOUD_WORKER",
                        eaVersion: null,
                        lastSync: recent,
                        lastHeartbeat: recent,
                    }),
                ]}
                eaProductAccesses={[
                    {
                        id: "access-ib-1",
                        productId: "prod-1",
                        tradingAccountId: "acc-cloud",
                        status: "GRANTED",
                        lastHeartbeatAt: null,
                        lastUsedAt: null,
                        product: {
                            id: "prod-1",
                            name: "Alpha Scalper EA",
                            slug: "alpha-scalper-ea",
                            version: "3.92",
                            type: "EA",
                        },
                    },
                ]}
                eaProductUsageEvents={[]}
            />
        );

        expect(screen.queryByText("Alpha Scalper EA")).toBeNull();
        expect(screen.queryByText("v3.92")).toBeNull();
    });

    it("renders EA badges when eaProductAccess has lastHeartbeatAt or an eaProductUsageEvent exists", () => {
        const recent = new Date().toISOString();

        render(
            <UserAccountsList
                userId="user-1"
                accounts={[
                    makeAccount({
                        id: "acc-hb",
                        name: "Heartbeat Acc",
                        accountNumber: "100001",
                        syncSource: "CLOUD_WORKER",
                        eaVersion: null,
                        lastSync: recent,
                        lastHeartbeat: recent,
                    }),
                    makeAccount({
                        id: "acc-ev",
                        name: "Usage Event Acc",
                        accountNumber: "100002",
                        syncSource: "CLOUD_WORKER",
                        eaVersion: null,
                        lastSync: recent,
                        lastHeartbeat: recent,
                    }),
                ]}
                eaProductAccesses={[
                    {
                        id: "access-hb-1",
                        productId: "prod-hb",
                        tradingAccountId: "acc-hb",
                        status: "GRANTED",
                        lastHeartbeatAt: recent,
                        lastUsedAt: null,
                        product: {
                            id: "prod-hb",
                            name: "Heartbeat EA",
                            slug: "heartbeat-ea",
                            version: "4.01",
                            type: "EA",
                        },
                    },
                    {
                        id: "access-ev-1",
                        productId: "prod-ev",
                        tradingAccountId: "acc-ev",
                        status: "GRANTED",
                        lastHeartbeatAt: null,
                        lastUsedAt: null,
                        product: {
                            id: "prod-ev",
                            name: "Usage Event EA",
                            slug: "usage-event-ea",
                            version: "2.10",
                            type: "EA",
                        },
                    },
                ]}
                eaProductUsageEvents={[
                    {
                        id: "ev-1",
                        productId: "prod-ev",
                        tradingAccountId: "acc-ev",
                        eventType: "HEARTBEAT",
                        occurredAt: recent,
                        productVersion: "2.15",
                        product: {
                            id: "prod-ev",
                            name: "Usage Event EA",
                            slug: "usage-event-ea",
                            version: "2.10",
                        },
                    },
                ]}
            />
        );

        const hbBadge = screen.getByRole("link", { name: /Heartbeat EA/i });
        expect(hbBadge).toBeTruthy();
        expect(hbBadge.getAttribute("href")).toBe("/admin/trading-systems/prod-hb");
        expect(screen.getByText("v4.01")).toBeTruthy();

        const evBadge = screen.getByRole("link", { name: /Usage Event EA/i });
        expect(evBadge).toBeTruthy();
        expect(evBadge.getAttribute("href")).toBe("/admin/trading-systems/prod-ev");
        expect(screen.getByText("v2.15")).toBeTruthy();
    });
});
