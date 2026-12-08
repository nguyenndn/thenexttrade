export const MIN_LEADERBOARD_STARTING_BALANCE_USD = 50;

export interface AccountCapitalInput {
    isAllTime: boolean;
    isEndedWindow: boolean;
    periodPnlUsd: number;
    priorPnlUsd: number;
    afterEndPnlUsd: number;
    initialBalanceUsd: number;
    currentBalanceUsd: number;
    preCutoffSnapshotUsd: number;
    inPeriodFirstSnapshotUsd: number;
    endWindowSnapshotUsd: number;
}

/**
 * Computes effective USD starting capital for a leaderboard window:
 * 1) Anchors period-start capital via capital snapshots or historical compounding
 *    (initialBalance + priorClosedPnl), so multi-month accounts aren't judged on
 *    lifetime-initial capital for a 7D/30D window.
 * 2) Takes max(baseStartUsd, impliedCapitalAfterDepositsUsd) so mid-period withdrawals
 *    cannot inflate Return % and mid-period deposits dilute denominator fairly.
 * 3) Uses endWindowSnapshotUsd when available for ended sprints to lock out
 *    post-competition trades and deposits/withdrawals.
 */
export function computeAccountEffectiveCapitalUsd(
    input: AccountCapitalInput
): number {
    const postCutoffPnlUsd = input.periodPnlUsd + input.afterEndPnlUsd;

    const impliedCapitalAfterDepositsUsd =
        input.isEndedWindow && input.endWindowSnapshotUsd > 0
            ? Math.max(input.endWindowSnapshotUsd - input.periodPnlUsd, 0)
            : input.currentBalanceUsd > 0
              ? Math.max(input.currentBalanceUsd - postCutoffPnlUsd, 0)
              : 0;

    let baseStartUsd: number;
    if (input.isAllTime) {
        baseStartUsd =
            input.initialBalanceUsd > 0
                ? input.initialBalanceUsd
                : input.inPeriodFirstSnapshotUsd > 0
                  ? input.inPeriodFirstSnapshotUsd
                  : impliedCapitalAfterDepositsUsd;
    } else {
        baseStartUsd =
            input.preCutoffSnapshotUsd > 0
                ? input.preCutoffSnapshotUsd
                : input.inPeriodFirstSnapshotUsd > 0
                  ? input.inPeriodFirstSnapshotUsd
                  : input.initialBalanceUsd > 0
                    ? Math.max(input.initialBalanceUsd + input.priorPnlUsd, 0)
                    : impliedCapitalAfterDepositsUsd;
    }

    return Number(
        Math.max(baseStartUsd, impliedCapitalAfterDepositsUsd, 0).toFixed(2)
    );
}

/**
 * Computes Return % rounded to 1 decimal place, returning null when
 * effective capital is below the minimum USD threshold.
 */
export function computeReturnPct(
    totalPnlUsd: number,
    effectiveCapitalUsd: number
): number | null {
    if (
        !Number.isFinite(totalPnlUsd) ||
        !Number.isFinite(effectiveCapitalUsd) ||
        effectiveCapitalUsd < MIN_LEADERBOARD_STARTING_BALANCE_USD
    ) {
        return null;
    }

    return Number(((totalPnlUsd / effectiveCapitalUsd) * 100).toFixed(1));
}
