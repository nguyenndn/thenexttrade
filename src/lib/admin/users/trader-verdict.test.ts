import { describe, expect, it } from "vitest";
import { evaluateTraderVerdict } from "./trader-verdict";
import type { PerformanceKpis } from "./user-performance.types";

function makeKpis(overrides: Partial<PerformanceKpis> = {}): PerformanceKpis {
    return {
        closedTrades: 40,
        openTrades: 0,
        wins: 24,
        losses: 16,
        breakevens: 0,
        winRate: 60,
        profitFactor: 1.8,
        isProfitFactorInfinite: false,
        netPnlUsd: 1200,
        grossProfitUsd: 2700,
        grossLossUsd: 1500,
        expectancyUsd: 30,
        normalizedExpectancy: 0.32,
        avgWinUsd: 112.5,
        avgLossUsd: 93.75,
        payoffRatio: 1.2,
        maxSingleLossUsd: -250,
        totalLotsStd: 20,
        floatingPnlUsd: 0,
        slCoveragePct: 85,
        eaTradePct: 20,
        buyPct: 55,
        avgHoldMinutes: 90,
        hasCentAccounts: false,
        ...overrides,
    };
}

describe("evaluateTraderVerdict", () => {
    describe("Tier 1 — INSUFFICIENT_DATA", () => {
        it("returns INSUFFICIENT_DATA when closedTrades is 0", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 0,
                    wins: 0,
                    losses: 0,
                    winRate: 0,
                    profitFactor: null,
                    netPnlUsd: 0,
                    grossProfitUsd: 0,
                    grossLossUsd: 0,
                })
            );
            expect(verdict.tier).toBe("INSUFFICIENT_DATA");
            expect(verdict.label).toBe("Insufficient Data");
            expect(verdict.headline).toContain("No closed trades");
        });

        it("blocks small lucky streaks (< 15 trades) from being graded STRONG", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 8,
                    wins: 8,
                    losses: 0,
                    winRate: 100,
                    profitFactor: null,
                    isProfitFactorInfinite: true,
                    netPnlUsd: 800,
                    grossProfitUsd: 800,
                    grossLossUsd: 0,
                    payoffRatio: null,
                    normalizedExpectancy: 1,
                })
            );
            expect(verdict.tier).toBe("INSUFFICIENT_DATA");
            expect(verdict.headline).toContain("8 closed trades");
        });
    });

    describe("Tier 2 — HIGH_RISK (anti-Martingale & bleeding rules)", () => {
        it("flags bleeding accounts with PF < 0.85", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 35,
                    winRate: 40,
                    profitFactor: 0.72,
                    netPnlUsd: -450,
                    normalizedExpectancy: -0.1,
                    payoffRatio: 1.08,
                })
            );
            expect(verdict.tier).toBe("HIGH_RISK");
            expect(verdict.reasons.some((r) => r.includes("0.85"))).toBe(true);
        });

        it("blocks 90% WR Martingale/Grid bot EVEN WHEN PF >= 1.50 and netPnl > 0", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 100,
                    wins: 90,
                    losses: 10,
                    winRate: 90,
                    profitFactor: 1.8,
                    netPnlUsd: 800,
                    grossProfitUsd: 1800,
                    grossLossUsd: 1000,
                    avgWinUsd: 20,
                    avgLossUsd: 100,
                    payoffRatio: 0.2,
                    normalizedExpectancy: 0.08,
                    maxSingleLossUsd: -300,
                })
            );
            expect(verdict.tier).toBe("HIGH_RISK");
            expect(verdict.flags).toContain("Martingale / Grid skew risk");
        });

        it("flags high WR (>= 70%) with fragile PF (< 1.15)", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 50,
                    winRate: 72,
                    profitFactor: 1.08,
                    payoffRatio: 0.42,
                    netPnlUsd: 120,
                    normalizedExpectancy: 0.02,
                })
            );
            expect(verdict.tier).toBe("HIGH_RISK");
            expect(verdict.flags).toContain("Martingale / Grid skew risk");
        });

        it("flags tail cliff risk when |maxSingleLoss| > 10 * avgWin and PF < 1.25", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 45,
                    winRate: 62,
                    profitFactor: 1.18,
                    avgWinUsd: 50,
                    avgLossUsd: 80,
                    payoffRatio: 0.63,
                    maxSingleLossUsd: -650, // 13x avgWin
                    netPnlUsd: 200,
                    normalizedExpectancy: 0.05,
                })
            );
            expect(verdict.tier).toBe("HIGH_RISK");
            expect(verdict.flags).toContain("Martingale / Grid skew risk");
            expect(verdict.reasons.some((r) => r.includes("10x"))).toBe(true);
        });

        it("flags deep negative normalized expectancy (<= -0.15)", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 30,
                    winRate: 45,
                    profitFactor: 0.88,
                    payoffRatio: 0.9,
                    netPnlUsd: -300,
                    normalizedExpectancy: -0.18,
                })
            );
            expect(verdict.tier).toBe("HIGH_RISK");
            expect(verdict.reasons.some((r) => r.includes("-0.15R"))).toBe(true);
        });
    });

    describe("Tier 3 — STRONG", () => {
        it("grades proven positive expectancy with >= 30 trades and healthy R:R as STRONG", () => {
            const verdict = evaluateTraderVerdict(makeKpis());
            expect(verdict.tier).toBe("STRONG");
            expect(verdict.label).toBe("Strong");
            expect(verdict.headline).toContain("PF 1.80");
        });

        it("grades zero-loss infinite PF account with >= 30 trades as STRONG", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 32,
                    wins: 32,
                    losses: 0,
                    winRate: 100,
                    profitFactor: null,
                    isProfitFactorInfinite: true,
                    payoffRatio: null,
                    grossProfitUsd: 3200,
                    grossLossUsd: 0,
                    netPnlUsd: 3200,
                    avgWinUsd: 100,
                    avgLossUsd: 0,
                    maxSingleLossUsd: 0,
                    normalizedExpectancy: 1,
                })
            );
            expect(verdict.tier).toBe("STRONG");
            expect(verdict.headline).toContain("PF ∞");
        });
    });

    describe("Tier 4 — SOLID", () => {
        it("grades 15–29 closed trades with strong metrics as SOLID (below 30-trade STRONG threshold)", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 22,
                    wins: 14,
                    losses: 8,
                    winRate: 63.6,
                    profitFactor: 2.1,
                    payoffRatio: 1.2,
                    netPnlUsd: 600,
                    normalizedExpectancy: 0.35,
                })
            );
            expect(verdict.tier).toBe("SOLID");
        });

        it("grades low-WR high-R:R trend-follower fairly as SOLID", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 50,
                    wins: 19,
                    losses: 31,
                    winRate: 38,
                    profitFactor: 1.35,
                    payoffRatio: 2.2,
                    netPnlUsd: 700,
                    normalizedExpectancy: 0.14,
                })
            );
            expect(verdict.tier).toBe("SOLID");
        });

        it("grades PF >= 1.35 with payoff 0.45 and WR < 70% as SOLID", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 40,
                    winRate: 68,
                    profitFactor: 1.38,
                    payoffRatio: 0.48,
                    netPnlUsd: 400,
                    normalizedExpectancy: 0.08,
                })
            );
            expect(verdict.tier).toBe("SOLID");
        });
    });

    describe("Tier 5 — MIXED", () => {
        it("grades breakeven / choppy edge (0.85 <= PF < 1.15) as MIXED", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    closedTrades: 40,
                    winRate: 50,
                    profitFactor: 1.04,
                    payoffRatio: 1.04,
                    netPnlUsd: 40,
                    normalizedExpectancy: 0.02,
                })
            );
            expect(verdict.tier).toBe("MIXED");
            expect(verdict.label).toBe("Mixed / Breakeven");
        });
    });

    describe("Risk & Context Flags", () => {
        it("emits No-SL exposure, Floating drawdown, Demo only, and Cent flags when applicable", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    slCoveragePct: 28,
                    floatingPnlUsd: -950,
                    netPnlUsd: 1200,
                    hasCentAccounts: true,
                }),
                { fallbackToDemo: true, effectiveScope: "demo" }
            );
            expect(verdict.flags).toContain("No-SL exposure (72%)");
            expect(verdict.flags).toContain("Floating drawdown -$950.00");
            expect(verdict.flags).toContain("Demo only");
            expect(verdict.flags).toContain("Cent normalized to USD");
        });

        it("does not emit floating drawdown flag for tiny floating noise", () => {
            const verdict = evaluateTraderVerdict(
                makeKpis({
                    floatingPnlUsd: -25,
                    netPnlUsd: 1500,
                })
            );
            expect(
                verdict.flags.some((f) => f.startsWith("Floating drawdown"))
            ).toBe(false);
        });
    });
});
