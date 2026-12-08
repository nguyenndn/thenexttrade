import { describe, expect, it } from "vitest";
import {
    computeAccountEffectiveCapitalUsd,
    computeReturnPct,
    type AccountCapitalInput,
} from "./leaderboard-return-math";

function makeInput(overrides: Partial<AccountCapitalInput> = {}): AccountCapitalInput {
    return {
        isAllTime: false,
        isEndedWindow: false,
        periodPnlUsd: 0,
        priorPnlUsd: 0,
        afterEndPnlUsd: 0,
        initialBalanceUsd: 0,
        currentBalanceUsd: 0,
        preCutoffSnapshotUsd: 0,
        inPeriodFirstSnapshotUsd: 0,
        endWindowSnapshotUsd: 0,
        ...overrides,
    };
}

describe("computeAccountEffectiveCapitalUsd & computeReturnPct", () => {
    it("judges 30D return against period-start capital ($5,000), not lifetime initial ($1,000) via snapshot", () => {
        const capital = computeAccountEffectiveCapitalUsd(
            makeInput({
                initialBalanceUsd: 1000,
                preCutoffSnapshotUsd: 5000,
                periodPnlUsd: 500,
                priorPnlUsd: 4000,
                currentBalanceUsd: 5500,
            })
        );

        expect(capital).toBe(5000);
        expect(computeReturnPct(500, capital)).toBe(10);
    });

    it("falls back to initialBalance + priorClosedPnl ($5,000) when pre-cutoff snapshots are absent", () => {
        const capital = computeAccountEffectiveCapitalUsd(
            makeInput({
                initialBalanceUsd: 1000,
                priorPnlUsd: 4000,
                periodPnlUsd: 500,
                currentBalanceUsd: 5500,
            })
        );

        expect(capital).toBe(5000);
        expect(computeReturnPct(500, capital)).toBe(10);
    });

    it("blocks mid-period withdrawal distortion (+20.0% preserved instead of +200%)", () => {
        // Started period at $1,000, earned +$200, then withdrew $900 => current balance = $300
        const capital = computeAccountEffectiveCapitalUsd(
            makeInput({
                initialBalanceUsd: 1000,
                preCutoffSnapshotUsd: 1000,
                periodPnlUsd: 200,
                currentBalanceUsd: 300,
            })
        );

        expect(capital).toBe(1000);
        expect(computeReturnPct(200, capital)).toBe(20);
    });

    it("dilutes denominator fairly on mid-period deposit (+20.0% instead of +120%)", () => {
        // Started at $1,000, deposited +$5,000 mid-period, earned +$1,200 => current balance = $7,200
        const capital = computeAccountEffectiveCapitalUsd(
            makeInput({
                initialBalanceUsd: 1000,
                preCutoffSnapshotUsd: 1000,
                periodPnlUsd: 1200,
                currentBalanceUsd: 7200,
            })
        );

        expect(capital).toBe(6000);
        expect(computeReturnPct(1200, capital)).toBe(20);
    });

    it("computes negative returns accurately on losing periods", () => {
        const capital = computeAccountEffectiveCapitalUsd(
            makeInput({
                initialBalanceUsd: 2000,
                preCutoffSnapshotUsd: 2000,
                periodPnlUsd: -400,
                currentBalanceUsd: 1600,
            })
        );

        expect(capital).toBe(2000);
        expect(computeReturnPct(-400, capital)).toBe(-20);
    });

    it("locks ended sprint capital via endWindowSnapshotUsd despite post-sprint profits and deposits", () => {
        // Sprint: started at $2,000, earned +$600 during sprint => endWindowSnapshot = $2,600 (+30.0%)
        // After sprint ended: trader deposited +$3,000 and earned +$1,400 => currentBalance = $7,000
        const capital = computeAccountEffectiveCapitalUsd(
            makeInput({
                isEndedWindow: true,
                initialBalanceUsd: 1000,
                preCutoffSnapshotUsd: 2000,
                endWindowSnapshotUsd: 2600,
                periodPnlUsd: 600,
                afterEndPnlUsd: 1400,
                currentBalanceUsd: 7000,
            })
        );

        expect(capital).toBe(2000);
        expect(computeReturnPct(600, capital)).toBe(30);
    });

    it("anchors ALL-TIME mode to initialBalanceUsd (with mid-period deposit floor)", () => {
        const standardAllTime = computeAccountEffectiveCapitalUsd(
            makeInput({
                isAllTime: true,
                initialBalanceUsd: 1000,
                periodPnlUsd: 4000,
                currentBalanceUsd: 5000,
            })
        );
        expect(standardAllTime).toBe(1000);
        expect(computeReturnPct(4000, standardAllTime)).toBe(400);

        const withNewDepositAllTime = computeAccountEffectiveCapitalUsd(
            makeInput({
                isAllTime: true,
                initialBalanceUsd: 1000,
                periodPnlUsd: 500,
                currentBalanceUsd: 6500,
            })
        );
        expect(withNewDepositAllTime).toBe(6000);
        expect(computeReturnPct(500, withNewDepositAllTime)).toBe(8.3);
    });

    it("returns null when effective capital is below $50 threshold or non-finite", () => {
        const tinyCapital = computeAccountEffectiveCapitalUsd(
            makeInput({
                initialBalanceUsd: 25,
                periodPnlUsd: 15,
                currentBalanceUsd: 40,
            })
        );
        expect(tinyCapital).toBe(25);
        expect(computeReturnPct(15, tinyCapital)).toBeNull();
        expect(computeReturnPct(100, 49.99)).toBeNull();
        expect(computeReturnPct(Number.NaN, 1000)).toBeNull();
    });
});
