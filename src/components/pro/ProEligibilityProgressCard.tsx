"use client";

import type { ReactNode } from "react";
import { Building2, Wallet, BarChart3, CheckCircle2, Clock, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { FUNDING_MIN_BALANCE } from "@/lib/pro-access";

export type PartnerBrokerStatus = "VERIFIED" | "PENDING" | "NOT_CONNECTED";

export interface ProEligibilityProgressProps {
    partnerBrokerStatus: PartnerBrokerStatus;
    connectedPartnerBrokers: string[];
    verifiedPartnerBrokers: string[];
    highestPartnerUsdBalance: number;
    rolling30dLots: number;
    minLotsRequired: number;
    inStarterGrace: boolean;
}

const PARTNER_BROKERS = [
    { key: "EXNESS", name: "Exness", tag: "Instant API Check" },
    { key: "VANTAGE", name: "Vantage", tag: null },
    { key: "VTMARKETS", name: "VT Markets", tag: null },
    { key: "ULTIMAMARKETS", name: "Ultima Markets", tag: null },
] as const;

const STATUS_BADGE: Record<PartnerBrokerStatus, { label: string; className: string }> = {
    VERIFIED: { label: "Verified", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25" },
    PENDING: { label: "Pending Review", className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25" },
    NOT_CONNECTED: { label: "Not Connected", className: "bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-white/10" },
};

function MetricProgressCard({
    step, title, icon, iconWrapClass, badge, valueLabel, goalLabel, percent, met, note,
}: {
    step: string; title: string; icon: ReactNode; iconWrapClass: string; badge: ReactNode;
    valueLabel: string; goalLabel: string; percent: number; met: boolean; note: string;
}) {
    return (
        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", iconWrapClass)}>{icon}</div>
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">{step}</p>
                            <h3 className="text-sm font-bold text-gray-900 dark:text-white">{title}</h3>
                        </div>
                    </div>
                    {badge}
                </div>
                <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                        <span className="text-2xl font-black text-gray-900 dark:text-white tabular-nums">{valueLabel}</span>
                        <span className="text-xs font-bold text-gray-500 dark:text-gray-400 tabular-nums">{goalLabel}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                        <div className={cn("h-full rounded-full transition-all duration-500", met ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${percent}%` }} />
                    </div>
                </div>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">{note}</p>
        </div>
    );
}

export function ProEligibilityProgressCard({
    partnerBrokerStatus, connectedPartnerBrokers, verifiedPartnerBrokers,
    highestPartnerUsdBalance, rolling30dLots, minLotsRequired, inStarterGrace,
}: ProEligibilityProgressProps) {
    const balanceMet = highestPartnerUsdBalance >= FUNDING_MIN_BALANCE;
    const balancePercent = Math.min(100, Math.max(0, (highestPartnerUsdBalance / FUNDING_MIN_BALANCE) * 100));
    const lotsMet = rolling30dLots >= minLotsRequired;
    const lotsPercent = Math.min(100, Math.max(0, (rolling30dLots / minLotsRequired) * 100));
    const brokerBadge = STATUS_BADGE[partnerBrokerStatus];
    const metBadgeClass = (met: boolean) =>
        met ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25" : "bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-white/10";

    return (
        <section aria-label="Live Eligibility Progress" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-gray-800 dark:text-white">Live Eligibility Progress</h2>
                <span className="text-xs text-gray-500 dark:text-gray-400">Demo accounts do not count toward funding or lot volume</span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                    <Building2 className="h-4 w-4" />
                                </div>
                                <div>
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Step 1</p>
                                    <h3 className="text-sm font-bold text-gray-900 dark:text-white">Partner IB Real Account</h3>
                                </div>
                            </div>
                            <span className={cn("rounded-sm border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap", brokerBadge.className)}>{brokerBadge.label}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {PARTNER_BROKERS.map((broker) => {
                                const isVerified = verifiedPartnerBrokers.includes(broker.key);
                                const isConnected = connectedPartnerBrokers.includes(broker.key);
                                return (
                                    <div key={broker.key} className={cn("rounded-lg border px-2.5 py-2 text-xs", isVerified ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300" : isConnected ? "border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300" : "border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-700 dark:text-gray-300")}>
                                        <div className="flex items-center justify-between gap-1 font-bold">
                                            <span className="truncate">{broker.name}</span>
                                            {isVerified && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}
                                        </div>
                                        {broker.tag && (
                                            <span className="mt-1 inline-flex items-center gap-1 rounded-sm bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                                <Zap className="h-2.5 w-2.5" /> {broker.tag}
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <MetricProgressCard
                    step="Step 2" title="Real Account Balance ($200+ USD)"
                    icon={<Wallet className="h-4 w-4" />} iconWrapClass="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    badge={<span className={cn("rounded-sm border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap", metBadgeClass(balanceMet))}>{balanceMet ? "Requirement Met" : "Below $200"}</span>}
                    valueLabel={`$${highestPartnerUsdBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    goalLabel={`of $${FUNDING_MIN_BALANCE} USD goal`} percent={balancePercent} met={balanceMet}
                    note="Highest USD-normalized balance across your Partner Real accounts. Cent accounts convert automatically."
                />

                <MetricProgressCard
                    step="Step 3" title="30-Day Trading Volume (2.0 Lots)"
                    icon={<BarChart3 className="h-4 w-4" />} iconWrapClass="bg-cyan-500/10 text-cyan-600 dark:text-cyan-400"
                    badge={inStarterGrace ? (
                        <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            <Clock className="h-3 w-3" /> 30-Day Starter Grace Active
                        </span>
                    ) : (
                        <span className={cn("rounded-sm border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap", metBadgeClass(lotsMet))}>{lotsMet ? "Requirement Met" : "In Progress"}</span>
                    )}
                    valueLabel={`${rolling30dLots.toFixed(2)} / ${minLotsRequired.toFixed(1)} lots`}
                    goalLabel={`${lotsPercent.toFixed(0)}%`} percent={lotsPercent} met={lotsMet}
                    note="Verified closed standard lots across Partner Real accounts in the last 30 days. New Partner Pro accounts receive a 30-day starter grace period."
                />
            </div>
        </section>
    );
}
