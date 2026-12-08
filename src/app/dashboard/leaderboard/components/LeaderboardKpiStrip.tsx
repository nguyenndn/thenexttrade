"use client";

import type { ReactNode } from "react";
import { Calendar, Crown, Medal, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { CountryFlagIcon } from "./CountryFlagIcon";

export interface LeaderboardKpiStripProps {
    periodLabel: string;
    periodSubLabel: string;
    statusTag?: "LIVE" | "FINAL" | null;
    totalTraders: number;
    minTrades?: number;
    leaderMetricText: string;
    leaderName: string | null;
    leaderCountryCode?: string | null;
    leaderCountryName?: string | null;
    leaderIsPositive?: boolean;
    myRank: number | null;
    myPercentile?: number | null;
    myMetricText?: string | null;
}

const CARD_BASE = "rounded-xl border p-3.5 sm:p-4 shadow-sm flex flex-col justify-between min-w-0";
const CARD_NEUTRAL = `${CARD_BASE} border-dashboard bg-white dark:bg-[#151925]`;
const ICON_BOX = "h-7 w-7 rounded-lg flex items-center justify-center shrink-0";
const ICON_NEUTRAL = "bg-gray-100 dark:bg-white/[0.06] border border-dashboard text-gray-500 dark:text-gray-400";
const LABEL = "text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate";
const METRIC_LG = "mt-2.5 text-2xl sm:text-[26px] font-black tracking-tight leading-none truncate tabular-nums";
const SUB = "mt-1.5 text-xs text-gray-500 dark:text-gray-400 truncate tabular-nums";
const CHIP = "inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[10px] font-bold tracking-wider shrink-0 tabular-nums";

function TileHeader({ icon, label, iconClassName, right }: { icon: ReactNode; label: string; iconClassName?: string; right?: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
                <span className={cn(ICON_BOX, iconClassName ?? ICON_NEUTRAL)} aria-hidden="true">{icon}</span>
                <span className={LABEL}>{label}</span>
            </div>
            {right}
        </div>
    );
}

export function LeaderboardKpiStrip({
    periodLabel, periodSubLabel, statusTag, totalTraders, minTrades,
    leaderMetricText, leaderName, leaderCountryCode, leaderCountryName,
    leaderIsPositive, myRank, myPercentile, myMetricText,
}: LeaderboardKpiStripProps) {
    const leaderEmpty = leaderMetricText === "—" || leaderMetricText === "Hidden";
    const leaderColor = leaderEmpty
        ? "text-gray-400 dark:text-gray-500"
        : leaderIsPositive ? "text-emerald-600 dark:text-emerald-400" : leaderMetricText.startsWith("-") ? "text-red-500" : "text-gray-900 dark:text-white";
    const myPlaceSub = myRank
        ? myMetricText ? `${myMetricText}${myPercentile ? ` · Top ${myPercentile}%` : ""}` : `Top ${myPercentile ?? 100}%`
        : "Unranked";

    const statusPill = statusTag === "LIVE" ? (
        <span className={cn(CHIP, "gap-1 border-emerald-500/20 bg-emerald-500/10 uppercase text-emerald-600 dark:text-emerald-400")}>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
            LIVE
        </span>
    ) : statusTag === "FINAL" ? (
        <span className={cn(CHIP, "border-dashboard bg-gray-100 dark:bg-white/5 uppercase text-gray-600 dark:text-gray-300")}>FINAL</span>
    ) : null;

    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={CARD_NEUTRAL}>
                <TileHeader icon={<Calendar size={14} />} label="Active Window" right={statusPill} />
                <p className="mt-2.5 text-xl sm:text-2xl font-black tracking-tight text-gray-900 dark:text-white truncate tabular-nums">{periodLabel}</p>
                <p className={cn(SUB, "flex items-center gap-1.5")}>
                    <ShieldCheck size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{periodSubLabel}</span>
                </p>
            </div>

            <div className={CARD_NEUTRAL}>
                <TileHeader
                    icon={<Users size={14} />}
                    label="Qualified Traders"
                    right={minTrades ? <span className={cn(CHIP, "border-dashboard bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-300")}>≥{minTrades}t</span> : null}
                />
                <p className={cn(METRIC_LG, "text-gray-900 dark:text-white")}>{totalTraders.toLocaleString()}</p>
                <p className={SUB}>{minTrades ? `Min. ${minTrades} closed trades` : "Qualified participants"}</p>
            </div>

            <div className={cn(CARD_BASE, "relative overflow-hidden border-amber-200/80 dark:border-amber-500/25 bg-gradient-to-br from-amber-50/75 via-white to-white dark:from-amber-500/[0.08] dark:via-[#151925] dark:to-[#151925]")}>
                <div className="absolute top-0 inset-x-0 h-[2px] w-full bg-gradient-to-r from-amber-400 via-gold to-amber-300" aria-hidden="true" />
                <TileHeader
                    icon={<Crown size={14} />}
                    label="Current #1"
                    iconClassName="bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-gold"
                    right={<span className={cn(CHIP, "border-amber-500/25 bg-amber-500/10 uppercase text-amber-700 dark:text-gold")}>#1</span>}
                />
                <p className={cn(METRIC_LG, leaderColor)}>{leaderMetricText}</p>
                <div className={cn(SUB, "flex items-center gap-1.5")}>
                    {leaderName ? <CountryFlagIcon code={leaderCountryCode} countryName={leaderCountryName} size="xs" /> : null}
                    <span className={cn("truncate font-semibold", leaderName ? "text-gray-700 dark:text-gray-200" : "text-gray-500 dark:text-gray-400")}>
                        {leaderName || "No leader yet"}
                    </span>
                </div>
            </div>

            <div className={cn(CARD_BASE, myRank ? "relative overflow-hidden border-emerald-200/80 dark:border-emerald-500/25 bg-gradient-to-br from-emerald-50/60 via-white to-white dark:from-emerald-500/[0.07] dark:via-[#151925] dark:to-[#151925]" : "border-dashboard bg-white dark:bg-[#151925]")}>
                {myRank ? <div className="absolute top-0 inset-x-0 h-[2px] w-full bg-gradient-to-r from-emerald-500 to-teal-400" aria-hidden="true" /> : null}
                <TileHeader
                    icon={<Medal size={14} />}
                    label="Your Rank"
                    iconClassName={myRank ? "bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400" : undefined}
                    right={myRank && myPercentile ? <span className={cn(CHIP, "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400")}>Top {myPercentile}%</span> : null}
                />
                <p className={cn(METRIC_LG, myRank === 1 ? "text-amber-600 dark:text-gold" : myRank ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-gray-500")}>
                    {myRank ? `#${myRank}` : "—"}
                </p>
                <p className={SUB}>{myPlaceSub}</p>
            </div>
        </div>
    );
}
