import type { CandlestickData, Time } from "lightweight-charts";

export interface RealisticCandleParams {
    entryPrice: number;
    exitPrice: number;
    type: "BUY" | "SELL";
    isWin: boolean;
    seed: string;
    entryDate?: string | null;
    exitDate?: string | null;
    stopLoss?: number | null;
    takeProfit?: number | null;
}

export interface GeneratedChartSeries {
    candles: CandlestickData<Time>[];
    entryIndex: number;
    exitIndex: number;
    precision: number;
}

export interface PillPosition {
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface OverlayPillLayoutInput {
    containerWidth: number;
    containerHeight: number;
    entryX: number;
    entryY: number;
    exitX: number;
    exitY: number;
    entryText: string;
    exitText: string;
    rrText?: string | null;
}

export interface OverlayPillLayout {
    entry: PillPosition;
    exit: PillPosition;
    rr: PillPosition | null;
}

interface SeededPrng {
    next: () => number;
    nextGaussian: () => number;
}

function fnv1a32(input: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

function createSeededPrng(seedKey: string): SeededPrng {
    let state = fnv1a32(seedKey) || 0x9e3779b9;

    const next = (): number => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const nextGaussian = (): number => {
        const u1 = Math.max(next(), 1e-12);
        const u2 = next();
        const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        return Math.max(-2.6, Math.min(2.6, z));
    };

    return { next, nextGaussian };
}

/**
 * Count up to 5 significant fractional decimals on a numeric price.
 */
export function countSignificantDecimals(value: number): number {
    if (!Number.isFinite(value)) return 2;
    const str = String(value);
    if (str.includes("e-")) {
        const exp = Number(str.split("e-")[1]);
        return Number.isFinite(exp) ? Math.min(exp, 5) : 2;
    }
    const dotIdx = str.indexOf(".");
    return dotIdx === -1 ? 0 : Math.min(str.length - dotIdx - 1, 5);
}

/**
 * Format a numeric price cleanly, preserving up to 5 decimals or defaulting integers to 2 decimals.
 */
export function getCleanPriceText(price: number): string {
    if (!Number.isFinite(price)) return "0";
    const decimals = countSignificantDecimals(price);
    return decimals > 0 ? price.toFixed(decimals) : price.toFixed(2);
}

/**
 * Derive lead-in, active-trade, lead-out candle counts and bar interval from trade timestamps.
 */
export function calcCandleParams(
    entryDate?: string | null,
    exitDate?: string | null
): { leadIn: number; tradeCandles: number; leadOut: number; intervalSec: number } {
    const leadIn = 10;
    const leadOut = 7;

    if (!entryDate || !exitDate) {
        return { leadIn, tradeCandles: 24, leadOut, intervalSec: 300 };
    }

    const entryMs = new Date(entryDate).getTime();
    const exitMs = new Date(exitDate).getTime();
    if (!Number.isFinite(entryMs) || !Number.isFinite(exitMs) || exitMs < entryMs) {
        return { leadIn, tradeCandles: 24, leadOut, intervalSec: 300 };
    }

    const durationMs = exitMs - entryMs;
    const durationMin = Math.max(durationMs / 60000, 1);

    let tradeCandles: number;
    if (durationMin <= 5) {
        tradeCandles = 18;
    } else if (durationMin <= 30) {
        tradeCandles = 22;
    } else if (durationMin <= 120) {
        tradeCandles = 26;
    } else if (durationMin <= 480) {
        tradeCandles = 28;
    } else {
        tradeCandles = 24;
    }

    const intervalSec = Math.max(
        Math.floor(durationMs / 1000 / tradeCandles),
        15
    );

    return { leadIn, tradeCandles, leadOut, intervalSec };
}

function clampToBounds(
    value: number,
    minBound: number | null,
    maxBound: number | null
): number {
    if (minBound !== null && maxBound !== null && minBound > maxBound) {
        return value;
    }
    let result = value;
    if (minBound !== null) {
        result = Math.max(result, minBound);
    }
    if (maxBound !== null) {
        result = Math.min(result, maxBound);
    }
    return result;
}

/**
 * Generate a deterministic 4-phase OHLC candlestick series anchored to entry/exit prices and SL/TP corridors.
 */
export function generateRealisticCandles(
    params: RealisticCandleParams
): GeneratedChartSeries {
    const {
        entryPrice,
        exitPrice,
        type,
        isWin,
        seed,
        entryDate,
        exitDate,
        stopLoss,
        takeProfit,
    } = params;

    const prng = createSeededPrng(`${seed}|${entryPrice}|${exitPrice}|${type}`);
    const precision = Math.max(
        2,
        countSignificantDecimals(entryPrice),
        countSignificantDecimals(exitPrice)
    );
    const factor = 10 ** precision;
    const tick = 1 / factor;
    const roundPrice = (v: number): number => Math.round(v * factor) / factor;

    const roundedEntry = roundPrice(entryPrice);
    const roundedExit = roundPrice(exitPrice);

    const { leadIn, tradeCandles, leadOut, intervalSec } = calcCandleParams(
        entryDate,
        exitDate
    );
    const totalCandles = leadIn + tradeCandles + leadOut;
    const entryIndex = leadIn;
    const exitIndex = leadIn + tradeCandles - 1;

    const isBuy = type === "BUY";
    const dir = isBuy ? 1 : -1;
    const priceDelta = exitPrice - entryPrice;
    const priceRange = Math.abs(priceDelta);
    const baseAtr = Math.max(
        (priceRange / Math.sqrt(tradeCandles)) * 0.42,
        Math.abs(entryPrice) * 0.00018,
        2 / factor
    );

    const hasValidSL =
        typeof stopLoss === "number" &&
        Number.isFinite(stopLoss) &&
        (isBuy ? stopLoss < entryPrice : stopLoss > entryPrice) &&
        Math.abs(entryPrice - stopLoss) > 2 / factor;
    const hasValidTP =
        typeof takeProfit === "number" &&
        Number.isFinite(takeProfit) &&
        (isBuy ? takeProfit > entryPrice : takeProfit < entryPrice) &&
        Math.abs(takeProfit - entryPrice) > 2 / factor;
    const hitSL =
        hasValidSL &&
        !isWin &&
        (isBuy
            ? exitPrice <= (stopLoss as number) + 2 / factor
            : exitPrice >= (stopLoss as number) - 2 / factor);

    const slBuffer = hasValidSL
        ? Math.min(Math.abs(entryPrice - (stopLoss as number)) * 0.12, baseAtr * 0.35)
        : 0;
    const tpBuffer = hasValidTP
        ? Math.min(Math.abs((takeProfit as number) - entryPrice) * 0.08, baseAtr * 0.3)
        : 0;

    const slFloor = hasValidSL && isBuy ? roundPrice((stopLoss as number) + slBuffer) : null;
    const slCeil = hasValidSL && !isBuy ? roundPrice((stopLoss as number) - slBuffer) : null;
    const tpCeil = hasValidTP && isBuy ? roundPrice((takeProfit as number) - tpBuffer) : null;
    const tpFloor = hasValidTP && !isBuy ? roundPrice((takeProfit as number) + tpBuffer) : null;

    const getCorridorBounds = (
        barIdx: number
    ): { minBound: number | null; maxBound: number | null } => {
        if (barIdx < entryIndex || barIdx > exitIndex) {
            return { minBound: null, maxBound: null };
        }
        let minBound: number | null = null;
        let maxBound: number | null = null;

        if (hasValidSL && (!hitSL || barIdx < exitIndex)) {
            if (slFloor !== null) {
                minBound = slFloor;
            }
            if (slCeil !== null) {
                maxBound = slCeil;
            }
        }
        if (hasValidTP && barIdx < exitIndex) {
            if (tpCeil !== null) {
                maxBound = maxBound !== null ? Math.min(maxBound, tpCeil) : tpCeil;
            }
            if (tpFloor !== null) {
                minBound = minBound !== null ? Math.max(minBound, tpFloor) : tpFloor;
            }
        }
        return { minBound, maxBound };
    };

    const parsedEntrySec = entryDate
        ? Math.floor(new Date(entryDate).getTime() / 1000)
        : 1704067200;
    const baseEntrySec = Number.isFinite(parsedEntrySec) ? parsedEntrySec : 1704067200;
    const startSec = baseEntrySec - leadIn * intervalSec;

    // Pre-draw Phase 3 structural parameters so PRNG flow stays consistent per bar
    const w1Ratio = 0.45 + prng.next() * 0.13;
    const w2RetraceFrac = 0.22 + prng.next() * 0.16;
    const w1Peak = entryPrice + priceDelta * w1Ratio;
    const w2Trough = w1Peak - (w1Peak - entryPrice) * w2RetraceFrac;

    const lossUsesHeadfake = prng.next() < 0.58;
    const headfakeAmp = baseAtr * (0.7 + prng.next() * 0.7);
    const rawHeadfakePeak = entryPrice + dir * headfakeAmp;
    const headfakePeak = clampToBounds(
        rawHeadfakePeak,
        isBuy ? slFloor : tpFloor,
        isBuy ? tpCeil : slCeil
    );
    const chopMid = clampToBounds(
        entryPrice + dir * baseAtr * 0.15,
        isBuy ? slFloor : tpFloor,
        isBuy ? tpCeil : slCeil
    );

    const beSwingSign = prng.next() < 0.65 ? dir : -dir;
    const beSwingPeak = clampToBounds(
        entryPrice + beSwingSign * baseAtr * (1.0 + prng.next() * 0.8),
        isBuy ? slFloor : tpFloor,
        isBuy ? tpCeil : slCeil
    );

    // Phase 1 initial anchor approaching entryPrice from opposite/pullback side
    const leadStartBias = dir * baseAtr * (1.6 + prng.next() * 1.5);
    const leadMidTarget = entryPrice + dir * baseAtr * (0.45 + prng.next() * 0.45);
    let prevClose = roundPrice(entryPrice + leadStartBias);
    let entryClose = roundedEntry;
    let volState = 1.0;
    let regimeMult = 1.0;

    const candles: CandlestickData<Time>[] = [];
    const activeSpan = Math.max(exitIndex - entryIndex, 1);

    for (let i = 0; i < totalCandles; i++) {
        const open = prevClose;
        const { minBound, maxBound } = getCorridorBounds(i);
        let close: number;
        let isRejectionBar = false;

        if (i < entryIndex) {
            // Phase 1: Lead-in natural pullback/sweep into entryPrice
            if (prng.next() < 0.25) {
                regimeMult = regimeMult < 1 ? 1.45 : 0.55;
            }
            volState = 0.65 * volState + 0.35 * regimeMult;
            const barAtr = baseAtr * volState;

            if (i === entryIndex - 1) {
                close = roundedEntry;
            } else {
                const t = (i + 1) / leadIn;
                const target =
                    t < 0.5
                        ? entryPrice + leadStartBias * (1 - t * 1.35)
                        : leadMidTarget + (entryPrice - leadMidTarget) * ((t - 0.5) / 0.5);
                const noise = prng.nextGaussian() * barAtr * 0.42;
                close = roundPrice(open + (target - open) * 0.68 + noise);

                if (i === entryIndex - 2 && close === roundedEntry) {
                    close = roundPrice(
                        roundedEntry + dir * Math.max(tick, barAtr * 0.25)
                    );
                }
            }
        } else if (i === entryIndex) {
            // Phase 2: Entry candle anchored at entryPrice with rejection wick opposite entry side
            regimeMult = 1.45;
            volState = 0.65 * volState + 0.35 * regimeMult;
            isRejectionBar = true;

            const entryStep =
                priceRange > baseAtr * 0.5
                    ? dir * Math.min(baseAtr * (0.28 + prng.next() * 0.42), Math.max(priceRange * 0.22, baseAtr * 0.35))
                    : dir * baseAtr * (0.22 + prng.next() * 0.25);

            const rawClose = roundPrice(open + entryStep);
            close = roundPrice(clampToBounds(rawClose, minBound, maxBound));

            if (close === open) {
                const nudged = roundPrice(
                    clampToBounds(open + dir * Math.max(tick, baseAtr * 0.2), minBound, maxBound)
                );
                if (nudged !== open) {
                    close = nudged;
                }
            }
            entryClose = close;
        } else if (i <= exitIndex) {
            // Phase 3: Active trade piecewise wave structure
            const progress = (i - entryIndex) / activeSpan;
            let target = exitPrice;
            let noiseScale = 0.4;

            if (isWin && priceRange > baseAtr * 0.5) {
                if (progress <= 0.38) {
                    const u = progress / 0.38;
                    const eased = 1 - (1 - u) * (1 - u);
                    target = entryClose + (w1Peak - entryClose) * eased;
                    regimeMult = 1.45;
                    noiseScale = 0.42;
                } else if (progress <= 0.64) {
                    const u = (progress - 0.38) / 0.26;
                    const eased = 0.5 - 0.5 * Math.cos(Math.PI * u);
                    target = w1Peak + (w2Trough - w1Peak) * eased;
                    regimeMult = 0.55;
                    noiseScale = 0.25;
                } else {
                    const u = (progress - 0.64) / 0.36;
                    const eased =
                        u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
                    target = w2Trough + (exitPrice - w2Trough) * eased;
                    regimeMult = 1.45;
                    noiseScale = 0.42;
                }
            } else if (!isWin && priceRange > baseAtr * 0.5) {
                if (lossUsesHeadfake) {
                    if (progress <= 0.32) {
                        const u = progress / 0.32;
                        target =
                            entryClose +
                            (headfakePeak - entryClose) * Math.sin((u * Math.PI) / 2);
                        regimeMult = 1.15;
                        noiseScale = 0.34;
                    } else {
                        const u = (progress - 0.32) / 0.68;
                        const eased =
                            u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
                        target = headfakePeak + (exitPrice - headfakePeak) * eased;
                        regimeMult = 1.45;
                        noiseScale = 0.4;
                    }
                } else {
                    if (progress <= 0.45) {
                        const u = progress / 0.45;
                        target =
                            entryClose +
                            (chopMid - entryClose) * u +
                            Math.sin(u * Math.PI * 3) * baseAtr * 0.24;
                        regimeMult = 0.55;
                        noiseScale = 0.3;
                    } else {
                        const u = (progress - 0.45) / 0.55;
                        const eased = u * u * (3 - 2 * u);
                        target = chopMid + (exitPrice - chopMid) * eased;
                        regimeMult = 1.45;
                        noiseScale = 0.4;
                    }
                }
            } else {
                // Tight scalp / breakeven mini-swing
                if (progress <= 0.48) {
                    const u = progress / 0.48;
                    target =
                        entryClose +
                        (beSwingPeak - entryClose) * Math.sin((u * Math.PI) / 2);
                    regimeMult = 1.0;
                    noiseScale = 0.34;
                } else {
                    const u = (progress - 0.48) / 0.52;
                    const eased = u * u * (3 - 2 * u);
                    target = beSwingPeak + (exitPrice - beSwingPeak) * eased;
                    regimeMult = 0.85;
                    noiseScale = 0.28;
                }
            }

            volState = 0.65 * volState + 0.35 * regimeMult;
            const barAtr = baseAtr * volState;

            if (i === exitIndex) {
                close = roundedExit;
            } else {
                const noise = prng.nextGaussian() * barAtr * noiseScale;
                const rawClose = roundPrice(open + (target - open) * 0.72 + noise);
                close = roundPrice(clampToBounds(rawClose, minBound, maxBound));

                if (i === exitIndex - 1 && close === roundedExit) {
                    const awayDir = priceDelta >= 0 ? -1 : 1;
                    const attemptA = roundPrice(
                        clampToBounds(
                            roundedExit + awayDir * Math.max(tick, barAtr * 0.24),
                            minBound,
                            maxBound
                        )
                    );
                    const attemptB = roundPrice(
                        clampToBounds(
                            roundedExit - awayDir * Math.max(tick, barAtr * 0.24),
                            minBound,
                            maxBound
                        )
                    );
                    if (attemptA !== roundedExit) {
                        close = attemptA;
                    } else if (attemptB !== roundedExit) {
                        close = attemptB;
                    }
                }
            }
        } else {
            // Phase 4: Damped post-exit continuation / retest
            const k = i - exitIndex;
            const decay = Math.pow(0.84, k);
            if (prng.next() < 0.3) {
                regimeMult = regimeMult < 1 ? 1.45 : 0.55;
            }
            volState = 0.65 * volState + 0.35 * regimeMult;
            const barAtr = baseAtr * volState * decay;

            const postBias =
                k <= 2
                    ? (priceDelta !== 0 ? Math.sign(priceDelta) : dir) *
                      barAtr *
                      0.14
                    : (roundedExit - open) * 0.18;
            const noise = prng.nextGaussian() * barAtr * 0.42;
            close = roundPrice(open + postBias + noise);
        }

        // Prevent flat zero-body bars on non-pinned candles when corridor permits
        if (i !== entryIndex - 1 && i !== exitIndex && close === open) {
            const nudgeDir = prng.next() >= 0.5 ? 1 : -1;
            const nudge = Math.max(tick, roundPrice(baseAtr * 0.16));
            const nudgedA = roundPrice(clampToBounds(open + nudgeDir * nudge, minBound, maxBound));
            const nudgedB = roundPrice(clampToBounds(open - nudgeDir * nudge, minBound, maxBound));
            if (nudgedA !== open && !(i === exitIndex - 1 && nudgedA === roundedExit)) {
                close = nudgedA;
            } else if (nudgedB !== open && !(i === exitIndex - 1 && nudgedB === roundedExit)) {
                close = nudgedB;
            }
        }

        // Realistic asymmetric wick/body anatomy
        const effectiveAtr = baseAtr * volState;
        const bodySize = Math.abs(close - open);
        const isBull = close >= open;
        let wickUp: number;
        let wickDown: number;

        if (isRejectionBar) {
            const rejectionWick =
                (0.55 + Math.pow(prng.next(), 1.2) * 0.85) * effectiveAtr;
            const noseWick = (0.03 + prng.next() * 0.14) * effectiveAtr;
            if (isBuy) {
                wickDown = rejectionWick;
                wickUp = noseWick;
            } else {
                wickUp = rejectionWick;
                wickDown = noseWick;
            }
        } else if (bodySize > effectiveAtr * 0.85) {
            // Impulse marubozu-style bar
            const leadWick = (0.04 + prng.next() * 0.16) * effectiveAtr;
            const trailWick = (0.06 + prng.next() * 0.24) * effectiveAtr;
            wickUp = isBull ? leadWick : trailWick;
            wickDown = isBull ? trailWick : leadWick;
        } else if (bodySize < effectiveAtr * 0.3) {
            // Pin / indecision bar
            const dominantWick =
                (0.45 + Math.pow(prng.next(), 1.3) * 0.8) * effectiveAtr;
            const minorWick = (0.05 + Math.pow(prng.next(), 2) * 0.28) * effectiveAtr;
            if (prng.next() >= 0.5) {
                wickUp = dominantWick;
                wickDown = minorWick;
            } else {
                wickUp = minorWick;
                wickDown = dominantWick;
            }
        } else {
            // Standard consolidation / transition bar with squared-uniform wicks
            wickUp = (0.08 + Math.pow(prng.next(), 2) * 0.72) * effectiveAtr;
            wickDown = (0.08 + Math.pow(prng.next(), 2) * 0.72) * effectiveAtr;
        }

        const bodyHigh = Math.max(open, close);
        const bodyLow = Math.min(open, close);
        const rawHigh = roundPrice(bodyHigh + wickUp);
        const rawLow = roundPrice(bodyLow - wickDown);

        const clampedHigh =
            maxBound !== null ? Math.min(rawHigh, maxBound) : rawHigh;
        const clampedLow =
            minBound !== null ? Math.max(rawLow, minBound) : rawLow;

        const high = Math.max(bodyHigh, clampedHigh);
        const low = Math.min(bodyLow, clampedLow);

        candles.push({
            time: (startSec + i * intervalSec) as Time,
            open,
            high,
            low,
            close,
        });

        prevClose = close;
    }

    return {
        candles,
        entryIndex,
        exitIndex,
        precision,
    };
}

function rectsCollide(a: PillPosition, b: PillPosition, padding: number): boolean {
    return (
        a.left < b.left + b.width + padding &&
        a.left + a.width + padding > b.left &&
        a.top < b.top + b.height + padding &&
        a.top + a.height + padding > b.top
    );
}

function clampCoord(
    value: number,
    size: number,
    containerSize: number,
    margin: number
): number {
    const rawMin = margin;
    const rawMax = containerSize - size - margin;
    if (rawMax < rawMin) {
        const fallback = Math.max(0, (containerSize - size) / 2);
        return Math.round(fallback);
    }
    const clamped = Math.max(rawMin, Math.min(rawMax, value));
    const rounded = Math.round(clamped);
    const minInt = Math.ceil(rawMin);
    const maxInt = Math.floor(rawMax);
    if (minInt <= maxInt) {
        return Math.max(minInt, Math.min(maxInt, rounded));
    }
    return rounded;
}

/**
 * Compute deterministic, clamped, non-overlapping DOM coordinates for ENTRY, EXIT, and optional R:R pills.
 */
export function computeOverlayPillLayout(
    input: OverlayPillLayoutInput
): OverlayPillLayout {
    const margin = 6;
    const offsetFromNode = 10;
    const pillH = 22;
    const rrH = 19;
    const collisionPad = 4;

    const {
        containerWidth,
        containerHeight,
        entryX,
        entryY,
        exitX,
        exitY,
        entryText,
        exitText,
        rrText,
    } = input;

    const entryW = Math.ceil(entryText.length * 6.8 + 16);
    const exitW = Math.ceil(exitText.length * 6.8 + 16);

    const entryPlaceAbove = entryY <= exitY;
    const exitPlaceAbove = exitY < entryY;

    const entryLeft = clampCoord(entryX - entryW / 2, entryW, containerWidth, margin);
    const exitLeft = clampCoord(exitX - exitW / 2, exitW, containerWidth, margin);

    const entryRawTop = entryPlaceAbove
        ? entryY - offsetFromNode - pillH
        : entryY + offsetFromNode;
    const exitRawTop = exitPlaceAbove
        ? exitY - offsetFromNode - pillH
        : exitY + offsetFromNode;

    const entry: PillPosition = {
        left: entryLeft,
        top: clampCoord(entryRawTop, pillH, containerHeight, margin),
        width: entryW,
        height: pillH,
    };

    const exit: PillPosition = {
        left: exitLeft,
        top: clampCoord(exitRawTop, pillH, containerHeight, margin),
        width: exitW,
        height: pillH,
    };

    if (rectsCollide(entry, exit, collisionPad)) {
        const minY = Math.min(entryY, exitY);
        const maxY = Math.max(entryY, exitY);

        entry.top = clampCoord(
            minY - offsetFromNode - pillH,
            pillH,
            containerHeight,
            margin
        );
        exit.top = clampCoord(
            maxY + offsetFromNode,
            pillH,
            containerHeight,
            margin
        );

        if (rectsCollide(entry, exit, collisionPad)) {
            exit.top = clampCoord(
                entry.top + pillH + collisionPad,
                pillH,
                containerHeight,
                margin
            );
        }
        if (rectsCollide(entry, exit, collisionPad)) {
            entry.top = clampCoord(
                exit.top - pillH - collisionPad,
                pillH,
                containerHeight,
                margin
            );
        }
    }

    let rr: PillPosition | null = null;
    if (rrText && rrText.trim().length > 0) {
        const rrW = Math.ceil(rrText.length * 6.2 + 12);
        const minY = Math.min(entryY, exitY);
        const maxY = Math.max(entryY, exitY);

        const rightLeft = clampCoord(
            containerWidth - margin - rrW,
            rrW,
            containerWidth,
            margin
        );
        const leftLeft = clampCoord(margin, rrW, containerWidth, margin);
        const aboveTop = clampCoord(
            minY - offsetFromNode - rrH,
            rrH,
            containerHeight,
            margin
        );
        const belowTop = clampCoord(
            maxY + offsetFromNode,
            rrH,
            containerHeight,
            margin
        );

        const candidates: PillPosition[] = [
            { left: rightLeft, top: aboveTop, width: rrW, height: rrH },
            { left: leftLeft, top: aboveTop, width: rrW, height: rrH },
            { left: rightLeft, top: belowTop, width: rrW, height: rrH },
        ];

        for (const candidate of candidates) {
            if (
                !rectsCollide(candidate, entry, collisionPad) &&
                !rectsCollide(candidate, exit, collisionPad)
            ) {
                rr = candidate;
                break;
            }
        }
    }

    return { entry, exit, rr };
}
