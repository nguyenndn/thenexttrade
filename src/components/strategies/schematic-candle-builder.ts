export interface CandleBar {
    o: number;
    h: number;
    l: number;
    c: number;
}

export interface WickOverride {
    h?: number;
    l?: number;
}

function computeRegimeWicks(idx: number, rawBody: number): { upper: number; lower: number } {
    if (rawBody <= 2.2) {
        const longShadow = 1.8 + ((idx * 7 + 1) % 5) * 0.72;
        const shortShadow = 0.8 + ((idx * 11 + 3) % 4) * 0.55;
        return idx % 2 === 0
            ? { upper: longShadow, lower: shortShadow }
            : { upper: shortShadow, lower: longShadow };
    }

    if (rawBody > 10.5) {
        const tight = 0.4 + ((idx * 7 + 2) % 3) * 0.28;
        const modest = 1.0 + ((idx * 11 + 4) % 4) * 0.36;
        return idx % 2 === 0
            ? { upper: modest, lower: tight }
            : { upper: tight, lower: modest };
    }

    const shavedSlot = (idx * 3 + 1) % 5;
    const shaved = 0.35 + ((idx * 7) % 3) * 0.25;
    const tall = 1.8 + ((idx * 11 + 1) % 5) * 0.45;
    const small = 1.0 + ((idx * 7 + 2) % 4) * 0.35;

    if (shavedSlot === 0) return { upper: shaved, lower: tall };
    if (shavedSlot === 1) return { upper: tall, lower: shaved };
    return (idx * 13 + 5) % 2 === 0
        ? { upper: tall, lower: small }
        : { upper: small, lower: tall };
}

/**
 * Builds a realistic, strictly continuous Forex/CFD OHLC series where every
 * candle opens at the exact close of the previous candle (`o[i] === c[i - 1]`).
 */
export function buildContinuousCandles(
    initialOpen: number,
    closes: number[],
    wickOverrides: Record<number, WickOverride> = {}
): CandleBar[] {
    return closes.map((close, idx) => {
        const open = idx === 0 ? initialOpen : closes[idx - 1];
        const topBody = Math.max(open, close);
        const botBody = Math.min(open, close);
        const rawBody = Math.abs(close - open);

        const { upper, lower } = computeRegimeWicks(idx, rawBody);
        const defaultHigh = Math.min(98, topBody + upper);
        const defaultLow = Math.max(2, botBody - lower);

        const ov = wickOverrides[idx];
        const h = ov?.h !== undefined ? Math.max(topBody, ov.h) : defaultHigh;
        const l = ov?.l !== undefined ? Math.min(botBody, ov.l) : defaultLow;

        return { o: open, h, l, c: close };
    });
}

export function getDefaultXauWindow(timeframe: string): {
    priceBase: number;
    priceSpan: number;
} {
    if (timeframe === "5m") return { priceBase: 3630, priceSpan: 20 };
    if (timeframe === "1h") return { priceBase: 3615, priceSpan: 50 };
    if (timeframe === "4h") return { priceBase: 3600, priceSpan: 80 };
    return { priceBase: 3625, priceSpan: 30 };
}

export function normToScenePrice(
    normPrice: number,
    priceBase: number,
    priceSpan: number
): number {
    return priceBase + (normPrice / 100) * priceSpan;
}

/**
 * Standard 2-decimal XAUUSD pip math: $1.00 price move = 10 pips (100 points), $0.10 = 1 pip.
 */
export function calculateGoldPips(priceA: number, priceB: number): number {
    return Math.round(Math.abs(priceB - priceA) * 10);
}

/**
 * Formats normalized 0..100 chart price into realistic TradingView Y-axis ticks per symbol.
 */
export function formatAxisPrice(
    symbol: string,
    normPrice: number,
    priceBase = 3625,
    priceSpan = 30
): string {
    if (symbol === "XAUUSD") {
        return normToScenePrice(normPrice, priceBase, priceSpan).toFixed(2);
    }
    const ratio = normPrice / 100;
    if (symbol === "US30") {
        return Math.round(43800 + ratio * 420).toString();
    }
    if (symbol === "GBPUSD") {
        return (1.2615 + ratio * 0.0095).toFixed(4);
    }
    return (1.0815 + ratio * 0.0085).toFixed(4);
}
