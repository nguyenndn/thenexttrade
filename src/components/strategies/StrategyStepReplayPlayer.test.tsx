import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StrategyStepReplayPlayer } from "./StrategyStepReplayPlayer";
import { PlaybookDetailHeader } from "./detail/PlaybookDetailHeader";
import { PLAYBOOK_PRESETS, type PlaybookSchematicType } from "@/lib/strategies/playbook-presets";
import { getPlaybookDeepGuide } from "@/lib/strategies/playbook-guides";
import { SCHEMATIC_SCENES } from "./schematic-scenes";
import { mirrorSchematicScene } from "./schematic-mirror";
import { findTpHitBarIdx, getStrategyReplayMilestones, resolveStrategyReplayBanner } from "@/lib/strategies/strategy-replay";

vi.mock("@/actions/strategies", () => ({ createStrategy: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }) }));

const REPLAY_BANNED_TERMS = [
    "post-dump", "rare snr", "hooking trendline", "xr boom", "asian squeeze",
    "range squeeze", "poc magnet", "stop raid", "judas swing", "∩", "sideway s/r",
    "unmitigated", "mitigated", "displacement", "invalidation", "equilibrium", "balanced auction", "msnr",
];

describe("StrategyStepReplayPlayer (ST1–ST23 rollout)", () => {
    it("supports Strategy 1 primary replay, milestone jumps, and mirrored LONG mode", () => {
        const { container, rerender } = render(<StrategyStepReplayPlayer type="choch-retest" />);
        expect(container.textContent).toContain("SHORT1:2.5");
        expect(screen.getByText("42/42")).toBeTruthy();
        expect(screen.queryByText(/PIPS · TP HIT/i)).toBeNull();
        expect(screen.getByText("1:2.5 Target Reached (+120 Pips)")).toBeTruthy();
        expect(screen.getByText("LH Open")).toBeTruthy();
        expect(screen.getByText("ENTRY")).toBeTruthy();
        const replayBtn = screen.getByRole("button", { name: "Replay Setup" });
        expect(replayBtn.querySelector("span")?.className).toContain("hidden sm:inline");
        expect(screen.queryByRole("button", { name: "Toggle playback speed" })).toBeNull();
        expect(screen.queryByText("1x")).toBeNull();
        const candleRects = container.querySelectorAll('[data-candle-layer="true"] rect');
        expect(candleRects.length).toBe(42);
        candleRects.forEach((rect) => {
            expect(rect.getAttribute("rx")).toBeNull();
            expect(rect.getAttribute("shape-rendering")).toBe("crispEdges");
        });

        fireEvent.click(screen.getByRole("button", { name: "Replay Setup" }));
        expect(screen.getByText("1/42")).toBeTruthy();
        expect(screen.queryByText("LH Open")).toBeNull();
        expect(screen.queryByText("ENTRY")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "LH Open Entry" }));
        expect(screen.getByText("35/42")).toBeTruthy();
        expect(screen.getByText("LH Open")).toBeTruthy();
        expect(screen.getByText("ENTRY")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Toggle playback speed" })).toBeNull();
        expect(screen.queryByText("1x")).toBeNull();

        rerender(<StrategyStepReplayPlayer type="choch-retest" mirrored={true} />);
        expect(container.textContent).toContain("LONG1:2.5");
        expect(screen.getByRole("button", { name: "LL Low" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "HL Open Level" })).toBeTruthy();
        expect(container.innerHTML).not.toContain("font-mono");
    });

    it("provides valid 5-step timeline order and clean copy across all 30 scenes", () => {
        const allTypes = Array.from(new Set<PlaybookSchematicType>([...PLAYBOOK_PRESETS.map((p) => p.schematicType), "gold-spread-buffer", "split-tp-be"]));
        expect(allTypes).toHaveLength(30);

        for (const type of allTypes) {
            for (const mirrored of [false, true]) {
                const scene = mirrored ? mirrorSchematicScene(SCHEMATIC_SCENES[type]) : SCHEMATIC_SCENES[type];
                const milestones = getStrategyReplayMilestones(type, scene, mirrored);
                const tpHitBar = findTpHitBarIdx(scene);
                expect(milestones).toHaveLength(5);
                expect(milestones[0].barIdx).toBeGreaterThanOrEqual(0);
                expect(milestones[0].barIdx).toBeLessThan(milestones[1].barIdx);
                expect(milestones[1].barIdx).toBeLessThan(milestones[2].barIdx);
                expect(milestones[2].barIdx).toBeLessThan(milestones[3].barIdx);
                expect(milestones[3].barIdx).toBeLessThan(tpHitBar);
                expect(tpHitBar).toBeLessThanOrEqual(milestones[4].barIdx);
                expect(milestones[4].barIdx).toBe(scene.candles.length - 1);

                for (const m of milestones) {
                    expect(m.shortLabel).not.toMatch(/^\d+\./);
                    expect(resolveStrategyReplayBanner(type, scene, m.barIdx, mirrored).stepNumber).toBe(m.stepNumber);
                }
                const text = JSON.stringify(milestones).toLowerCase();
                expect(text).not.toMatch(/\{(entry|sl|tp|slpips|tppips|rr)\}/);
                for (const banned of REPLAY_BANNED_TERMS) expect(text).not.toContain(banned);
            }
        }
    });

    it("renders multi-primitive strategies (ST2, ST5, ST7, ST9, ST17, ST23) without font-mono", () => {
        const samples: PlaybookSchematicType[] = ["three-tier", "msnr-qml", "fresh-snr-zone", "fib-ote", "silver-bullet", "htf-storyline-ltf-rejection", "pinbar-zone-rejection", "engulfing-zone-reversal"];
        for (const type of samples) {
            const { container, unmount } = render(<StrategyStepReplayPlayer type={type} />);
            expect(container.textContent).not.toContain("PIPS · TP HIT");
            expect(container.textContent).toContain("Step 5/5");
            expect(container.innerHTML).not.toContain("font-mono");
            fireEvent.click(screen.getByRole("button", { name: "Replay Setup" }));
            expect(screen.getByText(`1/${SCHEMATIC_SCENES[type].candles.length}`)).toBeTruthy();
            expect(screen.queryByText("ENTRY")).toBeNull();
            unmount();
        }
    });

    it("wires StrategyStepReplayPlayer in PlaybookDetailHeader for ST1, ST2, and ST23", () => {
        for (const id of ["choch-open-retest", "choch-three-tier-entry", "htf-storyline-ltf-rejection"]) {
            const preset = PLAYBOOK_PRESETS.find((p) => p.id === id)!;
            const guide = getPlaybookDeepGuide(preset.id)!;
            const { unmount } = render(
                <PlaybookDetailHeader preset={preset} guide={guide} primaryDirection="SHORT" selectedDirection="SHORT" onSelectDirection={vi.fn()} isInitiallyCloned={false} relatedLesson={null} />
            );
            expect(screen.getByRole("button", { name: "Replay Setup" })).toBeTruthy();
            unmount();
        }
    });
});
