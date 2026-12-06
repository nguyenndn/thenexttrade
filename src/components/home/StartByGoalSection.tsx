import Link from "next/link";
import { ArrowRight, Bot, Building, Calculator, Target } from "lucide-react";
import { HomeSectionHeading } from "@/components/home/HomeSectionHeading";

interface StartByGoalSectionProps {
    isLoggedIn?: boolean;
}

const PROTOCOL_CARDS = [
    {
        title: "Trading Style Audit",
        description: "Pinpoint your XAU/USD trading archetype, behavioral blind spots, and tailored risk guardrails in a 3-minute diagnostic.",
        ctaLabel: "Take 3-Min Audit",
        icon: <Target size={20} />,
        href: "/trading-style",
        color: "text-slate-700 dark:text-slate-300",
        chipBg: "bg-slate-100 dark:bg-[#151925]",
        animClass: "group-hover:scale-110 group-hover:-rotate-6",
        bgClass: "bg-white dark:bg-[#0D111C] border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20 hover:bg-gray-50 dark:hover:bg-white/[0.04]",
    },
    {
        title: "Risk & Lot Calculators",
        description: "Calculate exact lot sizes, pip values, risk-to-reward, and drawdown odds before placing an order — 100% free, no login required.",
        ctaLabel: "Open 17 Calculators",
        icon: <Calculator size={20} />,
        href: "/tools",
        color: "text-slate-700 dark:text-slate-300",
        chipBg: "bg-slate-100 dark:bg-[#151925]",
        animClass: "group-hover:scale-110 group-hover:rotate-6",
        bgClass: "bg-white dark:bg-[#0D111C] border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20 hover:bg-gray-50 dark:hover:bg-white/[0.04]",
    },
    {
        title: "MT5 Trading Systems",
        description: "Size lots in 1 click and auto-sync trades with GSN Trade Manager, or deploy GoldScalperNinja, Shadow Matrix & SNR System with hard risk caps.",
        ctaLabel: "Explore MT5 EAs",
        icon: <Bot size={20} />,
        href: "/trading-systems",
        color: "text-gold",
        chipBg: "bg-gold/10",
        animClass: "group-hover:scale-110 group-hover:translate-x-0.5",
        bgClass: "bg-gradient-to-br from-gold/[0.05] to-amber-500/[0.02] border-gold/30 hover:border-gold/60 hover:shadow-[0_8px_30px_rgba(245,158,11,0.12)] dark:from-gold/[0.05] dark:to-[#0D111C]",
    },
    {
        title: "Partner Pro Access",
        description: "Start free at $0. Trade live on a partner MT5 broker ($200+ in your own name, 2.0 lots/30d active policy) to unlock VIP EAs and AI Coach with zero software subscription.",
        ctaLabel: "See Partner Brokers",
        icon: <Building size={20} />,
        href: "/brokers",
        color: "text-slate-700 dark:text-slate-300",
        chipBg: "bg-slate-100 dark:bg-[#151925]",
        animClass: "group-hover:scale-110",
        bgClass: "bg-white dark:bg-[#0D111C] border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20 hover:bg-gray-50 dark:hover:bg-white/[0.04]",
    },
] as const;

export function StartByGoalSection(_props: StartByGoalSectionProps) {
    return (
        <div className="relative overflow-hidden bg-white dark:bg-transparent border-t border-gray-200 dark:border-white/10">
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:50px_50px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_70%,transparent_100%)]" />

            <section className="py-6 sm:py-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                <HomeSectionHeading
                    align="center"
                    title="More than a journal. Built for real MT5 execution."
                    highlight="real MT5 execution."
                    description="Run a 3-minute style audit, calculate exact risk before entry, deploy hard-stop MT5 EAs, or unlock Partner Pro at $0 software fee."
                    className="mb-8 sm:mb-10"
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
                    {PROTOCOL_CARDS.map((card) => (
                        <Link
                            key={card.href}
                            href={card.href}
                            className={`group relative flex flex-col justify-between rounded-xl border p-5 text-center sm:text-left transition-all duration-300 h-full ${card.bgClass}`}
                        >
                            <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-transparent via-transparent to-gray-50/50 dark:to-white/[0.01] pointer-events-none" />

                            <div className="relative z-10 w-full flex flex-col items-center sm:items-start">
                                <div className="mb-3 flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-2.5 sm:gap-3 w-full">
                                    <div className={`shrink-0 rounded-lg p-2.5 ${card.chipBg}`}>
                                        <span className={`${card.color} block transition-transform duration-300 ${card.animClass}`}>
                                            {card.icon}
                                        </span>
                                    </div>
                                    <h3 className="text-sm sm:text-base font-black text-gray-800 dark:text-white leading-tight text-center sm:text-left">
                                        {card.title}
                                    </h3>
                                </div>
                                <p className="text-xs font-medium leading-relaxed text-gray-500 dark:text-gray-400 text-center sm:text-left">
                                    {card.description}
                                </p>
                            </div>

                            <div className="relative z-10 mt-4 pt-3 border-t border-gray-100 dark:border-white/10 w-full flex items-center justify-center sm:justify-between gap-2 text-xs font-extrabold text-amber-600 dark:text-gold">
                                <span>{card.ctaLabel}</span>
                                <ArrowRight
                                    size={14}
                                    className="shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                                />
                            </div>
                        </Link>
                    ))}
                </div>
            </section>
        </div>
    );
}
