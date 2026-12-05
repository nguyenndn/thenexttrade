import type { SchematicScene } from "./schematic-scenes";
import { buildContinuousCandles } from "./schematic-candle-builder";

export type PriceActionSchematicKey =
    | "pinbar-zone-rejection"
    | "inside-bar-zone-breakout"
    | "trendline-break-retest"
    | "mtf-top-down-curve"
    | "breakout-pullback-entry"
    | "sbr-rbs-role-reversal"
    | "engulfing-zone-reversal";

export const PRICE_ACTION_SCHEMATIC_SCENES: Record<PriceActionSchematicKey, SchematicScene> = {
    "pinbar-zone-rejection": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            38,
            [
                36, 35, 31, 29, 43, 57, 60, 58, 61, 55,
                56, 51, 52, 46, 48, 45, 47, 46, 48, 37,
                36, 36, 50, 49, 58, 57, 64, 63, 69, 68,
                74, 77, 75, 78, 76, 80, 78, 81, 79, 82,
                80, 81,
            ],
            {
                3: { l: 24, h: 36 },
                4: { l: 29 },
                21: { l: 25, h: 37.5 }, // Hammer Pinbar: body=1 (36->36/37), lower wick=11, ratio 88%
                22: { l: 35, h: 51 },
                39: { h: 83 },
            }
        ),
        zones: [
            {
                startIdx: 3,
                endIdx: 24,
                topPrice: 36,
                bottomPrice: 24,
                tone: "emerald",
                label: "DEMAND ZONE",
            },
        ],
        callouts: [
            { idx: 21, price: 24.5, label: "HAMMER", tone: "gold", pos: "below" },
        ],
        position: {
            startIdx: 22,
            endIdx: 41.4,
            triggerIdx: 22,
            direction: "LONG",
            entryPrice: 36,
            slPrice: 20,
            tpPrice: 76,
            rrLabel: "2.5R",
        },
    },

    "inside-bar-zone-breakout": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            40,
            [
                38, 37, 32, 30, 44, 58, 62, 60, 63, 56,
                57, 52, 53, 47, 49, 46, 48, 47, 45, 44,
                31, 34, 48, 47, 57, 56, 65, 64, 71, 70,
                76, 79, 77, 81, 79, 82, 80, 83, 81, 84,
                82, 83,
            ],
            {
                3: { l: 25, h: 35 },
                20: { h: 45, l: 26 }, // Mother Bar
                21: { h: 37, l: 29 }, // Inside Bar strictly inside Mother Bar (26..45)
                22: { l: 33, h: 49 },
                39: { h: 85 },
            }
        ),
        zones: [
            {
                startIdx: 3,
                endIdx: 24,
                topPrice: 35,
                bottomPrice: 25,
                tone: "emerald",
                label: "DEMAND ZONE",
            },
        ],
        callouts: [
            { idx: 21, price: 28, label: "INSIDE BAR", tone: "gold", pos: "below" },
        ],
        position: {
            startIdx: 22,
            endIdx: 41.4,
            triggerIdx: 22,
            direction: "LONG",
            entryPrice: 38,
            slPrice: 22,
            tpPrice: 78,
            rrLabel: "2.5R",
        },
    },

    "trendline-break-retest": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            76,
            [
                78, 80, 81, 68, 56, 54, 56, 51, 62, 65,
                67, 55, 45, 44, 46, 41, 49, 52, 53, 42,
                56, 64, 62, 53, 45, 58, 57, 67, 66, 74,
                73, 79, 82, 85, 84, 87, 85, 88, 86, 89,
                87, 88,
            ],
            {
                2: { h: 82 }, // Touch 1 on trendline
                10: { h: 68 }, // Touch 2
                18: { h: 54 }, // Touch 3
                20: { l: 41, h: 57 }, // Break candle closing above trendline
                24: { l: 43 }, // Retest touch at broken trendline (~44)
                39: { h: 90 },
            }
        ),
        polylines: [
            {
                tone: "gold",
                points: [
                    [2, 82],
                    [10, 68],
                    [18, 54],
                    [26, 40],
                ],
            },
        ],
        callouts: [
            { idx: 20, price: 58, label: "BREAKOUT", tone: "emerald", pos: "above" },
            { idx: 24, price: 42, label: "RETEST", tone: "gold", pos: "below" },
        ],
        position: {
            startIdx: 24,
            endIdx: 41.4,
            triggerIdx: 24,
            direction: "LONG",
            entryPrice: 44,
            slPrice: 28,
            tpPrice: 84,
            rrLabel: "2.5R",
        },
    },

    "mtf-top-down-curve": {
        symbol: "XAUUSD",
        timeframe: "4h",
        priceBase: 3600,
        priceSpan: 80,
        direction: "LONG",
        rrLabel: "3.0R",
        candles: buildContinuousCandles(
            35,
            [
                33, 30, 26, 23, 37, 52, 60, 58, 63, 54,
                55, 48, 50, 44, 46, 42, 44, 43, 39, 34,
                32, 31, 30, 44, 43, 53, 52, 61, 60, 68,
                67, 74, 79, 77, 81, 79, 83, 81, 84, 82,
                83, 84,
            ],
            {
                3: { l: 19, h: 36 },
                22: { l: 27, h: 35 },
                38: { h: 86 },
            }
        ),
        zones: [
            {
                startIdx: 0,
                endIdx: 24,
                topPrice: 36,
                bottomPrice: 18,
                tone: "blue",
                dashed: true,
            },
            {
                startIdx: 12,
                endIdx: 24,
                topPrice: 30,
                bottomPrice: 22,
                tone: "emerald",
                label: "H1 ENTRY ZONE",
            },
        ],
        levels: [
            {
                startIdx: 0,
                endIdx: 12,
                price: 36,
                tone: "blue",
                dashed: true,
                badge: "D1 CURVE",
                badgeIdx: 4.5,
                badgePos: "below",
            },
        ],
        position: {
            startIdx: 22,
            endIdx: 41.4,
            triggerIdx: 22,
            direction: "LONG",
            entryPrice: 30,
            slPrice: 14,
            tpPrice: 78,
            rrLabel: "3.0R",
        },
    },

    "breakout-pullback-entry": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            36,
            [
                38, 43, 42, 32, 33, 44, 43, 31, 32, 43,
                42, 34, 35, 44, 43, 45, 44, 58, 69, 68,
                60, 59, 51, 47, 60, 59, 68, 67, 74, 73,
                79, 83, 86, 85, 88, 86, 89, 87, 90, 88,
                89, 88,
            ],
            {
                3: { l: 29 },
                13: { h: 45.5 },
                17: { l: 43, h: 59 },
                23: { l: 45.5 },
                38: { h: 91 },
            }
        ),
        zones: [
            {
                startIdx: 0,
                endIdx: 16,
                topPrice: 46,
                bottomPrice: 28,
                tone: "gold",
                dashed: true,
                label: "RANGE BOX",
            },
        ],
        levels: [
            {
                startIdx: 16,
                endIdx: 25,
                price: 46,
                tone: "emerald",
                dashed: true,
            },
        ],
        callouts: [
            { idx: 18, price: 70, label: "Breakout", tone: "emerald", pos: "above" },
            { idx: 23, price: 44.5, label: "PULLBACK", tone: "gold", pos: "below" },
        ],
        position: {
            startIdx: 23,
            endIdx: 41.4,
            triggerIdx: 23,
            direction: "LONG",
            entryPrice: 46,
            slPrice: 30,
            tpPrice: 86,
            rrLabel: "2.5R",
        },
    },

    "sbr-rbs-role-reversal": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "SHORT",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            70,
            [
                68, 61, 62, 72, 74, 73, 62, 60, 68, 70,
                69, 62, 63, 61, 47, 34, 33, 39, 38, 46,
                45, 53, 52, 59, 46, 47, 37, 36, 30, 31,
                25, 24, 19, 21, 18, 20, 17, 19, 18, 20,
                19, 18,
            ],
            {
                1: { l: 58.5 },
                7: { l: 58.5 },
                14: { h: 62, l: 46 },
                15: { h: 48, l: 33 },
                23: { h: 62.5 },
                36: { l: 16 },
            }
        ),
        zones: [
            {
                startIdx: 0,
                endIdx: 13.5,
                topPrice: 64,
                bottomPrice: 58,
                tone: "emerald",
                label: "DEMAND",
            },
            {
                startIdx: 15,
                endIdx: 26,
                topPrice: 64,
                bottomPrice: 58,
                tone: "red",
                label: "FLIP ZONE (SELL)",
            },
        ],
        callouts: [
            { idx: 15, price: 32, label: "Breakdown", tone: "red", pos: "below" },
        ],
        position: {
            startIdx: 23,
            endIdx: 41.4,
            triggerIdx: 23,
            direction: "SHORT",
            entryPrice: 60,
            slPrice: 76,
            tpPrice: 20,
            rrLabel: "2.5R",
        },
    },

    "engulfing-zone-reversal": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            38,
            [
                36, 35, 30, 28, 42, 56, 59, 57, 60, 53,
                54, 49, 50, 45, 47, 44, 46, 45, 44, 40,
                36, 30, 43, 52, 51, 60, 59, 67, 66, 73,
                72, 78, 81, 80, 83, 81, 84, 82, 85, 83,
                84, 83,
            ],
            {
                3: { l: 26, h: 34 },
                21: { h: 37, l: 29 }, // Prior red bar (o:36 -> c:30)
                22: { h: 44, l: 28 }, // Strict Bullish Engulfing: o=30, c=43 (>37), l=28 (<29)
                38: { h: 86 },
            }
        ),
        zones: [
            {
                startIdx: 3,
                endIdx: 24,
                topPrice: 34,
                bottomPrice: 26,
                tone: "emerald",
                label: "DEMAND ZONE",
            },
        ],
        callouts: [
            { idx: 22, price: 27, label: "ENGULFING", tone: "gold", pos: "below" },
        ],
        position: {
            startIdx: 22,
            endIdx: 41.4,
            triggerIdx: 22,
            direction: "LONG",
            entryPrice: 40,
            slPrice: 24,
            tpPrice: 80,
            rrLabel: "2.5R",
        },
    },
};
