import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { PlaybookGalleryPanel } from "./PlaybookGalleryPanel";
import { PLAYBOOK_PRESETS } from "@/lib/strategies/playbook-presets";
import { getPlaybookDeepGuide } from "@/lib/strategies/playbook-guides";
import { PlaybookDetailHeader } from "./detail/PlaybookDetailHeader";
import { PlaybookDetailWorkspace } from "./detail/PlaybookDetailWorkspace";

vi.mock("@/actions/strategies", () => ({
    createStrategy: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({
        refresh: vi.fn(),
        push: vi.fn(),
        replace: vi.fn(),
    }),
}));

describe("PlaybookGalleryPanel & dedicated detail pages", () => {
    it("links chart, title, and Full Guide button directly to /dashboard/strategies/templates/[slug] without opening a modal", () => {
        render(
            <PlaybookGalleryPanel
                existingStrategyNames={[]}
                onCloned={vi.fn()}
            />
        );

        const filterInput = screen.getByLabelText("Filter strategy templates by setup or pair");
        fireEvent.change(filterInput, { target: { value: "CHoCH" } });

        const chartLink = screen.getByRole("link", {
            name: "View Strategy 1 - CHoCH Open-Price Retest full guide",
        });
        expect(chartLink.getAttribute("href")).toBe("/dashboard/strategies/templates/choch-open-retest");

        const titleLink = screen.getByRole("link", {
            name: "Strategy 1 - CHoCH Open-Price Retest",
        });
        expect(titleLink.getAttribute("href")).toBe("/dashboard/strategies/templates/choch-open-retest");

        const fullGuideLinks = screen.getAllByRole("link", { name: "Full Guide" });
        expect(fullGuideLinks.length).toBeGreaterThanOrEqual(2);
        expect(fullGuideLinks[0].getAttribute("href")).toBe(
            "/dashboard/strategies/templates/choch-open-retest"
        );
        expect(fullGuideLinks[1].getAttribute("href")).toBe(
            "/dashboard/strategies/templates/choch-three-tier-entry"
        );
        expect(screen.queryByRole("dialog")).toBeNull();
    }, 15000);

    it("renders enlarged full-width Hero, auto-flips chart LONG/SHORT across tabs, and switches cleanly across all 4 tabs", () => {
        const s1 = PLAYBOOK_PRESETS.find((p) => p.id === "choch-open-retest")!;
        const g1 = getPlaybookDeepGuide(s1.id)!;
        const s2 = PLAYBOOK_PRESETS.find((p) => p.id === "choch-three-tier-entry")!;
        const g2 = getPlaybookDeepGuide(s2.id)!;

        const { container } = render(
            <PlaybookDetailWorkspace
                preset={s1}
                guide={g1}
                primaryDirection="SHORT"
                isInitiallyCloned={false}
                relatedLesson={{
                    slug: "tnt-3tier-scaling",
                    title: "3-Tier Initiation Scaling & Runner Protection",
                }}
                telemetry={{
                    totalTrades: 0,
                    winRate: 0,
                    totalPnL: 0,
                    requiredTrades: 5,
                    recentTrades: [],
                }}
                ruleStatsByTitle={{}}
                prevPreset={null}
                nextPreset={{ id: s2.id, name: s2.name }}
            />
        );

        expect(screen.queryByText(/Academy Lesson:/i)).toBeNull();
        expect(container.querySelector('a[href*="/dashboard/academy"]')).toBeNull();

        expect(container.querySelector(".lg\\:col-span-8")).toBeTruthy();
        expect(screen.getByText("Min Profit (R:R)")).toBeTruthy();
        expect(screen.getByText("1 : 2.5")).toBeTruthy();
        expect(screen.getByText(/or min 50 \/ 100 pips profit/)).toBeTruthy();
        expect(screen.getByText("Best Session")).toBeTruthy();
        expect(screen.queryByText("Entry Trigger")).toBeNull();
        expect(screen.queryByText("Take-Profit Target")).toBeNull();
        expect(screen.queryByText("Setup Logic")).toBeNull();
        expect(screen.getByText("London & NY Overlap")).toBeTruthy();
        expect(screen.queryByText(/07:00/)).toBeNull();
        expect(screen.getByText("Mistake to Avoid")).toBeTruthy();
        expect(screen.getByText("Step-by-Step")).toBeTruthy();
        expect(screen.getByText("Chart Example")).toBeTruthy();
        expect(screen.queryByText("Institutional Execution Edge")).toBeNull();
        expect(screen.queryByText("Common Trader Trap to Avoid")).toBeNull();
        expect(screen.queryByText("Execution Sequence")).toBeNull();
        expect(screen.queryByText("Chart Perspective")).toBeNull();
        expect(screen.queryByText(/Gold Bloom/i)).toBeNull();

        expect(screen.getByRole("button", { name: /SHORT \(Sell\)/i })).toBeTruthy();
        expect(screen.getByRole("button", { name: /LONG \(Buy\)/i })).toBeTruthy();
        expect(container.textContent).toContain("SHORT1:2.5");
        expect(screen.getByRole("heading", { name: /Reasons of Entry/i })).toBeTruthy();
        expect(screen.getByText("#1")).toBeTruthy();
        expect(screen.getByText("#4")).toBeTruthy();
        expect(screen.getByText("SELL SETUP")).toBeTruthy();

        expect(screen.getByRole("heading", { name: "Step-by-Step Guide" })).toBeTruthy();
        expect(screen.getByText("What to Do")).toBeTruthy();
        expect(screen.getAllByText("How to Identify").length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText("Valid Setup Check").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("01")).toBeTruthy();
        expect(screen.getByText("05")).toBeTruthy();

        expect(screen.queryByRole("button", { name: /^Trading Terms$/i })).toBeNull();
        expect(screen.getByText("Key Trading Terms")).toBeTruthy();
        expect(screen.queryByText("HH (Higher High)")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: /Show Terms/i }));
        expect(screen.getByText("HH (Higher High)")).toBeTruthy();
        expect(container.querySelector(".lg\\:grid-cols-4")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /Hide Terms/i }));
        expect(screen.queryByText("HH (Higher High)")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: /Trading Checklist \(6\)/i }));
        expect(screen.getByText("Trading Checklist (6 Rules)")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /LONG Setup & MT5 Tips/i }));
        expect(screen.getByText(/Opposite-Side Setup/i)).toBeTruthy();
        expect(screen.getByText(/MT5 & Gold Trading Tips/i)).toBeTruthy();
        expect(screen.getByText("Gold (XAUUSD) Pip Guide")).toBeTruthy();
        expect(container.textContent).toContain("LONG1:2.5");
        expect(screen.getByText("BUY SETUP")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /Step-by-Step Guide/i }));
        expect(container.textContent).toContain("SHORT1:2.5");
        expect(screen.getByText("SELL SETUP")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /LONG \(Buy\)/i }));
        expect(container.textContent).toContain("LONG1:2.5");
        expect(screen.getByText("BUY SETUP")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /SHORT \(Sell\)/i }));
        expect(screen.getByText("SELL SETUP")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /My Trade Results \(0\)/i }));
        expect(screen.getByText("My Trade Results")).toBeTruthy();
        expect(screen.getByText("Sample Progress")).toBeTruthy();

        const htmlScalp = renderToString(
            <PlaybookDetailHeader
                preset={s2}
                guide={g2}
                primaryDirection="LONG"
                selectedDirection="LONG"
                onSelectDirection={vi.fn()}
                isInitiallyCloned={true}
                relatedLesson={{
                    slug: "tnt-3tier-scaling",
                    title: "3-Tier Initiation Scaling & Runner Protection",
                }}
            />
        );
        expect(htmlScalp).toContain("or min 50 / 100 pips profit");
        expect(htmlScalp).not.toContain("font-mono");
        expect(htmlScalp).not.toContain("/dashboard/academy");
    });
});
