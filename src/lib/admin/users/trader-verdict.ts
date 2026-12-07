import type {
    PerformanceKpis,
    PerformanceScope,
    TraderVerdict,
} from "./user-performance.types";

export interface TraderVerdictContext {
    fallbackToDemo?: boolean;
    effectiveScope?: PerformanceScope;
}

const MIN_TRADES_FOR_VERDICT = 15;
const MIN_TRADES_FOR_STRONG = 30;

function formatPf(kpis: PerformanceKpis): string {
    if (kpis.isProfitFactorInfinite) return "∞";
    if (kpis.profitFactor === null) return "0.00";
    return kpis.profitFactor.toFixed(2);
}

function formatPayoff(kpis: PerformanceKpis): string {
    if (kpis.payoffRatio === null) {
        return kpis.isProfitFactorInfinite ? "∞" : "—";
    }
    return `${kpis.payoffRatio.toFixed(2)} R:R`;
}

function formatUsdAbs(amount: number): string {
    return Math.abs(amount).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function formatSignedUsd(amount: number): string {
    const sign = amount >= 0 ? "+" : "-";
    return `${sign}$${formatUsdAbs(amount)}`;
}

function formatSignedR(value: number): string {
    const sign = value >= 0 ? "+" : "-";
    return `${sign}${Math.abs(value).toFixed(2)}R`;
}

function collectRiskFlags(
    kpis: PerformanceKpis,
    isMartingaleSkew: boolean,
    isTailCliffRisk: boolean,
    context?: TraderVerdictContext
): string[] {
    const flags: string[] = [];

    if (isMartingaleSkew || isTailCliffRisk) {
        flags.push("Martingale / Grid skew risk");
    }

    const noSlPct = Math.max(0, Math.min(100, 100 - kpis.slCoveragePct));
    if (kpis.closedTrades > 0 && noSlPct >= 50) {
        flags.push(`No-SL exposure (${Math.round(noSlPct)}%)`);
    }

    if (kpis.floatingPnlUsd <= -100) {
        const absFloating = Math.abs(kpis.floatingPnlUsd);
        const significantVsRealized =
            absFloating >= 500 ||
            absFloating >= Math.max(100, kpis.netPnlUsd * 0.5);
        if (significantVsRealized) {
            flags.push(`Floating drawdown -$${formatUsdAbs(absFloating)}`);
        }
    }

    if (context?.fallbackToDemo) {
        flags.push("Demo only");
    }

    if (kpis.hasCentAccounts) {
        flags.push("Cent normalized to USD");
    }

    return flags;
}

/**
 * Deterministic Forex trader quality verdict rubric evaluated on CLOSED trades
 * (USD-normalized net P&L = pnl + commission + swap).
 *
 * Evaluation order:
 * 1. INSUFFICIENT_DATA (< 15 closed trades)
 * 2. HIGH_RISK (evaluated BEFORE positive tiers to block Martingale/Grid false positives)
 * 3. STRONG
 * 4. SOLID
 * 5. MIXED
 */
export function evaluateTraderVerdict(
    kpis: PerformanceKpis,
    context?: TraderVerdictContext
): TraderVerdict {
    const effectivePf = kpis.isProfitFactorInfinite
        ? Number.POSITIVE_INFINITY
        : (kpis.profitFactor ?? 0);

    const effectivePayoff =
        kpis.payoffRatio !== null
            ? kpis.payoffRatio
            : kpis.isProfitFactorInfinite
              ? Number.POSITIVE_INFINITY
              : 0;

    const absMaxSingleLoss = Math.abs(kpis.maxSingleLossUsd);

    const isBleeding = effectivePf < 0.85;
    const isMartingaleSkew =
        kpis.winRate >= 70 &&
        (effectivePf < 1.15 ||
            (kpis.payoffRatio !== null && kpis.payoffRatio < 0.35));
    const isTailCliffRisk =
        kpis.avgWinUsd > 0 &&
        absMaxSingleLoss > 10 * kpis.avgWinUsd &&
        effectivePf < 1.25;
    const isDeepNegativeExpectancy = kpis.normalizedExpectancy <= -0.15;

    // 1. INSUFFICIENT_DATA
    if (kpis.closedTrades < MIN_TRADES_FOR_VERDICT) {
        const flags = collectRiskFlags(kpis, false, false, context);
        const headline =
            kpis.closedTrades === 0
                ? "No closed trades in the selected scope and period."
                : `${kpis.closedTrades} closed trade${kpis.closedTrades === 1 ? "" : "s"} — minimum ${MIN_TRADES_FOR_VERDICT} required for a reliable verdict.`;

        const reasons =
            kpis.closedTrades === 0
                ? ["No closed trade history found for this filter."]
                : [
                      `Sample size (${kpis.closedTrades} closed trades) is below the ${MIN_TRADES_FOR_VERDICT}-trade minimum.`,
                      `Current realized Net P&L: ${formatSignedUsd(kpis.netPnlUsd)} (${kpis.wins}W · ${kpis.losses}L · ${kpis.breakevens}BE).`,
                  ];

        return {
            tier: "INSUFFICIENT_DATA",
            label: "Insufficient Data",
            headline,
            reasons,
            flags,
        };
    }

    const flags = collectRiskFlags(
        kpis,
        isMartingaleSkew,
        isTailCliffRisk,
        context
    );
    const metricsSummary = `PF ${formatPf(kpis)} · ${kpis.winRate.toFixed(1)}% WR · ${formatPayoff(kpis)} across ${kpis.closedTrades} closed trades`;

    // 2. HIGH_RISK (always evaluated BEFORE positive tiers)
    if (
        isBleeding ||
        isMartingaleSkew ||
        isTailCliffRisk ||
        isDeepNegativeExpectancy
    ) {
        const reasons: string[] = [];
        if (isBleeding) {
            reasons.push(
                `Profit Factor (${formatPf(kpis)}) is below the 0.85 minimum threshold.`
            );
        }
        if (isMartingaleSkew) {
            reasons.push(
                `High win rate (${kpis.winRate.toFixed(1)}%) paired with weak payoff (${formatPayoff(kpis)}) or low PF (${formatPf(kpis)}) signals Martingale/Grid skew.`
            );
        }
        if (isTailCliffRisk) {
            reasons.push(
                `Worst single loss (-$${formatUsdAbs(absMaxSingleLoss)}) exceeds 10x average win ($${formatUsdAbs(kpis.avgWinUsd)}) with PF ${formatPf(kpis)}.`
            );
        }
        if (isDeepNegativeExpectancy) {
            reasons.push(
                `Normalized expectancy (${formatSignedR(kpis.normalizedExpectancy)}) is at or below -0.15R.`
            );
        }

        return {
            tier: "HIGH_RISK",
            label: "High Risk",
            headline: `High-risk profile — ${metricsSummary}`,
            reasons,
            flags,
        };
    }

    // 3. STRONG
    if (
        kpis.closedTrades >= MIN_TRADES_FOR_STRONG &&
        effectivePf >= 1.5 &&
        kpis.netPnlUsd > 0 &&
        kpis.normalizedExpectancy >= 0.15 &&
        effectivePayoff >= 0.75
    ) {
        return {
            tier: "STRONG",
            label: "Strong",
            headline: metricsSummary,
            reasons: [
                `Profit Factor ${formatPf(kpis)} across ${kpis.closedTrades} closed trades (net ${formatSignedUsd(kpis.netPnlUsd)}).`,
                `Positive expectancy of ${formatSignedUsd(kpis.expectancyUsd)}/trade (${formatSignedR(kpis.normalizedExpectancy)}) with controlled ${formatPayoff(kpis)}.`,
            ],
            flags,
        };
    }

    // 4. SOLID
    if (
        kpis.closedTrades >= MIN_TRADES_FOR_VERDICT &&
        effectivePf >= 1.15 &&
        kpis.netPnlUsd > 0 &&
        kpis.normalizedExpectancy > 0 &&
        (effectivePayoff >= 0.5 || effectivePf >= 1.35)
    ) {
        return {
            tier: "SOLID",
            label: "Solid",
            headline: metricsSummary,
            reasons: [
                `Positive realized edge (${formatSignedUsd(kpis.netPnlUsd)}, PF ${formatPf(kpis)}) over ${kpis.closedTrades} closed trades.`,
                `Expectancy ${formatSignedUsd(kpis.expectancyUsd)}/trade (${formatSignedR(kpis.normalizedExpectancy)}) with ${formatPayoff(kpis)}.`,
            ],
            flags,
        };
    }

    // 5. MIXED
    const reasons: string[] = [
        `Profit Factor ${formatPf(kpis)} and net P&L ${formatSignedUsd(kpis.netPnlUsd)} over ${kpis.closedTrades} closed trades indicate a choppy or fee-eroded edge.`,
    ];
    if (kpis.payoffRatio !== null && kpis.payoffRatio < 0.5) {
        reasons.push(
            `Thin payoff ratio (${kpis.payoffRatio.toFixed(2)} R:R) leaves limited buffer against losing streaks.`
        );
    } else if (kpis.normalizedExpectancy <= 0) {
        reasons.push(
            `Normalized expectancy (${formatSignedR(kpis.normalizedExpectancy)}) is non-positive.`
        );
    }

    return {
        tier: "MIXED",
        label: "Mixed / Breakeven",
        headline: `Thin or choppy edge — ${metricsSummary}`,
        reasons,
        flags,
    };
}
