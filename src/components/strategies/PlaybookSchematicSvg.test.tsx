import { describe, it, expect } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { PLAYBOOK_PRESETS, type PlaybookSchematicType } from "@/lib/strategies/playbook-presets";
import { KNOWLEDGE_TREE_LESSONS } from "@/lib/academy/knowledge-tree-curriculum";
import { PlaybookSchematicSvg } from "./PlaybookSchematicSvg";
import { SCHEMATIC_SCENES } from "./schematic-scenes";
import { mirrorSchematicScene } from "./schematic-mirror";
import { computeSchematicLayout } from "./schematic-layout";
import { AXIS_X, PLOT_LEFT, VIEW_H } from "./SchematicAxisAndTags";
import { calculateGoldPips, normToScenePrice } from "./schematic-candle-builder";

describe("PlaybookSchematicSvg", () => {
    it("renders 36–48 continuous TradingView candles (o[i] === c[i-1]) for all 28 numbered templates", () => {
        const types = PLAYBOOK_PRESETS.map((p) => p.schematicType);
        expect(PLAYBOOK_PRESETS).toHaveLength(28);
        expect(types).toHaveLength(28);
        expect(new Set(types).size).toBe(28);

        PLAYBOOK_PRESETS.forEach((preset, idx) => {
            expect(preset.name.startsWith(`Strategy ${idx + 1} - `), preset.name).toBe(true);
            const scene = SCHEMATIC_SCENES[preset.schematicType];
            expect(scene).toBeDefined();
            expect(scene.candles.length).toBeGreaterThanOrEqual(36);

            for (let i = 1; i < scene.candles.length; i++) {
                expect(scene.candles[i].o).toBe(scene.candles[i - 1].c);
                expect(scene.candles[i].h).toBeGreaterThanOrEqual(
                    Math.max(scene.candles[i].o, scene.candles[i].c)
                );
                expect(scene.candles[i].l).toBeLessThanOrEqual(
                    Math.min(scene.candles[i].o, scene.candles[i].c)
                );
            }

            const html = renderToString(
                <PlaybookSchematicSvg
                    type={preset.schematicType}
                    accentColor={preset.color}
                />
            );
            expect(html).toContain(scene.symbol);
            expect(html).toContain(scene.direction);
            expect(html).toContain("ENTRY");
            expect(html).toContain("SL");
            expect(html).toContain(`TP ${scene.position.rrLabel}`);
        });
    });

    it("enforces XAUUSD 2-decimal pricing and exact Gold pip R:R math across all 30 scenes and 20 lessons", () => {
        const entries = Object.entries(SCHEMATIC_SCENES);
        expect(entries).toHaveLength(30);

        for (const [type, scene] of entries) {
            expect(scene.symbol, `${type} must use XAUUSD`).toBe("XAUUSD");
            expect(scene.candles.length).toBeGreaterThanOrEqual(36);
            expect(scene.candles.length).toBeLessThanOrEqual(48);

            for (let i = 1; i < scene.candles.length; i++) {
                expect(scene.candles[i].o).toBe(scene.candles[i - 1].c);
                expect(scene.candles[i].h).toBeGreaterThanOrEqual(
                    Math.max(scene.candles[i].o, scene.candles[i].c)
                );
                expect(scene.candles[i].l).toBeLessThanOrEqual(
                    Math.min(scene.candles[i].o, scene.candles[i].c)
                );
            }

            const entryUsd = normToScenePrice(scene.position.entryPrice, scene.priceBase, scene.priceSpan);
            const slUsd = normToScenePrice(scene.position.slPrice, scene.priceBase, scene.priceSpan);
            const tpUsd = normToScenePrice(scene.position.tpPrice, scene.priceBase, scene.priceSpan);
            const slPips = calculateGoldPips(entryUsd, slUsd);
            const tpPips = calculateGoldPips(entryUsd, tpUsd);

            expect(slPips, `${type} invalid SL pips`).toBeGreaterThan(0);
            expect(tpPips, `${type} invalid TP pips`).toBeGreaterThan(0);
            expect(
                Math.abs(tpPips / slPips - parseFloat(scene.rrLabel)),
                `${type} Gold R:R mismatch (${tpPips}p/${slPips}p vs ${scene.rrLabel})`
            ).toBeLessThan(0.02);

            const dojiOrPauseCount = scene.candles.filter((c) => Math.abs(c.c - c.o) <= 2).length;
            const impulseCount = scene.candles.filter((c) => Math.abs(c.c - c.o) >= 12).length;
            expect(dojiOrPauseCount, `${type} needs >= 4 Doji/pause bars`).toBeGreaterThanOrEqual(4);
            expect(impulseCount, `${type} needs >= 2 impulse bars`).toBeGreaterThanOrEqual(2);

            const html = renderToString(
                <PlaybookSchematicSvg type={type as PlaybookSchematicType} />
            );
            expect(html).toContain("XAUUSD");
            expect(html).not.toContain("GBPUSD");
            expect(html).not.toContain("EURUSD");
            expect(html).toContain(`SL ${slPips}p`);
            expect(html).toContain(`TP ${tpPips}p`);
            expect(html).toContain('shape-rendering="crispEdges"');
            expect(html).not.toMatch(/<rect\b[^>]*rx="1"/);
            expect(scene.priceBase).toBeGreaterThanOrEqual(3600);
            expect(scene.priceBase + scene.priceSpan).toBeLessThanOrEqual(3700);
            expect(html).toMatch(/\b36\d{2}\.\d{2}\b/);
            expect(html).not.toMatch(/\b26\d{2}\.\d{2}\b/);
        }

        expect(KNOWLEDGE_TREE_LESSONS).toHaveLength(20);
        for (const lesson of KNOWLEDGE_TREE_LESSONS) {
            expect(SCHEMATIC_SCENES[lesson.schematicType].symbol).toBe("XAUUSD");
        }
    });

    it("places all chart labels and right-axis tags/ticks with zero overlaps and zero monospace fonts across all 30 scenes", () => {
        const rectsOverlap = (
            ax1: number,
            ay1: number,
            ax2: number,
            ay2: number,
            bx1: number,
            by1: number,
            bx2: number,
            by2: number
        ) => !(ax2 <= bx1 || ax1 >= bx2 || ay2 <= by1 || ay1 >= by2);

        for (const [type, scene] of Object.entries(SCHEMATIC_SCENES)) {
            const layout = computeSchematicLayout(scene, "#F59E0B");

            for (const lbl of layout.labels) {
                const lx1 = lbl.cx - lbl.width / 2;
                const lx2 = lbl.cx + lbl.width / 2;
                const ly1 = lbl.cy - lbl.height / 2;
                const ly2 = lbl.cy + lbl.height / 2;

                expect(lx1, `${type} ${lbl.key} clipped left`).toBeGreaterThanOrEqual(PLOT_LEFT);
                expect(lx2, `${type} ${lbl.key} clipped right`).toBeLessThanOrEqual(AXIS_X - 2);
                expect(ly1, `${type} ${lbl.key} clipped top`).toBeGreaterThanOrEqual(2);
                expect(ly2, `${type} ${lbl.key} clipped bottom`).toBeLessThanOrEqual(VIEW_H - 2);

                for (const c of layout.candleBoxes) {
                    expect(
                        rectsOverlap(lx1, ly1, lx2, ly2, c.x1, c.y1, c.x2, c.y2),
                        `${type} label "${lbl.text}" (${lbl.key}) overlaps candle #${c.i}`
                    ).toBe(false);
                }
            }

            for (let i = 0; i < layout.labels.length; i++) {
                const a = layout.labels[i];
                for (let j = i + 1; j < layout.labels.length; j++) {
                    const b = layout.labels[j];
                    expect(
                        rectsOverlap(
                            a.cx - a.width / 2,
                            a.cy - a.height / 2,
                            a.cx + a.width / 2,
                            a.cy + a.height / 2,
                            b.cx - b.width / 2,
                            b.cy - b.height / 2,
                            b.cx + b.width / 2,
                            b.cy + b.height / 2
                        ),
                        `${type} label "${a.text}" overlaps "${b.text}"`
                    ).toBe(false);
                }
            }

            for (let i = 0; i < layout.axisTags.length; i++) {
                for (let j = i + 1; j < layout.axisTags.length; j++) {
                    expect(
                        Math.abs(layout.axisTags[i].y - layout.axisTags[j].y),
                        `${type} axis tags overlap: ${layout.axisTags[i].text} vs ${layout.axisTags[j].text}`
                    ).toBeGreaterThanOrEqual(16.5);
                }
            }

            for (const tick of layout.axisTicks) {
                for (const tag of layout.axisTags) {
                    expect(
                        Math.abs(tick.y - tag.y),
                        `${type} axis tick ${tick.label} overlaps tag ${tag.text}`
                    ).toBeGreaterThanOrEqual(14);
                }
            }

            const html = renderToString(
                <PlaybookSchematicSvg type={type as PlaybookSchematicType} />
            );
            expect(html, `${type} leaked monospace class/font`).not.toMatch(/monospace|font-mono/i);
        }
    });

    it("mirrors all 30 scenes cleanly (LONG <-> SHORT) with continuous candles, preserved Gold pip R:R, and zero overlaps", () => {
        const rectsOverlap = (
            ax1: number, ay1: number, ax2: number, ay2: number,
            bx1: number, by1: number, bx2: number, by2: number
        ) => !(ax2 <= bx1 || ax1 >= bx2 || ay2 <= by1 || ay1 >= by2);

        for (const [type, baseScene] of Object.entries(SCHEMATIC_SCENES)) {
            const mirrored = mirrorSchematicScene(baseScene);
            expect(mirrored.direction).toBe(baseScene.direction === "LONG" ? "SHORT" : "LONG");

            for (let i = 1; i < mirrored.candles.length; i++) {
                expect(mirrored.candles[i].o).toBe(mirrored.candles[i - 1].c);
                expect(mirrored.candles[i].h).toBeGreaterThanOrEqual(
                    Math.max(mirrored.candles[i].o, mirrored.candles[i].c)
                );
                expect(mirrored.candles[i].l).toBeLessThanOrEqual(
                    Math.min(mirrored.candles[i].o, mirrored.candles[i].c)
                );
            }

            const entryUsd = normToScenePrice(mirrored.position.entryPrice, mirrored.priceBase, mirrored.priceSpan);
            const slUsd = normToScenePrice(mirrored.position.slPrice, mirrored.priceBase, mirrored.priceSpan);
            const tpUsd = normToScenePrice(mirrored.position.tpPrice, mirrored.priceBase, mirrored.priceSpan);
            const slPips = calculateGoldPips(entryUsd, slUsd);
            const tpPips = calculateGoldPips(entryUsd, tpUsd);
            expect(Math.abs(tpPips / slPips - parseFloat(mirrored.rrLabel))).toBeLessThan(0.02);

            const layout = computeSchematicLayout(mirrored, "#F59E0B");
            for (const lbl of layout.labels) {
                const lx1 = lbl.cx - lbl.width / 2;
                const lx2 = lbl.cx + lbl.width / 2;
                const ly1 = lbl.cy - lbl.height / 2;
                const ly2 = lbl.cy + lbl.height / 2;
                for (const c of layout.candleBoxes) {
                    expect(
                        rectsOverlap(lx1, ly1, lx2, ly2, c.x1, c.y1, c.x2, c.y2),
                        `Mirrored ${type} label "${lbl.text}" overlaps candle #${c.i}`
                    ).toBe(false);
                }
            }
            for (let i = 0; i < layout.labels.length; i++) {
                const a = layout.labels[i];
                for (let j = i + 1; j < layout.labels.length; j++) {
                    const b = layout.labels[j];
                    expect(
                        rectsOverlap(
                            a.cx - a.width / 2, a.cy - a.height / 2, a.cx + a.width / 2, a.cy + a.height / 2,
                            b.cx - b.width / 2, b.cy - b.height / 2, b.cx + b.width / 2, b.cy + b.height / 2
                        ),
                        `Mirrored ${type} label "${a.text}" overlaps "${b.text}"`
                    ).toBe(false);
                }
            }

            const html = renderToString(
                <PlaybookSchematicSvg type={type as PlaybookSchematicType} mirrored />
            );
            expect(html).toContain(mirrored.direction);
            expect(html).toContain(`SL ${slPips}p`);
            expect(html).toContain(`TP ${tpPips}p`);
        }
    });

    it("encloses the full bullish origin candle (Low to High) before bearish breakdown in post-dump-flip and snr-above-bos (and mirrors to bearish origin candle for LONG)", () => {
        for (const type of ["post-dump-flip", "snr-above-bos"] as const) {
            const scene = SCHEMATIC_SCENES[type];
            const zone = scene.zones![0];
            const origin = scene.candles[zone.startIdx];
            const nextBar = scene.candles[zone.startIdx + 1];

            expect(origin.c, `${type} origin candle must be bullish`).toBeGreaterThan(origin.o);
            expect(nextBar.c, `${type} next candle must drop bearish`).toBeLessThan(nextBar.o);
            expect(zone.bottomPrice, `${type} zone bottom must match origin Low`).toBe(origin.l);
            expect(zone.topPrice, `${type} zone top must match origin High`).toBe(origin.h);
            expect(scene.position.entryPrice, `${type} SHORT entry sits on zone bottom`).toBe(zone.bottomPrice);
            expect(scene.position.slPrice, `${type} SHORT SL sits above zone top`).toBeGreaterThan(zone.topPrice);

            const mirrored = mirrorSchematicScene(scene);
            const mZone = mirrored.zones![0];
            const mOrigin = mirrored.candles[mZone.startIdx];
            expect(mOrigin.c, `${type} mirrored origin must be bearish`).toBeLessThan(mOrigin.o);
            expect(mZone.bottomPrice).toBe(mOrigin.l);
            expect(mZone.topPrice).toBe(mOrigin.h);
        }
    });

    it("visually proves Fresh (Untouched) S/R Zone encloses base candle #3, keeps >= 16 untouched bars before trigger #22 in fresh-snr-zone", () => {
        const zoneScene = SCHEMATIC_SCENES["fresh-snr-zone"];
        const zone = zoneScene.zones![0];
        const baseBar = zoneScene.candles[zone.startIdx];
        expect(zoneScene.candles).toHaveLength(44);
        expect(zone.startIdx).toBe(3);
        expect(zone.bottomPrice).toBe(baseBar.l);
        expect(zone.topPrice).toBe(baseBar.h);
        expect(zone.bottomPrice).toBe(68);
        expect(zone.topPrice).toBe(76);
        for (let i = 5; i <= 21; i++) {
            expect(zoneScene.candles[i].h, `fresh-snr-zone bar #${i} must stay strictly below 68`).toBeLessThan(68);
        }
        expect(zoneScene.candles[22].h).toBeGreaterThanOrEqual(68);
        expect(zoneScene.position.triggerIdx).toBe(22);
    });

    it("models rare-snr-gap-doji as a Rally-Doji-Rally base (o === c) enclosed Low-to-High and flipped by bearish breakdown", () => {
        const scene = SCHEMATIC_SCENES["rare-snr-gap-doji"];
        const zone = scene.zones![0];
        expect(scene.candles[1].c).toBeGreaterThan(scene.candles[1].o);
        expect(scene.candles[2].o).toBe(scene.candles[2].c);
        expect(scene.candles[3].c).toBeGreaterThan(scene.candles[3].o);
        expect(zone.startIdx).toBe(2);
        expect(zone.bottomPrice).toBe(scene.candles[2].l);
        expect(zone.topPrice).toBe(scene.candles[2].h);
        expect(scene.candles[7].c).toBeLessThan(zone.bottomPrice);
        for (let i = 8; i <= 19; i++) {
            expect(scene.candles[i].h, `rare-snr-gap-doji bar #${i} must stay below Doji zone`).toBeLessThan(zone.bottomPrice);
        }
        expect(scene.candles[20].h).toBeGreaterThan(zone.bottomPrice);
    });

    it("keeps london-sweep Asian candles inside ASIAN RANGE (46..74) and opens a true 36..44 50% FVG at entry 40", () => {
        const scene = SCHEMATIC_SCENES["london-sweep"];
        const asianZone = scene.zones![0];
        const fvgZone = scene.zones![1];
        expect(asianZone.label).toBe("ASIAN RANGE");
        for (let i = 0; i <= 14; i++) {
            expect(scene.candles[i].h, `london-sweep bar #${i} high exceeds Asian box`).toBeLessThanOrEqual(asianZone.topPrice);
            expect(scene.candles[i].l, `london-sweep bar #${i} low breaches Asian box`).toBeGreaterThanOrEqual(asianZone.bottomPrice);
        }
        expect(scene.candles[16].l).toBe(26);
        expect(scene.candles[17].h).toBe(36);
        expect(scene.candles[19].l).toBe(44);
        expect(fvgZone.bottomPrice).toBe(36);
        expect(fvgZone.topPrice).toBe(44);
        expect(scene.position.entryPrice).toBe(40);
    });

    it("encloses the full bearish base candle (Low to High) before breakout in break-retest FLIP ZONE (BUY)", () => {
        const scene = SCHEMATIC_SCENES["break-retest"];
        const zone = scene.zones![0];
        const baseCandle = scene.candles[zone.startIdx];
        const nextBar = scene.candles[zone.startIdx + 1];

        expect(zone.label).toBe("FLIP ZONE (BUY)");
        expect(baseCandle.c).toBeLessThan(baseCandle.o);
        expect(nextBar.c).toBeGreaterThan(zone.topPrice);
        expect(zone.bottomPrice).toBe(baseCandle.l);
        expect(zone.topPrice).toBe(baseCandle.h);
        expect(scene.position.entryPrice).toBe(zone.topPrice);
        expect(scene.position.slPrice).toBeLessThan(zone.bottomPrice);
        for (let i = zone.startIdx + 2; i < scene.position.triggerIdx; i++) {
            expect(scene.candles[i].l, `break-retest bar #${i} must stay above FLIP ZONE`).toBeGreaterThan(zone.topPrice);
        }

        const mirrored = mirrorSchematicScene(scene);
        const mZone = mirrored.zones![0];
        const mOrigin = mirrored.candles[mZone.startIdx];
        expect(mOrigin.c).toBeGreaterThan(mOrigin.o);
        expect(mZone.bottomPrice).toBe(mOrigin.l);
        expect(mZone.topPrice).toBe(mOrigin.h);
    });

    it("enforces Price Action bar geometry for pinbar-zone-rejection, inside-bar-zone-breakout, and engulfing-zone-reversal", () => {
        const pinbar = SCHEMATIC_SCENES["pinbar-zone-rejection"];
        const hammer = pinbar.candles[21];
        const hammerRange = hammer.h - hammer.l;
        const lowerWick = Math.min(hammer.o, hammer.c) - hammer.l;
        expect(lowerWick / hammerRange).toBeGreaterThanOrEqual(2 / 3);

        const inside = SCHEMATIC_SCENES["inside-bar-zone-breakout"];
        expect(inside.candles[21].h).toBeLessThan(inside.candles[20].h);
        expect(inside.candles[21].l).toBeGreaterThan(inside.candles[20].l);

        const engulf = SCHEMATIC_SCENES["engulfing-zone-reversal"];
        expect(engulf.candles[22].c).toBeGreaterThan(engulf.candles[21].h);
        expect(engulf.candles[22].l).toBeLessThan(engulf.candles[21].l);
    });
});
