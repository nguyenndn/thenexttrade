import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TradingSystemsDetailTabs } from "./TradingSystemsDetailTabs";
import { getSystemBySlug } from "@/config/trading-systems-data";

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

function buildProps(slug: string) {
    const sys = getSystemBySlug(slug);
    if (!sys) throw new Error(`Missing system fixture: ${slug}`);
    return {
        slug: sys.slug,
        title: sys.title,
        targetAsset: sys.targetAsset,
        strategyStyle: sys.strategyStyle,
        setupDifficulty: sys.setupDifficulty,
        recommendedLeverage: sys.recommendedLeverage,
        specHighlights: sys.specHighlights,
        logic: sys.logic,
        riskControls: sys.riskControls,
        colorTheme: sys.colorTheme,
        features: sys.functions,
    };
}

function assertCleanTypography(container: HTMLElement) {
    expect(container.innerHTML).not.toMatch(/font-mono|font-serif|font-black|font-extrabold/);
    expect(container.querySelectorAll("button svg").length).toBe(4);
    const tabPanels = container.querySelector(".tab-panels");
    expect(tabPanels).not.toBeNull();
    expect(tabPanels?.querySelectorAll("svg").length).toBe(0);
    expect(tabPanels?.querySelectorAll("h4").length).toBe(0);
}

describe("TradingSystemsDetailTabs", () => {
    it("unifies typography across all 4 tabs and renders snr-system content cleanly", () => {
        const { container } = render(<TradingSystemsDetailTabs system={buildProps("snr-system")} />);

        // Tab 1: Key Features (default)
        expect(screen.getByRole("heading", { name: "Key Features & Functions" })).toBeTruthy();
        expect(screen.getByText(/MSNR Fresh Body Levels/i)).toBeTruthy();
        assertCleanTypography(container);

        // Tab 2: Specifications (6 specs -> lg:grid-cols-3)
        fireEvent.click(screen.getByRole("button", { name: /Specifications/i }));
        expect(screen.getByRole("heading", { name: "Core Specifications" })).toBeTruthy();
        expect(screen.getByText(/5-Module Buy\/Sell Limit Grid/i)).toBeTruthy();
        const snrSpecsGrid = container.querySelector(".tab-panels .grid");
        expect(snrSpecsGrid?.className).toContain("lg:grid-cols-3");
        expect(snrSpecsGrid?.className).not.toContain("lg:grid-cols-4");
        assertCleanTypography(container);

        // Tab 3: Operational Logic (Step 1 split into title + body)
        fireEvent.click(screen.getByRole("button", { name: /Operational Logic/i }));
        expect(screen.getByRole("heading", { name: "Operational Logic" })).toBeTruthy();
        expect(screen.getByText("Step 01")).toBeTruthy();
        const stage1Title = screen.getByText("Step 1 (Account Check & Timeframe Presets)");
        expect(stage1Title.tagName).toBe("P");
        expect(stage1Title.className).toContain("font-bold");
        const stage1Body = screen.getByText(
            /Checks your MT5 account status in the background without slowing down chart execution/i
        );
        expect(stage1Body.tagName).toBe("P");
        expect(stage1Body.className).toContain("font-normal");
        assertCleanTypography(container);

        // Tab 4: Risk Controls
        fireEvent.click(screen.getByRole("button", { name: /Risk Controls/i }));
        expect(screen.getByRole("heading", { name: "Risk Controls & Guidelines" })).toBeTruthy();
        expect(screen.getByText(/Rule 1:/i)).toBeTruthy();
        assertCleanTypography(container);
    });

    it("uses lg:grid-cols-4 for trade-manager (4 specs) and lg:grid-cols-3 for snr-system (6 specs)", () => {
        const tm = render(<TradingSystemsDetailTabs system={buildProps("trade-manager")} />);
        fireEvent.click(screen.getByRole("button", { name: /Specifications/i }));
        const tmGrid = tm.container.querySelector(".tab-panels .grid");
        expect(tmGrid?.className).toContain("lg:grid-cols-4");
        assertCleanTypography(tm.container);
        tm.unmount();

        const snr = render(<TradingSystemsDetailTabs system={buildProps("snr-system")} />);
        fireEvent.click(screen.getByRole("button", { name: /Specifications/i }));
        const snrGrid = snr.container.querySelector(".tab-panels .grid");
        expect(snrGrid?.className).toContain("lg:grid-cols-3");
        snr.unmount();
    });

    it("renders plain body text when a logic item has no colon separator", () => {
        const props = buildProps("snr-system");
        props.logic = ["Plain operational rule without separator"];
        const { container } = render(<TradingSystemsDetailTabs system={props} />);
        fireEvent.click(screen.getByRole("button", { name: /Operational Logic/i }));
        const body = screen.getByText("Plain operational rule without separator");
        expect(body.tagName).toBe("P");
        expect(body.className).toContain("font-normal");
        assertCleanTypography(container);
    });
});
