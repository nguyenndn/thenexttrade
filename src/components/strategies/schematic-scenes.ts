import type { PlaybookSchematicType } from "@/lib/strategies/playbook-presets";
import { buildContinuousCandles, type CandleBar } from "./schematic-candle-builder";
import { ACADEMY_SCHEMATIC_SCENES } from "./schematic-academy-scenes";
import { EXTENDED_SCHEMATIC_SCENES } from "./schematic-extended-scenes";
import { PRICE_ACTION_SCHEMATIC_SCENES } from "./schematic-price-action-scenes";

export type SchematicTone = "gold" | "emerald" | "red" | "cyan" | "blue" | "slate";

export interface ChartZone {
    startIdx: number;
    endIdx: number;
    topPrice: number;
    bottomPrice: number;
    tone: SchematicTone;
    label?: string;
    dashed?: boolean;
}

export interface ChartLevel {
    startIdx: number;
    endIdx: number;
    price: number;
    tone: SchematicTone;
    dashed?: boolean;
    badge?: string;
    badgeIdx?: number;
    badgePos?: "above" | "below";
}

export interface ChartCallout {
    idx: number;
    price: number;
    label: string;
    tone: SchematicTone;
    pos: "above" | "below";
}

export interface ChartTimeBand {
    startIdx: number;
    endIdx: number;
    label: string;
}

export interface ChartFibRuler {
    startIdx: number;
    endIdx: number;
    levels: Array<{ label: string; price: number }>;
}

export interface PositionToolSpec {
    startIdx: number;
    endIdx: number;
    triggerIdx: number;
    direction: "LONG" | "SHORT";
    entryPrice: number;
    slPrice: number;
    tpPrice: number;
    rrLabel: string;
}

export interface ChartPolyline {
    points: Array<readonly [number, number]>;
    tone: SchematicTone;
    dashed?: boolean;
}

export interface SchematicScene {
    symbol: string;
    timeframe: string;
    priceBase: number;
    priceSpan: number;
    direction: "LONG" | "SHORT";
    rrLabel: string;
    candles: CandleBar[];
    zones?: ChartZone[];
    levels?: ChartLevel[];
    callouts?: ChartCallout[];
    polylines?: ChartPolyline[];
    timeBand?: ChartTimeBand;
    showLineOverlay?: boolean;
    fibRuler?: ChartFibRuler;
    position: PositionToolSpec;
}

export const SCHEMATIC_SCENES: Record<PlaybookSchematicType, SchematicScene> = {
    ...ACADEMY_SCHEMATIC_SCENES,
    ...EXTENDED_SCHEMATIC_SCENES,
    ...PRICE_ACTION_SCHEMATIC_SCENES,

    "choch-retest": {
        symbol: "XAUUSD",
        timeframe: "15m",
        priceBase: 3625,
        priceSpan: 30,
        direction: "SHORT",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            20,
            [
                20, 29, 28, 41, 43, 42, 57, 56, 61, 74,
                73, 86, 74, 75, 63, 62, 53, 64, 66, 65,
                68, 76, 75, 62, 42, 33, 35, 34, 44, 43,
                52, 51, 59, 60, 55, 43, 45, 44, 34, 35,
                22, 16,
            ],
            {
                11: { h: 92 }, // HH peak
                16: { l: 50 }, // Last structural HL
                21: { h: 80 }, // LH swing high (Open of bar 21 is 68!)
                24: { h: 62, l: 40 }, // Impulsive CHoCH body close below 50
                34: { h: 68.2, l: 54 }, // Sniper retest wick tapping exact LH Open (68)
                41: { l: 14 },
            }
        ),
        levels: [
            { startIdx: 16, endIdx: 25, price: 50, tone: "red", dashed: true, badge: "CHoCH", badgeIdx: 20, badgePos: "below" },
            { startIdx: 21, endIdx: 35, price: 68, tone: "gold", dashed: true, badge: "LH Open", badgeIdx: 27.5, badgePos: "above" },
        ],
        callouts: [
            { idx: 11, price: 92, label: "HH", tone: "slate", pos: "above" },
            { idx: 21, price: 80, label: "LH", tone: "gold", pos: "above" },
        ],
        position: {
            startIdx: 34, endIdx: 41.4, triggerIdx: 34,
            direction: "SHORT", entryPrice: 68, slPrice: 84, tpPrice: 28, rrLabel: "2.5R",
        },
    },

    "ict-ote": {
        symbol: "XAUUSD",
        timeframe: "15m",
        priceBase: 3625,
        priceSpan: 30,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            68,
            [
                67, 54, 56, 46, 45, 37, 38, 30, 31, 25,
                26, 21, 20, 22, 34, 33, 35, 41, 61, 74,
                75, 73, 77, 65, 66, 56, 55, 48, 47, 46,
                58, 57, 69, 68, 79, 80, 78, 86, 85, 87,
                91, 89,
            ],
            {
                13: { l: 13 }, // SSL Raid deep into HTF POI
                17: { h: 42 }, // Bar before FVG
                18: { h: 63, l: 40 }, // Displacement MSS candle
                19: { l: 50 }, // Leaves clean 42..50 FVG
                29: { l: 39.5, h: 48 }, // Retest into FVG & OTE
                40: { h: 93 },
            }
        ),
        zones: [
            { startIdx: 0, endIdx: 16, topPrice: 27, bottomPrice: 12, tone: "emerald", label: "BASE BUY (H4)" },
            { startIdx: 17, endIdx: 31, topPrice: 50, bottomPrice: 38, tone: "gold", label: "FVG + FIB ZONE" },
        ],
        levels: [
            { startIdx: 8, endIdx: 19, price: 52, tone: "cyan", dashed: true, badge: "M15 BREAK", badgeIdx: 13, badgePos: "above" },
        ],
        callouts: [{ idx: 13, price: 12, label: "LIQUIDITY SWEEP", tone: "red", pos: "below" }],
        position: {
            startIdx: 29, endIdx: 41.4, triggerIdx: 29,
            direction: "LONG", entryPrice: 42, slPrice: 22, tpPrice: 92, rrLabel: "2.5R",
        },
    },

    "three-tier": {
        symbol: "XAUUSD",
        timeframe: "5m",
        priceBase: 3630,
        priceSpan: 20,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            24,
            [
                36, 35, 48, 49, 62, 61, 74, 76, 75, 62,
                60, 61, 49, 48, 58, 45, 46, 33, 27, 37,
                51, 68, 76, 75, 77, 64, 65, 53, 52, 44,
                43, 41, 54, 53, 66, 65, 73, 72, 74, 88,
                91, 90,
            ],
            {
                14: { h: 61 }, // Internal M5 pullback high
                18: { l: 23 }, // Tier 3 origin wick
                19: { l: 26, h: 39 }, // Initiation candle (Tier 1 = 37)
                21: { h: 69 }, // Body-close above $$$ (61)
                31: { l: 36.8 }, // Sniper tap at Tier 1 (37)
            }
        ),
        levels: [
            { startIdx: 14, endIdx: 21.5, price: 61, tone: "gold", dashed: true, badge: "M5 BREAK (CHoCH)", badgeIdx: 17.5, badgePos: "above" },
            { startIdx: 18, endIdx: 33, price: 37, tone: "emerald" },
            { startIdx: 18, endIdx: 33, price: 30, tone: "cyan", dashed: true },
            { startIdx: 18, endIdx: 33, price: 23, tone: "red", badge: "BASE 1 · 2 · 3", badgeIdx: 25, badgePos: "below" },
        ],
        position: {
            startIdx: 31, endIdx: 41.4, triggerIdx: 31,
            direction: "LONG", entryPrice: 37, slPrice: 19, tpPrice: 82, rrLabel: "2.5R",
        },
    },

    "pending-snr": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "2.0R",
        candles: buildContinuousCandles(
            42,
            [
                41, 33, 35, 34, 37, 36, 35, 28, 52, 71,
                80, 79, 82, 70, 71, 60, 59, 61, 50, 49,
                51, 43, 42, 40, 39, 41, 54, 53, 64, 63,
                70, 69, 71, 80, 87, 86, 89, 88, 90, 88,
            ],
            {
                7: { h: 36, l: 25 }, // Engulfed bearish candle (Open = 35!)
                8: { l: 24, h: 53 }, // Dominant bullish impulse launch
                9: { h: 72 },
                25: { l: 34.8 }, // Exact 1st-touch fill on Pending SNR (35)
            }
        ),
        levels: [
            { startIdx: 7, endIdx: 28, price: 35, tone: "gold", badge: "Fresh S/R (1st Touch)", badgeIdx: 16.5, badgePos: "below" },
        ],
        callouts: [{ idx: 10, price: 80, label: "STRONG PUSH", tone: "emerald", pos: "above" }],
        position: {
            startIdx: 25, endIdx: 39.4, triggerIdx: 25,
            direction: "LONG", entryPrice: 35, slPrice: 15, tpPrice: 75, rrLabel: "2.0R",
        },
    },

    "msnr-qml": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "SHORT",
        rrLabel: "2.5R",
        showLineOverlay: true,
        candles: buildContinuousCandles(
            26,
            [
                38, 37, 51, 50, 66, 68, 55, 53, 55, 45,
                46, 59, 60, 74, 73, 81, 67, 68, 50, 35,
                30, 32, 31, 42, 41, 53, 52, 62, 61, 63,
                66, 52, 53, 41, 40, 29, 30, 23, 24, 16,
            ],
            {
                5: { h: 71 }, // Left Shoulder (Body = 68)
                15: { h: 85 }, // Quasimodo Head below SL (88)
                30: { h: 70 }, // Retest of QML Body = 68
            }
        ),
        levels: [
            { startIdx: 5, endIdx: 32, price: 68, tone: "cyan", dashed: true, badge: "QML SELL LINE", badgeIdx: 22.5, badgePos: "above" },
        ],
        callouts: [
            { idx: 5, price: 72, label: "LS", tone: "cyan", pos: "above" },
            { idx: 15, price: 85, label: "Head", tone: "red", pos: "above" },
        ],
        position: {
            startIdx: 30, endIdx: 39.4, triggerIdx: 30,
            direction: "SHORT", entryPrice: 68, slPrice: 88, tpPrice: 18, rrLabel: "2.5R",
        },
    },

    "fib-ote": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "SHORT",
        rrLabel: "3.0R",
        candles: buildContinuousCandles(
            40,
            [
                52, 51, 63, 65, 64, 59, 58, 72, 71, 82,
                83, 81, 67, 68, 49, 35, 36, 24, 25, 18,
                30, 29, 41, 40, 52, 53, 62, 64, 69, 55,
                56, 43, 44, 32, 33, 25, 24, 21, 22, 15,
            ],
            {
                6: { l: 56 }, // Last HL before CHoCH
                10: { h: 86 }, // Fib 1.00 Swing High
                19: { l: 16 }, // Fib 0.00 Swing Low
                28: { h: 72 }, // OTE 0.618-0.79 tap
            }
        ),
        zones: [
            { startIdx: 19, endIdx: 31, topPrice: 72, bottomPrice: 59, tone: "gold", label: "FIB 0.62–0.79" },
        ],
        fibRuler: {
            startIdx: 19,
            endIdx: 31,
            levels: [
                { label: "1.00", price: 86 },
                { label: "0.79", price: 71 },
                { label: "0.62", price: 59 },
                { label: "0.50", price: 51 },
                { label: "0.00", price: 16 },
            ],
        },
        levels: [
            { startIdx: 6, endIdx: 15, price: 56, tone: "red", dashed: true, badge: "CHoCH", badgeIdx: 10, badgePos: "below" },
        ],
        position: {
            startIdx: 28, endIdx: 39.4, triggerIdx: 28,
            direction: "SHORT", entryPrice: 70, slPrice: 88, tpPrice: 16, rrLabel: "3.0R",
        },
    },

    "liquidity-sweep": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "SHORT",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            88,
            [
                78, 79, 65, 53, 46, 56, 55, 63, 65, 52,
                51, 46, 58, 59, 65, 52, 51, 46, 57, 58,
                49, 50, 65, 60, 61, 65, 62, 49, 50, 38,
                39, 31, 30, 32, 24, 23, 25, 18, 17, 19,
                12, 11,
            ],
            {
                3: { h: 65.5 },
                4: { l: 44 },
                8: { h: 67 },
                9: { h: 65.5 },
                11: { l: 44 },
                14: { h: 67 },
                15: { h: 65.5 },
                17: { l: 44 },
                22: { h: 67 },
                23: { h: 65.5 },
                25: { h: 66 },
                26: { h: 80, l: 60 }, // Bearish Liquidity Sweep wick above 67 + close inside at 62
                27: { h: 63 },
            }
        ),
        levels: [
            { startIdx: 6, endIdx: 27, price: 67, tone: "gold", dashed: true, badge: "EQUAL HIGHS", badgeIdx: 15, badgePos: "above" },
            { startIdx: 4, endIdx: 30, price: 44, tone: "slate", dashed: true },
        ],
        callouts: [{ idx: 26, price: 80, label: "LIQUIDITY SWEEP", tone: "red", pos: "above" }],
        position: {
            startIdx: 27, endIdx: 41.4, triggerIdx: 27,
            direction: "SHORT", entryPrice: 62, slPrice: 82, tpPrice: 12, rrLabel: "2.5R",
        },
    },

    "engulfing-411": {
        symbol: "XAUUSD",
        timeframe: "4h",
        priceBase: 3600,
        priceSpan: 80,
        direction: "LONG",
        rrLabel: "3.0R",
        candles: buildContinuousCandles(
            42,
            [
                40, 32, 34, 33, 25, 22, 39, 51, 50, 58,
                57, 70, 69, 77, 79, 78, 82, 68, 69, 57,
                58, 46, 47, 38, 39, 36, 33, 47, 46, 60,
                59, 72, 71, 81, 80, 87, 88, 86, 90, 92,
            ],
            {
                5: { l: 19, h: 31 }, // Engulfed base candle
                6: { l: 18, h: 40 }, // Fresh Bullish Engulfing
                26: { l: 28 }, // Pullback tap into Fresh Engulfing zone
                39: { h: 94 },
            }
        ),
        zones: [
            { startIdx: 4, endIdx: 28, topPrice: 32, bottomPrice: 18, tone: "blue", label: "BASE BUY" },
        ],
        levels: [
            { startIdx: 0, endIdx: 9.5, price: 46, tone: "cyan", dashed: true, badge: "BOS #1", badgeIdx: 4, badgePos: "above" },
            { startIdx: 8, endIdx: 13.5, price: 62, tone: "emerald", dashed: true, badge: "BOS #2", badgeIdx: 10.5, badgePos: "above" },
        ],
        position: {
            startIdx: 26, endIdx: 39.4, triggerIdx: 26,
            direction: "LONG", entryPrice: 32, slPrice: 12, tpPrice: 92, rrLabel: "3.0R",
        },
    },

    "london-sweep": {
        symbol: "XAUUSD",
        timeframe: "15m",
        priceBase: 3625,
        priceSpan: 30,
        direction: "LONG",
        rrLabel: "3.0R",
        candles: buildContinuousCandles(
            56,
            [
                68, 72, 58, 48, 49, 64, 71, 70, 54, 49,
                50, 63, 55, 56, 48, 32, 35, 34, 60, 66,
                68, 63, 64, 55, 56, 49, 50, 44, 47, 58,
                57, 69, 68, 77, 76, 83, 82, 86, 89, 88,
            ],
            {
                0: { l: 54, h: 71 },
                1: { l: 66, h: 74 },
                2: { l: 56, h: 73 },
                3: { l: 46, h: 60 },
                4: { l: 46.5, h: 52 },
                5: { l: 48, h: 66 },
                6: { l: 62, h: 74 },
                7: { l: 67, h: 73.5 },
                8: { l: 52, h: 71 },
                9: { l: 46, h: 56 },
                10: { l: 47, h: 53 },
                11: { l: 49, h: 66 },
                12: { l: 53, h: 65 },
                13: { l: 53, h: 58 }, // Pre-sweep M15 swing high
                14: { l: 46, h: 57 },
                15: { l: 31, h: 49 },
                16: { l: 26, h: 36 }, // London Open Liquidity Sweep below Asian Low (46)
                17: { l: 31, h: 36 }, // FVG candle 1 top = 36
                18: { l: 33, h: 61 }, // M15 bullish breakout body close above 58
                19: { l: 44, h: 68 }, // FVG candle 3 bottom = 44 (leaves open 36..44 FVG)
                20: { l: 64, h: 70 },
                21: { l: 61, h: 69 },
                22: { l: 61, h: 66 },
                23: { l: 53, h: 65 },
                24: { l: 53, h: 58 },
                25: { l: 47, h: 57 },
                26: { l: 47.5, h: 52 },
                27: { l: 42.5, h: 51 },
                28: { l: 39.5, h: 49 }, // Exact 50% FVG fill at 40
                29: { l: 46, h: 60 },
                30: { l: 55, h: 60 },
                31: { l: 56, h: 71 },
                32: { l: 66, h: 71 },
                33: { l: 67, h: 79 },
                34: { l: 74, h: 79 },
                35: { l: 75, h: 85 },
                36: { l: 80, h: 85 },
                37: { l: 81, h: 87.5 },
                38: { l: 85, h: 90 },
                39: { l: 86, h: 90 },
            }
        ),
        zones: [
            { startIdx: 0, endIdx: 14, topPrice: 74, bottomPrice: 46, tone: "slate", label: "ASIAN RANGE", dashed: true },
            { startIdx: 17, endIdx: 30, topPrice: 44, bottomPrice: 36, tone: "emerald", label: "50% FVG" },
        ],
        levels: [
            { startIdx: 13, endIdx: 19.5, price: 58, tone: "cyan", dashed: true, badge: "M15 BREAK", badgeIdx: 15.8, badgePos: "above" },
        ],
        callouts: [{ idx: 16, price: 26, label: "LIQUIDITY SWEEP", tone: "red", pos: "below" }],
        position: {
            startIdx: 28, endIdx: 39.4, triggerIdx: 28,
            direction: "LONG", entryPrice: 40, slPrice: 24, tpPrice: 88, rrLabel: "3.0R",
        },
    },

    "break-retest": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "LONG",
        rrLabel: "2.5R",
        candles: buildContinuousCandles(
            18,
            [
                29, 28, 41, 40, 50, 41, 35, 36, 45, 44,
                51, 45, 63, 75, 74, 78, 77, 67, 68, 60,
                61, 56, 57, 54, 56, 68, 67, 77, 76, 84,
                83, 87, 90, 89, 93, 92,
            ],
            {
                0: { l: 16, h: 31 },
                1: { l: 26, h: 31 },
                2: { l: 27, h: 43 },
                3: { l: 38, h: 43 },
                4: { l: 39, h: 52 }, // 1st resistance test at 52
                5: { l: 39, h: 52 },
                6: { l: 33, h: 42 },
                7: { l: 33.5, h: 38 },
                8: { l: 35, h: 47 },
                9: { l: 42, h: 47 },
                10: { l: 43, h: 52 }, // 2nd resistance test at 52
                11: { l: 44, h: 52 }, // Last bearish (red) base candle (51 -> 45) enclosed 100% by FLIP ZONE (BUY)
                12: { l: 44.5, h: 65 }, // Strong bullish breakout body close above 52
                13: { l: 62, h: 77 },
                14: { l: 72, h: 77 },
                15: { l: 73, h: 80 },
                16: { l: 75, h: 79 },
                17: { l: 65, h: 78 },
                18: { l: 65.5, h: 70 },
                19: { l: 58, h: 69 },
                20: { l: 58.5, h: 63 },
                21: { l: 54.5, h: 62 },
                22: { l: 55, h: 59 },
                23: { l: 53, h: 58 },
                24: { l: 46, h: 57.5 }, // Bullish Pinbar rejection inside FLIP ZONE (BUY) (44..52)
                25: { l: 55, h: 70 },
                26: { l: 65, h: 70 },
                27: { l: 66, h: 79 },
                28: { l: 74, h: 79 },
                29: { l: 75, h: 86 },
                30: { l: 81, h: 86 },
                31: { l: 82, h: 89 },
                32: { l: 86, h: 91.5 },
                33: { l: 87, h: 91.5 },
                34: { l: 88, h: 94.5 },
                35: { l: 90, h: 94 },
            }
        ),
        zones: [
            { startIdx: 11, endIdx: 27, topPrice: 52, bottomPrice: 44, tone: "blue", label: "FLIP ZONE (BUY)" },
        ],
        levels: [
            { startIdx: 4, endIdx: 12, price: 52, tone: "slate", dashed: true },
        ],
        callouts: [
            { idx: 15, price: 80, label: "Breakout", tone: "emerald", pos: "above" },
            { idx: 24, price: 45, label: "Pinbar", tone: "gold", pos: "below" },
        ],
        position: {
            startIdx: 24, endIdx: 35.4, triggerIdx: 24,
            direction: "LONG", entryPrice: 52, slPrice: 36, tpPrice: 92, rrLabel: "2.5R",
        },
    },

    "range-squeeze": {
        symbol: "XAUUSD",
        timeframe: "15m",
        priceBase: 3625,
        priceSpan: 30,
        direction: "LONG",
        rrLabel: "2.0R",
        candles: buildContinuousCandles(
            32,
            [
                39, 27, 40, 39, 28, 41, 42, 31, 30, 40,
                39, 29, 31, 30, 41, 42, 38, 44, 62, 68,
                67, 69, 58, 59, 51, 50, 62, 61, 69, 68,
                73, 72, 74, 78, 77, 79, 77,
            ],
            {
                1: { l: 24 },
                17: { h: 46.5 },
                18: { h: 63, l: 43 }, // Expansion candle closing cleanly outside Asian box (48)
                25: { l: 47.5 }, // First retest of Asian box top (48)
                35: { h: 82 },
            }
        ),
        zones: [
            { startIdx: 0, endIdx: 17, topPrice: 48, bottomPrice: 20, tone: "gold", label: "ASIAN SIDEWAYS", dashed: true },
        ],
        levels: [
            { startIdx: 17, endIdx: 27, price: 34, tone: "red", dashed: true, badge: "50% MID STOP", badgeIdx: 21.5, badgePos: "below" },
        ],
        position: {
            startIdx: 25, endIdx: 36.4, triggerIdx: 25,
            direction: "LONG", entryPrice: 48, slPrice: 34, tpPrice: 76, rrLabel: "2.0R",
        },
    },

    "supply-demand-flip": {
        symbol: "XAUUSD",
        timeframe: "1h",
        priceBase: 3615,
        priceSpan: 50,
        direction: "SHORT",
        rrLabel: "3.0R",
        candles: buildContinuousCandles(
            82,
            [
                71, 70, 61, 59, 69, 77, 76, 84, 85, 83,
                75, 76, 69, 48, 34, 28, 30, 24, 34, 33,
                44, 43, 51, 50, 54, 56, 44, 45, 34, 33,
                25, 26, 20, 19, 21, 14,
            ],
            {
                3: { l: 56 }, // Initial bounce off Demand (56..63)
                13: { h: 70, l: 47 }, // Violent Marubozu slicing straight through Demand
                14: { h: 49, l: 33 },
                25: { h: 61.5 }, // Pullback test into Flipped Supply (SBR)
            }
        ),
        zones: [
            { startIdx: 0, endIdx: 12.5, topPrice: 63, bottomPrice: 56, tone: "emerald", label: "DEMAND" },
            { startIdx: 13.5, endIdx: 28, topPrice: 63, bottomPrice: 56, tone: "red", label: "FLIP ZONE (SELL)" },
        ],
        callouts: [{ idx: 14, price: 31, label: "STRONG BREAK", tone: "red", pos: "below" }],
        position: {
            startIdx: 25, endIdx: 35.4, triggerIdx: 25,
            direction: "SHORT", entryPrice: 57, slPrice: 71, tpPrice: 15, rrLabel: "3.0R",
        },
    },

    "silver-bullet": {
        symbol: "XAUUSD",
        timeframe: "5m",
        priceBase: 3630,
        priceSpan: 20,
        direction: "LONG",
        rrLabel: "2.0R",
        candles: buildContinuousCandles(
            60,
            [
                50, 49, 53, 43, 41, 47, 52, 51, 44, 45,
                42, 35, 28, 36, 52, 67, 71, 70, 73, 61,
                62, 53, 52, 46, 44, 58, 57, 70, 69, 79,
                78, 84, 87, 86, 90, 89,
            ],
            {
                4: { l: 38 }, // Pre-10am session SSL
                12: { l: 22 }, // 10:05 AM NY Sweep of SSL
                13: { h: 37 },
                14: { l: 34, h: 53 }, // Displacement candle
                15: { l: 47 }, // Clean 36..47 Silver Bullet FVG
                24: { l: 41.5 }, // Limit fill inside FVG
            }
        ),
        timeBand: { startIdx: 10, endIdx: 32, label: "10:00–11:00 NY WINDOW" },
        zones: [
            { startIdx: 13, endIdx: 26, topPrice: 47, bottomPrice: 36, tone: "cyan", label: "M5 FVG" },
        ],
        levels: [
            { startIdx: 3, endIdx: 13, price: 38, tone: "red", dashed: true, badge: "SESSION LOW", badgeIdx: 7.5, badgePos: "below" },
        ],
        position: {
            startIdx: 24, endIdx: 35.4, triggerIdx: 24,
            direction: "LONG", entryPrice: 42, slPrice: 20, tpPrice: 86, rrLabel: "2.0R",
        },
    },
};
