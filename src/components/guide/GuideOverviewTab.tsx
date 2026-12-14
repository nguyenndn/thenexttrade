"use client";

import { ArrowRight, Bot, Calendar, Clock, LineChart, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useFeatureFlags } from "@/lib/dashboard-context";
import { DASHBOARD_GUIDE_MAP, TRADER_ROUTINES } from "@/lib/guide/dashboard-guide-data";
import type { GuideModuleId } from "@/lib/guide/dashboard-guide-types";
import { GuideSystemFlowMap } from "./GuideSystemFlowMap";

export function GuideOverviewTab({
    onSelectModule,
}: {
    onSelectModule: (id: GuideModuleId) => void;
}) {
    const { isEnabled } = useFeatureFlags();

    return (
        <div className="space-y-6">
            {/* What is TheNextTrade Dashboard */}
            <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2 text-amber-500">
                    <LineChart size={18} />
                    <h3 className="text-base sm:text-lg font-bold text-gray-800 dark:text-white">
                        What is TheNextTrade &amp; What Does It Show?
                    </h3>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                    TheNextTrade replaces messy Excel sheets with an automatic MT5 trade journal. Connect your
                    MetaTrader 5 account once, and your closed trades, balance, equity, net P&amp;L, win rate, profit factor, daily
                    profit calendar, and strategy results update automatically in one place.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-3.5">
                        <p className="text-xs font-bold text-gray-800 dark:text-white">1. Connect Once</p>
                        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                            Sync via 1-Click Cloud Sync (read-only Investor Password) or the Trade Manager EA on PC/VPS.
                        </p>
                    </div>
                    <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-3.5">
                        <p className="text-xs font-bold text-gray-800 dark:text-white">2. Track Every Habit</p>
                        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                            Tag trades by strategy, save emotions and chart screenshots, and spot revenge trading or
                            overtrading early.
                        </p>
                    </div>
                    <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-3.5">
                        <p className="text-xs font-bold text-gray-800 dark:text-white">3. Protect Your Capital</p>
                        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                            See which sessions, pairs, and setups make money, and stop taking the ones draining your
                            balance.
                        </p>
                    </div>
                </div>
            </section>

            {/* Benefits for Manual & EA Traders */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 space-y-3">
                    <div className="flex items-center gap-2">
                        <UserCheck size={18} className="text-emerald-500" />
                        <h3 className="text-base font-bold text-gray-800 dark:text-white">
                            For Manual Traders
                        </h3>
                    </div>
                    <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                        <li>• Automatic entry, exit, stop-loss, and take-profit logs so you never type into spreadsheets.</li>
                        <li>• Spot bad habits like moving stop-loss, revenge trading after a loss, or overtrading.</li>
                        <li>• Compare win rate and risk-to-reward across Asian, London, and New York sessions.</li>
                        <li>• Attach strategy checklists and chart screenshots right inside Trade Journal.</li>
                    </ul>
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 space-y-3">
                    <div className="flex items-center gap-2">
                        <Bot size={18} className="text-amber-500" />
                        <h3 className="text-base font-bold text-gray-800 dark:text-white">
                            For EA &amp; Automated Traders
                        </h3>
                    </div>
                    <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                        <li>• Monitor multiple MT5 accounts in one dashboard, including Cent (USC) accounts in USD.</li>
                        <li>• Track balance, equity, net P&amp;L, lot size, and EA sync status from your phone or PC.</li>
                        <li>• Download Trade Manager EA and partner EA tools inside Trading Systems.</li>
                        <li>• Keep a clean trade history for prop firm challenges or your own live accounts.</li>
                    </ul>
                </div>
            </section>

            {/* System Flow Map */}
            <GuideSystemFlowMap onSelectModule={onSelectModule} />

            {/* Daily & Weekly Routines */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {TRADER_ROUTINES.map((routine) => {
                    const visibleSteps = routine.steps.filter((step) => {
                        const mod = DASHBOARD_GUIDE_MAP[step.moduleId];
                        return !mod?.featureFlag || isEnabled(mod.featureFlag);
                    });

                    return (
                        <div
                            key={routine.id}
                            className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 space-y-4"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="inline-flex items-center gap-1 rounded-sm bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                                            {routine.id.includes("daily") ? (
                                                <Clock size={12} />
                                            ) : (
                                                <Calendar size={12} />
                                            )}
                                            {routine.cadence}
                                        </span>
                                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                                            {routine.duration}
                                        </span>
                                    </div>
                                    <h3 className="text-base font-bold text-gray-800 dark:text-white">
                                        {routine.title}
                                    </h3>
                                </div>
                            </div>
                            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                                {routine.summary}
                            </p>
                            <div className="space-y-2">
                                {visibleSteps.map((step, idx) => (
                                    <Button
                                        key={`${routine.id}-${step.moduleId}-${idx}`}
                                        type="button"
                                        variant="outline"
                                        onClick={() => onSelectModule(step.moduleId)}
                                        className="w-full h-auto py-2.5 px-3 justify-between text-left font-normal"
                                    >
                                        <div className="min-w-0 pr-3">
                                            <p className="text-xs font-bold text-gray-800 dark:text-white tabular-nums">
                                                {idx + 1}. {step.label}
                                            </p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                                {step.detail}
                                            </p>
                                        </div>
                                        <ArrowRight size={14} className="shrink-0 text-amber-500" />
                                    </Button>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </section>
        </div>
    );
}
