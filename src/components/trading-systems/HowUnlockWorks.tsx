import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

interface UnlockStep {
    step: string;
    title: string;
    desc: string;
}

const UNLOCK_STEPS: UnlockStep[] = [
    {
        step: "Step 01",
        title: "Create a Free Account",
        desc: "Sign up free to download Trade Manager right away, connect up to 3 MT5 accounts, and get up to 3 Demo accounts approved automatically so you can test every EA risk-free.",
    },
    {
        step: "Step 02",
        title: "Open or Link a Partner Account",
        desc: "Trade on a Real MT5 account ($200+ balance) registered under our Partner link with Exness, Vantage, VT Markets, or Ultima Markets.",
    },
    {
        step: "Step 03",
        title: "Unlock Unlimited Live EAs",
        desc: "Exness Real accounts under our link are checked and approved automatically in seconds. Other Partner accounts are verified in one step to unlock all Live EAs, unlimited MT5 accounts, VIP Telegram, and USDT rebates.",
    },
];

const TRUST_NOTES = [
    "Your money stays in your own broker account",
    "We never hold funds or touch withdrawals",
    "Test on Demo first before trading live",
];

export function HowUnlockWorks() {
    return (
        <section id="how-unlock-works" className="mb-14 scroll-mt-24">
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#11141D] p-6 sm:p-8 shadow-sm">
                <div className="mb-6 max-w-2xl space-y-2">
                    <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                        How to Unlock Live Access
                    </h2>
                    <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                        Download Trade Manager free right away, test any EA on
                        Demo, or unlock Live EA accounts through our Partner
                        Brokers with zero monthly fees.
                    </p>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    {UNLOCK_STEPS.map((item) => (
                        <div
                            key={item.step}
                            className="flex flex-col rounded-xl border border-gray-200/80 dark:border-white/[0.08] bg-gray-50/70 dark:bg-[#151925] p-5"
                        >
                            <span className="text-[11px] font-semibold tabular-nums text-amber-600 dark:text-gold">
                                {item.step}
                            </span>
                            <p className="mt-1.5 text-[15px] font-bold text-gray-900 dark:text-white">
                                {item.title}
                            </p>
                            <p className="mt-1.5 text-[13px] leading-relaxed text-gray-600 dark:text-gray-400">
                                {item.desc}
                            </p>
                        </div>
                    ))}
                </div>

                <div className="mt-6 flex flex-col gap-4 border-t border-gray-200/80 dark:border-white/[0.08] pt-5 lg:flex-row lg:items-center lg:justify-between">
                    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
                        {TRUST_NOTES.map((note) => (
                            <li
                                key={note}
                                className="inline-flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-400"
                            >
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                <span>{note}</span>
                            </li>
                        ))}
                    </ul>

                    <Link
                        href="/brokers"
                        className={cn(
                            buttonVariants({ variant: "outline" }),
                            "h-9 px-4 rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap text-xs sm:text-[13px] font-bold"
                        )}
                    >
                        View Partner Brokers
                        <ArrowRight size={14} className="text-gold shrink-0" />
                    </Link>
                </div>
            </div>
        </section>
    );
}
