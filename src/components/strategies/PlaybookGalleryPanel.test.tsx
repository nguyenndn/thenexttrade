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
        expect(screen.queryByText(/Avoid:/i)).toBeNull();
        expect(screen.queryByText(/Selling breakdowns at the bottom before CHoCH confirms/i)).toBeNull();
    }, 15000);

    it("renders enlarged full-width Hero, keeps user-selected chart LONG/SHORT across tabs, and switches cleanly across all 3 tabs", () => {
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
        const minProfitP = screen.getByText(/\/ 50pips, 100pips/).parentElement!;
        expect(minProfitP.textContent).toBe("1:2.5 / 50pips, 100pips");
        expect(minProfitP.className).toContain("whitespace-nowrap");
        expect(screen.getByText("Best Session")).toBeTruthy();
        expect(screen.queryByText("Entry Trigger")).toBeNull();
        expect(screen.queryByText("Take-Profit Target")).toBeNull();
        expect(screen.queryByText("Setup Logic")).toBeNull();
        expect(screen.getByText("London & NY Overlap")).toBeTruthy();
        expect(screen.queryByText(/07:00/)).toBeNull();
        expect(screen.getByText("Mistake to Avoid")).toBeTruthy();
        expect(screen.getByText("Educational Risk Disclaimer")).toBeTruthy();
        expect(screen.getByText(/educational purposes only/i)).toBeTruthy();
        expect(screen.getByText(/No strategy guarantees profit/i)).toBeTruthy();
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
        expect(screen.queryByText("What to Do")).toBeNull();
        expect(screen.queryByText("How to Identify")).toBeNull();
        expect(screen.queryByText("Valid Setup Check")).toBeNull();
        expect(screen.getByText("01")).toBeTruthy();
        expect(screen.getByText("05")).toBeTruthy();
        expect(screen.getByText(g1.executionSteps[0].title)).toBeTruthy();
        expect(screen.getByText(g1.executionSteps[0].validityCondition)).toBeTruthy();
        expect(screen.queryByText(/MT5 & Gold Trading Tips/i)).toBeNull();
        expect(screen.queryByText("Gold (XAUUSD) Pip Guide")).toBeNull();
        expect(screen.queryByRole("button", { name: /Setup & MT5 Tips/i })).toBeNull();
        expect(screen.queryByText(/Opposite-Side Setup/i)).toBeNull();

        expect(screen.queryByRole("button", { name: /^Trading Terms$/i })).toBeNull();
        expect(screen.getByText("Key Trading Terms")).toBeTruthy();
        expect(screen.queryByText("HH (Higher High)")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: /Show Terms/i }));
        expect(screen.getByText("HH (Higher High)")).toBeTruthy();
        expect(container.querySelector(".lg\\:grid-cols-3")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /Hide Terms/i }));
        expect(screen.queryByText("HH (Higher High)")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: /LONG \(Buy\)/i }));
        expect(container.textContent).toContain("LONG1:2.5");
        expect(screen.getByText("BUY SETUP")).toBeTruthy();

        const stepTabBtn = screen.getByRole("button", { name: /Step-by-Step Guide/i });
        const checklistTabBtn = screen.getByRole("button", { name: /Trading Checklist \(6\)/i });
        const resultsTabBtn = screen.getByRole("button", { name: /My Trade Results \(0\)/i });
        expect(stepTabBtn.parentElement?.className).toContain("grid");
        expect(stepTabBtn.parentElement?.className).toContain("grid-cols-2");
        expect(stepTabBtn.parentElement?.className).toContain("sm:flex");
        expect(stepTabBtn.className).toContain("col-span-2");
        expect(stepTabBtn.className).toContain("sm:col-span-1");
        expect(stepTabBtn.className).toContain("w-full");
        expect(checklistTabBtn.className).toContain("w-full");
        expect(checklistTabBtn.className).not.toContain("col-span-2");
        expect(resultsTabBtn.className).toContain("w-full");
        expect(resultsTabBtn.className).not.toContain("col-span-2");

        fireEvent.click(checklistTabBtn);
        expect(screen.getByText("Trading Checklist (6 Rules)")).toBeTruthy();

        fireEvent.click(stepTabBtn);
        expect(container.textContent).toContain("LONG1:2.5");
        expect(screen.getByText("BUY SETUP")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: /SHORT \(Sell\)/i }));
        expect(container.textContent).toContain("SHORT1:2.5");
        expect(screen.getByText("SELL SETUP")).toBeTruthy();

        fireEvent.click(resultsTabBtn);
        expect(screen.getByText("My Trade Results")).toBeTruthy();
        expect(screen.getByText("Avg P&L / Trade")).toBeTruthy();
        expect(screen.queryByText("Sample Progress")).toBeNull();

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
        expect(htmlScalp).toContain("/ 50pips, 100pips");
        expect(htmlScalp).not.toContain("font-mono");
        expect(htmlScalp).not.toContain("/dashboard/academy");
        expect(htmlScalp).not.toContain(">My Strategies<");
        expect(htmlScalp).toContain(">Cloned<");
        expect(htmlScalp).not.toContain("Clone Copy");
        expect(htmlScalp).toContain("h-8 px-2.5 py-0");
    });

    it("shows empty state when 0 trades on ict-silver-bullet, omits scroll when < 6 trades, and enables 5-row vertical scroll when >= 6 real trades", () => {
        const sb = PLAYBOOK_PRESETS.find((p) => p.id === "ict-silver-bullet")!;
        const guideSb = getPlaybookDeepGuide(sb.id)!;

        const { unmount: unmountZero } = render(
            <PlaybookDetailWorkspace
                preset={sb}
                guide={guideSb}
                primaryDirection="LONG"
                isInitiallyCloned={false}
                telemetry={{
                    totalTrades: 0,
                    winRate: 0,
                    totalPnL: 0,
                    requiredTrades: 5,
                    recentTrades: [],
                }}
                ruleStatsByTitle={{}}
                prevPreset={null}
                nextPreset={null}
            />
        );

        fireEvent.click(screen.getByRole("button", { name: /My Trade Results \(0\)/i }));
        expect(screen.queryByText("Sample HTML Preview")).toBeNull();
        expect(screen.getByText(/No closed trades tagged with this strategy yet/i)).toBeTruthy();

        unmountZero();

        const sampleRealTrades = [
            { id: "r1", symbol: "XAUUSD", type: "BUY", entryPrice: 2642.5, exitPrice: 2648.9, netPnl: 320, dateIso: "2026-12-02T15:38:00.000Z" },
            { id: "r2", symbol: "EURUSD", type: "SELL", entryPrice: 1.0562, exitPrice: 1.0534, netPnl: 140, dateIso: "2026-12-01T15:44:00.000Z" },
            { id: "r3", symbol: "XAUUSD", type: "BUY", entryPrice: 2635.0, exitPrice: 2632.5, netPnl: -75, dateIso: "2026-11-28T15:26:00.000Z" },
        ];

        const { container: container3, unmount: unmount3 } = render(
            <PlaybookDetailWorkspace
                preset={sb}
                guide={guideSb}
                primaryDirection="LONG"
                isInitiallyCloned={true}
                telemetry={{
                    totalTrades: 3,
                    winRate: 66.7,
                    totalPnL: 385,
                    requiredTrades: 5,
                    recentTrades: sampleRealTrades,
                }}
                ruleStatsByTitle={{}}
                prevPreset={null}
                nextPreset={null}
            />
        );

        fireEvent.click(screen.getByRole("button", { name: /My Trade Results \(3\)/i }));
        expect(screen.queryByText("Sample HTML Preview")).toBeNull();
        expect(screen.getByText("+$385.00")).toBeTruthy();
        expect(screen.getByText("67%")).toBeTruthy();
        expect(screen.getByText("+$128.33")).toBeTruthy();
        expect(container3.querySelector("table")!.parentElement!.className).not.toContain("max-h-[216px]");

        unmount3();

        const sixRealTrades = [
            ...sampleRealTrades,
            { id: "r4", symbol: "US30", type: "BUY", entryPrice: 44720, exitPrice: 44810, netPnl: 180, dateIso: "2026-11-27T15:19:00.000Z" },
            { id: "r5", symbol: "XAUUSD", type: "SELL", entryPrice: 2628.4, exitPrice: 2622.6, netPnl: 230, dateIso: "2026-11-26T15:41:00.000Z" },
            { id: "r6", symbol: "EURUSD", type: "BUY", entryPrice: 1.0495, exitPrice: 1.0479, netPnl: -80, dateIso: "2026-11-25T15:33:00.000Z" },
        ];

        const { container: container6 } = render(
            <PlaybookDetailWorkspace
                preset={sb}
                guide={guideSb}
                primaryDirection="LONG"
                isInitiallyCloned={true}
                telemetry={{
                    totalTrades: 6,
                    winRate: 66.7,
                    totalPnL: 715,
                    requiredTrades: 5,
                    recentTrades: sixRealTrades,
                }}
                ruleStatsByTitle={{}}
                prevPreset={null}
                nextPreset={null}
            />
        );

        fireEvent.click(screen.getByRole("button", { name: /My Trade Results \(6\)/i }));
        const table6 = container6.querySelector("table")!;
        const scrollWrapper6 = table6.parentElement!;
        expect(scrollWrapper6.className).toContain("max-h-[216px]");
        expect(scrollWrapper6.className).toContain("overflow-y-auto");
        expect(scrollWrapper6.className).toContain("custom-scrollbar");
        expect(table6.querySelector("thead")!.className).toContain("sticky");
        expect(table6.querySelector("thead")!.className).toContain("top-0");
        expect(screen.getByText("44720.00 → 44810.00")).toBeTruthy();
        expect(screen.getByText("+$715.00")).toBeTruthy();
        expect(screen.getByText("+$119.17")).toBeTruthy();
    });
});
