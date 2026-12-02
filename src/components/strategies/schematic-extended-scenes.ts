import type { SchematicScene } from "./schematic-scenes";
import { buildContinuousCandles } from "./schematic-candle-builder";

export type ExtendedSchematicKey =
    | "post-dump-flip"
    | "snr-above-bos"
    | "bb-snr-touch"
    | "bb-snr-wick-rejection"
    | "rare-snr-gap-doji"
    | "snr-trendline-hook"
    | "htf-structure-ote"
    | "htf-storyline-ltf-rejection";

export const EXTENDED_SCHEMATIC_SCENES: Record<ExtendedSchematicKey, SchematicScene> = {
    "post-dump-flip": {
        symbol: "XAUUSD",
        timeframe: "5m",
        priceBase: 3630,
        priceSpan: 20,
        direction: "SHORT",
        rrLabel: "2.0R",
        candles: buildContinuousCandles(
            70,
            [
                66, 59, 64, 63, 59, 60, 64, 63, 59, 59,
                65, 48, 32, 29, 39, 38, 46, 45, 52, 51,
                54, 55, 56, 59, 46, 47, 36, 35, 37, 29,
                28, 25, 27, 23, 25, 22, 24, 21,
            ],
            {
                10: { l: 58, h: 67 }, // Last bullish candle before breakdown (enclosed 100% by FLIP ZONE)
                11: { h: 66, l: 47 },
                12: { h: 49, l: 31 },
                13: { l: 28 },
                23: { h: 63 }, // First retest into flipped Sell zone (58..67)
                35: { l: 20 },
            }
        ),
        zones: [
            { startIdx: 10, endIdx: 25, topPrice: 67, bottomPrice: 58, tone: "red", label: "FLIP ZONE (SELL)" },
        ],
        callouts: [{ idx: 13, price: 28, label: "Breakdown", tone: "red", pos: "below" }],
        position: {
            startIdx: 23, endIdx: 37.4, triggerIdx: 23,
            direction: "SHORT", entryPrice: 58, slPrice: 74, tpPrice: 26, rrLabel: "2.0R",
        },
    },

    "snr-above-bos": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "SHORT",
        rrLabel: "3.0R",
        candles: buildContinuousCandles(
            64,
            [
                53, 49, 61, 72, 71, 78, 65, 53, 51, 38,
                37, 47, 46, 55, 54, 61, 60, 64, 67, 66,
                68, 71, 58, 59, 47, 46, 48, 37, 36, 30,
                31, 24, 23, 25, 21, 23, 20, 22,
            ],
            {
                1: { l: 48 }, // Prior support low broken by BOS
                5: { l: 70, h: 80 }, // Last bullish candle before BOS drop (enclosed 100% by BASE SELL)
                6: { h: 79, l: 64 },
                9: { l: 37 }, // BOS breakdown candle below 48
                21: { h: 76 }, // Deep pullback into upper Sell zone (70..80)
                36: { l: 19 },
            }
        ),
        zones: [
            { startIdx: 5, endIdx: 23, topPrice: 80, bottomPrice: 70, tone: "gold", label: "BASE SELL ABOVE BOS" },
        ],
        levels: [
            { startIdx: 1, endIdx: 18, price: 48, tone: "red", dashed: true, badge: "BOS", badgeIdx: 12, badgePos: "below" },
        ],
        position: {
            startIdx: 21, endIdx: 37.4, triggerIdx: 21,
            direction: "SHORT", entryPrice: 70, slPrice: 86, tpPrice: 22, rrLabel: "3.0R",
        },
    },

    "bb-snr-touch": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "SHORT",
        rrLabel: "2.0R",
        candles: buildContinuousCandles(
            54,
            [
                62, 69, 72, 71, 58, 46, 42, 43, 38, 45,
                44, 50, 49, 44, 46, 53, 52, 58, 57, 63,
                62, 67, 66, 71, 58, 59, 49, 48, 50, 43,
                42, 38, 41, 37, 40, 36, 39, 38, 41, 39,
                40, 37, 39, 38, 37, 38,
            ],
            {
                2: { h: 73.5 },
                3: { h: 73.5 },
                4: { h: 72 },
                8: { l: 36 },
                21: { h: 68.5 },
                22: { h: 68 },
                23: { h: 74.5 }, // Exact touch of Upper BB + Fresh S/R (72)
                24: { h: 72 },
                31: { l: 36 },
            }
        ),
        polylines: [
            {
                tone: "cyan",
                points: [[0, 76], [9, 58], [16, 63], [23, 72.5], [31, 62], [39, 53], [45, 50]],
            },
            {
                tone: "slate",
                dashed: true,
                points: [[0, 62], [9, 46], [16, 51], [23, 58], [31, 48], [39, 41], [45, 39]],
            },
            {
                tone: "cyan",
                points: [[0, 48], [9, 34], [16, 39], [23, 43.5], [31, 34], [39, 29], [45, 28]],
            },
        ],
        levels: [
            { startIdx: 2, endIdx: 27, price: 72, tone: "gold", badge: "Upper BB + Fresh S/R", badgeIdx: 13.5, badgePos: "above" },
        ],
        callouts: [{ idx: 3, price: 74, label: "S/R Start", tone: "gold", pos: "above" }],
        position: {
            startIdx: 23, endIdx: 45.4, triggerIdx: 23,
            direction: "SHORT", entryPrice: 72, slPrice: 88, tpPrice: 40, rrLabel: "2.0R",
        },
    },

    "bb-snr-wick-rejection": {
        symbol: "XAUUSD",
        timeframe: "4h",
        priceBase: 3600,
        priceSpan: 80,
        direction: "SHORT",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            84,
            [
                74, 68, 75, 74, 68, 73, 57, 56, 43, 39,
                38, 45, 44, 50, 49, 45, 52, 51, 57, 56,
                61, 65, 64, 51, 52, 40, 39, 41, 30, 29,
                31, 23, 22, 24, 17, 14, 17, 15, 16, 13,
                15, 14, 16, 13, 12, 13,
            ],
            {
                1: { l: 67.5 },
                4: { l: 67.5 },
                5: { h: 74.5 },
                6: { h: 73.5, l: 56 },
                10: { l: 36 },
                20: { h: 63 },
                21: { h: 66 },
                22: { h: 81, l: 62 }, // Long Pinbar wick piercing Upper BB (70) + Fresh S/R (68)
                23: { h: 65 },
                35: { l: 12 },
                44: { l: 11 },
            }
        ),
        polylines: [
            {
                tone: "cyan",
                points: [[0, 88], [6, 80], [12, 62], [22, 70], [32, 48], [45, 32]],
            },
            {
                tone: "slate",
                dashed: true,
                points: [[0, 76], [6, 67], [12, 50], [22, 56], [32, 35], [45, 21]],
            },
            {
                tone: "cyan",
                points: [[0, 64], [6, 54], [12, 38], [22, 42], [32, 22], [45, 10]],
            },
        ],
        levels: [
            { startIdx: 1, endIdx: 25, price: 68, tone: "gold", dashed: true, badge: "Upper BB + Fresh S/R", badgeIdx: 14, badgePos: "above" },
        ],
        callouts: [
            { idx: 4, price: 66.5, label: "S/R Start", tone: "gold", pos: "below" },
            { idx: 22, price: 81, label: "PINBAR REJECT", tone: "red", pos: "above" },
        ],
        position: {
            startIdx: 23, endIdx: 45.4, triggerIdx: 23,
            direction: "SHORT", entryPrice: 64, slPrice: 84, tpPrice: 14, rrLabel: "2.5R",
        },
    },

    "rare-snr-gap-doji": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "SHORT",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            46,
            [
                56, 68, 68, 77, 80, 78, 73, 56, 42, 36,
                34, 35, 43, 42, 50, 49, 56, 55, 60, 62,
                64, 50, 51, 39, 38, 40, 31, 30, 32, 24,
                23, 25, 18, 17, 19, 14, 16, 13, 15, 12,
                14, 13,
            ],
            {
                1: { h: 68.5 },
                2: { l: 64, h: 72 }, // Exact mid-rally Doji (o=68, c=68, enclosed 100% Low..High)
                3: { l: 67.5 },
                4: { h: 81.5 }, // Swing High right below MAX SL (82)
                5: { h: 81.5 },
                6: { h: 79 },
                7: { h: 73.5, l: 55 }, // Strong breakdown candle slicing straight through Doji (64..72)
                10: { l: 32 },
                18: { h: 61.5 },
                19: { h: 63 },
                20: { h: 70 }, // First upward retest into DOJI FLIP ZONE (64..72)
                21: { h: 65 },
                39: { l: 11 },
            }
        ),
        zones: [
            { startIdx: 2, endIdx: 23, topPrice: 72, bottomPrice: 64, tone: "gold", label: "DOJI FLIP ZONE" },
        ],
        levels: [
            { startIdx: 4, endIdx: 23, price: 82, tone: "red", dashed: true, badge: "MAX SL", badgeIdx: 13.5, badgePos: "above" },
        ],
        position: {
            startIdx: 20, endIdx: 41.4, triggerIdx: 20,
            direction: "SHORT", entryPrice: 64, slPrice: 84, tpPrice: 14, rrLabel: "2.5R",
        },
    },

    "snr-trendline-hook": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            24,
            [
                20, 18, 30, 31, 42, 44, 43, 35, 36, 30,
                29, 40, 41, 53, 55, 60, 59, 49, 50, 44,
                43, 46, 44, 42, 54, 53, 66, 65, 73, 72,
                79, 80, 78, 84, 88, 86, 89, 87,
            ],
            {
                1: { l: 15 }, // Trendline pivot #1
                10: { l: 25 }, // Trendline pivot #2
                23: { l: 38.5 }, // 3rd-touch intersection with Fresh S/R (40)
                36: { h: 91 },
            }
        ),
        polylines: [
            {
                tone: "blue",
                points: [[1, 15], [10, 26], [23, 40], [34, 52]],
            },
        ],
        levels: [
            { startIdx: 4, endIdx: 27, price: 40, tone: "gold", dashed: true, badge: "Fresh S/R", badgeIdx: 16, badgePos: "below" },
        ],
        callouts: [{ idx: 23, price: 37, label: "3rd Touch", tone: "emerald", pos: "below" }],
        position: {
            startIdx: 23, endIdx: 37.4, triggerIdx: 23,
            direction: "LONG", entryPrice: 40, slPrice: 22, tpPrice: 85, rrLabel: "2.5R",
        },
    },

    "htf-structure-ote": {
        symbol: "XAUUSD",
        timeframe: "4h",
        priceBase: 3600,
        priceSpan: 80,
        direction: "LONG",
        rrLabel: "3.0R",
        candles: buildContinuousCandles(
            30,
            [
                23, 21, 22, 21, 35, 49, 50, 48, 62, 63,
                76, 75, 81, 82, 70, 69, 71, 58, 57, 46,
                45, 37, 35, 43, 51, 50, 62, 61, 74, 73,
                81, 80, 86, 88, 87, 92, 90, 93,
            ],
            {
                3: { l: 19 }, // H4 Swing Low
                13: { h: 85 }, // H4 Swing High
                22: { l: 33 }, // Tap into HTF OTE [32..44] + M15 CHoCH confirm
                37: { h: 95 },
            }
        ),
        zones: [
            { startIdx: 13, endIdx: 26, topPrice: 44, bottomPrice: 32, tone: "gold", label: "H4 FIB 0.62–0.79" },
        ],
        callouts: [
            { idx: 13, price: 85, label: "H4 High", tone: "slate", pos: "above" },
            { idx: 22, price: 32, label: "M15 CHoCH", tone: "emerald", pos: "below" },
        ],
        position: {
            startIdx: 23, endIdx: 37.4, triggerIdx: 23,
            direction: "LONG", entryPrice: 36, slPrice: 18, tpPrice: 90, rrLabel: "3.0R",
        },
    },

    "htf-storyline-ltf-rejection": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "3.0R",
        candles: buildContinuousCandles(
            26,
            [
                28, 25, 40, 41, 54, 55, 69, 72, 60, 59,
                61, 49, 48, 50, 40, 39, 32, 31, 30, 34,
                43, 41, 53, 54, 52, 64, 65, 63, 72, 74,
                73, 78, 80, 79, 83, 81, 84, 82,
            ],
            {
                1: { l: 22 },
                7: { h: 74 },
                19: { l: 21, h: 36 },
                36: { h: 86 },
            }
        ),
        zones: [
            { startIdx: 0, endIdx: 18, topPrice: 30, bottomPrice: 22, tone: "emerald", label: "BASE BUY (H4)" },
        ],
        levels: [
            { startIdx: 6, endIdx: 34, price: 82, tone: "gold", dashed: true, badge: "H4 TARGET", badgeIdx: 14, badgePos: "above" },
        ],
        callouts: [
            { idx: 21, price: 46, label: "PINBAR REJECT", tone: "emerald", pos: "above" },
        ],
        position: {
            startIdx: 20, endIdx: 37.4, triggerIdx: 20,
            direction: "LONG", entryPrice: 34, slPrice: 18, tpPrice: 82, rrLabel: "3.0R",
        },
    },
};
