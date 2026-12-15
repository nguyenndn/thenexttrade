import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ProHubClient, type ProHubAccountItem } from "./ProHubClient";

vi.mock("next/link", () => ({
    default: ({
        href,
        children,
        ...rest
    }: {
        href: string;
        children?: ReactNode;
    }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

const PARTNER_REAL_UNVERIFIED: ProHubAccountItem = {
    id: "acc-partner-1",
    name: "Exness Main",
    broker: "Exness",
    brokerKey: "EXNESS",
    accountNumber: "88776655",
    isDemo: false,
    isPartnerBroker: true,
    usdBalance: 325.5,
    isVerifiedPartner: false,
};

const PARTNER_REAL_VERIFIED: ProHubAccountItem = {
    id: "acc-partner-2",
    name: "Vantage Live",
    broker: "Vantage",
    brokerKey: "VANTAGE",
    accountNumber: "99001122",
    isDemo: false,
    isPartnerBroker: true,
    usdBalance: 450,
    isVerifiedPartner: true,
};

const DEMO_ACCOUNT: ProHubAccountItem = {
    id: "acc-demo-1",
    name: "Exness Demo",
    broker: "Exness",
    brokerKey: "EXNESS",
    accountNumber: "11223344",
    isDemo: true,
    isPartnerBroker: true,
    usdBalance: 10000,
    isVerifiedPartner: false,
};

function assertCleanTypographyAndCopy(container: HTMLElement) {
    expect(container.innerHTML).not.toContain("font-mono");
    expect(container.innerHTML).not.toContain("font-serif");
    const lowerText = (container.textContent || "").toLowerCase();
    for (const banned of [
        "drawdown",
        "telemetry",
        "behavioral leak radar",
        "account hub",
        "frictionless",
        "seamlessly",
    ]) {
        expect(lowerText).not.toContain(banned);
    }
}

describe("ProHubClient", () => {
    afterEach(() => {
        cleanup();
    });

    it("renders Free Plan state with partner onboarding CTAs, 4 partner brokers, and 3-column comparison", () => {
        const { container } = render(
            <ProHubClient
                tier="FREE"
                trialDaysRemaining={null}
                vipRequestStatus={null}
                vipLink={null}
                rolling30dLots={0}
                minLotsRequired={2.0}
                inStarterGrace={false}
                accounts={[DEMO_ACCOUNT]}
            />
        );

        expect(screen.getAllByText("Free Plan").length).toBeGreaterThanOrEqual(2);
        expect(
            screen.getByText("$0/mo subscription — funded by partner broker rebates on your normal trades")
        ).toBeTruthy();

        const partnerCta = screen.getByRole("link", { name: /Open or Connect Partner Account/i });
        expect(partnerCta.getAttribute("href")).toBe("/dashboard/accounts?action=add&mode=pro");

        const freeCta = screen.getByRole("link", { name: /Connect Any MT5 Account \(Free\)/i });
        expect(freeCta.getAttribute("href")).toBe("/dashboard/accounts?action=add");

        expect(screen.getByText("Not Connected")).toBeTruthy();
        expect(screen.getByText("Exness")).toBeTruthy();
        expect(screen.getByText("Instant API Check")).toBeTruthy();
        expect(screen.getByText("Vantage")).toBeTruthy();
        expect(screen.getByText("VT Markets")).toBeTruthy();
        expect(screen.getByText("Ultima Markets")).toBeTruthy();

        // Demo account balance must not count toward partner real balance
        expect(screen.getByText("$0.00")).toBeTruthy();
        expect(screen.getByText("0.00 / 2.0 lots")).toBeTruthy();
        expect(screen.getByText("7-Day Pro Trial")).toBeTruthy();
        expect(screen.getByText("Partner IB Pro — $0/mo")).toBeTruthy();

        assertCleanTypographyAndCopy(container);
    });

    it("renders Verify #<accountNumber> CTA and Pending Review status when user has unverified partner Real account", () => {
        const { container } = render(
            <ProHubClient
                tier="FREE"
                trialDaysRemaining={null}
                vipRequestStatus="PENDING"
                vipLink={null}
                rolling30dLots={0.75}
                minLotsRequired={2.0}
                inStarterGrace={false}
                accounts={[PARTNER_REAL_UNVERIFIED]}
            />
        );

        const verifyCta = screen.getByRole("link", { name: /Verify #88776655 for Partner Pro/i });
        expect(verifyCta.getAttribute("href")).toBe(
            "/dashboard/accounts?action=add&intent=unlock-pro&sourceAccountId=acc-partner-1"
        );
        expect(screen.getByText("Pending Review")).toBeTruthy();
        expect(screen.getByText("$325.50")).toBeTruthy();
        expect(screen.getByText("0.75 / 2.0 lots")).toBeTruthy();

        assertCleanTypographyAndCopy(container);
    });

    it("renders 7-Day Pro Trial state with remaining days badge", () => {
        const { container } = render(
            <ProHubClient
                tier="TRIAL"
                trialDaysRemaining={5}
                vipRequestStatus={null}
                vipLink={null}
                rolling30dLots={0}
                minLotsRequired={2.0}
                inStarterGrace={false}
                accounts={[]}
            />
        );

        expect(screen.getByText("7-Day Pro Trial — 5 days left")).toBeTruthy();
        expect(screen.getByText("Current Plan")).toBeTruthy();
        assertCleanTypographyAndCopy(container);
    });

    it("renders Verified Partner IB Pro state with EA systems CTA, VIP Telegram link, and starter grace badge", () => {
        const { container } = render(
            <ProHubClient
                tier="VERIFIED_PRO"
                trialDaysRemaining={null}
                vipRequestStatus="APPROVED"
                vipLink="https://t.me/vip-example"
                rolling30dLots={1.45}
                minLotsRequired={2.0}
                inStarterGrace={true}
                accounts={[PARTNER_REAL_VERIFIED]}
            />
        );

        expect(screen.getByText("Verified Partner IB Pro")).toBeTruthy();
        expect(screen.getByText("Verified")).toBeTruthy();
        expect(screen.getByText("30-Day Starter Grace Active")).toBeTruthy();
        expect(screen.getByText("$450.00")).toBeTruthy();
        expect(screen.getByText("1.45 / 2.0 lots")).toBeTruthy();

        const eaLink = screen.getByRole("link", { name: /Open MT5 Systems & EAs/i });
        expect(eaLink.getAttribute("href")).toBe("/dashboard/trading-systems");

        const telegramLink = screen.getByRole("link", { name: /Join VIP Telegram/i });
        expect(telegramLink.getAttribute("href")).toBe("https://t.me/vip-example");

        assertCleanTypographyAndCopy(container);
    });
});
