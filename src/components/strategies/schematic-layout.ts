import type { SchematicScene, SchematicTone } from "./schematic-scenes";
import {
    AXIS_X,
    PLOT_LEFT,
    PLOT_RIGHT,
    TV_BEAR,
    TV_BULL,
    VIEW_H,
    idxToX,
    priceToY,
} from "./SchematicAxisAndTags";
import { formatAxisPrice } from "./schematic-candle-builder";

export interface PlacedChartLabel {
    key: string;
    text: string;
    cx: number;
    cy: number;
    width: number;
    height: number;
    tone: SchematicTone;
    fontSize: number;
}

export interface ResolvedAxisTag {
    text: string;
    y: number;
    bg: string;
}

export interface ResolvedAxisTick {
    norm: number;
    y: number;
    label: string;
}

export interface CandleBox {
    i: number;
    x1: number;
    x2: number;
    y1: number;
    y2: number;
}

interface LineSegment {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
}

interface Box2D {
    x1: number;
    x2: number;
    y1: number;
    y2: number;
}

export interface SchematicLayoutResult {
    labels: PlacedChartLabel[];
    axisTags: ResolvedAxisTag[];
    axisTicks: ResolvedAxisTick[];
    candleBoxes: CandleBox[];
}

const LABEL_HEIGHT = 12.5;
const CANDLE_PAD = 1.5;
const LABEL_PAD_X = 3;
const LABEL_PAD_Y = 2;
const MIN_TAG_GAP = 17;
const MIN_TICK_TAG_GAP = 14;

export function estimateLabelWidth(text: string, fontSize: number): number {
    let emSum = 0;
    for (const ch of text) {
        if ("MW@#%&".includes(ch)) emSum += 0.84;
        else if ("iltIj1.,:;!|()[]/·- ".includes(ch)) emSum += 0.38;
        else if (ch >= "A" && ch <= "Z") emSum += 0.68;
        else emSum += 0.56;
    }
    return Math.ceil(emSum * fontSize + 8);
}

function makeBox(cx: number, cy: number, width: number, height: number): Box2D {
    return {
        x1: cx - width / 2,
        x2: cx + width / 2,
        y1: cy - height / 2,
        y2: cy + height / 2,
    };
}

function boxesOverlap(a: Box2D, b: Box2D, padX = 0, padY = 0): boolean {
    return !(
        a.x2 + padX <= b.x1 ||
        a.x1 - padX >= b.x2 ||
        a.y2 + padY <= b.y1 ||
        a.y1 - padY >= b.y2
    );
}

function boxIntersectsSegment(box: Box2D, seg: LineSegment): boolean {
    const segMinX = Math.min(seg.x1, seg.x2);
    const segMaxX = Math.max(seg.x1, seg.x2);
    const segMinY = Math.min(seg.y1, seg.y2);
    const segMaxY = Math.max(seg.y1, seg.y2);
    if (box.x2 < segMinX || box.x1 > segMaxX || box.y2 < segMinY || box.y1 > segMaxY) {
        return false;
    }
    if (Math.abs(seg.y1 - seg.y2) < 0.5) return true;
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = seg.x1 + (seg.x2 - seg.x1) * t;
        const py = seg.y1 + (seg.y2 - seg.y1) * t;
        if (px >= box.x1 && px <= box.x2 && py >= box.y1 && py <= box.y2) {
            return true;
        }
    }
    return false;
}

function clampCandidate(
    cx: number,
    cy: number,
    width: number,
    height: number
): { cx: number; cy: number } {
    const minCx = PLOT_LEFT + 2 + width / 2;
    const maxCx = AXIS_X - 4 - width / 2;
    const safeCx = minCx > maxCx ? (PLOT_LEFT + AXIS_X) / 2 : Math.max(minCx, Math.min(maxCx, cx));
    const safeCy = Math.max(3 + height / 2, Math.min(VIEW_H - 3 - height / 2, cy));
    return { cx: safeCx, cy: safeCy };
}

function scoreAndPlace(
    key: string,
    text: string,
    tone: SchematicTone,
    fontSize: number,
    prefX: number,
    prefY: number,
    candidates: Array<{ cx: number; cy: number }>,
    candleBoxes: CandleBox[],
    placedLabels: PlacedChartLabel[],
    lineSegments: LineSegment[],
    triggerPoint: { x: number; y: number }
): PlacedChartLabel {
    const width = estimateLabelWidth(text, fontSize);
    const height = LABEL_HEIGHT;
    const placedBoxes = placedLabels.map((p) => makeBox(p.cx, p.cy, p.width, p.height));

    let bestScore = Number.POSITIVE_INFINITY;
    let bestPos = clampCandidate(prefX, prefY, width, height);

    for (const raw of candidates) {
        const pos = clampCandidate(raw.cx, raw.cy, width, height);
        const box = makeBox(pos.cx, pos.cy, width, height);

        let candleHits = 0;
        for (const c of candleBoxes) {
            if (boxesOverlap(box, c, CANDLE_PAD, CANDLE_PAD)) candleHits++;
        }

        let labelHits = 0;
        for (const pb of placedBoxes) {
            if (boxesOverlap(box, pb, LABEL_PAD_X, LABEL_PAD_Y)) labelHits++;
        }

        let lineHits = 0;
        for (const seg of lineSegments) {
            if (boxIntersectsSegment(box, seg)) lineHits++;
        }
        const trigBox: Box2D = {
            x1: triggerPoint.x - 5,
            x2: triggerPoint.x + 5,
            y1: triggerPoint.y - 5,
            y2: triggerPoint.y + 5,
        };
        if (boxesOverlap(box, trigBox, 1, 1)) candleHits++;

        const dist = Math.hypot(pos.cx - prefX, (pos.cy - prefY) * 1.35);
        const score =
            candleHits * 100_000 +
            labelHits * 120_000 +
            lineHits * 450 +
            dist;

        if (score < bestScore) {
            bestScore = score;
            bestPos = pos;
        }
    }

    const placed: PlacedChartLabel = {
        key,
        text,
        cx: bestPos.cx,
        cy: bestPos.cy,
        width,
        height,
        tone,
        fontSize,
    };
    placedLabels.push(placed);
    return placed;
}

function buildXSamples(xStart: number, xEnd: number, step = 14): number[] {
    const left = Math.min(xStart, xEnd);
    const right = Math.max(xStart, xEnd);
    const out: number[] = [(left + right) / 2];
    for (let x = left; x <= right; x += step) {
        out.push(x);
    }
    out.push(right);
    return out;
}

function resolveRightAxis(
    scene: SchematicScene,
    accentColor: string
): { axisTags: ResolvedAxisTag[]; axisTicks: ResolvedAxisTick[] } {
    const pos = scene.position;
    const rawTags = [
        { y: priceToY(pos.slPrice), bg: TV_BEAR, text: "SL" },
        { y: priceToY(pos.entryPrice), bg: accentColor, text: "ENTRY" },
        { y: priceToY(pos.tpPrice), bg: TV_BULL, text: `TP ${pos.rrLabel}` },
    ].map((t) => ({
        ...t,
        y: Math.max(9, Math.min(VIEW_H - 9, t.y)),
    }));

    rawTags.sort((a, b) => a.y - b.y);
    for (let i = 1; i < rawTags.length; i++) {
        if (rawTags[i].y - rawTags[i - 1].y < MIN_TAG_GAP) {
            rawTags[i].y = rawTags[i - 1].y + MIN_TAG_GAP;
        }
    }
    const maxY = VIEW_H - 9;
    if (rawTags[rawTags.length - 1].y > maxY) {
        rawTags[rawTags.length - 1].y = maxY;
        for (let i = rawTags.length - 2; i >= 0; i--) {
            if (rawTags[i + 1].y - rawTags[i].y < MIN_TAG_GAP) {
                rawTags[i].y = rawTags[i + 1].y - MIN_TAG_GAP;
            }
        }
    }

    const axisTags: ResolvedAxisTag[] = rawTags.map(({ text, y, bg }) => ({
        text,
        y: Math.max(9, y),
        bg,
    }));

    const axisTicks: ResolvedAxisTick[] = [90, 70, 50, 30, 10]
        .map((norm) => ({
            norm,
            y: priceToY(norm),
            label: formatAxisPrice(scene.symbol, norm, scene.priceBase, scene.priceSpan),
        }))
        .filter((tick) =>
            axisTags.every((tag) => Math.abs(tick.y - tag.y) >= MIN_TICK_TAG_GAP)
        );

    return { axisTags, axisTicks };
}

export function computeSchematicLayout(
    scene: SchematicScene,
    accentColor: string
): SchematicLayoutResult {
    const count = scene.candles.length;
    const step = (PLOT_RIGHT - PLOT_LEFT) / Math.max(1, count);
    const bodyWidth = Math.max(4.5, step * 0.72);

    const candleBoxes: CandleBox[] = scene.candles.map((c, i) => {
        const cx = idxToX(i, count);
        return {
            i,
            x1: cx - bodyWidth / 2,
            x2: cx + bodyWidth / 2,
            y1: priceToY(Math.max(c.h, c.o, c.c)),
            y2: priceToY(Math.min(c.l, c.o, c.c)),
        };
    });

    const pos = scene.position;
    const posX1 = idxToX(pos.startIdx, count) - bodyWidth / 2;
    const posX2 = Math.min(AXIS_X - 2, idxToX(pos.endIdx, count) + bodyWidth / 2);
    const entryY = priceToY(pos.entryPrice);
    const slY = priceToY(pos.slPrice);
    const tpY = priceToY(pos.tpPrice);
    const triggerPoint = { x: idxToX(pos.triggerIdx, count), y: entryY };

    const lineSegments: LineSegment[] = [
        { x1: posX1, y1: entryY, x2: AXIS_X, y2: entryY },
        { x1: posX1, y1: slY, x2: posX2, y2: slY },
        { x1: posX1, y1: tpY, x2: posX2, y2: tpY },
    ];
    for (const lv of scene.levels ?? []) {
        const ly = priceToY(lv.price);
        lineSegments.push({
            x1: idxToX(lv.startIdx, count),
            y1: ly,
            x2: idxToX(lv.endIdx, count),
            y2: ly,
        });
    }
    for (const pl of scene.polylines ?? []) {
        for (let i = 1; i < pl.points.length; i++) {
            lineSegments.push({
                x1: idxToX(pl.points[i - 1][0], count),
                y1: priceToY(pl.points[i - 1][1]),
                x2: idxToX(pl.points[i][0], count),
                y2: priceToY(pl.points[i][1]),
            });
        }
    }

    const placedLabels: PlacedChartLabel[] = [];
    const plotXs = buildXSamples(PLOT_LEFT + 18, AXIS_X - 18, 18);

    // 1. Time band header
    if (scene.timeBand) {
        const bx1 = idxToX(scene.timeBand.startIdx, count);
        const bx2 = idxToX(scene.timeBand.endIdx, count);
        const midX = (bx1 + bx2) / 2;
        const candidates = [
            ...buildXSamples(bx1, bx2, 12).map((cx) => ({ cx, cy: 10 })),
            ...buildXSamples(bx1, bx2, 12).map((cx) => ({ cx, cy: 20 })),
            ...plotXs.map((cx) => ({ cx, cy: 10 })),
            ...plotXs.map((cx) => ({ cx, cy: VIEW_H - 10 })),
        ];
        scoreAndPlace(
            "timeBand",
            scene.timeBand.label,
            "gold",
            8,
            midX,
            10,
            candidates,
            candleBoxes,
            placedLabels,
            lineSegments,
            triggerPoint
        );
    }

    // 2. Fib ruler labels
    if (scene.fibRuler) {
        const fx1 = idxToX(scene.fibRuler.startIdx, count);
        const fx2 = idxToX(scene.fibRuler.endIdx, count);
        for (const lv of scene.fibRuler.levels) {
            const fy = priceToY(lv.price);
            const w = estimateLabelWidth(lv.label, 7.8);
            const candidates: Array<{ cx: number; cy: number }> = [];
            for (const dy of [0, -7, 7, -14, 14]) {
                candidates.push({ cx: fx1 - 5 - w / 2, cy: fy + dy });
                candidates.push({ cx: fx2 + 5 + w / 2, cy: fy + dy });
                candidates.push({ cx: fx1 + 6 + w / 2, cy: fy + dy });
                candidates.push({ cx: fx2 - 6 - w / 2, cy: fy + dy });
            }
            for (const cx of plotXs) {
                candidates.push({ cx, cy: fy });
            }
            scoreAndPlace(
                `fib-${lv.label}`,
                lv.label,
                "slate",
                7.8,
                fx1 - 5 - w / 2,
                fy,
                candidates,
                candleBoxes,
                placedLabels,
                lineSegments,
                triggerPoint
            );
        }
    }

    // 3. Zone labels
    (scene.zones ?? []).forEach((z, idx) => {
        if (!z.label) return;
        const zx1 = idxToX(z.startIdx, count) - bodyWidth / 2;
        const zx2 = idxToX(z.endIdx, count) + bodyWidth / 2;
        const zyTop = priceToY(z.topPrice);
        const zyBot = priceToY(z.bottomPrice);
        const zyMid = (zyTop + zyBot) / 2;
        const zxMid = (zx1 + zx2) / 2;
        const zoneXs = buildXSamples(zx1, zx2, 12);

        const candidates: Array<{ cx: number; cy: number }> = [];
        if (zyBot - zyTop >= 13) {
            for (const cx of zoneXs) candidates.push({ cx, cy: zyMid });
        }
        for (const dy of [zyTop - 8, zyBot + 8, zyTop - 16, zyBot + 16]) {
            for (const cx of zoneXs) candidates.push({ cx, cy: dy });
        }
        for (const dy of [zyMid, zyTop - 8, zyBot + 8, zyTop - 16, zyBot + 16, zyTop - 24, zyBot + 24]) {
            for (const cx of plotXs) candidates.push({ cx, cy: dy });
        }

        scoreAndPlace(
            `zone-${idx}`,
            z.label,
            z.tone,
            7.8,
            zxMid,
            zyBot - zyTop >= 13 ? zyMid : zyTop - 8,
            candidates,
            candleBoxes,
            placedLabels,
            lineSegments,
            triggerPoint
        );
    });

    // 4. Horizontal level badges
    (scene.levels ?? []).forEach((lv, idx) => {
        if (!lv.badge || lv.badgeIdx === undefined) return;
        const lineY = priceToY(lv.price);
        const prefX = idxToX(lv.badgeIdx, count);
        const lvX1 = idxToX(lv.startIdx, count);
        const lvX2 = idxToX(lv.endIdx, count);
        const prefSide = lv.badgePos === "below" ? 1 : -1;
        const yOffsets = [
            prefSide * 9,
            prefSide * 16,
            -prefSide * 9,
            prefSide * 24,
            -prefSide * 16,
            prefSide * 34,
            -prefSide * 24,
        ];
        const lvXs = buildXSamples(lvX1, lvX2, 12);
        const candidates: Array<{ cx: number; cy: number }> = [];
        for (const dy of yOffsets) {
            candidates.push({ cx: prefX, cy: lineY + dy });
            for (const cx of lvXs) candidates.push({ cx, cy: lineY + dy });
            for (const cx of plotXs) candidates.push({ cx, cy: lineY + dy });
        }

        scoreAndPlace(
            `lv-${idx}`,
            lv.badge,
            lv.tone,
            8.4,
            prefX,
            lineY + prefSide * 9,
            candidates,
            candleBoxes,
            placedLabels,
            lineSegments,
            triggerPoint
        );
    });

    // 5. Swing / structure callouts
    (scene.callouts ?? []).forEach((co, idx) => {
        const anchorX = idxToX(co.idx, count);
        const anchorY = priceToY(co.price);
        const prefSide = co.pos === "below" ? 1 : -1;
        const dyList = [
            prefSide * 9,
            prefSide * 16,
            prefSide * 23,
            -prefSide * 9,
            prefSide * 31,
            -prefSide * 16,
        ];
        const dxList = [0, -10, 10, -22, 22, -36, 36, -52, 52, -72, 72];
        const candidates: Array<{ cx: number; cy: number }> = [];
        for (const dy of dyList) {
            for (const dx of dxList) {
                candidates.push({ cx: anchorX + dx, cy: anchorY + dy });
            }
        }
        for (const dy of [prefSide * 10, -prefSide * 10]) {
            for (const cx of plotXs) candidates.push({ cx, cy: anchorY + dy });
        }

        scoreAndPlace(
            `co-${idx}`,
            co.label,
            co.tone,
            8.4,
            anchorX,
            anchorY + prefSide * 9,
            candidates,
            candleBoxes,
            placedLabels,
            lineSegments,
            triggerPoint
        );
    });

    const { axisTags, axisTicks } = resolveRightAxis(scene, accentColor);
    return { labels: placedLabels, axisTags, axisTicks, candleBoxes };
}
