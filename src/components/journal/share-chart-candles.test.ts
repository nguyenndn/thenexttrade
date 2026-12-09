import { describe, expect, it } from "vitest";
import {
    calcCandleParams,
    computeOverlayPillLayout,
    countSignificantDecimals,
    generateRealisticCandles,
    getCleanPriceText,
    type PillPosition,
    type RealisticCandleParams,
} from "./share-chart-candles";

function overlapsWithPadding(a: PillPosition, b: PillPosition, padding = 4): boolean {
    return (
        a.left < b.left + b.width + padding &&
        a.left + a.width + padding > b.left &&
        a.top < b.top + b.height + padding &&
        a.top + a.height + padding > b.top
    );
}

function assertSeriesInvariants(params: RealisticCandleParams): void {
    const result = generateRealisticCandles(params);
    const { candles, entryIndex, exitIndex, precision } = result;
    const factor = 10 ** precision;
    const roundPrice = (v: number): number => Math.round(v * factor) / factor;

    expect(candles.length).toBeGreaterThanOrEqual(35);
    expect(candles.length).toBeLessThanOrEqual(45);
    expect(entryIndex).toBe(10);
    expect(exitIndex).toBeGreaterThan(entryIndex);
    expect(exitIndex).toBeLessThan(candles.length - 1);

    for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        expect(Number.isFinite(c.open)).toBe(true);
        expect(Number.isFinite(c.high)).toBe(true);
        expect(Number.isFinite(c.low)).toBe(true);
        expect(Number.isFinite(c.close)).toBe(true);
        expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
        expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));

        if (i > 0) {
            expect(Number(c.time)).toBeGreaterThan(Number(candles[i - 1].time));
            expect(c.open).toBe(candles[i - 1].close);
        }
    }

    const roundedEntry = roundPrice(params.entryPrice);
    const roundedExit = roundPrice(params.exitPrice);

    expect(candles[entryIndex - 1].close).toBe(roundedEntry);
    expect(candles[entryIndex].open).toBe(roundedEntry);
    expect(candles[entryIndex].low).toBeLessThanOrEqual(roundedEntry);
    expect(candles[entryIndex].high).toBeGreaterThanOrEqual(roundedEntry);

    expect(candles[exitIndex].close).toBe(roundedExit);

    const { tradeCandles } = calcCandleParams(params.entryDate, params.exitDate);
    const baseAtr = Math.max(
        (Math.abs(params.exitPrice - params.entryPrice) / Math.sqrt(tradeCandles)) * 0.42,
        Math.abs(params.entryPrice) * 0.00018,
        2 / factor
    );
    const isBuy = params.type === "BUY";
    const hasValidSL =
        typeof params.stopLoss === "number" &&
        Number.isFinite(params.stopLoss) &&
        (isBuy ? params.stopLoss < params.entryPrice : params.stopLoss > params.entryPrice) &&
        Math.abs(params.entryPrice - params.stopLoss) > 2 / factor;
    const hasValidTP =
        typeof params.takeProfit === "number" &&
        Number.isFinite(params.takeProfit) &&
        (isBuy ? params.takeProfit > params.entryPrice : params.takeProfit < params.entryPrice) &&
        Math.abs(params.takeProfit - params.entryPrice) > 2 / factor;
    const hitSL =
        hasValidSL &&
        !params.isWin &&
        (isBuy
            ? params.exitPrice <= (params.stopLoss as number) + 2 / factor
            : params.exitPrice >= (params.stopLoss as number) - 2 / factor);

    const slBuffer = hasValidSL
        ? Math.min(Math.abs(params.entryPrice - (params.stopLoss as number)) * 0.12, baseAtr * 0.35)
        : 0;
    const tpBuffer = hasValidTP
        ? Math.min(Math.abs((params.takeProfit as number) - params.entryPrice) * 0.08, baseAtr * 0.3)
        : 0;

    for (let i = entryIndex; i <= exitIndex; i++) {
        const c = candles[i];
        if (hasValidSL && (!hitSL || i < exitIndex)) {
            if (isBuy) {
                const floor = roundPrice((params.stopLoss as number) + slBuffer);
                expect(c.low).toBeGreaterThanOrEqual(floor);
                expect(c.close).toBeGreaterThanOrEqual(floor);
            } else {
                const ceil = roundPrice((params.stopLoss as number) - slBuffer);
                expect(c.high).toBeLessThanOrEqual(ceil);
                expect(c.close).toBeLessThanOrEqual(ceil);
            }
        }
        if (hasValidTP && i < exitIndex) {
            if (isBuy) {
                const ceil = roundPrice((params.takeProfit as number) - tpBuffer);
                expect(c.high).toBeLessThanOrEqual(ceil);
                expect(c.close).toBeLessThanOrEqual(ceil);
            } else {
                const floor = roundPrice((params.takeProfit as number) + tpBuffer);
                expect(c.low).toBeGreaterThanOrEqual(floor);
                expect(c.close).toBeGreaterThanOrEqual(floor);
            }
        }
    }
}

describe("countSignificantDecimals & getCleanPriceText", () => {
    it("preserves 0..5 decimals and formats integers to 2 decimals", () => {
        expect(countSignificantDecimals(3775)).toBe(0);
        expect(countSignificantDecimals(3775.62)).toBe(2);
        expect(countSignificantDecimals(154.325)).toBe(3);
        expect(countSignificantDecimals(1.08425)).toBe(5);
        expect(countSignificantDecimals(1.1234567)).toBe(5);
        expect(countSignificantDecimals(1e-5)).toBe(5);
        expect(countSignificantDecimals(Number.NaN)).toBe(2);

        expect(getCleanPriceText(3775)).toBe("3775.00");
        expect(getCleanPriceText(3775.62)).toBe("3775.62");
        expect(getCleanPriceText(154.325)).toBe("154.325");
        expect(getCleanPriceText(1.08425)).toBe("1.08425");
        expect(getCleanPriceText(1e-5)).toBe("0.00001");
        expect(getCleanPriceText(Number.POSITIVE_INFINITY)).toBe("0");
    });
});

describe("calcCandleParams", () => {
    it("falls back to 24 tradeCandles & 300s interval for missing or invalid dates", () => {
        expect(calcCandleParams()).toEqual({
            leadIn: 10,
            tradeCandles: 24,
            leadOut: 7,
            intervalSec: 300,
        });
        expect(calcCandleParams("invalid", "2026-01-01T00:10:00Z")).toEqual({
            leadIn: 10,
            tradeCandles: 24,
            leadOut: 7,
            intervalSec: 300,
        });
        expect(
            calcCandleParams("2026-01-01T01:00:00Z", "2026-01-01T00:00:00Z")
        ).toEqual({
            leadIn: 10,
            tradeCandles: 24,
            leadOut: 7,
            intervalSec: 300,
        });
    });

    it("maps duration buckets to 35..45 total candles with intervalSec >= 15", () => {
        const start = "2026-01-01T08:00:00Z";
        const addMin = (min: number) =>
            new Date(new Date(start).getTime() + min * 60_000).toISOString();

        const p5 = calcCandleParams(start, addMin(3));
        expect(p5.tradeCandles).toBe(18);
        expect(p5.leadIn + p5.tradeCandles + p5.leadOut).toBe(35);
        expect(p5.intervalSec).toBe(15);

        const p30 = calcCandleParams(start, addMin(25));
        expect(p30.tradeCandles).toBe(22);
        expect(p30.leadIn + p30.tradeCandles + p30.leadOut).toBe(39);
        expect(p30.intervalSec).toBe(Math.floor((25 * 60) / 22));

        const p120 = calcCandleParams(start, addMin(90));
        expect(p120.tradeCandles).toBe(26);
        expect(p120.leadIn + p120.tradeCandles + p120.leadOut).toBe(43);

        const p480 = calcCandleParams(start, addMin(300));
        expect(p480.tradeCandles).toBe(28);
        expect(p480.leadIn + p480.tradeCandles + p480.leadOut).toBe(45);

        const pLong = calcCandleParams(start, addMin(720));
        expect(pLong.tradeCandles).toBe(24);
        expect(pLong.leadIn + pLong.tradeCandles + pLong.leadOut).toBe(41);
    });
});

describe("generateRealisticCandles", () => {
    it("is strictly deterministic for identical inputs and varies with seed", () => {
        const base: RealisticCandleParams = {
            entryPrice: 3775.62,
            exitPrice: 3784.46,
            type: "BUY",
            isWin: true,
            seed: "trade-abc-123",
            entryDate: "2026-05-01T09:00:00Z",
            exitDate: "2026-05-01T10:15:00Z",
            stopLoss: 3770.5,
            takeProfit: 3786.0,
        };

        const run1 = generateRealisticCandles(base);
        const run2 = generateRealisticCandles(base);
        const diffSeed = generateRealisticCandles({ ...base, seed: "trade-xyz-999" });

        expect(run1).toEqual(run2);
        expect(run1.candles).not.toEqual(diffSeed.candles);
    });

    it("enforces all invariants across BUY/SELL win, SL-hit loss, non-SL loss, and breakeven", () => {
        const scenarios: RealisticCandleParams[] = [
            // XAUUSD BUY win with SL & TP
            {
                entryPrice: 3775.62,
                exitPrice: 3784.46,
                type: "BUY",
                isWin: true,
                seed: "xau-buy-win",
                entryDate: "2026-05-01T09:00:00Z",
                exitDate: "2026-05-01T09:45:00Z",
                stopLoss: 3770.5,
                takeProfit: 3785.0,
            },
            // XAUUSD BUY loss hitting SL
            {
                entryPrice: 3775.62,
                exitPrice: 3770.5,
                type: "BUY",
                isWin: false,
                seed: "xau-buy-sl",
                entryDate: "2026-05-01T09:00:00Z",
                exitDate: "2026-05-01T09:20:00Z",
                stopLoss: 3770.5,
                takeProfit: 3786.0,
            },
            // XAUUSD BUY manual loss without hitting SL
            {
                entryPrice: 3775.62,
                exitPrice: 3773.1,
                type: "BUY",
                isWin: false,
                seed: "xau-buy-manual-loss",
                entryDate: "2026-05-01T09:00:00Z",
                exitDate: "2026-05-01T11:30:00Z",
                stopLoss: 3768.0,
                takeProfit: 3788.0,
            },
            // EURUSD SELL win (5 decimals)
            {
                entryPrice: 1.08425,
                exitPrice: 1.0795,
                type: "SELL",
                isWin: true,
                seed: "eur-sell-win",
                entryDate: "2026-05-01T12:00:00Z",
                exitDate: "2026-05-01T15:00:00Z",
                stopLoss: 1.0865,
                takeProfit: 1.079,
            },
            // EURUSD SELL loss hitting SL
            {
                entryPrice: 1.08425,
                exitPrice: 1.0865,
                type: "SELL",
                isWin: false,
                seed: "eur-sell-sl",
                entryDate: "2026-05-01T12:00:00Z",
                exitDate: "2026-05-01T12:04:00Z",
                stopLoss: 1.0865,
                takeProfit: 1.079,
            },
            // USDJPY SELL manual loss without hitting SL (3 decimals)
            {
                entryPrice: 154.325,
                exitPrice: 154.48,
                type: "SELL",
                isWin: false,
                seed: "jpy-sell-manual-loss",
                entryDate: "2026-05-01T04:00:00Z",
                exitDate: "2026-05-01T14:00:00Z",
                stopLoss: 154.85,
                takeProfit: 153.4,
            },
            // Tight scalp / exact breakeven
            {
                entryPrice: 1.085,
                exitPrice: 1.085,
                type: "BUY",
                isWin: true,
                seed: "eur-be",
                stopLoss: 1.082,
                takeProfit: 1.09,
            },
            // Wrong-side SL/TP ignored gracefully
            {
                entryPrice: 154.325,
                exitPrice: 155.12,
                type: "BUY",
                isWin: true,
                seed: "jpy-invalid-levels",
                stopLoss: 155.5,
                takeProfit: 153.0,
            },
        ];

        for (const scenario of scenarios) {
            assertSeriesInvariants(scenario);
        }
    });

    it("detects multi-asset precision and preserves non-zero body on exit candle", () => {
        const xau = generateRealisticCandles({
            entryPrice: 3775.62,
            exitPrice: 3778.46,
            type: "BUY",
            isWin: true,
            seed: "precision-xau",
        });
        expect(xau.precision).toBe(2);
        expect(xau.candles[xau.exitIndex].close).not.toBe(
            xau.candles[xau.exitIndex].open
        );

        const eur = generateRealisticCandles({
            entryPrice: 1.08425,
            exitPrice: 1.0861,
            type: "BUY",
            isWin: true,
            seed: "precision-eur",
        });
        expect(eur.precision).toBe(5);
        expect(eur.candles[eur.exitIndex].close).not.toBe(
            eur.candles[eur.exitIndex].open
        );

        const jpy = generateRealisticCandles({
            entryPrice: 154.325,
            exitPrice: 153.91,
            type: "SELL",
            isWin: true,
            seed: "precision-jpy",
        });
        expect(jpy.precision).toBe(3);
        expect(jpy.candles[jpy.exitIndex].close).not.toBe(
            jpy.candles[jpy.exitIndex].open
        );
    });
});

describe("computeOverlayPillLayout", () => {
    it("rounds positions, places pills outside the node span, and includes R:R pill when provided", () => {
        const layout = computeOverlayPillLayout({
            containerWidth: 420,
            containerHeight: 240,
            entryX: 120.4,
            entryY: 165.7,
            exitX: 300.2,
            exitY: 75.3,
            entryText: "ENTRY 3775.62",
            exitText: "EXIT 3784.46",
            rrText: "1:2.4R",
        });

        expect(Number.isInteger(layout.entry.left)).toBe(true);
        expect(Number.isInteger(layout.entry.top)).toBe(true);
        expect(Number.isInteger(layout.exit.left)).toBe(true);
        expect(Number.isInteger(layout.exit.top)).toBe(true);
        expect(layout.rr).not.toBeNull();
        expect(Number.isInteger(layout.rr!.left)).toBe(true);
        expect(Number.isInteger(layout.rr!.top)).toBe(true);

        // EXIT is higher (smaller Y) so EXIT sits above exitY, ENTRY sits below entryY
        expect(layout.exit.top + layout.exit.height).toBeLessThanOrEqual(75.3);
        expect(layout.entry.top).toBeGreaterThanOrEqual(165.7);

        expect(overlapsWithPadding(layout.entry, layout.exit)).toBe(false);
        expect(overlapsWithPadding(layout.rr!, layout.entry)).toBe(false);
        expect(overlapsWithPadding(layout.rr!, layout.exit)).toBe(false);
    });

    it("clamps pills strictly within [margin, container - size - margin] near edges", () => {
        const margin = 6;
        const w = 360;
        const h = 200;
        const layout = computeOverlayPillLayout({
            containerWidth: w,
            containerHeight: h,
            entryX: 2,
            entryY: 4,
            exitX: w - 2,
            exitY: h - 4,
            entryText: "ENTRY 1.08425",
            exitText: "EXIT 1.08910",
            rrText: "1:3.0R",
        });

        for (const pill of [layout.entry, layout.exit, layout.rr!]) {
            expect(pill.left).toBeGreaterThanOrEqual(margin);
            expect(pill.top).toBeGreaterThanOrEqual(margin);
            expect(pill.left + pill.width).toBeLessThanOrEqual(w - margin);
            expect(pill.top + pill.height).toBeLessThanOrEqual(h - margin);
        }
    });

    it("separates ENTRY and EXIT vertically when nodes overlap or are very close", () => {
        const layout = computeOverlayPillLayout({
            containerWidth: 380,
            containerHeight: 220,
            entryX: 190,
            entryY: 110,
            exitX: 192,
            exitY: 110,
            entryText: "ENTRY 3775.62",
            exitText: "EXIT 3775.62",
        });

        expect(layout.rr).toBeNull();
        expect(overlapsWithPadding(layout.entry, layout.exit, 4)).toBe(false);
        expect(layout.entry.top).toBeLessThan(layout.exit.top);
    });

    it("falls back for R:R pill when top-right collides and returns null in tiny containers", () => {
        // Place EXIT pill right at the top-right to force R:R fallback to top-left or bottom-right
        const fallbackLayout = computeOverlayPillLayout({
            containerWidth: 360,
            containerHeight: 200,
            entryX: 100,
            entryY: 150,
            exitX: 330,
            exitY: 40,
            entryText: "ENTRY 3775.62",
            exitText: "EXIT 3784.46",
            rrText: "1:2.0R",
        });
        expect(fallbackLayout.rr).not.toBeNull();
        expect(overlapsWithPadding(fallbackLayout.rr!, fallbackLayout.entry)).toBe(false);
        expect(overlapsWithPadding(fallbackLayout.rr!, fallbackLayout.exit)).toBe(false);

        // Tiny container where ENTRY and EXIT cover all candidate R:R slots
        const tinyLayout = computeOverlayPillLayout({
            containerWidth: 130,
            containerHeight: 70,
            entryX: 65,
            entryY: 35,
            exitX: 65,
            exitY: 35,
            entryText: "ENTRY 3775.62",
            exitText: "EXIT 3784.46",
            rrText: "1:2.5R",
        });
        expect(tinyLayout.rr).toBeNull();
    });
});
