"use client";

import { useMemo } from "react";
import { CheckCircle2 } from "lucide-react";
import {
    AXIS_X, PLOT_LEFT, PLOT_RIGHT, PriceAxisGutter, SvgChartLabel,
    TONE_PALETTE, TV_BEAR, TV_BULL, VIEW_H, VIEW_W, idxToX, priceToY,
} from "./SchematicAxisAndTags";
import { computeSchematicLayout } from "./schematic-layout";
import { formatAxisPrice } from "./schematic-candle-builder";
import type { SchematicScene } from "./schematic-scenes";
import type { PlaybookSchematicType } from "@/lib/strategies/playbook-presets";
import { computeReplayLivePips, getReplayCanvasState } from "@/lib/strategies/strategy-replay";
import { cn } from "@/lib/utils";

interface SchematicReplayCanvasProps {
    type: PlaybookSchematicType;
    scene: SchematicScene;
    currentBar: number;
    accentColor: string;
}

const H_GRID = [10, 30, 50, 70, 90];
const V_GRID = [66, 138, 210, 282, 354, 426];

export function SchematicReplayCanvas({ type, scene, currentBar, accentColor }: SchematicReplayCanvasProps) {
    const count = scene.candles.length;
    const clampedBar = Math.max(0, Math.min(currentBar, count - 1));
    const layout = useMemo(() => computeSchematicLayout(scene, accentColor), [scene, accentColor]);
    const livePips = useMemo(() => computeReplayLivePips(scene, clampedBar), [scene, clampedBar]);
    const canvas = useMemo(
        () => getReplayCanvasState(type, scene, clampedBar, layout.labels),
        [type, scene, clampedBar, layout.labels]
    );

    const stepX = (PLOT_RIGHT - PLOT_LEFT) / Math.max(1, count);
    const bodyW = Math.max(4.5, stepX * 0.72);
    const pos = scene.position;
    const isTriggered = clampedBar >= pos.triggerIdx;
    const activeCandle = scene.candles[clampedBar];
    const liveBull = activeCandle.c >= activeCandle.o;
    const liveY = Math.max(9, Math.min(VIEW_H - 9, priceToY(activeCandle.c)));
    const livePriceText = formatAxisPrice(scene.symbol, activeCandle.c, scene.priceBase, scene.priceSpan);
    const liveAxisTags = isTriggered ? layout.axisTags : [{ text: livePriceText, y: liveY, bg: liveBull ? TV_BULL : TV_BEAR }];

    const posX1 = idxToX(pos.startIdx, count) - bodyW / 2;
    const posX2 = Math.min(AXIS_X - 2, Math.max(posX1 + 8, idxToX(Math.min(clampedBar, pos.endIdx), count) + bodyW / 2));
    const triggerX = idxToX(pos.triggerIdx, count);
    const visibleCandles = scene.candles.slice(0, clampedBar + 1);

    return (
        <div className="relative w-full aspect-[560/246] bg-[var(--tv-canvas)]">
            {livePips.triggered && (
                <div className={cn(
                    "absolute top-2.5 left-3 z-10 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold tracking-tight tabular-nums shadow-sm",
                    livePips.tpHit ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : livePips.pips >= 0 ? "border-emerald-500/30 bg-white/90 dark:bg-[#1E222D]/90 text-emerald-600 dark:text-emerald-400"
                            : "border-rose-500/30 bg-white/90 dark:bg-[#1E222D]/90 text-rose-600 dark:text-rose-400"
                )}>
                    {livePips.tpHit && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                    <span>{livePips.tpHit ? `+${livePips.targetPips} PIPS · TP HIT` : `${livePips.pips >= 0 ? "+" : ""}${livePips.pips} PIPS`}</span>
                </div>
            )}

            <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="w-full h-full block" role="img" aria-label={`${scene.symbol} ${scene.timeframe} animated chart replay`}>
                <rect x={0} y={0} width={AXIS_X} height={VIEW_H} fill="var(--tv-canvas)" />
                {H_GRID.map((pct) => (
                    <line key={`h-${pct}`} x1={PLOT_LEFT} x2={AXIS_X} y1={priceToY(pct)} y2={priceToY(pct)} stroke="var(--tv-grid)" strokeWidth={1} shapeRendering="crispEdges" />
                ))}
                {V_GRID.map((vx) => (
                    <line key={`v-${vx}`} x1={vx} x2={vx} y1={0} y2={VIEW_H} stroke="var(--tv-grid)" strokeWidth={1} shapeRendering="crispEdges" />
                ))}

                {canvas.visibleTimeBand && (() => {
                    const bx1 = idxToX(canvas.visibleTimeBand.startIdx, count);
                    const bx2 = idxToX(canvas.visibleTimeBand.endIdx, count);
                    return (
                        <g>
                            <rect x={bx1} y={0} width={Math.max(4, bx2 - bx1)} height={VIEW_H} fill="var(--tv-band)" />
                            <line x1={bx1} y1={0} x2={bx1} y2={VIEW_H} stroke="#D97706" strokeOpacity={0.28} strokeDasharray="3 3" />
                            <line x1={bx2} y1={0} x2={bx2} y2={VIEW_H} stroke="#D97706" strokeOpacity={0.28} strokeDasharray="3 3" />
                        </g>
                    );
                })()}

                {canvas.visibleZones.map((z, idx) => {
                    const x1 = idxToX(z.startIdx, count) - bodyW / 2;
                    const x2 = idxToX(z.endIdx, count) + bodyW / 2;
                    const yTop = priceToY(z.topPrice);
                    const pal = TONE_PALETTE[z.tone];
                    return <rect key={`zn-${idx}`} x={x1} y={yTop} width={Math.max(8, x2 - x1)} height={Math.max(6, priceToY(z.bottomPrice) - yTop)} fill={pal.fill} stroke={pal.stroke} strokeOpacity={0.45} strokeWidth={0.9} strokeDasharray={z.dashed ? "4 3" : undefined} />;
                })}

                {canvas.visibleFibRuler?.levels.map((lv) => (
                    <line key={lv.label} x1={idxToX(canvas.visibleFibRuler!.startIdx, count)} y1={priceToY(lv.price)} x2={Math.max(idxToX(canvas.visibleFibRuler!.startIdx, count) + 6, idxToX(canvas.visibleFibRuler!.endIdx, count))} y2={priceToY(lv.price)} stroke="#787B86" strokeOpacity={0.55} strokeWidth={0.9} strokeDasharray="2 2" />
                ))}

                {isTriggered && (
                    <g>
                        <rect x={posX1} y={Math.min(priceToY(pos.entryPrice), priceToY(pos.tpPrice))} width={posX2 - posX1} height={Math.abs(priceToY(pos.tpPrice) - priceToY(pos.entryPrice))} fill="rgba(8, 153, 129, 0.14)" shapeRendering="crispEdges" />
                        <rect x={posX1} y={Math.min(priceToY(pos.entryPrice), priceToY(pos.slPrice))} width={posX2 - posX1} height={Math.abs(priceToY(pos.slPrice) - priceToY(pos.entryPrice))} fill="rgba(242, 54, 69, 0.14)" shapeRendering="crispEdges" />
                        <line x1={posX1} x2={posX2} y1={priceToY(pos.tpPrice)} y2={priceToY(pos.tpPrice)} stroke={TV_BULL} strokeWidth={1} strokeDasharray="3 3" />
                        <line x1={posX1} x2={posX2} y1={priceToY(pos.entryPrice)} y2={priceToY(pos.entryPrice)} stroke={accentColor} strokeWidth={1} />
                        <line x1={posX1} x2={posX2} y1={priceToY(pos.slPrice)} y2={priceToY(pos.slPrice)} stroke={TV_BEAR} strokeWidth={1} strokeDasharray="3 3" />
                    </g>
                )}

                {canvas.visibleLevels.map((lv, idx) => {
                    const x1 = idxToX(lv.startIdx, count);
                    return <line key={`lv-${idx}`} x1={x1} x2={Math.max(x1 + 6, idxToX(lv.endIdx, count))} y1={priceToY(lv.price)} y2={priceToY(lv.price)} stroke={TONE_PALETTE[lv.tone].stroke} strokeWidth={1.15} strokeDasharray={lv.dashed ? "4 3" : undefined} />;
                })}

                {canvas.visiblePolylines.map((pl, idx) => (
                    <polyline key={`pl-${idx}`} points={pl.points.map(([bx, bp]) => `${idxToX(bx, count)},${priceToY(bp)}`).join(" ")} fill="none" stroke={TONE_PALETTE[pl.tone].stroke} strokeWidth={1.35} strokeOpacity={0.85} strokeDasharray={pl.dashed ? "3 3" : undefined} strokeLinejoin="round" />
                ))}

                <line x1={PLOT_LEFT} x2={AXIS_X} y1={priceToY(activeCandle.c)} y2={priceToY(activeCandle.c)} stroke={liveBull ? TV_BULL : TV_BEAR} strokeWidth={0.9} strokeDasharray="2 3" opacity={0.5} />

                <g data-candle-layer="true" opacity={scene.showLineOverlay ? 0.25 : 1}>
                    {visibleCandles.map((bar, i) => {
                        const color = bar.c >= bar.o ? TV_BULL : TV_BEAR;
                        const x = idxToX(i, count);
                        const yOpen = priceToY(bar.o);
                        const yClose = priceToY(bar.c);
                        return (
                            <g key={i}>
                                <line x1={x} x2={x} y1={priceToY(Math.max(bar.h, bar.o, bar.c))} y2={priceToY(Math.min(bar.l, bar.o, bar.c))} stroke={color} strokeWidth={0.95} strokeLinecap="butt" shapeRendering="crispEdges" />
                                <rect x={x - bodyW / 2} y={Math.min(yOpen, yClose)} width={bodyW} height={Math.max(1.15, Math.abs(yClose - yOpen))} fill={color} shapeRendering="crispEdges" />
                            </g>
                        );
                    })}
                </g>

                {scene.showLineOverlay && visibleCandles.length >= 2 && (
                    <polyline points={visibleCandles.map((c, i) => `${idxToX(i, count)},${priceToY(c.c)}`).join(" ")} fill="none" stroke="#2962FF" strokeWidth={1.8} strokeLinejoin="round" />
                )}

                {isTriggered && <circle cx={triggerX} cy={priceToY(pos.entryPrice)} r={2.5} fill={accentColor} stroke="var(--tv-canvas)" strokeWidth={1.1} />}
                {canvas.visibleLabels.map((lbl) => <SvgChartLabel key={lbl.key} label={lbl} />)}
                <PriceAxisGutter axisTicks={layout.axisTicks} axisTags={liveAxisTags} />
            </svg>
        </div>
    );
}
