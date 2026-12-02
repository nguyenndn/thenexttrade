import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "./dropdown-menu";
import { StrategyModal } from "@/components/strategies/StrategyModal";
import { PLAYBOOK_PRESETS } from "@/lib/strategies/playbook-presets";

vi.mock("@/actions/strategies", () => ({
    createStrategy: vi.fn().mockResolvedValue({ success: true }),
    updateStrategy: vi.fn().mockResolvedValue({ success: true }),
}));

function stubDropdownGeometry({
    triggerTop,
    triggerBottom,
    menuHeight,
    innerHeight = 900,
}: {
    triggerTop: number;
    triggerBottom: number;
    menuHeight: number;
    innerHeight?: number;
}) {
    Object.defineProperty(window, "innerHeight", {
        configurable: true,
        writable: true,
        value: innerHeight,
    });
    Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: 1440,
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
        () =>
            ({
                top: triggerTop,
                bottom: triggerBottom,
                left: 600,
                right: 700,
                width: 100,
                height: triggerBottom - triggerTop,
                x: 600,
                y: triggerTop,
                toJSON: () => ({}),
            }) as DOMRect
    );
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
        configurable: true,
        get: () => menuHeight,
    });
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
        configurable: true,
        get: () => 288,
    });
}

describe("DropdownMenu viewport collision & Templates clamping", () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        delete (HTMLElement.prototype as { offsetHeight?: number }).offsetHeight;
        delete (HTMLElement.prototype as { offsetWidth?: number }).offsetWidth;
    });

    it("keeps tall menu below top trigger with clamped maxHeight instead of flipping off-screen", () => {
        stubDropdownGeometry({ triggerTop: 120, triggerBottom: 152, menuHeight: 1200 });

        render(
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button type="button">Open Top Menu</button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem>Strategy 1</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        );

        fireEvent.click(screen.getByRole("button", { name: "Open Top Menu" }));

        const menu = screen.getByText("Strategy 1").closest("div[style]") as HTMLElement;
        expect(menu).toBeTruthy();
        expect(menu.style.top).toBe("156px");
        expect(menu.style.maxHeight).toBe("736px");
        expect(menu.style.transformOrigin).toBe("top");
    });

    it("flips menu above trigger when trigger sits near bottom and spaceAbove > spaceBelow", () => {
        stubDropdownGeometry({ triggerTop: 820, triggerBottom: 852, menuHeight: 200 });

        render(
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button type="button">Open Bottom Menu</button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem>Bottom Item</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        );

        fireEvent.click(screen.getByRole("button", { name: "Open Bottom Menu" }));

        const menu = screen.getByText("Bottom Item").closest("div[style]") as HTMLElement;
        expect(menu).toBeTruthy();
        expect(menu.style.top).toBe("616px");
        expect(menu.style.transformOrigin).toBe("bottom");
    });

    it("renders StrategyModal Templates dropdown inside a bounded scrollable container with all 23 presets", () => {
        stubDropdownGeometry({ triggerTop: 120, triggerBottom: 152, menuHeight: 320 });

        render(<StrategyModal onClose={vi.fn()} onSave={vi.fn()} />);

        fireEvent.click(screen.getByRole("button", { name: /Templates/i }));

        const heading = screen.getByText("Load Preset Setup");
        const container = heading.parentElement as HTMLElement;
        expect(heading).toBeTruthy();
        expect(container.className).toContain("max-h-80");
        expect(container.className).toContain("overflow-y-auto");
        for (const preset of PLAYBOOK_PRESETS) {
            expect(screen.getByText(preset.name)).toBeTruthy();
        }
    });
});
