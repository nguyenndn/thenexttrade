"use client";

import { useEffect, useRef, useMemo, useState } from "react";
import {
    createChart,
    ColorType,
    CandlestickSeries,
    LineStyle,
} from "lightweight-charts";
import type {
    Time,
    ISeriesPrimitive,
    SeriesAttachedParameter,
    IPrimitivePaneView,
    IPrimitivePaneRenderer,
    PrimitivePaneViewZOrder,
    IChartApi,
    ISeriesApi,
} from "lightweight-charts";
import { cn } from "@/lib/utils";
import {
    generateRealisticCandles,
    getCleanPriceText,
    computeOverlayPillLayout,
    type OverlayPillLayout,
} from "./share-chart-candles";

type RenderTarget = Parameters<IPrimitivePaneRenderer["draw"]>[0];

interface PositionBoxParams {
    entryTime: Time;
    exitTime: Time;
    entryPrice: number;
    exitPrice: number;
    isWin: boolean;
}

// ─── TradingView-Style Position Box + Entry/Exit Nodes ─────────────────
class PositionBoxPrimitive implements ISeriesPrimitive<Time> {
    private _params: PositionBoxParams;
    private _series: ISeriesApi<"Candlestick", Time> | null = null;
    private _chart: IChartApi | null = null;

    constructor(params: PositionBoxParams) {
        this._params = params;
    }

    attached(param: SeriesAttachedParameter<Time>) {
        this._series = param.series as ISeriesApi<"Candlestick", Time>;
        this._chart = param.chart;
    }

    detached() {
        this._series = null;
        this._chart = null;
    }

    updateAllViews() {}

    paneViews(): IPrimitivePaneView[] {
        return [new PositionBoxPaneView(this)];
    }

    get series() {
        return this._series;
    }
    get chart() {
        return this._chart;
    }
    get params() {
        return this._params;
    }
}

class PositionBoxPaneView implements IPrimitivePaneView {
    private _source: PositionBoxPrimitive;

    constructor(source: PositionBoxPrimitive) {
        this._source = source;
    }

    zOrder(): PrimitivePaneViewZOrder {
        return "top";
    }

    renderer(): IPrimitivePaneRenderer | null {
        return new PositionBoxRenderer(this._source);
    }
}

class PositionBoxRenderer implements IPrimitivePaneRenderer {
    private _source: PositionBoxPrimitive;

    constructor(source: PositionBoxPrimitive) {
        this._source = source;
    }

    // Background layer: subtle dashed execution trajectory line behind candlesticks
    drawBackground(target: RenderTarget) {
        target.useBitmapCoordinateSpace((scope) => {
            const ctx = scope.context;
            const series = this._source.series;
            const chart = this._source.chart;
            if (!series || !chart) return;

            const {
                entryTime,
                exitTime,
                entryPrice,
                exitPrice,
                isWin,
            } = this._source.params;

            const timeScale = chart.timeScale();
            const entryX = timeScale.timeToCoordinate(entryTime);
            const exitX = timeScale.timeToCoordinate(exitTime);
            const entryY = series.priceToCoordinate(entryPrice);
            const exitY = series.priceToCoordinate(exitPrice);

            if (
                entryX === null ||
                exitX === null ||
                entryY === null ||
                exitY === null
            ) {
                return;
            }

            const hRatio = scope.horizontalPixelRatio;
            const vRatio = scope.verticalPixelRatio;

            const eX = entryX * hRatio;
            const xX = exitX * hRatio;
            const eY = entryY * vRatio;
            const xY = exitY * vRatio;

            ctx.save();
            ctx.setLineDash([4 * hRatio, 3 * hRatio]);
            ctx.strokeStyle = isWin
                ? "rgba(16, 185, 129, 0.6)"
                : "rgba(244, 63, 94, 0.6)";
            ctx.lineWidth = 1.5 * hRatio;
            ctx.beginPath();
            ctx.moveTo(eX, eY);
            ctx.lineTo(xX, xY);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
        });
    }

    // Foreground layer: glowing Entry/Exit nodes
    draw(target: RenderTarget) {
        target.useBitmapCoordinateSpace((scope) => {
            const ctx = scope.context;
            const series = this._source.series;
            const chart = this._source.chart;
            if (!series || !chart) return;

            const {
                entryTime,
                exitTime,
                entryPrice,
                exitPrice,
                isWin,
            } = this._source.params;

            const timeScale = chart.timeScale();
            const entryX = timeScale.timeToCoordinate(entryTime);
            const exitX = timeScale.timeToCoordinate(exitTime);
            const entryY = series.priceToCoordinate(entryPrice);
            const exitY = series.priceToCoordinate(exitPrice);

            if (
                entryX === null ||
                exitX === null ||
                entryY === null ||
                exitY === null
            ) {
                return;
            }

            const hRatio = scope.horizontalPixelRatio;
            const vRatio = scope.verticalPixelRatio;

            const eX = entryX * hRatio;
            const xX = exitX * hRatio;
            const eY = entryY * vRatio;
            const xY = exitY * vRatio;

            ctx.save();

            // ── 1. Entry Node (Gold core + soft halo) ──
            ctx.fillStyle = "rgba(245, 158, 11, 0.24)";
            ctx.beginPath();
            ctx.arc(eX, eY, 7.5 * hRatio, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#F59E0B";
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 1.6 * hRatio;
            ctx.beginPath();
            ctx.arc(eX, eY, 3.8 * hRatio, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // ── 2. Exit Node (Emerald/Rose core + soft halo) ──
            const exitAccent = isWin ? "#10B981" : "#F43F5E";
            const exitHalo = isWin
                ? "rgba(16, 185, 129, 0.28)"
                : "rgba(244, 63, 94, 0.28)";

            ctx.fillStyle = exitHalo;
            ctx.beginPath();
            ctx.arc(xX, xY, 8 * hRatio, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = exitAccent;
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 1.6 * hRatio;
            ctx.beginPath();
            ctx.arc(xX, xY, 4.2 * hRatio, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.restore();
        });
    }
}

// ─── Chart Props & Helpers ────────────────────────────────────────────

interface TradingViewMiniChartProps {
    entryPrice: number;
    exitPrice: number;
    entryDate?: string | null;
    exitDate?: string | null;
    stopLoss?: number | null;
    takeProfit?: number | null;
    type: "BUY" | "SELL";
    isWin: boolean;
    tradeId: string;
    className?: string;
}

function formatRiskRewardText(
    entryPrice: number,
    stopLoss?: number | null,
    takeProfit?: number | null
): string | null {
    if (
        typeof stopLoss !== "number" ||
        typeof takeProfit !== "number" ||
        !Number.isFinite(stopLoss) ||
        !Number.isFinite(takeProfit) ||
        stopLoss === 0 ||
        takeProfit === 0
    ) {
        return null;
    }

    const risk = Math.abs(entryPrice - stopLoss);
    if (risk <= 0) return null;

    const rr = Math.abs(takeProfit - entryPrice) / risk;
    if (!Number.isFinite(rr) || rr <= 0 || rr >= 100) {
        return null;
    }

    return `R:R 1:${rr.toFixed(1)}`;
}

// ─── Main Component ───────────────────────────────────────────────────

export function TradingViewMiniChart({
    entryPrice,
    exitPrice,
    entryDate,
    exitDate,
    stopLoss,
    takeProfit,
    type,
    isWin,
    tradeId,
    className,
}: TradingViewMiniChartProps) {
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const [overlayLayout, setOverlayLayout] =
        useState<OverlayPillLayout | null>(null);

    const seriesBundle = useMemo(
        () =>
            generateRealisticCandles({
                entryPrice,
                exitPrice,
                type,
                isWin,
                seed: tradeId,
                entryDate,
                exitDate,
                stopLoss,
                takeProfit,
            }),
        [
            entryPrice,
            exitPrice,
            type,
            isWin,
            tradeId,
            entryDate,
            exitDate,
            stopLoss,
            takeProfit,
        ]
    );

    const entryPriceText = getCleanPriceText(entryPrice);
    const exitPriceText = getCleanPriceText(exitPrice);
    const rrText = useMemo(
        () => formatRiskRewardText(entryPrice, stopLoss, takeProfit),
        [entryPrice, stopLoss, takeProfit]
    );

    useEffect(() => {
        const { candles: chartData, entryIndex, exitIndex, precision } =
            seriesBundle;
        if (!chartContainerRef.current || chartData.length === 0) return;

        const container = chartContainerRef.current;

        const candleLow = Math.min(...chartData.map((c) => c.low));
        const candleHigh = Math.max(...chartData.map((c) => c.high));
        const candleSpan = Math.max(
            candleHigh - candleLow,
            entryPrice * 0.0005,
            Math.pow(10, -precision)
        );

        let visualMin = candleLow;
        let visualMax = candleHigh;
        if (
            stopLoss &&
            Math.abs(stopLoss - entryPrice) <= candleSpan * 2.1
        ) {
            visualMin = Math.min(visualMin, stopLoss);
            visualMax = Math.max(visualMax, stopLoss);
        }
        if (
            takeProfit &&
            Math.abs(takeProfit - entryPrice) <= candleSpan * 2.1
        ) {
            visualMin = Math.min(visualMin, takeProfit);
            visualMax = Math.max(visualMax, takeProfit);
        }

        const chart = createChart(container, {
            width: container.clientWidth,
            height: container.clientHeight,
            layout: {
                background: { type: ColorType.Solid, color: "transparent" },
                textColor: "rgba(148, 163, 184, 0.6)",
                attributionLogo: false,
            },
            grid: {
                vertLines: { color: "rgba(148, 163, 184, 0.05)" },
                horzLines: { color: "rgba(148, 163, 184, 0.05)" },
            },
            rightPriceScale: {
                visible: false,
                scaleMargins: {
                    top: 0.2,
                    bottom: 0.2,
                },
            },
            timeScale: {
                visible: false,
                borderVisible: false,
                rightOffset: 1.5,
                barSpacing: 7,
                minBarSpacing: 3,
            },
            crosshair: {
                horzLine: { visible: false },
                vertLine: { visible: false },
            },
            handleScroll: false,
            handleScale: false,
        });

        chartRef.current = chart;

        const candleSeries = chart.addSeries(CandlestickSeries, {
            upColor: "#10B981",
            downColor: "#F43F5E",
            borderUpColor: "#059669",
            borderDownColor: "#E11D48",
            wickUpColor: "#10B981",
            wickDownColor: "#F43F5E",
            priceLineVisible: false,
            lastValueVisible: false,
            priceFormat: {
                type: "price",
                precision,
                minMove: Math.pow(10, -precision),
            },
            autoscaleInfoProvider: () => ({
                priceRange: {
                    minValue: visualMin,
                    maxValue: visualMax,
                },
            }),
        });

        candleSeries.setData(chartData);

        if (stopLoss) {
            candleSeries.createPriceLine({
                price: stopLoss,
                color: "rgba(244, 63, 94, 0.35)",
                lineWidth: 1,
                lineStyle: LineStyle.Dotted,
                axisLabelVisible: false,
                title: "SL",
            });
        }

        if (takeProfit) {
            candleSeries.createPriceLine({
                price: takeProfit,
                color: "rgba(16, 185, 129, 0.35)",
                lineWidth: 1,
                lineStyle: LineStyle.Dotted,
                axisLabelVisible: false,
                title: "TP",
            });
        }

        const positionPrimitive = new PositionBoxPrimitive({
            entryTime: chartData[entryIndex].time,
            exitTime: chartData[exitIndex].time,
            entryPrice,
            exitPrice,
            isWin,
        });
        candleSeries.attachPrimitive(positionPrimitive);

        const timeScale = chart.timeScale();
        let rafId: number | null = null;
        let isDisposed = false;

        const syncOverlayLayout = () => {
            if (isDisposed) return;

            const containerWidth = container.clientWidth;
            const containerHeight = container.clientHeight;
            if (containerWidth <= 0 || containerHeight <= 0) {
                setOverlayLayout((prev) => (prev === null ? prev : null));
                return;
            }

            const entryX = timeScale.timeToCoordinate(
                chartData[entryIndex].time
            );
            const exitX = timeScale.timeToCoordinate(
                chartData[exitIndex].time
            );
            const entryY = candleSeries.priceToCoordinate(entryPrice);
            const exitY = candleSeries.priceToCoordinate(exitPrice);

            if (
                entryX === null ||
                exitX === null ||
                entryY === null ||
                exitY === null
            ) {
                setOverlayLayout((prev) => (prev === null ? prev : null));
                return;
            }

            const nextLayout = computeOverlayPillLayout({
                containerWidth,
                containerHeight,
                entryX,
                entryY,
                exitX,
                exitY,
                entryText: `ENTRY ${entryPriceText}`,
                exitText: `EXIT ${exitPriceText}`,
                rrText,
            });

            setOverlayLayout((prev) => {
                if (
                    prev &&
                    prev.entry.left === nextLayout.entry.left &&
                    prev.entry.top === nextLayout.entry.top &&
                    prev.entry.width === nextLayout.entry.width &&
                    prev.entry.height === nextLayout.entry.height &&
                    prev.exit.left === nextLayout.exit.left &&
                    prev.exit.top === nextLayout.exit.top &&
                    prev.exit.width === nextLayout.exit.width &&
                    prev.exit.height === nextLayout.exit.height &&
                    prev.rr?.left === nextLayout.rr?.left &&
                    prev.rr?.top === nextLayout.rr?.top &&
                    prev.rr?.width === nextLayout.rr?.width &&
                    prev.rr?.height === nextLayout.rr?.height &&
                    (prev.rr === null) === (nextLayout.rr === null)
                ) {
                    return prev;
                }
                return nextLayout;
            });
        };

        timeScale.fitContent();
        syncOverlayLayout();
        rafId = requestAnimationFrame(() => {
            rafId = null;
            syncOverlayLayout();
        });

        const resizeObserver = new ResizeObserver((entries) => {
            for (const e of entries) {
                const { width, height } = e.contentRect;
                chart.applyOptions({ width, height });
                timeScale.fitContent();
                syncOverlayLayout();
            }
        });
        resizeObserver.observe(container);

        const maybeUnsubscribe = timeScale.subscribeVisibleLogicalRangeChange?.(
            syncOverlayLayout
        ) as unknown;

        return () => {
            isDisposed = true;
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
            }
            if (typeof maybeUnsubscribe === "function") {
                (maybeUnsubscribe as () => void)();
            } else {
                timeScale.unsubscribeVisibleLogicalRangeChange?.(
                    syncOverlayLayout
                );
            }
            resizeObserver.disconnect();
            chart.remove();
            chartRef.current = null;
        };
    }, [
        seriesBundle,
        entryPrice,
        exitPrice,
        isWin,
        type,
        stopLoss,
        takeProfit,
        entryPriceText,
        exitPriceText,
        rrText,
    ]);

    return (
        <div className={cn("relative h-full w-full", className)}>
            <div ref={chartContainerRef} className="h-full w-full" />
            {overlayLayout && (
                <div
                    className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden"
                    aria-hidden="true"
                >
                    {overlayLayout.rr && rrText && (
                        <div
                            data-testid="chart-rr-pill"
                            className="absolute rounded-sm bg-slate-900/90 border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums tracking-tight text-amber-400 shadow-sm whitespace-nowrap"
                            style={{
                                left: overlayLayout.rr.left,
                                top: overlayLayout.rr.top,
                            }}
                        >
                            {rrText}
                        </div>
                    )}
                    <div
                        data-testid="chart-entry-pill"
                        className="absolute inline-flex items-center gap-1 rounded-md bg-slate-800 border border-amber-500/50 px-2 py-1 text-[11px] font-bold leading-none tabular-nums tracking-tight shadow-[0_2px_8px_rgba(15,23,42,0.28)] whitespace-nowrap"
                        style={{
                            left: overlayLayout.entry.left,
                            top: overlayLayout.entry.top,
                        }}
                    >
                        <span className="text-amber-400">ENTRY</span>
                        <span className="text-white">{entryPriceText}</span>
                    </div>
                    <div
                        data-testid="chart-exit-pill"
                        className={cn(
                            "absolute inline-flex items-center gap-1 rounded-md border border-white/30 px-2 py-1 text-[11px] font-bold leading-none tabular-nums tracking-tight whitespace-nowrap",
                            isWin
                                ? "bg-emerald-600 shadow-[0_2px_8px_rgba(5,150,105,0.32)]"
                                : "bg-rose-600 shadow-[0_2px_8px_rgba(225,29,72,0.32)]"
                        )}
                        style={{
                            left: overlayLayout.exit.left,
                            top: overlayLayout.exit.top,
                        }}
                    >
                        <span className="text-white/85">EXIT</span>
                        <span className="text-white">{exitPriceText}</span>
                    </div>
                </div>
            )}
        </div>
    );
}
