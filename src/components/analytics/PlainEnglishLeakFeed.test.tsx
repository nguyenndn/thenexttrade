import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PlainEnglishLeakFeed } from "./PlainEnglishLeakFeed";
import type { PsychologyDiagnosticReport } from "@/lib/analytics/psychology-engine.server";
import type { IntelligenceData } from "@/lib/smart-analytics";
import type { WinLossMirrorReport } from "@/lib/analytics/win-loss-mirror";

function makeIntelligenceData(overrides: Partial<IntelligenceData> = {}): IntelligenceData {
    return {
        totalAnalyzed: 40,
        periodDays: 30,
        tradeScore: { score: 62, label: "Developing", color: "yellow" },
        issues: [],
        strengths: [],
        hasEnoughData: true,
        quickStats: {
            winRate: 52,
            avgRR: 1.4,
            slUsageRate: 95,
            planComplianceRate: 80,
            revengeCount: 0,
            bestSession: "London",
            netPnL: 1200,
            avgHoldMinutes: 45,
        },
        scoreFactors: [],
        ...overrides,
    };
}

function makePsychologyReport(overrides: Partial<PsychologyDiagnosticReport> = {}): PsychologyDiagnosticReport {
    return {
        totalTrades: 20,
        currency: "USD",
        insufficientData: false,
        automatedAccount: false,
        validSlTradesCount: 20,
        disposition: {
            avgHoldTimeWinMinutes: 30,
            avgHoldTimeLossMinutes: 75,
            medianHoldWinMinutes: 25,
            medianHoldLossMinutes: 70,
            dispositionRatio: 2.5,
            severity: "HIGH",
            insight: "Hold imbalance",
        },
        payoff: {
            avgWin: 150,
            avgLoss: 100,
            payoffRatio: 1.5,
            winRate: 55,
            breakevenWinRate: 40,
            expectancyPerTrade: 37.5,
            profitFactor: 2.1,
            outlierAdjustedProfitFactor: 0.85,
            top3ProfitSharePct: 68.4,
            insight: "Positive expectancy",
        },
        streakCadence: {
            clusterCount: 18,
            avgTicketsPerCluster: 1.1,
            isBasketStyle: false,
            maxWinStreak: 4,
            maxLossStreak: 3,
            postLossWinRate: 33,
            worstDayPnl: -420,
            worstDayDate: "2026-06-12",
            insight: "Cadence insight",
        },
        tilt: {
            tiltScore: 30,
            revengeTradesCount: 3,
            severity: "MEDIUM",
            insight: "Tilt insight",
        },
        heatmap: [],
        rrOptimizer: [],
        ...overrides,
    };
}

function makeWinLossMirror(overrides: Partial<WinLossMirrorReport> = {}): WinLossMirrorReport {
    return {
        hasEnoughData: true,
        currency: "USD",
        totalTrades: 30,
        setupCount: 25,
        baselineWinRate: 56,
        medianSetupLots: 0.2,
        postWin: {
            triggerCount: 5,
            lotChangePct: 10,
            nextSetupWinRate: 52,
            greenToRedDays: 0,
            totalGreenPeakDays: 4,
            greenToRedGivebackAmount: 0,
            euphoriaLeakAmount: 0,
            archetype: "Disciplined Lock-In",
            insight: "Clean post-win",
        },
        postLoss: {
            triggerCount: 4,
            lotChangePct: 35,
            rapidReentryPct: 50,
            nextSetupWinRate: 30,
            nextWinPayoffDeltaPct: -20,
            tiltLeakAmount: 310,
            archetype: "Aggressive Escalator",
            insight: "Post-loss escalation",
        },
        whatIf: {
            sizeDisciplineSaved: 200,
            givebackCapSaved: 110,
            totalPreservedCapital: 310,
            summary: "Preserved capital",
        },
        ...overrides,
    };
}

describe("PlainEnglishLeakFeed", () => {
    afterEach(() => {
        cleanup();
    });

    it("renders What Your Trades Say with up to 4 behavioral leak bullets and concrete deltas", () => {
        const { container } = render(
            <PlainEnglishLeakFeed
                data={makeIntelligenceData()}
                winLossMirror={makeWinLossMirror()}
                psychology={makePsychologyReport()}
            />
        );

        expect(screen.getByText("What Your Trades Say")).toBeTruthy();
        expect(screen.getByText("4 signals")).toBeTruthy();
        expect(screen.getByText(/Worst day drawdown on 2026-06-12/)).toBeTruthy();
        expect(screen.getByText(/Top 3 winners supply 68.4% of gross profit/)).toBeTruthy();
        expect(screen.getByText(/Post-loss tilt drags next-trade accuracy/)).toBeTruthy();
        expect(screen.getByText(/Losers held 2.5x longer than winners/)).toBeTruthy();
        expect(screen.getAllByText(/^Rule:/).length).toBe(4);
        expect(container.innerHTML).not.toContain("font-mono");
        expect(container.innerHTML).not.toContain("font-serif");
    });

    it("renders clean healthy state when no behavioral leaks are triggered", () => {
        render(
            <PlainEnglishLeakFeed
                data={makeIntelligenceData()}
                winLossMirror={null}
                psychology={null}
            />
        );

        expect(screen.getByText("What Your Trades Say")).toBeTruthy();
        expect(screen.getByText("0 signals")).toBeTruthy();
        expect(screen.getByText(/No major behavioral leaks flagged/)).toBeTruthy();
    });
});
