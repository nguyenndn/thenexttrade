"use client";

import { AlertTriangle, Clock, Flame, MessageSquareText, ShieldCheck, TrendingDown, type LucideIcon } from "lucide-react";
import type { PsychologyDiagnosticReport } from "@/lib/analytics/psychology-engine.server";
import type { IntelligenceData } from "@/lib/smart-analytics";
import type { WinLossMirrorReport } from "@/lib/analytics/win-loss-mirror";
import { formatDashboardCurrency } from "@/lib/utils/cent-account";

export interface PlainEnglishLeakFeedProps {
    data?: IntelligenceData | null;
    winLossMirror?: WinLossMirrorReport | null;
    psychology?: PsychologyDiagnosticReport | null;
}

interface LeakBullet {
    id: string;
    severity: "critical" | "warning";
    icon: LucideIcon;
    headline: string;
    detail: string;
    actionRule: string;
    deltaLabel: string;
}

function buildLeakBullets({ data, winLossMirror, psychology }: PlainEnglishLeakFeedProps): LeakBullet[] {
    const bullets: LeakBullet[] = [];
    const currency = psychology?.currency ?? winLossMirror?.currency ?? "USD";
    const worstDayPnl = psychology?.streakCadence.worstDayPnl ?? 0;
    const overtradingDay = data?.issues.find((i) => i.id === "overtrading-day");
    const weakPair = data?.issues.find((i) => i.id.startsWith("weak-pair-"));
    if (worstDayPnl < 0) {
        const lossStr = formatDashboardCurrency(worstDayPnl, currency);
        const dateNote = psychology?.streakCadence.worstDayDate ? ` on ${psychology.streakCadence.worstDayDate}` : "";
        bullets.push({ id: "worst-day", severity: "critical", icon: TrendingDown, headline: `Worst day drawdown${dateNote}`, detail: `Your worst session closed at ${lossStr} with ${psychology?.streakCadence.postLossWinRate ?? 0}% post-loss win rate.`, actionRule: "Set a hard daily loss stop and end the session after 2 consecutive losses.", deltaLabel: lossStr });
    } else if (overtradingDay || weakPair) {
        const issue = overtradingDay ?? weakPair!;
        bullets.push({ id: issue.id, severity: "warning", icon: TrendingDown, headline: issue.title, detail: issue.description, actionRule: overtradingDay ? "Cut risk per trade by 50% on this weekday until win rate recovers." : "Pause live entries on this pair and audit the last 10 losing setups.", deltaLabel: issue.metric });
    }
    const top3Pct = psychology?.payoff.top3ProfitSharePct ?? null;
    const adjPf = psychology?.payoff.outlierAdjustedProfitFactor ?? null;
    if (top3Pct !== null && top3Pct >= 50) {
        const pfAll = psychology!.payoff.profitFactor >= 99 ? "99+" : psychology!.payoff.profitFactor.toFixed(2);
        const pfExcl = adjPf === null ? "—" : adjPf >= 99 ? "99+" : adjPf.toFixed(2);
        bullets.push({ id: "outlier-dependency", severity: adjPf !== null && adjPf < 1 ? "critical" : "warning", icon: AlertTriangle, headline: `Top 3 winners supply ${top3Pct}% of gross profit`, detail: `Removing your 3 largest winners drops Profit Factor from ${pfAll} to ${pfExcl}.`, actionRule: "Tighten baseline entry rules so routine setups stay profitable without home runs.", deltaLabel: `${top3Pct}% top-3 share` });
    }
    const mirrorLoss = winLossMirror?.hasEnoughData ? winLossMirror.postLoss : null;
    const revengeCount = psychology?.tilt.revengeTradesCount ?? data?.quickStats.revengeCount ?? 0;
    if (mirrorLoss && (mirrorLoss.tiltLeakAmount > 0 || mirrorLoss.rapidReentryPct >= 25 || mirrorLoss.nextSetupWinRate < winLossMirror!.baselineWinRate - 8)) {
        const wrDelta = Math.round((mirrorLoss.nextSetupWinRate - winLossMirror!.baselineWinRate) * 10) / 10;
        const deltaLabel = mirrorLoss.tiltLeakAmount > 0 ? formatDashboardCurrency(-mirrorLoss.tiltLeakAmount, currency) : `${wrDelta >= 0 ? "+" : ""}${wrDelta}% WR`;
        bullets.push({ id: "revenge-tilt", severity: mirrorLoss.tiltLeakAmount > 0 ? "critical" : "warning", icon: Flame, headline: "Post-loss tilt drags next-trade accuracy", detail: `Win rate shifts from ${winLossMirror!.baselineWinRate}% baseline to ${mirrorLoss.nextSetupWinRate}% after a loss (${mirrorLoss.rapidReentryPct}% rapid re-entries).`, actionRule: "Enforce a 30-minute cooldown away from charts after any stop-loss hit.", deltaLabel });
    } else if (revengeCount > 0) {
        const total = Math.max(1, psychology?.totalTrades ?? data?.totalAnalyzed ?? 1);
        const pct = Math.round((revengeCount / total) * 1000) / 10;
        bullets.push({ id: "revenge-count", severity: revengeCount >= 5 ? "critical" : "warning", icon: Flame, headline: `${revengeCount} hasty post-loss re-entries logged`, detail: `${pct}% of analyzed trades were opened immediately after a loss.`, actionRule: "Wait for the next scheduled session candle before re-entering after a loss.", deltaLabel: `${pct}% of trades` });
    }
    const ratio = psychology?.disposition.dispositionRatio ?? 0;
    const payoffRatio = psychology?.payoff.payoffRatio ?? data?.quickStats.avgRR ?? 0;
    if (ratio >= 1.3) {
        bullets.push({ id: "hold-imbalance", severity: ratio >= 2 ? "critical" : "warning", icon: Clock, headline: `Losers held ${ratio}x longer than winners`, detail: `Average loss stays open ${psychology!.disposition.avgHoldTimeLossMinutes}m vs ${psychology!.disposition.avgHoldTimeWinMinutes}m for wins.`, actionRule: "Honor your hard stop-loss at entry and never widen risk mid-trade.", deltaLabel: `${ratio}x hold ratio` });
    } else if (payoffRatio > 0 && payoffRatio < 1.0) {
        bullets.push({ id: "payoff-imbalance", severity: "warning", icon: Clock, headline: `Inverted 1:${payoffRatio.toFixed(2)} risk-to-reward payoff`, detail: "Average loss exceeds average winner, leaving thin margin if win rate dips.", actionRule: "Filter out setups whose realistic target is below 1.5x your stop distance.", deltaLabel: `1:${payoffRatio.toFixed(2)} R:R` });
    } else if (winLossMirror?.hasEnoughData && (winLossMirror.postWin.greenToRedGivebackAmount > 0 || winLossMirror.postWin.euphoriaLeakAmount > 0)) {
        const giveback = formatDashboardCurrency(-(winLossMirror.postWin.greenToRedGivebackAmount + winLossMirror.postWin.euphoriaLeakAmount), currency);
        bullets.push({ id: "profit-giveback", severity: "warning", icon: Clock, headline: "Intraday profit giveback after strong starts", detail: `${winLossMirror.postWin.greenToRedDays} of ${winLossMirror.postWin.totalGreenPeakDays} green-peak days ended red, giving back ${giveback}.`, actionRule: "Stop trading for the day once drawdown reaches 30% of intraday equity peak.", deltaLabel: giveback });
    }
    return bullets.slice(0, 4);
}

export function PlainEnglishLeakFeed(props: PlainEnglishLeakFeedProps) {
    const leaks = buildLeakBullets(props);
    return (
        <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard dark:border-white/[0.08] shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0"><MessageSquareText size={18} /></div>
                    <div>
                        <h3 className="text-sm sm:text-base font-bold text-gray-700 dark:text-white">What Your Trades Say</h3>
                        <p className="text-xs text-gray-500">Plain-English execution leaks and action rules from your trade data</p>
                    </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-white/[0.06] text-xs font-bold tabular-nums text-gray-600 dark:text-gray-300 shrink-0">
                    {leaks.length} {leaks.length === 1 ? "signal" : "signals"}
                </span>
            </div>
            {leaks.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-500/5 p-4 flex items-center gap-3">
                    <ShieldCheck size={18} className="text-primary shrink-0" />
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">No major behavioral leaks flagged in this sample. Keep enforcing your hard stop-loss and post-loss cooldowns.</p>
                </div>
            ) : (
                <ul className="space-y-2.5">
                    {leaks.map(({ id, severity, icon: Icon, headline, detail, actionRule, deltaLabel }) => {
                        const isCritical = severity === "critical";
                        return (
                            <li key={id} className="rounded-xl border border-dashboard dark:border-white/[0.08] bg-gray-50/70 dark:bg-[#151925] p-3.5 flex items-start gap-3">
                                <div className={`p-2 rounded-lg shrink-0 ${isCritical ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-500"}`}><Icon size={16} /></div>
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                        <span className="text-xs sm:text-sm font-bold text-gray-800 dark:text-white">{headline}</span>
                                        <span className={`px-2 py-0.5 rounded-lg text-[11px] font-bold tabular-nums shrink-0 ${isCritical ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-600 dark:text-amber-400"}`}>{deltaLabel}</span>
                                    </div>
                                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">{detail}</p>
                                    <p className="text-xs font-semibold text-primary">Rule: {actionRule}</p>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
