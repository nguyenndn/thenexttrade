import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AddAccountModal } from "./AddAccountModal";

const mockCreatePartnerProAccount = vi.fn();
const mockUpgradeToPartnerPro = vi.fn();
const mockSaveCloudSyncCredentials = vi.fn();
const mockTrackBrokerClick = vi.fn();
const mockTrackEvent = vi.fn();

vi.mock("framer-motion", () => ({
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    motion: {
        div: ({
            children,
            variants: _variants,
            initial: _initial,
            animate: _animate,
            exit: _exit,
            transition: _transition,
            ...rest
        }: React.HTMLAttributes<HTMLDivElement> & {
            variants?: unknown;
            initial?: unknown;
            animate?: unknown;
            exit?: unknown;
            transition?: unknown;
        }) => <div {...rest}>{children}</div>,
    },
}));

vi.mock("next/image", () => ({
    default: ({
        alt,
        src,
        className,
    }: {
        alt: string;
        src: string;
        className?: string;
    }) => <img alt={alt} src={src} className={className} />,
}));

vi.mock("sonner", () => ({
    toast: {
        success: vi.fn(),
        error: vi.fn(),
        warning: vi.fn(),
    },
}));

vi.mock("@/actions/accounts", () => ({
    createTradingAccount: vi.fn(),
}));

vi.mock("@/actions/account-pro", () => ({
    createPartnerProAccount: (...args: unknown[]) =>
        mockCreatePartnerProAccount(...args),
    upgradeToPartnerPro: (...args: unknown[]) =>
        mockUpgradeToPartnerPro(...args),
}));

vi.mock("@/actions/cloud-sync", () => ({
    saveCloudSyncCredentials: (...args: unknown[]) =>
        mockSaveCloudSyncCredentials(...args),
}));

vi.mock("@/actions/ib-lead", () => ({
    trackBrokerClick: (...args: unknown[]) => mockTrackBrokerClick(...args),
}));

vi.mock("@/lib/track", () => ({
    trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}));

vi.mock("@/components/trading-accounts/SyncTroubleshootingPanel", () => ({
    SyncTroubleshootingPanel: () => null,
}));

vi.mock("@/components/ui/TurnstileWidget", () => ({
    TurnstileWidget: ({ onVerify }: { onVerify: (token: string) => void }) => (
        <button
            type="button"
            data-testid="mock-turnstile"
            onClick={() => onVerify("mock-turnstile-token")}
        >
            Verify Human
        </button>
    ),
}));

vi.mock("@/components/trading-accounts/ServerCombobox", () => ({
    ServerCombobox: ({
        value,
        onChange,
    }: {
        value: string;
        onChange: (server: string) => void;
    }) => (
        <input
            data-testid="server-combobox"
            value={value}
            onChange={(e) => onChange(e.target.value)}
        />
    ),
}));

vi.mock("@/components/ui/CountrySelect", () => ({
    CountrySelect: ({
        value,
        onChange,
    }: {
        value: string;
        onChange: (val: string) => void;
    }) => (
        <input
            data-testid="country-select"
            value={value}
            onChange={(e) => onChange(e.target.value)}
        />
    ),
}));

function renderExnessStep2() {
    const utils = render(
        <AddAccountModal
            isOpen={true}
            onClose={vi.fn()}
            onSuccess={vi.fn()}
            initialMode="pro"
            userEmail="trader@example.com"
            userName="Alex Trader"
            userTelegramId="@alextrader"
            userCountry="Vietnam"
        />
    );

    fireEvent.click(screen.getByRole("button", { name: /Exness/i }));
    return utils;
}

function fillProDetailsAndSubmit(container: HTMLElement) {
    fireEvent.click(screen.getByRole("button", { name: /Continue/i }));

    const inputs = container.querySelectorAll("input:not([disabled])");
    // Step 3 fields in order: Account Number, Balance (USD), Telegram ID, Full Name, Country (mock), Server (mock), Investor Password
    fireEvent.change(inputs[0], { target: { value: "452052665" } });
    fireEvent.change(inputs[1], { target: { value: "500" } });
    fireEvent.change(screen.getByTestId("server-combobox"), {
        target: { value: "Exness-MT5Real48" },
    });
    const passwordInput = container.querySelector(
        "#tnt-pro-investor-password"
    ) as HTMLInputElement;
    fireEvent.change(passwordInput, { target: { value: "Pass123!" } });

    fireEvent.click(screen.getByRole("button", { name: /Review/i }));
    fireEvent.click(screen.getByTestId("mock-turnstile"));
    fireEvent.click(screen.getByRole("button", { name: /Submit Request/i }));
}

describe("AddAccountModal — Step 2 Account Status", () => {
    const openSpy = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal("open", openSpy);
        mockCreatePartnerProAccount.mockResolvedValue({
            success: true,
            accountId: "acc-1",
            apiKey: "api-key-1",
            isNewAccount: true,
        });
        mockSaveCloudSyncCredentials.mockResolvedValue({ success: true });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("renders the corrected Step 2 subtitle and all three status options for Exness", () => {
        renderExnessStep2();

        expect(
            screen.getByText("Step 2 of 4: How is your Exness account set up?")
        ).toBeTruthy();
        expect(screen.queryByText(/Do you already have a Exness/i)).toBeNull();

        expect(screen.getByText("Yes, I have an account")).toBeTruthy();
        expect(screen.getByText("Registered via our Partner Link")).toBeTruthy();
        expect(screen.getByText("No, create a new account")).toBeTruthy();
        expect(
            screen.getByText(
                "Have an existing Exness account not under our IB?"
            )
        ).toBeTruthy();
    });

    it("shows Partner Link readiness notice (not IB Transfer) when clicking Yes, I have an account", () => {
        renderExnessStep2();

        fireEvent.click(
            screen.getByRole("button", { name: /Yes, I have an account/i })
        );

        expect(
            screen.getByText("Ready to connect your Exness account")
        ).toBeTruthy();
        expect(screen.getByText("1ewjh1ww32")).toBeTruthy();
        expect(
            screen.getByText(
                /Exness Real accounts under our Partner Link are verified and approved automatically/i
            )
        ).toBeTruthy();
        expect(screen.queryByText(/How to transfer IB — Exness/i)).toBeNull();
        expect(openSpy).not.toHaveBeenCalled();
    });

    it("does not auto-open registration tab on card click; opens only when clicking Open Exness button", () => {
        renderExnessStep2();

        fireEvent.click(
            screen.getByRole("button", { name: /No, create a new account/i })
        );

        expect(
            screen.getByText("How to set up your Exness account")
        ).toBeTruthy();
        expect(openSpy).not.toHaveBeenCalled();
        expect(mockTrackBrokerClick).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: /Open Exness/i }));

        expect(mockTrackBrokerClick).toHaveBeenCalledWith(
            expect.objectContaining({
                broker: "EXNESS",
                affiliateUrl: "https://one.toexness.com/a/1ewjh1ww32",
                source: "DASHBOARD",
            })
        );
        expect(openSpy).toHaveBeenCalledWith(
            "https://one.toexness.com/a/1ewjh1ww32",
            "_blank",
            "noopener,noreferrer"
        );
    });

    it("shows How to transfer IB instructions only when selecting the existing non-IB option", () => {
        renderExnessStep2();

        fireEvent.click(
            screen.getByRole("button", {
                name: /Have an existing Exness account not under our IB\?/i,
            })
        );

        expect(screen.getByText("How to transfer IB — Exness")).toBeTruthy();
    });

    it("submits NEW_ACCOUNT for Partner Link users and IB_TRANSFER for IB transfer users", async () => {
        const firstRender = renderExnessStep2();
        fireEvent.click(
            screen.getByRole("button", { name: /Yes, I have an account/i })
        );
        fillProDetailsAndSubmit(firstRender.container);

        await waitFor(() => {
            expect(mockCreatePartnerProAccount).toHaveBeenCalledTimes(1);
        });
        const directFormData = mockCreatePartnerProAccount.mock
            .calls[0][0] as FormData;
        expect(directFormData.get("registrationType")).toBe("NEW_ACCOUNT");

        firstRender.unmount();
        vi.clearAllMocks();

        const secondRender = renderExnessStep2();
        fireEvent.click(
            screen.getByRole("button", {
                name: /Have an existing Exness account not under our IB\?/i,
            })
        );
        fillProDetailsAndSubmit(secondRender.container);

        await waitFor(() => {
            expect(mockCreatePartnerProAccount).toHaveBeenCalledTimes(1);
        });
        const transferFormData = mockCreatePartnerProAccount.mock
            .calls[0][0] as FormData;
        expect(transferFormData.get("registrationType")).toBe("IB_TRANSFER");
    });
});
