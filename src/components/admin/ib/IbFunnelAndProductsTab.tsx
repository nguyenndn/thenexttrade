"use client";

import Link from "next/link";
import {
    ArrowRight,
    Crown,
    MousePointerClick,
    ShieldCheck,
    TrendingUp,
    Zap,
} from "lucide-react";
import { CANONICAL_PRODUCTS } from "@/lib/admin/ib/ib-monitor.constants";
import type { IbProductAdoptionItem } from "@/lib/admin/ib/overview-math";

interface LeadStatsSummary {
    totalLeads: number;
    conversionRate: number;
    leadsByBroker: Array<{ broker: string; count: number }>;
    leadsBySource: Array<{ source: string; count: number }>;
}

interface VipStatsSummary {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
}

interface IbFunnelAndProductsTabProps {
    rangeLabel: string;
    leadStats: LeadStatsSummary;
    vipStats: VipStatsSummary;
    confirmedIbProUsers: number;
    trialOrManualProUsers: number;
    graceUsers: number;
    activeToolUsers: number;
    productAdoption?: IbProductAdoptionItem[];
}

const LEAD_SOURCE_LABELS: Record<string, string> = {
    BROKER_PAGE: "Broker Page",
    TELEGRAM: "Telegram",
    HOMEPAGE: "Homepage",
    ACADEMY: "Academy",
    DASHBOARD: "Dashboard",
};

function formatLeadSource(source: string): string {
    const mapped = LEAD_SOURCE_LABELS[source];
    if (mapped) return mapped;
    return source
        .toLowerCase()
        .replace(/_/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function IbFunnelAndProductsTab({
    rangeLabel,
    leadStats,
    vipStats,
    confirmedIbProUsers,
    trialOrManualProUsers,
    graceUsers,
    activeToolUsers,
    productAdoption,
}: IbFunnelAndProductsTabProps) {
    const products: IbProductAdoptionItem[] =
        productAdoption && productAdoption.length > 0
            ? productAdoption
            : CANONICAL_PRODUCTS.map((p) => ({
                  id: p.id,
                  slug: p.slug,
                  name: p.name,
                  description: p.description,
                  grantedUsers: 0,
                  activeUsers24h: 0,
              }));

    const sourceTotal = leadStats.leadsBySource.reduce(
        (sum, item) => sum + item.count,
        0
    );

    return (
        <div className="space-y-6">
            {/* Section A: Conversion Funnel (4-card row) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                            Broker Clicks (Leads)
                        </span>
                        <div className="p-2 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 ring-1 ring-sky-500/20">
                            <MousePointerClick size={16} />
                        </div>
                    </div>
                    <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white tracking-tight">
                        {leadStats.totalLeads.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 pt-1.5 border-t border-gray-100 dark:border-white/5 capitalize">
                        {rangeLabel}
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                            VIP Requests
                        </span>
                        <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/20">
                            <Crown size={16} />
                        </div>
                    </div>
                    <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white tracking-tight">
                        {vipStats.total.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 pt-1.5 border-t border-gray-100 dark:border-white/5 tabular-nums">
                        {vipStats.approved} approved · {vipStats.pending}{" "}
                        pending · {vipStats.rejected} rejected
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                            Lead to Request Rate
                        </span>
                        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20">
                            <TrendingUp size={16} />
                        </div>
                    </div>
                    <p className="text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 tracking-tight">
                        {leadStats.conversionRate.toFixed(1)}%
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 pt-1.5 border-t border-gray-100 dark:border-white/5">
                        converted to request
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                            Confirmed IB Pro
                        </span>
                        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20">
                            <ShieldCheck size={16} />
                        </div>
                    </div>
                    <p className="text-2xl font-black tabular-nums text-gray-900 dark:text-white tracking-tight">
                        {confirmedIbProUsers.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 pt-1.5 border-t border-gray-100 dark:border-white/5 tabular-nums">
                        {trialOrManualProUsers} trial / manual · {graceUsers}{" "}
                        grace
                    </p>
                </div>
            </div>

            {/* Section B: 2-column Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left Card: Broker Referral Breakdown */}
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-6 shadow-sm space-y-5">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                            Broker Referral Breakdown
                        </h3>
                        <span className="text-xs text-gray-400 font-medium tabular-nums">
                            Total: {leadStats.totalLeads} leads
                        </span>
                    </div>

                    {leadStats.leadsByBroker.length === 0 ? (
                        <div className="py-8 text-center text-xs text-gray-500 dark:text-gray-400 border border-dashed border-gray-200 dark:border-white/10 rounded-lg">
                            No broker clicks recorded in this period.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {leadStats.leadsByBroker.map((item) => {
                                const percentage = Math.min(
                                    100,
                                    Math.round(
                                        (item.count /
                                            (leadStats.totalLeads || 1)) *
                                            100
                                    )
                                );
                                return (
                                    <div
                                        key={item.broker}
                                        className="space-y-1.5"
                                    >
                                        <div className="flex items-center justify-between text-xs font-bold">
                                            <span className="text-gray-800 dark:text-gray-200">
                                                {item.broker}
                                            </span>
                                            <span className="tabular-nums text-primary font-bold">
                                                {item.count} leads ({percentage}
                                                %)
                                            </span>
                                        </div>
                                        <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-white/5 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-primary transition-all duration-500"
                                                style={{
                                                    width: `${percentage}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Right Card: Lead Source Breakdown */}
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-6 shadow-sm space-y-5">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                            Lead Source Breakdown
                        </h3>
                        <span className="text-xs text-gray-400 font-medium tabular-nums">
                            {leadStats.leadsBySource.length} sources
                        </span>
                    </div>

                    {leadStats.leadsBySource.length === 0 ? (
                        <div className="py-8 text-center text-xs text-gray-500 dark:text-gray-400 border border-dashed border-gray-200 dark:border-white/10 rounded-lg">
                            No referral source data in this period.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {leadStats.leadsBySource.map((item) => {
                                const denominator =
                                    sourceTotal || leadStats.totalLeads || 1;
                                const percentage = Math.min(
                                    100,
                                    Math.round((item.count / denominator) * 100)
                                );
                                return (
                                    <div
                                        key={item.source}
                                        className="space-y-1.5"
                                    >
                                        <div className="flex items-center justify-between text-xs font-bold">
                                            <span className="text-gray-800 dark:text-gray-200">
                                                {formatLeadSource(item.source)}
                                            </span>
                                            <span className="tabular-nums text-amber-600 dark:text-amber-400 font-bold">
                                                {item.count} leads ({percentage}
                                                %)
                                            </span>
                                        </div>
                                        <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-white/5 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-amber-500 transition-all duration-500"
                                                style={{
                                                    width: `${percentage}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Section C: EA Product Adoption (Real Counts) */}
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-gray-900 dark:text-white">
                        EA Product Adoption
                    </h3>
                    <span className="inline-flex items-center self-start sm:self-auto px-2.5 py-1 rounded-sm text-xs font-bold tabular-nums bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                        {activeToolUsers} active EA users (24h)
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {products.map((prod) => (
                        <div
                            key={prod.id}
                            className="p-5 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 relative overflow-hidden group"
                        >
                            <div className="absolute top-0 inset-x-0 h-0.5 bg-gold/40 group-hover:bg-gold transition-colors" />
                            <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-wider bg-amber-500/10 text-gold dark:text-amber-400 border border-amber-500/20">
                                        {prod.slug}
                                    </span>
                                    <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500">
                                        <Zap size={14} />
                                    </div>
                                </div>
                                <div>
                                    <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                                        {prod.name}
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mt-1 min-h-[36px]">
                                        {prod.description}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] p-2.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                            Granted Users
                                        </p>
                                        <p className="mt-1 text-base font-black tabular-nums text-gray-900 dark:text-white">
                                            {prod.grantedUsers.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] p-2.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                                            Active in 24h
                                        </p>
                                        <p className="mt-1 text-base font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                                            {prod.activeUsers24h.toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                <div className="pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-end text-xs">
                                    <Link
                                        href={`/admin/ib/traders?product=${prod.slug}`}
                                        className="text-primary font-bold hover:underline inline-flex items-center gap-1"
                                    >
                                        View Users
                                        <ArrowRight size={13} />
                                    </Link>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
