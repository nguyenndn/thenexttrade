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
                66, 59, 65, 64, 59, 60, 65, 64, 59, 58,
                63, 58, 44, 31, 29, 39, 38, 46, 45, 52,
                51, 54, 55, 57, 45, 46, 36, 35, 37, 29,
                28, 25, 27, 23, 25, 22, 24, 21,
            ],
            {
                12: { h: 59, l: 43 },
                13: { h: 45, l: 30 },
                23: { h: 61 }, // Retest flipped support ceiling (58)
                35: { l: 20 },
            }
        ),
        zones: [
            { startIdx: 0, endIdx: 25, topPrice: 63, bottomPrice: 56, tone: "red", label: "FLIP ZONE (SELL)" },
        ],
        callouts: [{ idx: 13, price: 29, label: "Breakdown", tone: "red", pos: "below" }],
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
            78,
            [
                72, 71, 76, 75, 77, 73, 74, 68, 54, 41,
                38, 48, 47, 56, 55, 62, 61, 64, 67, 66,
                68, 71, 58, 59, 47, 46, 48, 37, 36, 30,
                31, 24, 23, 25, 21, 23, 20, 22,
            ],
            {
                4: { h: 79 },
                9: { l: 39 }, // BOS breakdown candle
                21: { h: 75 }, // Deep pullback tapping Sideways SNR above BOS
                36: { l: 19 },
            }
        ),
        zones: [
            { startIdx: 0, endIdx: 24, topPrice: 78, bottomPrice: 70, tone: "gold", label: "BASE SELL ABOVE BOS" },
        ],
        levels: [
            { startIdx: 5, endIdx: 19, price: 48, tone: "red", dashed: true, badge: "BOS", badgeIdx: 12, badgePos: "below" },
        ],
        position: {
            startIdx: 21, endIdx: 37.4, triggerIdx: 21,
            direction: "SHORT", entryPrice: 72, slPrice: 88, tpPrice: 24, rrLabel: "3.0R",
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
            48,
            [
                54, 53, 55, 45, 58, 57, 59, 53, 62, 61,
                66, 65, 68, 67, 70, 69, 71, 58, 59, 49,
                48, 50, 44, 43, 38, 42, 37, 41, 36, 40,
                38, 42, 39, 41, 38, 40, 39, 38,
            ],
            {
                16: { h: 75 }, // Touches Upper Bollinger Band & Fresh SNR (72)
                24: { l: 36 },
            }
        ),
        polylines: [
            {
                tone: "cyan",
                points: [[0, 60], [8, 66], [16, 73], [24, 65], [32, 56], [37, 52]],
            },
            {
                tone: "slate",
                dashed: true,
                points: [[0, 48], [8, 53], [16, 58], [24, 51], [32, 43], [37, 40]],
            },
            {
                tone: "cyan",
                points: [[0, 36], [8, 40], [16, 43], [24, 37], [32, 30], [37, 28]],
            },
        ],
        levels: [
            { startIdx: 4, endIdx: 22, price: 72, tone: "gold", badge: "Upper BB + Fresh S/R", badgeIdx: 12, badgePos: "above" },
        ],
        position: {
            startIdx: 16, endIdx: 37.4, triggerIdx: 16,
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
            80,
            [
                68, 69, 57, 56, 58, 47, 46, 39, 41, 40,
                50, 51, 49, 58, 59, 61, 66, 64, 63, 50,
                51, 39, 38, 40, 29, 28, 31, 23, 22, 24,
                17, 15, 18, 14, 17, 13, 15, 12,
            ],
            {
                17: { h: 81, l: 61 }, // Long wick rejection piercing Upper BB + SNR (68)
                35: { l: 11 },
            }
        ),
        polylines: [
            {
                tone: "cyan",
                points: [[0, 86], [9, 64], [17, 70], [26, 54], [37, 36]],
            },
            {
                tone: "slate",
                dashed: true,
                points: [[0, 74], [9, 52], [17, 56], [26, 40], [37, 24]],
            },
            {
                tone: "cyan",
                points: [[0, 62], [9, 40], [17, 42], [26, 26], [37, 12]],
            },
        ],
        levels: [
            { startIdx: 2, endIdx: 21, price: 68, tone: "gold", dashed: true, badge: "BB + S/R ZONE", badgeIdx: 11, badgePos: "above" },
        ],
        callouts: [{ idx: 17, price: 81, label: "PINBAR REJECT", tone: "red", pos: "above" }],
        position: {
            startIdx: 18, endIdx: 37.4, triggerIdx: 18,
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
            62,
            [
                69, 73, 71, 72, 72, 66, 51, 38, 34, 36,
                32, 42, 43, 41, 52, 53, 60, 62, 65, 52,
                53, 42, 41, 43, 33, 32, 24, 26, 20, 17,
                19, 15, 18, 14, 16, 15,
            ],
            {
                4: { h: 77, l: 69 }, // Doji SnR pivot before Gap drop
                6: { h: 67, l: 50 }, // Momentum Flipzone break
                18: { h: 69 }, // Flipzone retest below Invalidation SL (84)
                33: { l: 13 },
            }
        ),
        zones: [
            { startIdx: 3, endIdx: 22, topPrice: 72, bottomPrice: 64, tone: "gold", label: "DOJI FLIP ZONE" },
        ],
        levels: [
            { startIdx: 2, endIdx: 24, price: 84, tone: "red", dashed: true, badge: "MAX SL", badgeIdx: 13, badgePos: "above" },
        ],
        position: {
            startIdx: 18, endIdx: 35.4, triggerIdx: 18,
            direction: "SHORT", entryPrice: 66, slPrice: 86, tpPrice: 16, rrLabel: "2.5R",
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
