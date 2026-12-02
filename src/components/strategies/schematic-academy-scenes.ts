import type { SchematicScene } from "./schematic-scenes";
import { buildContinuousCandles } from "./schematic-candle-builder";

export type AcademySpecialtySchematicKey =
    | "gold-spread-buffer"
    | "volume-profile-poc"
    | "split-tp-be";

export const ACADEMY_SCHEMATIC_SCENES: Record<
    AcademySpecialtySchematicKey,
    SchematicScene
> = {
    "gold-spread-buffer": {
        symbol: "XAUUSD",
        timeframe: "15m",
        priceBase: 3625,
        priceSpan: 30,
        direction: "LONG",
        rrLabel: "2.0R",
        candles: buildContinuousCandles(
            48,
            [
                44, 51, 50, 38, 45, 44, 46, 40, 37, 50,
                49, 61, 60, 66, 65, 53, 52, 54, 45, 44,
                42, 46, 59, 58, 69, 68, 74, 73, 76, 77,
                75, 82, 84, 83, 86, 88, 86, 89,
            ],
            {
                8: { l: 34 }, // Wick structural low
                20: { l: 34 }, // Re-test down to structural wick without taking buffered SL at 26
                21: { l: 41, h: 48 }, // Clean entry bounce with 24p ($2.40) Ask/Bid spread cushion
                37: { h: 90 },
            }
        ),
        timeBand: {
            startIdx: 0,
            endIdx: 10,
            label: "21:00–01:00 ROLLOVER",
        },
        levels: [
            {
                startIdx: 7,
                endIdx: 24,
                price: 34,
                tone: "slate",
                dashed: true,
                badge: "Wick Low",
                badgeIdx: 14,
                badgePos: "below",
            },
            {
                startIdx: 19,
                endIdx: 30,
                price: 26,
                tone: "red",
                dashed: true,
                badge: "SL + SPREAD BUFFER",
                badgeIdx: 24.5,
                badgePos: "below",
            },
        ],
        position: {
            startIdx: 21,
            endIdx: 37.4,
            triggerIdx: 21,
            direction: "LONG",
            entryPrice: 44,
            slPrice: 26,
            tpPrice: 80,
            rrLabel: "2.0R",
        },
    },

    "volume-profile-poc": {
        symbol: "XAUUSD",
        timeframe: "15m",
        priceBase: 3625,
        priceSpan: 30,
        direction: "LONG",
        rrLabel: "2.4R",
        candles: buildContinuousCandles(
            72,
            [
                59, 60, 48, 50, 49, 44, 45, 43, 34, 36,
                33, 31, 44, 45, 43, 54, 56, 55, 42, 41,
                33, 30, 43, 44, 53, 52, 60, 59, 67, 69,
                68, 76, 78, 77, 82, 85, 81, 78,
            ],
            {
                21: { l: 25 }, // Tap VAL + M15 Demand zone [24..34]
                22: { l: 30, h: 42 },
                28: { h: 68.5 }, // Snap TP at Daily POC (68)
                35: { h: 86 }, // Extension tapping VAH Supply Wall
            }
        ),
        zones: [
            {
                startIdx: 0,
                endIdx: 37,
                topPrice: 84,
                bottomPrice: 76,
                tone: "red",
                label: "VAH SELL ZONE",
                dashed: true,
            },
            {
                startIdx: 10,
                endIdx: 25,
                topPrice: 34,
                bottomPrice: 24,
                tone: "emerald",
                label: "VAL + BASE BUY",
            },
        ],
        levels: [
            {
                startIdx: 0,
                endIdx: 34,
                price: 68,
                tone: "gold",
                dashed: true,
                badge: "DAILY POC",
                badgeIdx: 14,
                badgePos: "above",
            },
        ],
        position: {
            startIdx: 21,
            endIdx: 37.4,
            triggerIdx: 21,
            direction: "LONG",
            entryPrice: 32,
            slPrice: 17,
            tpPrice: 68,
            rrLabel: "2.4R",
        },
    },

    "split-tp-be": {
        symbol: "XAUUSD",
        timeframe: "15m",
        priceBase: 3625,
        priceSpan: 30,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            52,
            [
                44, 43, 45, 33, 32, 28, 38, 39, 37, 29,
                26, 33, 45, 44, 51, 53, 51, 61, 62, 60,
                69, 71, 66, 61, 73, 77, 76, 82, 85, 84,
                89, 88, 91, 89, 92, 90,
            ],
            {
                10: { l: 21 }, // Swing origin low
                12: { l: 33, h: 42 }, // Entry trigger
                15: { h: 54 }, // Hits TP1 +48p (Auto-BE)
                21: { h: 72 }, // Hits TP2 +96p
                28: { h: 88 }, // Hits TP3 +150p runner
            }
        ),
        levels: [
            {
                startIdx: 12,
                endIdx: 24,
                price: 52,
                tone: "emerald",
                dashed: true,
                badge: "TP1 +48p (Auto-BE)",
                badgeIdx: 18,
                badgePos: "below",
            },
            {
                startIdx: 18,
                endIdx: 30,
                price: 68,
                tone: "cyan",
                dashed: true,
                badge: "TP2 +96p",
                badgeIdx: 24,
                badgePos: "below",
            },
            {
                startIdx: 24,
                endIdx: 35,
                price: 86,
                tone: "gold",
                dashed: true,
                badge: "TP3 +150p",
                badgeIdx: 30,
                badgePos: "above",
            },
        ],
        position: {
            startIdx: 12,
            endIdx: 35.4,
            triggerIdx: 12,
            direction: "LONG",
            entryPrice: 36,
            slPrice: 16,
            tpPrice: 86,
            rrLabel: "2.5R",
        },
    },
};
