"use client";

import { useState } from "react";
import Link from "next/link";
import {
    Trophy,
    ShieldCheck,
    Clock,
    Award,
    AlertCircle,
    Zap,
    CheckCircle2,
    ArrowRight,
    Users,
    Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { joinCompetition } from "../actions";

export interface CompetitionPrize {
    place?: number;
    rank?: number;
    prize?: number;
    reward: string;
    title?: string;
}

export interface DynamicCompetition {
    id: string;
    title: string;
    description: string | null;
    rules?: string | null;
    status: string;
    startDate: Date | string;
    endDate: Date | string;
    prizePool: number;
    prizes?: CompetitionPrize[] | unknown;
    minTrades?: number | null;
    maxDrawdown?: number | null;
    eligibleBrokers?: string[] | string | null;
    scoringMetric?: string | null;
    _count?: {
        participants: number;
    };
}

export interface UserAccountItem {
    id: string;
    name: string;
    accountNumber?: string | null;
    broker?: string | null;
    balance?: number;
    useForLeaderboard?: boolean;
}

interface TradingSprintBannerProps {
    competition: DynamicCompetition;
    userEnrollment?: {
        id: string;
        tradingAccountId: string;
        tradingAccount?: {
            id: string;
            name: string;
            accountNumber?: string | null;
            broker?: string | null;
        } | null;
    } | null;
    userAccounts?: UserAccountItem[];
    hasDemoAccount?: boolean;
    isLoggedIn?: boolean;
}

export function TradingSprintBanner({
    competition,
    userEnrollment,
    userAccounts = [],
    hasDemoAccount = false,
    isLoggedIn = true,
}: TradingSprintBannerProps) {
    const [showRules, setShowRules] = useState(false);
    const [selectedAccountId, setSelectedAccountId] = useState<string>(
        userEnrollment?.tradingAccountId || userAccounts[0]?.id || ""
    );
    const [isJoining, setIsJoining] = useState(false);
    const [isSwitching, setIsSwitching] = useState(false);

    // Calculate dates & countdown
    const now = new Date();
    const start = new Date(competition.startDate);
    const end = new Date(competition.endDate);
    const isUpcoming = competition.status === "UPCOMING" || now < start;
    const targetDate = isUpcoming ? start : end;
    const diffMs = targetDate.getTime() - now.getTime();
    const daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

    const totalDuration = end.getTime() - start.getTime();
    const elapsed = Math.max(0, now.getTime() - start.getTime());
    const sprintProgress =
        totalDuration > 0
            ? Math.min(100, Math.max(0, Math.round((elapsed / totalDuration) * 100)))
            : 0;

    const minTrades = competition.minTrades ?? 10;
    const maxDrawdown = competition.maxDrawdown ?? 10;
    const scoringMetric = competition.scoringMetric || "net_pnl";
    const isWinRateMetric =
        scoringMetric === "percentage" || scoringMetric === "win_rate";
    const eligibleBrokers = Array.isArray(competition.eligibleBrokers)
        ? competition.eligibleBrokers
        : typeof competition.eligibleBrokers === "string" && competition.eligibleBrokers !== "ALL"
          ? competition.eligibleBrokers.split(",").map((s) => s.trim()).filter(Boolean)
          : [];

    // Parse prizes (supports both { place, prize, reward } and { rank, reward, title })
    const rawPrizes =
        Array.isArray(competition.prizes) && competition.prizes.length > 0
            ? (competition.prizes as CompetitionPrize[])
            : [
                  {
                      place: 1,
                      prize: Math.round(competition.prizePool * 0.5),
                      reward: "Lifetime VIP & Sprint Winner Trophy",
                  },
                  {
                      place: 2,
                      prize: Math.round(competition.prizePool * 0.3),
                      reward: "6 Months VIP Subscription",
                  },
                  {
                      place: 3,
                      prize: Math.round(competition.prizePool * 0.2),
                      reward: "3 Months VIP Subscription",
                  },
              ];

    const prizes = rawPrizes.map((item, idx) => {
        const place = item.place ?? item.rank ?? idx + 1;
        const parsedFromReward =
            typeof item.reward === "string"
                ? Number(item.reward.replace(/[^0-9.]/g, ""))
                : NaN;
        const fallbackMultiplier = idx === 0 ? 0.5 : idx === 1 ? 0.3 : 0.2;
        const numericPrize =
            typeof item.prize === "number" && !Number.isNaN(item.prize)
                ? item.prize
                : !Number.isNaN(parsedFromReward) && parsedFromReward > 0
                  ? parsedFromReward
                  : Math.round((competition.prizePool || 0) * fallbackMultiplier);
        const descriptionLabel =
            item.title && item.reward?.trim().startsWith("$")
                ? `${item.title} Prize Payout`
                : item.reward || item.title || "Tournament Prize";

        return {
            place,
            prize: numericPrize,
            reward: descriptionLabel,
        };
    });

    const handleJoin = async () => {
        if (!selectedAccountId) {
            toast.error("Please select a trading account to participate.");
            return;
        }
        setIsJoining(true);
        try {
            const res = await joinCompetition(competition.id, selectedAccountId);
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success("Successfully registered for the tournament!");
                setIsSwitching(false);
            }
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to join tournament.";
            toast.error(msg);
        } finally {
            setIsJoining(false);
        }
    };

    return (
        <div className="relative overflow-hidden rounded-xl border border-gold/30 bg-white dark:bg-[#1E2028] p-3.5 sm:p-7 shadow-sm">
            {/* Ambient Background Accents */}
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold/10 blur-3xl pointer-events-none" />

            <div className="relative z-10 space-y-2.5 md:space-y-6">
                {/* Top Row: Meta Badge & Countdown */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                    <div className="space-y-1.5">
                        <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-bold text-amber-700 dark:text-gold">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                            </span>
                            <span>{isUpcoming ? "UPCOMING TOURNAMENT" : "LIVE COMPETITION"}</span>
                            {competition._count?.participants !== undefined && (
                                <>
                                    <span className="text-gray-300 dark:text-white/20">•</span>
                                    <span className="flex items-center gap-1 font-semibold font-mono tabular-nums">
                                        <Users size={12} />
                                        {competition._count.participants} Contenders
                                    </span>
                                </>
                            )}
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900 dark:text-white flex items-center gap-2.5">
                            <Trophy className="text-amber-600 dark:text-gold shrink-0" size={28} />
                            {competition.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 max-w-2xl font-medium">
                            {competition.description ||
                                "Compete with top prop & retail traders with verified MT5 Cloud Sync telemetry. Hard risk controls, automated scoring, and real prize distribution."}
                        </p>
                    </div>

                    {/* Countdown Card */}
                    <div className="flex flex-col sm:items-end justify-center rounded-lg border border-dashboard bg-gray-50/80 dark:bg-[#151925] p-3.5 sm:px-5 min-w-[200px]">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-gray-400">
                            <Clock size={14} className="text-amber-600 dark:text-gold" />
                            <span>{isUpcoming ? "Sprint Begins In" : "Sprint Closes In"}</span>
                        </div>
                        <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-gray-900 dark:text-white mt-0.5">
                            {daysRemaining} <span className="text-xs font-bold text-gray-500">Days</span>
                        </div>
                        <div className="w-full h-1.5 bg-gray-200 dark:bg-white/10 rounded-full mt-2 overflow-hidden">
                            <div
                                className="h-full bg-gold rounded-full transition-all duration-500"
                                style={{ width: `${sprintProgress}%` }}
                            />
                        </div>
                    </div>
                </div>

                {/* Dynamic Prize Pool Cards */}
                <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                    {prizes.slice(0, 3).map((item, idx) => {
                        const isFirst = item.place === 1;
                        const isSecond = item.place === 2;
                        return (
                            <div
                                key={item.place || idx}
                                className={`rounded-lg border p-2.5 sm:p-4 relative overflow-hidden shadow-xs bg-gray-50/80 dark:bg-[#151925] ${
                                    isFirst
                                        ? "border-gold/40"
                                        : "border-dashboard"
                                }`}
                            >
                                <div
                                    className={`absolute top-0 left-0 right-0 h-1 ${
                                        isFirst
                                            ? "bg-gold"
                                            : isSecond
                                              ? "bg-gray-400"
                                              : "bg-amber-600/70"
                                    }`}
                                />
                                <div className="flex items-center justify-between gap-1">
                                    <span
                                        className={`text-[10px] sm:text-[11px] font-black uppercase tracking-wider truncate ${
                                            isFirst
                                                ? "text-amber-600 dark:text-gold"
                                                : "text-gray-600 dark:text-gray-300"
                                        }`}
                                    >
                                        {isFirst ? "1st Place" : isSecond ? "2nd Place" : "3rd Place"}
                                    </span>
                                    <span
                                        className={`hidden sm:inline-block rounded-lg px-2 py-0.5 text-[10px] font-extrabold border ${
                                            isFirst
                                                ? "bg-gold/10 text-amber-600 dark:text-gold border-gold/20"
                                                : "bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 border-dashboard"
                                        }`}
                                    >
                                        {isFirst ? "Champion" : isSecond ? "Runner-up" : "Podium"}
                                    </span>
                                </div>
                                <div className="text-base sm:text-2xl font-black font-mono tabular-nums text-gray-900 dark:text-white mt-1 sm:mt-2">
                                    ${item.prize.toLocaleString()}{" "}
                                    <span className="hidden sm:inline text-xs font-bold text-gray-500">USD</span>
                                </div>
                                <p className="hidden sm:block text-xs text-gray-600 dark:text-gray-400 mt-1 font-medium">
                                    {item.reward}
                                </p>
                            </div>
                        );
                    })}
                </div>

                {/* Enrollment Action Section */}
                <div className="pt-1">
                    {!isLoggedIn ? (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-lg border border-gold/20 bg-gold/5">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                                Sign in with your trader profile to enroll your account and compete for the prize pool.
                            </span>
                            <Link href="/auth/login?next=%2Fdashboard%2Fleaderboard%3Ftype%3Dsprint">
                                <Button size="sm" className="text-xs font-bold rounded-lg bg-gold hover:bg-amber-600 !text-white">
                                    Sign In to Compete <ArrowRight size={13} />
                                </Button>
                            </Link>
                        </div>
                    ) : userEnrollment && !isSwitching ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10">
                            <div className="flex items-center gap-2.5">
                                <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
                                <div className="text-xs">
                                    <span className="font-bold text-gray-900 dark:text-white">
                                        You are registered for this sprint!
                                    </span>{" "}
                                    <span className="font-mono tabular-nums text-gray-600 dark:text-gray-300">
                                        Active Account: #{userEnrollment.tradingAccount?.accountNumber || "N/A"}{" "}
                                        {userEnrollment.tradingAccount?.broker ? `(${userEnrollment.tradingAccount.broker})` : ""}
                                    </span>
                                </div>
                            </div>
                            {userAccounts.length > 1 && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setIsSwitching(true)}
                                    className="text-xs h-8 rounded-lg"
                                >
                                    Change Account
                                </Button>
                            )}
                        </div>
                    ) : userAccounts.length === 0 ? (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-lg border border-dashboard bg-gray-50/80 dark:bg-[#151925]">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">
                                {hasDemoAccount
                                    ? "Demo accounts cannot compete on the Live Leaderboard — connect a Real MT5 account to join."
                                    : "You don't have any MT5 accounts connected yet. Connect your account to enter the tournament."}
                            </span>
                            <Link href="/dashboard/accounts">
                                <Button variant="outline" size="sm" className="text-xs font-bold rounded-lg">
                                    Connect MT5 Account <ArrowRight size={13} />
                                </Button>
                            </Link>
                        </div>
                    ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-dashboard bg-gray-50/80 dark:bg-[#151925]">
                            <div className="space-y-0.5">
                                <div className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                                    <Sparkles size={14} className="text-amber-600 dark:text-gold" />
                                    <span>{userEnrollment ? "Switch Tournament Account" : "Select MT5 Account to Compete"}</span>
                                </div>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                    Only closed trades synced within the sprint window count towards the leaderboard.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
                                    <SelectTrigger className="h-9 w-full sm:w-[220px] text-xs font-semibold font-mono tabular-nums rounded-lg">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {userAccounts.map((acc) => (
                                            <SelectItem key={acc.id} value={acc.id} className="text-xs font-mono tabular-nums">
                                                #{acc.accountNumber || "Acc"} - {acc.name} ({acc.broker || "MT5"})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Button
                                    size="sm"
                                    onClick={handleJoin}
                                    isLoading={isJoining}
                                    className="h-9 w-full sm:w-auto text-xs font-bold rounded-lg bg-gold hover:bg-amber-600 !text-white shrink-0"
                                >
                                    {userEnrollment ? "Update Account" : "Enroll Account"}
                                </Button>
                                {isSwitching && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setIsSwitching(false)}
                                        className="h-9 w-full sm:w-auto text-xs rounded-lg"
                                    >
                                        Cancel
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Guardrails & Rules Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-dashboard">
                    <div className="hidden sm:flex flex-wrap items-center gap-2 text-xs font-semibold font-mono tabular-nums text-gray-600 dark:text-gray-300">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 dark:bg-[#151925] px-2.5 py-1">
                            <ShieldCheck size={14} className="text-emerald-500" />
                            Min {minTrades} Closed Trades
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 dark:bg-[#151925] px-2.5 py-1">
                            <AlertCircle size={14} className="text-amber-600 dark:text-gold" />
                            Max {maxDrawdown}% Drawdown
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 dark:bg-[#151925] px-2.5 py-1">
                            <Zap size={14} className="text-amber-600 dark:text-gold" />
                            Scoring: {isWinRateMetric ? "Win Rate %" : "Net PnL ($)"}
                        </span>
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowRules(!showRules)}
                        className="text-xs font-bold rounded-lg"
                    >
                        {showRules ? "Hide Sprint Rules" : "View Sprint Rules & Criteria"}
                    </Button>
                </div>

                {/* Expandable Rules Detail */}
                {showRules && (
                    <div className="rounded-lg border border-dashboard bg-gray-50/80 dark:bg-[#151925] p-4 text-xs space-y-3 animate-in fade-in duration-200">
                        <h4 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                            <Award size={16} className="text-amber-600 dark:text-gold" />
                            Competition Governance &amp; Fair Play Rules
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-gray-600 dark:text-gray-400">
                            <div className="space-y-1">
                                <p className="font-bold text-gray-800 dark:text-gray-200">1. Eligibility &amp; Accounts</p>
                                <p>
                                    {eligibleBrokers.length > 0
                                        ? `Eligible brokers: ${eligibleBrokers.join(", ")}.`
                                        : "Open to all MT5 accounts synced via Cloud Sync or Trade Manager."}{" "}
                                    Account telemetry must be actively synced.
                                </p>
                            </div>
                            <div className="space-y-1">
                                <p className="font-bold text-gray-800 dark:text-gray-200">2. Scoring Metric</p>
                                <p>
                                    Rankings are ordered by verified{" "}
                                    {isWinRateMetric ? "Win Rate (%)" : "Total Net PnL ($)"}{" "}
                                    over the competition window with a minimum threshold of {minTrades} closed trades.
                                </p>
                            </div>
                            <div className="space-y-1">
                                <p className="font-bold text-gray-800 dark:text-gray-200">3. Risk Disqualification</p>
                                <p>
                                    Any account experiencing trailing equity drawdown exceeding {maxDrawdown}%
                                    is disqualified to prevent reckless high-risk lot sizing.
                                </p>
                            </div>
                        </div>
                        {competition.rules && (
                            <div className="pt-2 border-t border-dashboard/50 text-gray-500 dark:text-gray-400 italic">
                                Special terms: {competition.rules}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
