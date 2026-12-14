"use client";

import Link from "next/link";
import {
    ArrowRight,
    Bot,
    Check,
    CheckCircle2,
    Cloud,
    Coins,
    Crown,
    FlaskConical,
    Info,
    Minus,
    ShieldCheck,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import {
    Mt5InvestorPasswordVisual,
    Mt5WebRequestSetupVisual,
    PartnerProUnlockPathVisual,
} from "./GuideMt5VisualMockups";

const INVESTOR_PASSWORD_STEPS = [
    "Open MetaTrader 5 on Desktop or Mobile and go to Account Settings.",
    "Choose Change Password (Desktop: Tools -> Options -> Server -> Change).",
    "Select Change Investor (Read-Only) Password (never use your Master trading password).",
    "Enter your Account Number, Broker Server, and Investor Password in Trading Accounts.",
];

type PlanCellValue = boolean | string;

interface PlanFeatureRow {
    feature: string;
    freePlan: PlanCellValue;
    trialPlan: PlanCellValue;
    partnerIbPro: PlanCellValue;
}

const PLAN_COMPARISON_ROWS: PlanFeatureRow[] = [
    {
        feature: "Automatic MT5 Cloud Sync & Trade Journal",
        freePlan: true,
        trialPlan: true,
        partnerIbPro: true,
    },
    {
        feature: "Analytics, Sessions, Reports, Academy & Leaderboard",
        freePlan: true,
        trialPlan: true,
        partnerIbPro: true,
    },
    {
        feature: "Trade Manager EA Download (.ex5)",
        freePlan: true,
        trialPlan: true,
        partnerIbPro: true,
    },
    {
        feature: "Demo EA Testing (up to 3 Demo accounts, auto-approved)",
        freePlan: true,
        trialPlan: true,
        partnerIbPro: true,
    },
    {
        feature: "Connected MT5 Accounts",
        freePlan: "Up to 3",
        trialPlan: "Up to 3",
        partnerIbPro: "Unlimited Live",
    },
    {
        feature: "Pro Intelligence & AI (Edge Leak Detector, Rule Violation Tracker, AI Weekly Coach, Cognitive Bias Profiler)",
        freePlan: false,
        trialPlan: true,
        partnerIbPro: true,
    },
    {
        feature: "Live MT5 EA Licenses (.ex5 on Real accounts)",
        freePlan: false,
        trialPlan: false,
        partnerIbPro: true,
    },
    {
        feature: "VIP Telegram & Loyalty USDT Rewards (XAUUSD Real IB)",
        freePlan: false,
        trialPlan: false,
        partnerIbPro: true,
    },
];

function PlanCell({ value, highlight = false }: { value: PlanCellValue; highlight?: boolean }) {
    if (typeof value === "string") {
        return (
            <span
                className={
                    highlight
                        ? "text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums"
                        : "text-xs font-semibold text-gray-700 dark:text-gray-200 tabular-nums"
                }
            >
                {value}
            </span>
        );
    }

    if (value) {
        return (
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                <span className="sr-only">Included</span>
            </span>
        );
    }

    return (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-500">
            <Minus size={13} aria-hidden="true" />
            <span className="sr-only">Not included</span>
        </span>
    );
}

export function GuideSyncPlansTab() {
    return (
        <div className="space-y-6">
            {/* Cloud Sync vs Trade Manager EA */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 sm:p-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-4">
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

                        <Mt5InvestorPasswordVisual />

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

                    <div className="pt-2">
                        <Link
                            href="/dashboard/accounts?action=add"
                            className={buttonVariants({ variant: "primary", size: "md", className: "w-full sm:w-auto" })}
                        >
                            <span>Connect via Cloud Sync</span>
                            <ArrowRight size={15} />
                        </Link>
                    </div>
                </div>

                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 sm:p-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-4">
                        <div className="flex items-center gap-2.5">
                            <Bot size={20} className="text-amber-500 shrink-0" />
                            <div>
                                <h3 className="text-base font-bold text-gray-800 dark:text-white">
                                    Trade Manager EA &amp; MT5 Setup (PC &amp; VPS)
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
                                <span>Free to download for all users, with up to 3 Demo accounts auto-approved for EA testing.</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-1" />
                                <span>Works with any MT5 broker (Demo, Live, Standard, Cent, or Prop Firms).</span>
                            </li>
                        </ul>

                        <Mt5WebRequestSetupVisual />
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
            <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Crown size={18} className="text-amber-500 shrink-0" />
                        <div>
                            <h3 className="text-base font-bold text-gray-800 dark:text-white">
                                Free vs 7-Day PRO Trial vs Partner IB PRO
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                Free and 7-Day Trial both support up to 3 connected MT5 accounts and free Trade Manager EA download, while Partner IB PRO unlocks Unlimited Live accounts, Live EA .ex5 licenses, VIP Telegram, and USDT rewards for $0/mo.
                            </p>
                        </div>
                    </div>
                    <span className="inline-flex items-center self-start sm:self-auto rounded-sm bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        $0/mo Partner IB PRO
                    </span>
                </div>

                <PartnerProUnlockPathVisual />

                <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
                    <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-gray-50 dark:bg-white/5 text-xs uppercase text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                            <tr>
                                <th className="px-4 py-3 font-bold">Feature</th>
                                <th className="px-4 py-3 font-bold text-center whitespace-nowrap">Free Plan</th>
                                <th className="px-4 py-3 font-bold text-center whitespace-nowrap text-amber-600 dark:text-amber-400 tabular-nums">
                                    7-Day Trial
                                </th>
                                <th className="px-4 py-3 font-bold text-center whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                                    Partner IB PRO
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                            {PLAN_COMPARISON_ROWS.map((row) => (
                                <tr key={row.feature} className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                                    <td className="px-4 py-3 font-medium text-gray-700 dark:text-gray-200">
                                        {row.feature}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <PlanCell value={row.freePlan} />
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <PlanCell value={row.trialPlan} />
                                    </td>
                                    <td className="px-4 py-3 text-center bg-emerald-500/[0.03]">
                                        <PlanCell value={row.partnerIbPro} highlight />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5 flex items-start gap-2.5">
                    <Info size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed tabular-nums">
                        <strong className="font-bold text-gray-800 dark:text-white">Partner IB PRO Maintenance:</strong>{" "}
                        Supported Partner Brokers: Exness, Vantage, VT Markets, and Ultima Markets. Keep a $200+ balance
                        &amp; trade 2.0 verified lots every 30 days on your Partner IB Real account (includes a 30-day
                        starter grace period).
                    </p>
                </div>
            </section>
        </div>
    );
}
