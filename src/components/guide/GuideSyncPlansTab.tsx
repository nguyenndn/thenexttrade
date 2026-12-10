"use client";

import Link from "next/link";
import {
    ArrowRight,
    Bot,
    CheckCircle2,
    Cloud,
    Coins,
    Crown,
    FlaskConical,
    ShieldCheck,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";

const INVESTOR_PASSWORD_STEPS = [
    "Open MetaTrader 5 on Desktop or Mobile and go to Account Settings.",
    "Choose Change Password (Desktop: Tools -> Options -> Server -> Change).",
    "Select Change Investor (Read-Only) Password (never use your Master trading password).",
    "Enter your Account Number, Broker Server, and Investor Password in Account Hub.",
];

export function GuideSyncPlansTab() {
    return (
        <div className="space-y-6">
            {/* Cloud Sync vs Trade Manager EA */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 sm:p-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <Cloud size={20} className="text-emerald-500 shrink-0" />
                            <div>
                                <h3 className="text-base font-bold text-gray-800 dark:text-white">
                                    Cloud Sync (Mobile &amp; Web)
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Uses your read-only Investor Password · No VPS needed
                                </p>
                            </div>
                        </div>
                        <span className="rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            Recommended
                        </span>
                    </div>

                    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3.5 flex items-start gap-2.5">
                        <ShieldCheck size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                        <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
                            <strong className="font-bold text-gray-800 dark:text-white">Read-Only Security:</strong>{" "}
                            An MT5 Investor Password can only read your trade history and live positions. It{" "}
                            <strong className="font-bold">cannot</strong> place orders, close trades, change stop-loss,
                            or withdraw funds.
                        </p>
                    </div>

                    <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                            How to Set Your Investor Password in MT5
                        </p>
                        <ol className="space-y-2">
                            {INVESTOR_PASSWORD_STEPS.map((step, i) => (
                                <li
                                    key={step}
                                    className="flex items-start gap-2.5 text-xs sm:text-sm text-gray-600 dark:text-gray-300"
                                >
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-amber-500/15 text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                                        {i + 1}
                                    </span>
                                    <span>{step}</span>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 sm:p-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-4">
                        <div className="flex items-center gap-2.5">
                            <Bot size={20} className="text-amber-500 shrink-0" />
                            <div>
                                <h3 className="text-base font-bold text-gray-800 dark:text-white">
                                    Trade Manager EA (PC &amp; VPS)
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Uses a Sync API Key · No password needed
                                </p>
                            </div>
                        </div>

                        <ul className="space-y-2 text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                            <li className="flex items-start gap-2">
                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-1" />
                                <span>Best when you already run MT5 Desktop on a Windows PC or VPS 24/7.</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-1" />
                                <span>Sends closed trades, open positions, and balance updates within seconds.</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-1" />
                                <span>Works with any MT5 broker (Demo, Live, Standard, Cent, or Prop Firms).</span>
                            </li>
                        </ul>
                    </div>

                    <div className="pt-2">
                        <Link
                            href="/dashboard/accounts?action=add"
                            className={buttonVariants({ variant: "primary", size: "md", className: "w-full sm:w-auto" })}
                        >
                            <span>Connect MT5 Account</span>
                            <ArrowRight size={15} />
                        </Link>
                    </div>
                </div>
            </section>

            {/* Cent (USC) Normalization & Sample Data Mode */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 space-y-2.5">
                    <div className="flex items-center gap-2">
                        <Coins size={18} className="text-amber-500" />
                        <h3 className="text-sm sm:text-base font-bold text-gray-800 dark:text-white">
                            Cent (USC) Accounts &amp; USD Conversion
                        </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed tabular-nums">
                        Cent accounts show balances in cents (10,000 USC = $100 USD) and 100 Cent lots = 1.00 Standard
                        lot. When you view one Cent account, you see your exact Cent numbers. When you switch to All
                        Accounts, TheNextTrade automatically converts Cent balances, P&amp;L, and lot sizes into USD
                        and Standard lots so everything adds up.
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 space-y-2.5">
                    <div className="flex items-center gap-2">
                        <FlaskConical size={18} className="text-cyan-500" />
                        <h3 className="text-sm sm:text-base font-bold text-gray-800 dark:text-white">
                            Test With Sample Data
                        </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed tabular-nums">
                        Turn on Sample Data inside User Guide&apos;s setup checklist (or your profile menu) to explore
                        the dashboard with 25 sample trades, win-rate charts, and strategy logs. Your real numbers are
                        never touched, and you can turn it off in one click.
                    </p>
                </div>
            </section>

            {/* Free vs 7-Day PRO Trial vs Partner IB PRO */}
            <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2">
                    <Crown size={18} className="text-amber-500" />
                    <h3 className="text-base font-bold text-gray-800 dark:text-white">
                        Free vs 7-Day PRO Trial vs Partner IB PRO
                    </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-4 space-y-2.5">
                        <p className="text-sm font-bold text-gray-800 dark:text-white">Free Plan</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Always free for everyday tracking</p>
                        <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300">
                            <li>• MT5 Cloud Sync &amp; Trade Manager EA</li>
                            <li>• Automatic Trade Journal &amp; Profit Calendar</li>
                            <li>• Win rate, drawdown &amp; strategy checklists</li>
                        </ul>
                    </div>

                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-2.5">
                        <p className="text-sm font-bold text-gray-800 dark:text-white tabular-nums">
                            7-Day PRO Trial
                        </p>
                        <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                            Starts automatically when you sign up
                        </p>
                        <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300 tabular-nums">
                            <li>• Full PRO access for 7 days, no card required</li>
                            <li>• Session &amp; Trading Psychology Analytics</li>
                            <li>• Rule Violation Tracker, CSV Export &amp; Full Academy</li>
                        </ul>
                    </div>

                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2.5">
                        <p className="text-sm font-bold text-gray-800 dark:text-white">Partner IB PRO</p>
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                            $0/mo with an active partner broker account
                        </p>
                        <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300 tabular-nums">
                            <li>• Real account on Exness, Vantage, VT Markets, or Ultima Markets</li>
                            <li>• Keep $200+ balance &amp; trade 2.0 lots every 30 days</li>
                            <li>• Includes a 30-day grace period to get started</li>
                        </ul>
                    </div>
                </div>
            </section>
        </div>
    );
}
