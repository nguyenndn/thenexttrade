import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AccountQuotaStrip } from "./AccountQuotaStrip";

afterEach(() => {
    cleanup();
});

const EXPECTED_CIRCUMFERENCE = 2 * Math.PI * 7.5;

describe("AccountQuotaStrip", () => {
    it("renders live count separately from demo slots on Pro tier with 2/3 circular ring", () => {
        const { container } = render(
            <AccountQuotaStrip
                isPro={true}
                totalConnected={2}
                demoConnected={2}
                onOpenUpgrade={vi.fn()}
            />
        );

        expect(screen.getByText("0 Live")).toBeTruthy();
        expect(screen.getByText("Unlimited")).toBeTruthy();
        expect(screen.getByText("Demo Slots")).toBeTruthy();
        expect(screen.getByText("2/3")).toBeTruthy();
        expect(screen.queryByText("Max")).toBeNull();

        const circles = container.querySelectorAll("circle");
        expect(circles).toHaveLength(2);
        const progressCircle = circles[1];
        const dashOffset = Number(progressCircle.getAttribute("stroke-dashoffset"));
        expect(dashOffset).toBeCloseTo(EXPECTED_CIRCUMFERENCE * (1 / 3), 4);
        expect(progressCircle.getAttribute("class")).toContain("text-emerald-500");
    });

    it("computes live account count accurately when Pro user has both Live and Demo accounts", () => {
        render(
            <AccountQuotaStrip
                isPro={true}
                totalConnected={5}
                demoConnected={1}
                onOpenUpgrade={vi.fn()}
            />
        );

        expect(screen.getByText("4 Live")).toBeTruthy();
        expect(screen.getByText("Unlimited")).toBeTruthy();
        expect(screen.getByText("1/3")).toBeTruthy();
    });

    it("shows Max and amber progress ring when Demo slots reach 3/3", () => {
        const { container } = render(
            <AccountQuotaStrip
                isPro={true}
                totalConnected={3}
                demoConnected={3}
                onOpenUpgrade={vi.fn()}
            />
        );

        expect(screen.getByText("0 Live")).toBeTruthy();
        expect(screen.getByText("3/3")).toBeTruthy();
        expect(screen.getByText("Max")).toBeTruthy();

        const progressCircle = container.querySelectorAll("circle")[1];
        const dashOffset = Number(progressCircle.getAttribute("stroke-dashoffset"));
        expect(dashOffset).toBeCloseTo(0, 4);
        expect(progressCircle.getAttribute("class")).toContain("text-amber-500");
    });

    it("renders Free Tier badge when under limit and Free Limit with Upgrade button at limit", () => {
        const onOpenUpgrade = vi.fn();
        const { rerender } = render(
            <AccountQuotaStrip
                isPro={false}
                totalConnected={1}
                demoConnected={1}
                onOpenUpgrade={onOpenUpgrade}
            />
        );

        expect(screen.getByText("1/3 Accounts")).toBeTruthy();
        expect(screen.getByText("Free Tier")).toBeTruthy();
        expect(screen.getByText("1/3")).toBeTruthy();

        rerender(
            <AccountQuotaStrip
                isPro={false}
                totalConnected={3}
                demoConnected={2}
                onOpenUpgrade={onOpenUpgrade}
            />
        );

        expect(screen.getByText("3/3 Accounts")).toBeTruthy();
        expect(screen.getByText("Free Limit")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /upgrade/i }));
        expect(onOpenUpgrade).toHaveBeenCalledTimes(1);
    });
});
