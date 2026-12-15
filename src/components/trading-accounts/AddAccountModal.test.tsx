import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AddAccountModal } from "./AddAccountModal";

const mockAddAndVerifyTradingAccount = vi.fn();
const mockUpgradeToPartnerPro = vi.fn();
const mockSaveOptionalVipTelegramId = vi.fn();
const mockTrackBrokerClick = vi.fn();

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
            layoutId: _layoutId,
            ...rest
        }: React.HTMLAttributes<HTMLDivElement> & {
            variants?: unknown;
            initial?: unknown;
            animate?: unknown;
            exit?: unknown;
            transition?: unknown;
            layoutId?: string;
        }) => <div {...rest}>{children}</div>,
    },
}));

vi.mock("next/image", () => ({
    default: ({ alt, src, className }: { alt: string; src: string; className?: string }) => (
        <img alt={alt} src={src} className={className} />
    ),
}));

vi.mock("sonner", () => ({
    toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/actions/cloud-sync", () => ({
    addAndVerifyTradingAccount: (...args: unknown[]) => mockAddAndVerifyTradingAccount(...args),
}));

vi.mock("@/actions/account-pro", () => ({
    upgradeToPartnerPro: (...args: unknown[]) => mockUpgradeToPartnerPro(...args),
    saveOptionalVipTelegramId: (...args: unknown[]) => mockSaveOptionalVipTelegramId(...args),
}));

vi.mock("@/actions/ib-lead", () => ({
    trackBrokerClick: (...args: unknown[]) => mockTrackBrokerClick(...args),
}));

vi.mock("@/components/ui/TurnstileWidget", () => ({
    TurnstileWidget: ({ onVerify }: { onVerify: (token: string) => void }) => (
        <button type="button" data-testid="mock-turnstile" onClick={() => onVerify("mock-turnstile-token")}>
            Verify Human
        </button>
    ),
}));

vi.mock("@/components/trading-accounts/ServerCombobox", () => ({
    ServerCombobox: ({
        value,
        onChange,
        brokerFilter,
        labelRight,
    }: {
        value: string;
        onChange: (server: string, broker?: string) => void;
        brokerFilter?: string | null;
        labelRight?: React.ReactNode;
    }) => (
        <div>
            {labelRight}
            <input
                data-testid="server-combobox"
                data-broker-filter={brokerFilter || ""}
                value={value}
                onChange={(e) => onChange(e.target.value)}
            />
        </div>
    ),
}));

vi.mock("@/components/ui/CountrySelect", () => ({
    CountrySelect: ({ value, onChange }: { value: string; onChange: (val: string) => void }) => (
        <input data-testid="country-select" value={value} onChange={(e) => onChange(e.target.value)} />
    ),
}));

function renderModal(props: Partial<React.ComponentProps<typeof AddAccountModal>> = {}) {
    return render(
        <AddAccountModal
            isOpen={true}
            onClose={vi.fn()}
            onSuccess={vi.fn()}
            userEmail="trader@example.com"
            userName="Alex Trader"
            userTelegramId="@alextrader"
            userCountry="Vietnam"
            {...props}
        />
    );
}

function submitConnectForm(accountNumber = "452052665", server = "Exness-MT5Real48", password = "Pass123!") {
    fireEvent.change(screen.getByLabelText("MT5 Account Number *"), { target: { value: accountNumber } });
    fireEvent.change(screen.getByTestId("server-combobox"), { target: { value: server } });
    fireEvent.change(screen.getByLabelText("Investor Password *"), { target: { value: password } });
    fireEvent.click(screen.getByRole("button", { name: /Verify & Connect MT5/i }));
}

describe("AddAccountModal — Smart Connect 2-Tab Flow", () => {
    const openSpy = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubGlobal("open", openSpy);
        mockUpgradeToPartnerPro.mockResolvedValue({ success: true, accountId: "acc-1", isNewAccount: false });
        mockSaveOptionalVipTelegramId.mockResolvedValue({ success: true, vipLink: "https://t.me/+vip-channel" });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("uses standard Tabs UI and keeps fixed modal height across tab switches", () => {
        const { container, unmount } = renderModal({ initialMode: "chooser" });
        const dialog = screen.getByRole("dialog");
        const panel = screen.getByTestId("add-account-tab-panel");
        expect(dialog.className).toContain("sm:h-[min(710px,90vh)]");
        expect(panel.className).toContain("flex-1");
        expect(panel.className).toContain("min-h-0");
        expect(panel.className).toContain("overflow-y-auto");

        expect(screen.getByRole("heading", { name: "Connect MT5 Account" })).toBeTruthy();
        expect(screen.getByText("Connect any Demo or Real MT5 account from any broker. Pro unlocks automatically if eligible.")).toBeTruthy();
        expect(screen.getByRole("button", { name: /Connect MT5 Account/i }).className).toContain("text-white");
        expect(screen.getByLabelText("Account Name")).toBeTruthy();
        expect(screen.getByLabelText("MT5 Account Number *")).toBeTruthy();
        expect(screen.getByLabelText("Investor Password *")).toBeTruthy();
        expect(screen.getByText("Optional label. Leave blank to auto-name from your broker and account number.")).toBeTruthy();
        const connectForm = screen.getByLabelText("Account Name").closest("form");
        expect(connectForm?.querySelector(".sm\\:grid-cols-2")).toBeNull();
        expect(screen.queryByText(/Password also accept/i)).toBeNull();
        expect(screen.queryByRole("button", { name: /View 4 Partner Brokers/i })).toBeNull();
        expect(container.innerHTML).not.toMatch(/font-mono|font-serif/);

        fireEvent.click(screen.getByRole("button", { name: /Get Pro/i }));
        expect(screen.getByRole("heading", { name: "Get Pro Access" })).toBeTruthy();
        expect(screen.getByText("Trade on a Partner Broker Real account ($200+ balance) to unlock Unlimited Live accounts & EAs.")).toBeTruthy();
        expect(screen.getByRole("button", { name: /Get Pro/i }).className).toContain("text-white");
        expect(screen.getByRole("dialog").className).toContain("sm:h-[min(710px,90vh)]");

        fireEvent.click(screen.getByRole("button", { name: /Exness/i }));
        fireEvent.click(screen.getByRole("button", { name: /No, create a new account/i }));
        expect(screen.getByRole("dialog").className).toContain("sm:h-[min(710px,90vh)]");
        unmount();

        renderModal({ initialMode: "pro" });
        expect(screen.getByRole("heading", { name: "Get Pro Access" })).toBeTruthy();
        expect(screen.getByRole("button", { name: /Get Pro/i }).className).toContain("text-white");
        expect(screen.getByRole("dialog").className).toContain("sm:h-[min(710px,90vh)]");
    });

    it("connects in 1 step via addAndVerifyTradingAccount and handles EXNESS_AUTO_APPROVED + optional Telegram ID", async () => {
        mockAddAndVerifyTradingAccount.mockResolvedValue({
            success: true,
            account: { id: "acc-ex-1", name: "Exness #2665", accountNumber: "452052665", server: "Exness-MT5Real48", broker: "Exness", accountType: "REAL" },
            verifiedAccountType: "REAL",
            demoAutoApproved: false,
            balance: 520,
            currency: "USD",
            partnerBroker: "EXNESS",
            proAutoApproved: true,
            proOutcome: "EXNESS_AUTO_APPROVED",
        });

        renderModal({ initialMode: "free" });
        submitConnectForm("452052665", "Exness-MT5Real48", "Pass123!");

        await waitFor(() => expect(mockAddAndVerifyTradingAccount).toHaveBeenCalledTimes(1));
        expect(mockAddAndVerifyTradingAccount).toHaveBeenCalledWith(
            expect.objectContaining({
                name: undefined,
                accountNumber: "452052665",
                server: "Exness-MT5Real48",
                investorPassword: "Pass123!",
                platform: "MT5",
            })
        );

        expect(screen.getByText(/Partner Pro & Live EAs Unlocked Automatically!/i)).toBeTruthy();
        expect(screen.getByText("#452052665")).toBeTruthy();
        expect(screen.getByText("USD 520")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /Save Telegram ID/i }));
        await waitFor(() => expect(mockSaveOptionalVipTelegramId).toHaveBeenCalledWith("@alextrader"));
        expect(screen.getByRole("link", { name: /Join VIP Telegram/i }).getAttribute("href")).toBe("https://t.me/+vip-channel");
    });

    it("renders DEMO_AUTO_APPROVED and EXTERNAL_FREE result views", async () => {
        mockAddAndVerifyTradingAccount.mockResolvedValueOnce({
            success: true,
            account: { id: "acc-demo", name: "Demo #1001", accountNumber: "1001", server: "MetaQuotes-Demo", broker: "MetaQuotes", accountType: "DEMO" },
            verifiedAccountType: "DEMO",
            demoAutoApproved: true,
            balance: 10000,
            currency: "USD",
            proOutcome: "DEMO_AUTO_APPROVED",
        });

        const first = renderModal();
        submitConnectForm("1001", "MetaQuotes-Demo", "DemoPass1");
        await waitFor(() => expect(screen.getByText("Demo Account Connected — EAs Unlocked on Demo!")).toBeTruthy());
        expect(screen.getByRole("link", { name: /Test EAs on Demo/i })).toBeTruthy();
        first.unmount();

        mockAddAndVerifyTradingAccount.mockResolvedValueOnce({
            success: true,
            account: { id: "acc-ext", name: "RoboForex #9988", accountNumber: "9988", server: "RoboForex-Pro", broker: "RoboForex", accountType: "REAL" },
            verifiedAccountType: "REAL",
            demoAutoApproved: false,
            balance: 300,
            currency: "USD",
            proOutcome: "EXTERNAL_FREE",
        });

        renderModal();
        submitConnectForm("9988", "RoboForex-Pro", "ExtPass1");
        await waitFor(() => expect(screen.getByText("Connected as Free Account")).toBeTruthy());
        expect(screen.getByText(/7-Day Pro Intelligence & AI Trial/i)).toBeTruthy();
    });

    it("renders Vantage PARTNER_MANUAL_VERIFY_AVAILABLE without manual Balance input and submits 1-step verify", async () => {
        const onSuccess = vi.fn();
        mockAddAndVerifyTradingAccount.mockResolvedValue({
            success: true,
            account: { id: "acc-van-1", name: "Vantage #7788", accountNumber: "7788", server: "VantageInternational-Live 2", broker: "Vantage", accountType: "REAL" },
            verifiedAccountType: "REAL",
            demoAutoApproved: false,
            balance: 450,
            currency: "USD",
            partnerBroker: "VANTAGE",
            proAutoApproved: false,
            proOutcome: "PARTNER_MANUAL_VERIFY_AVAILABLE",
        });

        renderModal({ onSuccess });
        submitConnectForm("7788", "VantageInternational-Live 2", "VanPass1");

        await waitFor(() => expect(screen.getByText("Partner Broker Detected — Complete 1-Step Pro Verification")).toBeTruthy());
        expect(screen.queryByLabelText(/Balance \(USD\)/i)).toBeNull();
        expect(screen.getByText("Verified Balance")).toBeTruthy();
        expect(screen.getByText("USD 450")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Skip & Keep Free Plan" })).toBeTruthy();

        fireEvent.click(screen.getByTestId("mock-turnstile"));
        fireEvent.click(screen.getByRole("button", { name: /Submit Partner Verification/i }));

        await waitFor(() => expect(mockUpgradeToPartnerPro).toHaveBeenCalledTimes(1));
        const fd = mockUpgradeToPartnerPro.mock.calls[0][1] as FormData;
        expect(mockUpgradeToPartnerPro.mock.calls[0][0]).toBe("acc-van-1");
        expect(fd.get("balance")).toBe("450");
        expect(fd.get("telegramId")).toBe("@alextrader");
        expect(onSuccess).toHaveBeenCalled();
    });

    it("handles EXNESS_NOT_UNDER_IB by switching back to Partner tab Exness IB guide", async () => {
        mockAddAndVerifyTradingAccount.mockResolvedValue({
            success: true,
            account: { id: "acc-ex-noib", name: "Exness #5555", accountNumber: "5555", server: "Exness-MT5Real2", broker: "Exness", accountType: "REAL" },
            verifiedAccountType: "REAL",
            demoAutoApproved: false,
            balance: 250,
            currency: "USD",
            partnerBroker: "EXNESS",
            proOutcome: "EXNESS_NOT_UNDER_IB",
        });

        renderModal();
        submitConnectForm("5555", "Exness-MT5Real2", "Pass123!");
        await waitFor(() => expect(screen.getByText("Connected as Free Account")).toBeTruthy());
        expect(screen.getByText("1ewjh1ww32")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /View IB Switch Guide/i }));
        expect(screen.getByText("How to transfer IB: Exness")).toBeTruthy();
    });

    it("shows all 4 Partner brokers, 3 Exness options, Open Exness behavior, and pre-filters Connect tab", () => {
        renderModal({ initialMode: "pro" });

        expect(screen.getByText("Exness")).toBeTruthy();
        expect(screen.getByText("Auto check & approval")).toBeTruthy();
        expect(screen.getByText("Vantage")).toBeTruthy();
        expect(screen.getByText("VT Markets")).toBeTruthy();
        expect(screen.getByText("Ultima Markets")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /Exness/i }));
        expect(screen.getByText("Yes, I have an account")).toBeTruthy();
        expect(screen.getByText("Registered via our Partner Link")).toBeTruthy();
        expect(screen.getByText("No, create a new account")).toBeTruthy();
        expect(screen.getByText("Have an existing Exness account not under our IB?")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /No, create a new account/i }));
        expect(openSpy).not.toHaveBeenCalled();
        expect(mockTrackBrokerClick).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole("button", { name: /Open Exness/i }));
        expect(mockTrackBrokerClick).toHaveBeenCalledWith(expect.objectContaining({ broker: "EXNESS", affiliateUrl: "https://one.toexness.com/a/1ewjh1ww32", source: "DASHBOARD" }));
        expect(openSpy).toHaveBeenCalledWith("https://one.toexness.com/a/1ewjh1ww32", "_blank", "noopener,noreferrer");

        fireEvent.click(screen.getByRole("button", { name: /Connect Exness MT5 Account/i }));
        expect(screen.getByTestId("server-combobox").getAttribute("data-broker-filter")).toBe("EXNESS");
        const clearFilterBtn = screen.getByRole("button", { name: /Clear filter/i });
        expect(clearFilterBtn).toBeTruthy();
        fireEvent.click(clearFilterBtn);
        expect(screen.getByTestId("server-combobox").getAttribute("data-broker-filter")).toBe("");
        expect(screen.queryByRole("button", { name: /Clear filter/i })).toBeNull();
    });

    it("renders QuickPartnerVerifyForm directly in upgrade-pro mode without manual balance input", async () => {
        renderModal({
            initialMode: "upgrade-pro",
            sourceAccount: {
                id: "acc-src-1",
                name: "Vantage Live",
                broker: "Vantage",
                accountNumber: "889900",
                balance: 600,
                accountType: "REAL",
                server: "VantageInternational-Live 3",
            },
        });

        expect(screen.getByText("Partner Pro Verification")).toBeTruthy();
        expect(screen.getByText("#889900")).toBeTruthy();
        expect(screen.getByText("USD 600")).toBeTruthy();
        expect(screen.queryByLabelText(/Balance \(USD\)/i)).toBeNull();

        fireEvent.click(screen.getByTestId("mock-turnstile"));
        fireEvent.click(screen.getByRole("button", { name: /Submit Partner Verification/i }));

        await waitFor(() => expect(mockUpgradeToPartnerPro).toHaveBeenCalledTimes(1));
        expect(mockUpgradeToPartnerPro.mock.calls[0][0]).toBe("acc-src-1");
    });
});
