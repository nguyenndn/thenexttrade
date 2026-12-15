import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { Sidebar } from "./Sidebar";
import { DASHBOARD_TOUR_STEPS } from "@/components/onboarding/tour-steps";

const mockUseFeatureFlags = vi.fn<
    () => { disabledFlags: Set<string>; loaded: boolean }
>();
const mockUseSystemConfig = vi.fn<
    () => {
        feedbackEnabled: boolean;
        systemAnnouncement: string;
        loaded: boolean;
    }
>();

vi.mock("next/navigation", () => ({
    usePathname: () => "/dashboard",
    useSearchParams: () => new URLSearchParams(),
}));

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

vi.mock("@/lib/dashboard-context", () => ({
    useFeatureFlags: () => mockUseFeatureFlags(),
    useSystemConfig: () => mockUseSystemConfig(),
}));

vi.mock("@/components/dashboard/VipStatusWidget", () => ({
    VipStatusWidget: () => <div data-testid="vip-status-widget" />,
}));

vi.mock("@/app/auth/actions", () => ({
    signout: vi.fn(),
}));

describe("Sidebar Option 1 navigation grouping", () => {
    beforeEach(() => {
        mockUseFeatureFlags.mockReturnValue({
            disabledFlags: new Set<string>(),
            loaded: true,
        });
        mockUseSystemConfig.mockReturnValue({
            feedbackEnabled: true,
            systemAnnouncement: "",
            loaded: true,
        });
    });

    afterEach(() => {
        cleanup();
    });

    it("renders exactly TRADING (5 items) and GROWTH (4 items) groups", () => {
        const { container } = render(<Sidebar />);

        const tradingGroup = container.querySelector(
            '[data-tour="sidebar-group-trading"]'
        );
        const growthGroup = container.querySelector(
            '[data-tour="sidebar-group-growth"]'
        );

        expect(tradingGroup).not.toBeNull();
        expect(growthGroup).not.toBeNull();

        expect(tradingGroup?.textContent).toContain("TRADING");
        expect(growthGroup?.textContent).toContain("GROWTH");
        expect(container.textContent).not.toContain("OPERATIONS");
        expect(container.textContent).not.toContain("PLAYBOOK & EXECUTION");
        expect(container.textContent).not.toContain("PERFORMANCE");

        for (const label of [
            "Dashboard",
            "Trading Accounts",
            "Trading Journal",
            "Strategies",
            "Analytics Hub",
        ]) {
            expect(tradingGroup?.textContent).toContain(label);
        }

        for (const label of [
            "Academy",
            "Leaderboard",
            "MT5 Systems & EAs",
            "Loyalty & Rewards",
        ]) {
            expect(growthGroup?.textContent).toContain(label);
        }
    });

    it("keeps GROWTH group header above Leaderboard when Academy feature flag is disabled", () => {
        mockUseFeatureFlags.mockReturnValue({
            disabledFlags: new Set<string>(["feature_academy"]),
            loaded: true,
        });

        const { container } = render(<Sidebar />);
        const growthGroup = container.querySelector(
            '[data-tour="sidebar-group-growth"]'
        );

        expect(growthGroup).not.toBeNull();
        expect(growthGroup?.textContent).toContain("GROWTH");
        expect(growthGroup?.textContent).toContain("Leaderboard");
        expect(growthGroup?.textContent).not.toContain("Academy");
    });

    it("aligns DASHBOARD_TOUR_STEPS with sidebar-group-trading and sidebar-group-growth", () => {
        const selectors = DASHBOARD_TOUR_STEPS.map((s) => s.selector);

        expect(selectors).toContain('[data-tour="sidebar-group-trading"]');
        expect(selectors).toContain('[data-tour="sidebar-group-growth"]');
        expect(selectors).not.toContain(
            '[data-tour="sidebar-group-operations"]'
        );
        expect(selectors).not.toContain(
            '[data-tour="sidebar-group-playbook"]'
        );
        expect(selectors).not.toContain(
            '[data-tour="sidebar-group-performance"]'
        );
    });

    it("renders Report Bug / Feedback above User Guide and dispatches open-feedback on click", () => {
        const dispatchSpy = vi.spyOn(window, "dispatchEvent");
        const { getByRole } = render(<Sidebar />);

        const feedbackButton = getByRole("button", {
            name: "Report Bug / Feedback",
        });
        const guideLink = getByRole("link", { name: "User Guide" });

        expect(
            feedbackButton.compareDocumentPosition(guideLink) &
                Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();

        fireEvent.click(feedbackButton);

        expect(dispatchSpy).toHaveBeenCalledWith(
            expect.objectContaining({ type: "open-feedback" })
        );
        dispatchSpy.mockRestore();
    });

    it("hides Report Bug / Feedback when feedbackEnabled is false", () => {
        mockUseSystemConfig.mockReturnValue({
            feedbackEnabled: false,
            systemAnnouncement: "",
            loaded: true,
        });

        const { queryByRole, getByRole } = render(<Sidebar />);

        expect(
            queryByRole("button", { name: "Report Bug / Feedback" })
        ).toBeNull();
        expect(getByRole("link", { name: "User Guide" })).toBeTruthy();
    });
});
