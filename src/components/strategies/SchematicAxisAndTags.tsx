"use client";

import type {
    PlacedChartLabel,
    ResolvedAxisTag,
    ResolvedAxisTick,
} from "./schematic-layout";
import type { SchematicTone } from "./schematic-scenes";

export const VIEW_W = 560;
export const VIEW_H = 246;
export const PLOT_LEFT = 10;
export const PLOT_RIGHT = 496;
export const PLOT_TOP = 18;
export const PLOT_BOTTOM = 230;
export const AXIS_X = 502;

export const TV_BULL = "#089981";
export const TV_BEAR = "#F23645";

export const TONE_PALETTE: Record<
    SchematicTone,
    { stroke: string; fill: string }
> = {
    gold: { stroke: "#D97706", fill: "rgba(245,158,11,0.14)" },
    emerald: { stroke: TV_BULL, fill: "rgba(8,153,129,0.13)" },
    red: { stroke: TV_BEAR, fill: "rgba(242,54,69,0.13)" },
    cyan: { stroke: "#0891B2", fill: "rgba(6,182,212,0.13)" },
    blue: { stroke: "#2962FF", fill: "rgba(41,98,255,0.12)" },
    slate: { stroke: "#787B86", fill: "rgba(120,123,134,0.11)" },
};

export function idxToX(idx: number, count: number): number {
    const step = (PLOT_RIGHT - PLOT_LEFT) / Math.max(1, count);
    return PLOT_LEFT + (idx + 0.5) * step;
}

export function priceToY(price: number): number {
    const clamped = Math.max(0, Math.min(100, price));
    return PLOT_BOTTOM - (clamped / 100) * (PLOT_BOTTOM - PLOT_TOP);
}

/**
 * Crisp TradingView foreground label with canvas backdrop chip so text remains
 * readable over gridlines/zones without using monospace fonts.
 */
export function SvgChartLabel({ label }: { label: PlacedChartLabel }) {
    const color = TONE_PALETTE[label.tone].stroke;
    return (
        <g>
            <rect
                x={label.cx - label.width / 2}
                y={label.cy - label.height / 2}
                width={label.width}
                height={label.height}
                rx={2.5}
                fill="var(--tv-canvas)"
                fillOpacity={0.86}
            />
            <text
                x={label.cx}
                y={label.cy + 3}
                textAnchor="middle"
                fontSize={label.fontSize}
                fontWeight="800"
                fill={color}
                className="tabular-nums"
            >
                {label.text}
            </text>
        </g>
    );
}

export function PriceAxisGutter({
    axisTicks,
    axisTags,
}: {
    axisTicks: ResolvedAxisTick[];
    axisTags: ResolvedAxisTag[];
}) {
    return (
        <g>
            <rect x={AXIS_X} y={0} width={VIEW_W - AXIS_X} height={VIEW_H} fill="var(--tv-canvas)" />
            <line x1={AXIS_X} y1={0} x2={AXIS_X} y2={VIEW_H} stroke="var(--tv-axis)" strokeWidth={1} />
            {axisTicks.map((tick) => (
                <g key={tick.norm}>
                    <line x1={AXIS_X} y1={tick.y} x2={AXIS_X + 3.5} y2={tick.y} stroke="var(--tv-axis)" strokeWidth={1} />
                    <text
                        x={AXIS_X + 5}
                        y={tick.y + 3}
                        fontSize="8"
                        fontWeight="600"
                        fill="#787B86"
                        className="tabular-nums"
                    >
                        {tick.label}
                    </text>
                </g>
            ))}
            {axisTags.map((tag) => (
                <g key={tag.text}>
                    <rect x={AXIS_X + 1} y={tag.y - 7.5} width={55} height={15} rx={2} fill={tag.bg} />
                    <text
                        x={AXIS_X + 28.5}
                        y={tag.y + 3}
                        textAnchor="middle"
                        fontSize="8.2"
                        fontWeight="800"
                        fill="#FFFFFF"
                        className="tabular-nums"
                    >
                        {tag.text}
                    </text>
                </g>
            ))}
        </g>
    );
}
