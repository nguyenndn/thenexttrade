import { calculateGoldPips, normToScenePrice } from "@/components/strategies/schematic-candle-builder";
import type { PlacedChartLabel } from "@/components/strategies/schematic-layout";
import type { ChartFibRuler, ChartLevel, ChartPolyline, ChartTimeBand, ChartZone, SchematicScene } from "@/components/strategies/schematic-scenes";
import type { PlaybookSchematicType } from "./playbook-presets";
import { CORE_SCENE_REPLAY_CONFIGS } from "./strategy-replay-scenes-core";
import { EXTENDED_SCENE_REPLAY_CONFIGS } from "./strategy-replay-scenes-extended";
import { PRICE_ACTION_SCENE_REPLAY_CONFIGS } from "./strategy-replay-scenes-price-action";
import type { ReplayLivePipsState, ReplayMilestone, SceneReplayConfig } from "./strategy-replay-types";

export type { ReplayLivePipsState, ReplayMilestone, SceneReplayConfig } from "./strategy-replay-types";

export const SCENE_REPLAY_CONFIGS: Record<PlaybookSchematicType, SceneReplayConfig> = {
    ...CORE_SCENE_REPLAY_CONFIGS,
    ...EXTENDED_SCENE_REPLAY_CONFIGS,
    ...PRICE_ACTION_SCENE_REPLAY_CONFIGS,
};

const USD_FMT = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function formatUsd(val: number): string {
    return `$${USD_FMT.format(val)}`;
}

function formatMilestoneTokens(template: string, tokens: Record<string, string>): string {
    return template.replace(/\{(entry|sl|tp|slPips|tpPips|rr)\}/g, (_, key: string) => tokens[key] ?? "");
}

function zoneRevealBar(z: ChartZone): number {
    return z.startIdx === 0 ? 3 : Math.ceil(z.startIdx) + 2;
}

export function findTpHitBarIdx(scene: SchematicScene): number {
    const start = Math.ceil(scene.position.triggerIdx) + 1;
    for (let i = start; i < scene.candles.length; i++) {
        const bar = scene.candles[i];
        if (scene.direction === "LONG" && Math.max(bar.h, bar.c) >= scene.position.tpPrice) return i;
        if (scene.direction === "SHORT" && Math.min(bar.l, bar.c) <= scene.position.tpPrice) return i;
    }
    return scene.candles.length - 1;
}

export function computeReplayLivePips(scene: SchematicScene, currentBar: number): ReplayLivePipsState {
    const pos = scene.position;
    const entryUsd = normToScenePrice(pos.entryPrice, scene.priceBase, scene.priceSpan);
    const tpUsd = normToScenePrice(pos.tpPrice, scene.priceBase, scene.priceSpan);
    const targetPips = calculateGoldPips(entryUsd, tpUsd);

    if (currentBar < pos.triggerIdx) return { triggered: false, tpHit: false, pips: 0, targetPips };
    if (currentBar >= findTpHitBarIdx(scene)) return { triggered: true, tpHit: true, pips: targetPips, targetPips };

    const activeBar = scene.candles[Math.min(currentBar, scene.candles.length - 1)];
    const closeUsd = normToScenePrice(activeBar ? activeBar.c : pos.entryPrice, scene.priceBase, scene.priceSpan);
    const signedDiff = scene.direction === "LONG" ? closeUsd - entryUsd : entryUsd - closeUsd;
    const pips = (signedDiff >= 0 ? 1 : -1) * calculateGoldPips(entryUsd, closeUsd);
    return { triggered: true, tpHit: false, pips, targetPips };
}

export function getStrategyReplayMilestones(
    type: PlaybookSchematicType,
    scene: SchematicScene,
    mirrored: boolean
): ReplayMilestone[] {
    const cfg = SCENE_REPLAY_CONFIGS[type] ?? SCENE_REPLAY_CONFIGS["choch-retest"];
    const entryUsd = normToScenePrice(scene.position.entryPrice, scene.priceBase, scene.priceSpan);
    const slUsd = normToScenePrice(scene.position.slPrice, scene.priceBase, scene.priceSpan);
    const tpUsd = normToScenePrice(scene.position.tpPrice, scene.priceBase, scene.priceSpan);
    const tokens: Record<string, string> = {
        entry: formatUsd(entryUsd),
        sl: formatUsd(slUsd),
        tp: formatUsd(tpUsd),
        slPips: String(calculateGoldPips(entryUsd, slUsd)),
        tpPips: String(calculateGoldPips(entryUsd, tpUsd)),
        rr: scene.rrLabel.replace("R", ""),
    };

    return cfg.steps.map((step, idx) => {
        const copy = mirrored ? step.mirrored : step.primary;
        return {
            id: step.id,
            stepNumber: idx + 1,
            barIdx: step.barIdx,
            pauseMs: step.pauseMs,
            activeFromBar: step.activeFromBar,
            shortLabel: formatMilestoneTokens(copy.shortLabel, tokens).replace(/^\d+\.\s*/, ""),
            title: formatMilestoneTokens(copy.title, tokens),
            caption: formatMilestoneTokens(copy.caption, tokens),
        };
    });
}

export function resolveStrategyReplayBanner(
    type: PlaybookSchematicType,
    scene: SchematicScene,
    currentBar: number,
    mirrored: boolean
): ReplayMilestone {
    const milestones = getStrategyReplayMilestones(type, scene, mirrored);
    if (currentBar >= findTpHitBarIdx(scene)) return milestones[4];
    for (let k = 3; k >= 1; k--) {
        const threshold = milestones[k].activeFromBar ?? milestones[k].barIdx;
        if (currentBar >= threshold) return milestones[k];
    }
    return milestones[0];
}

export function clipPolylinePoints(
    points: ReadonlyArray<readonly [number, number]>,
    clampedBar: number
): Array<readonly [number, number]> {
    if (points.length < 2) return [];
    const minBar = points[0][0] > 0 ? points[1][0] : 1;
    if (clampedBar < minBar) return [];

    const out: Array<readonly [number, number]> = [];
    for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        if (pt[0] <= clampedBar) {
            out.push(pt);
        } else {
            const prev = out[out.length - 1];
            if (prev && prev[0] < clampedBar) {
                const t = (clampedBar - prev[0]) / (pt[0] - prev[0]);
                out.push([clampedBar, prev[1] + t * (pt[1] - prev[1])] as const);
            }
            break;
        }
    }
    return out;
}

export interface ReplayCanvasState {
    visibleTimeBand: ChartTimeBand | null;
    visibleZones: ChartZone[];
    visibleFibRuler: ChartFibRuler | null;
    visibleLevels: ChartLevel[];
    visiblePolylines: ChartPolyline[];
    visibleLabels: PlacedChartLabel[];
}

export function getReplayCanvasState(
    type: PlaybookSchematicType,
    scene: SchematicScene,
    clampedBar: number,
    layoutLabels: PlacedChartLabel[]
): ReplayCanvasState {
    const cfg = SCENE_REPLAY_CONFIGS[type] ?? SCENE_REPLAY_CONFIGS["choch-retest"];

    const visibleTimeBand =
        scene.timeBand && clampedBar >= Math.max(1, scene.timeBand.startIdx)
            ? { ...scene.timeBand, endIdx: Math.min(clampedBar, scene.timeBand.endIdx) }
            : null;

    const visibleZones = (scene.zones ?? [])
        .filter((z) => clampedBar >= zoneRevealBar(z))
        .map((z) => ({ ...z, endIdx: Math.min(clampedBar, z.endIdx) }));

    const visibleFibRuler =
        scene.fibRuler && clampedBar >= scene.fibRuler.startIdx + 1
            ? { ...scene.fibRuler, endIdx: Math.min(clampedBar, scene.fibRuler.endIdx) }
            : null;

    const visibleLevels = (scene.levels ?? []).flatMap((lv, idx) => {
        const threshold = cfg.levelLineRevealBars?.[idx] ?? (lv.startIdx === 0 ? 2 : Math.ceil(lv.startIdx) + 1);
        return clampedBar >= threshold ? [{ ...lv, endIdx: Math.min(clampedBar, lv.endIdx) }] : [];
    });

    const visiblePolylines = (scene.polylines ?? [])
        .map((pl) => ({ ...pl, points: clipPolylinePoints(pl.points, clampedBar) }))
        .filter((pl) => pl.points.length >= 2);

    const visibleLabels = layoutLabels.filter((lbl) => {
        if (lbl.key === "timeBand") return Boolean(scene.timeBand && clampedBar >= Math.max(2, scene.timeBand.startIdx + 1));
        if (lbl.key.startsWith("fib-")) return Boolean(scene.fibRuler && clampedBar >= scene.fibRuler.startIdx + 1);
        if (lbl.key.startsWith("zone-")) {
            const z = scene.zones?.[Number(lbl.key.slice(5))];
            return Boolean(z && clampedBar >= zoneRevealBar(z));
        }
        if (lbl.key.startsWith("co-")) {
            const co = scene.callouts?.[Number(lbl.key.slice(3))];
            return Boolean(co && clampedBar >= co.idx);
        }
        if (lbl.key.startsWith("lv-")) {
            const idx = Number(lbl.key.slice(3));
            const lv = scene.levels?.[idx];
            if (!lv) return false;
            const threshold = cfg.levelBadgeRevealBars?.[idx] ?? (lv.startIdx === 0 ? 2 : Math.ceil(lv.startIdx) + 1);
            return clampedBar >= threshold;
        }
        return false;
    });

    return { visibleTimeBand, visibleZones, visibleFibRuler, visibleLevels, visiblePolylines, visibleLabels };
}
