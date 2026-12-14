"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/Button";
import {
    ArrowRight,
    BarChart3,
    CheckCircle2,
    ClipboardCheck,
    CircleHelp,
    Cloud,
    Crown,
    LineChart,
    NotebookPen,
    ShieldCheck,
    Target,
} from "lucide-react";

const launchSteps = [
    {
        label: "Start free",
        title: "Create Free Account",
        description:
            "Sign up in seconds and test charts with Sample Data or connect your own MT5 account.",
        icon: ShieldCheck,
    },
    {
        label: "Connect MT5",
        title: "Connect MT5 in 60s",
        description:
            "Use 1-Click Cloud Sync with your read-only Investor Password, or Trade Manager EA on PC/VPS.",
        icon: Cloud,
    },
    {
        label: "Review stats",
        title: "See Real Numbers",
        description:
            "Track net P&L, win rate, profit factor, market sessions, and strategy results automatically.",
        icon: BarChart3,
    },
    {
        label: "Build habits",
        title: "Build Consistent Habits",
        description:
            "Use rule checklists, mistake tags, and weekly reviews to stop revenge trading and overtrading.",
        icon: NotebookPen,
    },
];

const valueCards = [
    {
        title: "Automatic Trade Sync",
        description:
            "No more manual Excel logs. Closed MT5 trades sync automatically with entry, exit, lot size, and net P&L.",
        icon: LineChart,
    },
    {
        title: "Spot Bad Habits Early",
        description:
            "Tag mistakes like revenge trading, overtrading, or moving your stop-loss to see what costs you money.",
        icon: CircleHelp,
    },
    {
        title: "Clear Session & Setup Stats",
        description:
            "See which pairs, trading sessions, and setups make you profit and which ones hold your account back.",
        icon: Target,
    },
];

export function PublicGetStarted() {
    return (
        <div className="relative overflow-hidden bg-white text-gray-900 dark:bg-transparent dark:text-white">
            {/* Ambient Background Atmosphere & Technical Grid */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_15%,rgba(245,158,11,0.08),transparent_75%)] dark:bg-[radial-gradient(ellipse_70%_60%_at_50%_15%,rgba(245,158,11,0.12),transparent_75%)] pointer-events-none" />
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:50px_50px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_40%,#000_70%,transparent_100%)] pointer-events-none" />

            <section className="relative z-10 px-4 pb-16 pt-28 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-[1180px]">
                    <div className="mx-auto max-w-4xl text-center">
                        <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-gold/20 bg-gold/10 px-3.5 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-amber-700 dark:text-gold shadow-xs">
                            <Crown size={14} />
                            <span>Start here</span>
                        </div>

                        <h1 className="text-4xl font-black font-heading tracking-tight sm:text-5xl md:text-6xl">
                            Your Trading Journal,{" "}
                            <span className="text-gold">Fully Automated.</span>
                        </h1>

                        <p className="mx-auto mt-5 max-w-2xl text-base tabular-nums font-medium leading-8 text-gray-600 dark:text-gray-300 sm:text-lg">
                            Connect any MT5 broker in 60 seconds. Stop wasting
                            time on manual spreadsheets and track your real
                            numbers automatically.
                        </p>

                        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                            <Link
                                href="/auth/signup?source=get_started"
                                className={cn(
                                    buttonVariants({
                                        variant: "gold",
                                        size: "smd",
                                    }),
                                    "w-full sm:w-auto rounded-lg bg-gold hover:bg-amber-600 !text-white font-bold border-none"
                                )}
                            >
                                <span>Create Free Account</span>
                                <ArrowRight size={16} className="ml-1" />
                            </Link>
                            <Link
                                href="/auth/login"
                                className={cn(
                                    buttonVariants({
                                        variant: "outline",
                                        size: "smd",
                                    }),
                                    "w-full sm:w-auto rounded-lg border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] hover:border-gold"
                                )}
                            >
                                I already have an account
                            </Link>
                        </div>
                    </div>

                    <div className="mt-12 grid gap-4 lg:grid-cols-4">
                        {launchSteps.map((step, index) => {
                            const Icon = step.icon;
                            return (
                                <div
                                    key={step.title}
                                    className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 shadow-sm transition-all duration-200 hover:border-amber-500/35 dark:hover:border-gold/30 hover:shadow-md"
                                >
                                    <div className="mb-5 flex items-center justify-between">
                                        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-gold/10 text-amber-600 dark:text-gold border border-gold/20">
                                            <Icon size={20} />
                                        </div>
                                        <span className="text-xs tabular-nums font-black text-amber-600 dark:text-gold">
                                            0{index + 1}
                                        </span>
                                    </div>
                                    <div className="text-[10px] font-black uppercase tracking-[0.16em] text-amber-600 dark:text-gold">
                                        {step.label}
                                    </div>
                                    <h2 className="mt-2 text-lg font-black text-gray-900 dark:text-white">
                                        {step.title}
                                    </h2>
                                    <p className="mt-3 text-sm leading-6 text-gray-600 dark:text-gray-300">
                                        {step.description}
                                    </p>
                                </div>
                            );
                        })}
                    </div>

                    <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-6 shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gold text-white shrink-0">
                                    <ClipboardCheck size={22} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-black text-gray-900 dark:text-white">
                                        What happens after signup?
                                    </h2>
                                    <p className="text-sm text-gray-500 dark:text-gray-300">
                                        Explore with Sample Data first, or
                                        connect your MT5 account right away.
                                    </p>
                                </div>
                            </div>

                            <div className="mt-6 grid gap-3 sm:grid-cols-3">
                                {valueCards.map((card) => {
                                    const Icon = card.icon;
                                    return (
                                        <div
                                            key={card.title}
                                            className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] p-4"
                                        >
                                            <Icon
                                                className="text-amber-600 dark:text-gold"
                                                size={20}
                                            />
                                            <h3 className="mt-4 text-sm tabular-nums font-black text-gray-900 dark:text-white">
                                                {card.title}
                                            </h3>
                                            <p className="mt-2 text-xs leading-5 text-gray-600 dark:text-gray-300">
                                                {card.description}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="rounded-xl border border-gold/30 bg-white dark:bg-[#1E2028] p-6 text-gray-900 dark:text-white shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-xs font-black uppercase tracking-[0.18em] text-amber-600 dark:text-gold">
                                    Recommended path
                                </div>
                                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                    <ShieldCheck size={12} className="shrink-0" />
                                    Read-Only Password · No VPS Needed
                                </span>
                            </div>
                            <h2 className="mt-3 text-3xl font-black text-gray-900 dark:text-white">
                                1-Click Cloud Sync
                            </h2>
                            <p className="mt-3 text-sm tabular-nums leading-7 text-gray-600 dark:text-gray-300">
                                Connect any MT5 broker using your read-only
                                Investor Password. Your trade history syncs
                                automatically 24/7 in the cloud without keeping
                                a PC or VPS running.
                            </p>
                            <div className="mt-6 space-y-3">
                                {[
                                    "Create free account",
                                    "Add MT5 account & click Verify",
                                    "Run Sync (Last 30 Days or All Time)",
                                    "Track trades automatically 24/7",
                                ].map((item) => (
                                    <div
                                        key={item}
                                        className="flex items-center gap-3 text-sm tabular-nums font-bold text-gray-800 dark:text-white"
                                    >
                                        <CheckCircle2
                                            size={17}
                                            className="text-amber-500 dark:text-gold shrink-0"
                                        />
                                        <span>{item}</span>
                                    </div>
                                ))}
                            </div>
                            <p className="mt-4 text-xs leading-5 text-gray-500 dark:text-gray-400">
                                Prefer local sync? Desktop and VPS traders can
                                also connect via Trade Manager EA with a Sync
                                API Key.
                            </p>
                            <Link
                                href="/auth/signup?source=get_started"
                                className={cn(
                                    buttonVariants({
                                        variant: "gold",
                                        size: "smd",
                                    }),
                                    "mt-6 w-full rounded-lg bg-gold hover:bg-amber-600 !text-white border-none font-bold"
                                )}
                            >
                                <span>Connect Your MT5 Account</span>
                                <ArrowRight size={14} className="ml-1" />
                            </Link>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
