import { render, screen, within, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import type {
    CandlestickData,
    IChartApi,
    IPrimitivePaneRenderer,
    ISeriesApi,
    ISeriesPrimitive,
    SeriesAttachedParameter,
    Time,
} from "lightweight-charts";

type RenderTarget = Parameters<IPrimitivePaneRenderer["draw"]>[0];
type BitmapScope = Parameters<RenderTarget["useBitmapCoordinateSpace"]>[0];

let attachedPrimitives: ISeriesPrimitive<Time>[] = [];
let storedCandles: CandlestickData<Time>[] = [];

const timeScaleMock = {
    fitContent: vi.fn(),
    timeToCoordinate: vi.fn((time: Time) => {
        const idx = storedCandles.findIndex((c) => c.time === time);
        return idx >= 0 ? 40 + idx * 7 : 120;
    }),
    subscribeVisibleLogicalRangeChange: vi.fn(),
    unsubscribeVisibleLogicalRangeChange: vi.fn(),
};

const candleSeriesMock = {
    setData: vi.fn((data: CandlestickData<Time>[]) => {
        storedCandles = data;
    }),
    createPriceLine: vi.fn(),
    priceToCoordinate: vi.fn((price: number) => {
        if (price >= 3778) return 80;
        if (price <= 3775) return 180;
        return 140;
    }),
    attachPrimitive: vi.fn((primitive: ISeriesPrimitive<Time>) => {
        attachedPrimitives.push(primitive);
        primitive.attached?.({
            chart: chartMock as unknown as IChartApi,
            series: candleSeriesMock as unknown as ISeriesApi<
                "Candlestick",
                Time
            >,
            requestUpdate: vi.fn(),
            horzScaleBehavior:
                {} as SeriesAttachedParameter<Time>["horzScaleBehavior"],
        });
    }),
};

const chartMock = {
    addSeries: vi.fn(() => candleSeriesMock),
    timeScale: vi.fn(() => timeScaleMock),
    applyOptions: vi.fn(),
    remove: vi.fn(),
};

vi.mock("lightweight-charts", () => ({
    createChart: vi.fn(() => chartMock),
    CandlestickSeries: Symbol("CandlestickSeries"),
    LineStyle: {
        Solid: 0,
        Dotted: 1,
        Dashed: 2,
    },
    ColorType: {
        Solid: "solid",
    },
}));

import { TradingViewMiniChart } from "./TradingViewMiniChart";

class MockResizeObserver {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
}

describe("TradingViewMiniChart Component", () => {
    beforeEach(() => {
        attachedPrimitives = [];
        storedCandles = [];
        vi.clearAllMocks();
        vi.stubGlobal("ResizeObserver", MockResizeObserver);
        Object.defineProperty(HTMLElement.prototype, "clientWidth", {
            configurable: true,
            get: () => 400,
        });
        Object.defineProperty(HTMLElement.prototype, "clientHeight", {
            configurable: true,
            get: () => 260,
        });
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it("renders crisp DOM ENTRY and EXIT pills with emerald styling for a winning trade and no font-mono", () => {
        render(
            <TradingViewMiniChart
                entryPrice={3775.62}
                exitPrice={3778.46}
                entryDate="2026-01-15T10:00:00Z"
                exitDate="2026-01-15T11:00:00Z"
                stopLoss={3773.62}
                takeProfit={3779.62}
                type="BUY"
                isWin={true}
                tradeId="trade-win-1"
            />
        );

        const entryPill = screen.getByTestId("chart-entry-pill");
        const exitPill = screen.getByTestId("chart-exit-pill");
        const rrPill = screen.getByTestId("chart-rr-pill");

        expect(within(entryPill).getByText("ENTRY")).toBeDefined();
        expect(within(entryPill).getByText("3775.62")).toBeDefined();
        expect(within(exitPill).getByText("EXIT")).toBeDefined();
        expect(within(exitPill).getByText("3778.46")).toBeDefined();

        expect(exitPill.className).toContain("bg-emerald-600");
        expect(exitPill.className).not.toContain("bg-rose-600");

        expect(entryPill.className).not.toContain("font-mono");
        expect(exitPill.className).not.toContain("font-mono");
        expect(rrPill.className).not.toContain("font-mono");
        expect(entryPill.className).toContain("tabular-nums");
        expect(exitPill.className).toContain("tabular-nums");
        expect(rrPill.className).toContain("tabular-nums");
    });

    it("renders rose styling on EXIT pill for a losing trade", () => {
        render(
            <TradingViewMiniChart
                entryPrice={3775.62}
                exitPrice={3773.12}
                type="BUY"
                isWin={false}
                tradeId="trade-loss-1"
            />
        );

        const exitPill = screen.getByTestId("chart-exit-pill");
        expect(within(exitPill).getByText("EXIT")).toBeDefined();
        expect(within(exitPill).getByText("3773.12")).toBeDefined();
        expect(exitPill.className).toContain("bg-rose-600");
        expect(exitPill.className).not.toContain("bg-emerald-600");
    });

    it("renders R:R pill when both SL and TP are valid and omits it when missing", () => {
        const { rerender } = render(
            <TradingViewMiniChart
                entryPrice={3775.62}
                exitPrice={3778.46}
                stopLoss={3773.62}
                takeProfit={3779.62}
                type="BUY"
                isWin={true}
                tradeId="trade-rr-1"
            />
        );

        const rrPill = screen.getByTestId("chart-rr-pill");
        expect(rrPill.textContent).toBe("R:R 1:2.0");

        rerender(
            <TradingViewMiniChart
                entryPrice={3775.62}
                exitPrice={3778.46}
                stopLoss={3773.62}
                takeProfit={null}
                type="BUY"
                isWin={true}
                tradeId="trade-rr-1"
            />
        );

        expect(screen.queryByTestId("chart-rr-pill")).toBeNull();
    });

    it("never calls ctx.fillText in the attached PositionBoxPrimitive renderer draw()", () => {
        render(
            <TradingViewMiniChart
                entryPrice={3775.62}
                exitPrice={3778.46}
                stopLoss={3773.62}
                takeProfit={3779.62}
                type="BUY"
                isWin={true}
                tradeId="trade-canvas-1"
            />
        );

        expect(attachedPrimitives.length).toBe(1);
        const primitive = attachedPrimitives[0];
        const views = primitive.paneViews?.() ?? [];
        expect(views.length).toBe(1);

        const renderer = views[0].renderer();
        expect(renderer).not.toBeNull();

        const ctxMock = {
            save: vi.fn(),
            restore: vi.fn(),
            beginPath: vi.fn(),
            arc: vi.fn(),
            fill: vi.fn(),
            stroke: vi.fn(),
            moveTo: vi.fn(),
            lineTo: vi.fn(),
            setLineDash: vi.fn(),
            fillText: vi.fn(),
            measureText: vi.fn(),
            fillStyle: "",
            strokeStyle: "",
            lineWidth: 1,
        };

        const targetMock = {
            useBitmapCoordinateSpace: (cb: (scope: BitmapScope) => void) => {
                cb({
                    context: ctxMock as unknown as CanvasRenderingContext2D,
                    bitmapSize: { width: 800, height: 520 },
                    horizontalPixelRatio: 2,
                    verticalPixelRatio: 2,
                    mediaSize: { width: 400, height: 260 },
                } as unknown as BitmapScope);
            },
        } as unknown as RenderTarget;

        renderer?.drawBackground?.(targetMock);
        renderer?.draw(targetMock);

        expect(ctxMock.arc).toHaveBeenCalled();
        expect(ctxMock.fillText).not.toHaveBeenCalled();
        expect(ctxMock.measureText).not.toHaveBeenCalled();
    });
});
