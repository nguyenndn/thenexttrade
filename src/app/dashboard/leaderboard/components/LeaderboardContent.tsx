"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { LeaderboardKpiStrip } from "./LeaderboardKpiStrip";
import { LeaderboardHighlightsStrip } from "./LeaderboardHighlightsStrip";
import { LeaderboardPodium } from "./LeaderboardPodium";
import { LeaderboardScoreboardTable } from "./LeaderboardScoreboardTable";
import { UserProfileCard } from "./UserProfileCard";
import {
    computeLeaderboardHighlights,
    formatEntryPrimaryMetric,
    getEntryMetricNumber,
} from "@/lib/leaderboard/leaderboard-highlights";
import type {
    LeaderboardEntry,
    LeaderboardResponse,
    LeaderboardSortBy,
    LeaderboardType,
    PeriodFilter,
} from "../actions";

export interface LeaderboardCompetitionMeta {
    title: string;
    startDate: string;
    endDate: string;
    minTrades?: number | null;
    isFinal: boolean;
}

interface LeaderboardContentProps {
    entries: LeaderboardEntry[];
    currentUserId?: string | null;
    myEntry?: LeaderboardEntry | null;
    myRank?: LeaderboardResponse["myRank"];
    totalRanked?: number;
    type: LeaderboardType;
    sortBy: LeaderboardSortBy;
    period?: PeriodFilter;
    competitionMeta?: LeaderboardCompetitionMeta | null;
}

const PERIOD_LABELS: Record<PeriodFilter, string> = {
    "7D": "Last 7 Days",
    "30D": "Last 30 Days",
    "90D": "Last 90 Days",
    ALL: "All Time",
};

function formatCompetitionPeriod(startDate: string, endDate: string): string {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return "Competition Sprint";
    }
    if (
        start.getFullYear() === end.getFullYear() &&
        start.getMonth() === end.getMonth()
    ) {
        return `${format(start, "d")} – ${format(end, "d MMM yyyy")}`;
    }
    if (start.getFullYear() === end.getFullYear()) {
        return `${format(start, "d MMM")} – ${format(end, "d MMM yyyy")}`;
    }
    return `${format(start, "d MMM yyyy")} – ${format(end, "d MMM yyyy")}`;
}

export function LeaderboardContent({
    entries,
    currentUserId,
    myEntry,
    myRank,
    totalRanked,
    type,
    sortBy,
    period = "30D",
    competitionMeta,
}: LeaderboardContentProps) {
    const [selectedUser, setSelectedUser] = useState<LeaderboardEntry | null>(
        null
    );

    const isTradingMode = type === "trading" || type === "sprint";
    const isFinal = Boolean(competitionMeta?.isFinal);

    const periodLabel = competitionMeta
        ? formatCompetitionPeriod(competitionMeta.startDate, competitionMeta.endDate)
        : type === "streak"
          ? "All-Time Streak"
          : type === "academy"
            ? "Academy Progress"
            : PERIOD_LABELS[period];

    const periodSubLabel = competitionMeta
        ? competitionMeta.title
        : type === "streak"
          ? "Daily discipline check-ins"
          : type === "academy"
            ? "Academy lesson completions"
            : "Verified live MT5 data";

    const statusTag: "LIVE" | "FINAL" | null = competitionMeta
        ? competitionMeta.isFinal
            ? "FINAL"
            : "LIVE"
        : type === "trading"
          ? "LIVE"
          : null;

    const minTrades =
        competitionMeta?.minTrades ?? (isTradingMode ? 10 : undefined);

    const leader = entries[0] ?? null;
    const leaderMetricText = leader
        ? formatEntryPrimaryMetric(leader, sortBy, type)
        : "—";
    const leaderMetricVal = leader
        ? getEntryMetricNumber(leader, sortBy, type)
        : null;
    const leaderIsPositive = leaderMetricVal !== null && leaderMetricVal > 0;

    const resolvedMyRank = myRank?.rank ?? myEntry?.rank ?? null;
    const resolvedMyPercentile =
        myRank?.percentile ?? myEntry?.percentile ?? null;
    const myMetricText = myEntry
        ? formatEntryPrimaryMetric(myEntry, sortBy, type)
        : null;

    const highlights = computeLeaderboardHighlights(entries, sortBy, type);
    const top3 = entries.slice(0, 3);
    const rest = entries.slice(3);
    const pinnedMyEntry = entries.some((e) => e.userId === currentUserId)
        ? null
        : myEntry;

    const disclaimerText =
        type === "sprint" && isFinal
            ? "Final sprint standings locked from verified MT5 closed trades."
            : isTradingMode
              ? `Verified closed MT5 trades only · Min. ${minTrades ?? 10} closed trades to qualify.`
              : type === "streak"
                ? "Active execution & journaling streak updated daily."
                : "Standings reflect verified completed platform progress.";

    return (
        <div className="space-y-4 md:space-y-5">
            {/* 4-Card Top KPI Strip */}
            <LeaderboardKpiStrip
                periodLabel={periodLabel}
                periodSubLabel={periodSubLabel}
                statusTag={statusTag}
                totalTraders={totalRanked ?? entries.length}
                minTrades={minTrades}
                leaderMetricText={leaderMetricText}
                leaderName={leader?.name ?? null}
                leaderCountryCode={leader?.countryCode}
                leaderCountryName={leader?.countryName}
                leaderIsPositive={leaderIsPositive}
                myRank={resolvedMyRank}
                myPercentile={resolvedMyPercentile}
                myMetricText={myMetricText}
            />

            {/* 3-Column Editorial Highlights Strip */}
            {entries.length > 0 && (
                <LeaderboardHighlightsStrip
                    highlights={highlights}
                    isFinal={isFinal}
                    isTradingMode={isTradingMode}
                />
            )}

            {/* 5/7 Side-by-Side Scoreboard Split */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-5 xl:sticky xl:top-6 min-w-0">
                    <LeaderboardPodium
                        entries={top3}
                        currentUserId={currentUserId}
                        onUserClick={setSelectedUser}
                        type={type}
                        sortBy={sortBy}
                        isFinal={isFinal}
                        disclaimerText={disclaimerText}
                    />
                </div>
                <div className="xl:col-span-7 min-w-0">
                    <LeaderboardScoreboardTable
                        entries={rest}
                        allEntriesCount={entries.length}
                        currentUserId={currentUserId}
                        myEntry={pinnedMyEntry}
                        onUserClick={setSelectedUser}
                        type={type}
                        sortBy={sortBy}
                        isFinal={isFinal}
                    />
                </div>
            </div>

            <AnimatePresence>
                {selectedUser && (
                    <UserProfileCard
                        entry={selectedUser}
                        onClose={() => setSelectedUser(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
