import Link from "next/link";
import {
    ArrowRight,
    CheckCircle2,
    KeyRound,
    Link2,
    Unlock,
    type LucideIcon,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

interface UnlockStep {
    step: string;
    icon: LucideIcon;
    title: string;
    desc: string;
}

const UNLOCK_STEPS: UnlockStep[] = [
    {
        step: "01",
        icon: KeyRound,
        title: "Create a free account",
        desc: "Sign up to unlock a 7-Day Trial for Pro Intelligence & AI tools, download Trade Manager EA free, connect up to 3 MT5 accounts (on both Free and 7-Day Trial), and get up to 3 Demo accounts auto-approved immediately for testing EAs on Demo.",
    },
    {
        step: "02",
        icon: Link2,
        title: "Connect a partner broker",
        desc: "Open or link an MT5 account with one of our 4 Partner Brokers (Exness, Vantage, VT Markets, or Ultima Markets) under our Partner IB.",
    },
    {
        step: "03",
        icon: Unlock,
        title: "Verify & unlock Pro",
        desc: "Exness Real accounts under our Partner IB are verified and auto-approved instantly via the Exness Partner API; Vantage, VT Markets, and Ultima Markets accounts are verified cleanly. Verified Partner IB Real removes the 3-account cap and keeps Unlimited Live accounts, Live EA .ex5 licenses, VIP Telegram, and Loyalty USDT rewards active with $200+ balance and 2.0 lots per 30 days after the 30-day starter grace.",
    },
];

const TRUST_NOTES = [
    "Your capital stays 100% in your own broker account",
    "We never hold funds or have withdrawal access",
    "Aligned incentives: we earn broker rebates only while you protect capital and survive long-term",
];

export function HowUnlockWorks() {
    return (
        <section id="how-unlock-works" className="mb-14 scroll-mt-24">
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white/70 dark:bg-[#111318]/50 p-6 sm:p-10 shadow-lg backdrop-blur-sm">
                <div className="mb-8 max-w-2xl space-y-3">
                    <span className="inline-flex items-center gap-2 rounded-full border border-gold/20 bg-gold/10 px-3.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-gold">
                        <Unlock size={12} />
                        Unlock Model
                    </span>
                    <h2 className="font-heading text-2xl sm:text-3xl font-black text-gray-900 dark:text-white leading-tight">
                        How Unlock Works
                    </h2>
                    <p className="text-xs sm:text-sm font-medium leading-relaxed text-gray-600 dark:text-gray-400">
                        Three steps from sign-up to a live license. There is no
                        subscription fee. Your capital stays at your own broker,
                        and the required balance for each system is listed on
                        its detail page.
                    </p>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    {UNLOCK_STEPS.map((item) => {
                        const Icon = item.icon;
                        return (
                            <div
                                key={item.step}
                                className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-white/[0.02] p-5 shadow-sm transition-all duration-300 hover:border-gold/30 hover:shadow-md"
                            >
                                <div className="mb-4 flex items-center justify-between">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold/20 bg-gold/10 text-gold">
                                        <Icon size={16} strokeWidth={2.5} />
                                    </div>
                                    <span className="text-2xl font-black text-gold/20">
                                        {item.step}
                                    </span>
                                </div>
                                <h3 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-white leading-tight">
                                    {item.title}
                                </h3>
                                <p className="mt-2 text-[11px] font-medium leading-relaxed text-gray-500 dark:text-gray-400">
                                    {item.desc}
                                </p>
                            </div>
                        );
                    })}
                </div>

                <div className="mt-8 flex flex-col gap-4 border-t border-dashed border-gray-200 dark:border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <ul className="space-y-2">
                        {TRUST_NOTES.map((note) => (
                            <li
                                key={note}
                                className="flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-gray-300"
                            >
                                <CheckCircle2
                                    size={14}
                                    className="shrink-0 text-emerald-500"
                                />
                                <span>{note}</span>
                            </li>
                        ))}
                    </ul>

                    <Link
                        href="/brokers"
                        className={cn(
                            buttonVariants({ variant: "outline" }),
                            "inline-flex items-center justify-center gap-2 whitespace-nowrap text-xs font-black uppercase tracking-wider"
                        )}
                    >
                        View Supported Brokers
                        <ArrowRight size={14} className="text-gold" />
                    </Link>
                </div>
            </div>
        </section>
    );
}
