import type { PlaybookSchematicType } from "@/lib/strategies/playbook-presets";
import { buildContinuousCandles, type CandleBar } from "./schematic-candle-builder";
import { ACADEMY_SCHEMATIC_SCENES } from "./schematic-academy-scenes";
import { EXTENDED_SCHEMATIC_SCENES } from "./schematic-extended-scenes";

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
        callouts: [{ idx: 13, price: 12, label: "SSL Sweep", tone: "red", pos: "below" }],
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
            78,
            [
                65, 66, 53, 52, 45, 57, 56, 65, 51, 49,
                46, 58, 59, 65, 52, 51, 46, 59, 60, 58,
                49, 50, 65, 62, 62, 56, 43, 44, 33, 32,
                34, 25, 24, 26, 19, 18, 20, 13,
            ],
            {
                7: { h: 67 },
                13: { h: 67 },
                22: { h: 67 },
                24: { h: 81, l: 57 }, // Counter-trend XAUUSD Liquidity Raid wick above 67 + close inside
            }
        ),
        levels: [
            { startIdx: 5, endIdx: 25, price: 67, tone: "gold", dashed: true, badge: "EQUAL HIGHS", badgeIdx: 14, badgePos: "above" },
            { startIdx: 5, endIdx: 28, price: 44, tone: "slate", dashed: true },
        ],
        callouts: [{ idx: 24, price: 81, label: "STOP SWEEP", tone: "red", pos: "above" }],
        position: {
            startIdx: 25, endIdx: 37.4, triggerIdx: 25,
            direction: "SHORT", entryPrice: 64, slPrice: 84, tpPrice: 14, rrLabel: "2.5R",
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
            52,
            [
                59, 60, 50, 49, 58, 60, 59, 49, 48, 59,
                61, 60, 50, 51, 48, 42, 31, 36, 49, 66,
                68, 67, 73, 61, 60, 52, 53, 45, 42, 56,
                55, 69, 68, 78, 77, 84, 83, 85, 89, 89,
            ],
            {
                16: { l: 26 }, // London Open Liquidity Sweep below Asian Low (46)
                17: { h: 38 },
                18: { l: 34, h: 50 }, // M15 Displacement
                19: { l: 46 }, // Leaves 36..46 FVG
                28: { l: 39.5 }, // FVG retest fill at 40
            }
        ),
        zones: [
            { startIdx: 0, endIdx: 14, topPrice: 64, bottomPrice: 46, tone: "slate", label: "ASIAN RANGE (54P)", dashed: true },
            { startIdx: 17, endIdx: 30, topPrice: 46, bottomPrice: 36, tone: "emerald", label: "50% FVG" },
        ],
        levels: [
            { startIdx: 12, endIdx: 19.5, price: 56, tone: "cyan", dashed: true, badge: "M15 BREAK", badgeIdx: 15.8, badgePos: "above" },
        ],
        callouts: [{ idx: 16, price: 26, label: "London Sweep", tone: "red", pos: "below" }],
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
                29, 28, 39, 40, 48, 50, 41, 40, 42, 49,
                50, 42, 41, 48, 64, 76, 75, 78, 77, 65,
                66, 57, 58, 55, 56, 68, 67, 77, 76, 84,
                83, 86, 89, 88, 92, 91,
            ],
            {
                5: { h: 52 },
                10: { h: 52 },
                14: { h: 65, l: 47 }, // Clean breakout candle
                24: { l: 47.5, h: 57 }, // Pinbar rejection on flipped support (52)
                34: { h: 94 },
            }
        ),
        zones: [
            { startIdx: 2, endIdx: 27, topPrice: 53, bottomPrice: 46, tone: "blue", label: "FLIP ZONE (BUY)" },
        ],
        callouts: [
            { idx: 15, price: 78, label: "Breakout", tone: "emerald", pos: "above" },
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
            { startIdx: 0, endIdx: 17, topPrice: 48, bottomPrice: 20, tone: "gold", label: "ASIAN SIDEWAYS (84P < 100P)", dashed: true },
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
