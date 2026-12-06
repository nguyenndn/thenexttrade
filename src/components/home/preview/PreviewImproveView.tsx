import Link from "next/link";
import { AlertTriangle, Award, Bot, Check, ShieldCheck, Sparkles, Target } from "lucide-react";

const SPRINT_SLOTS = Array.from({ length: 10 }, (_, idx) => idx + 1);
const COMPLIANCE_METRICS = [
    { label: "Risk Cap ≤ 1.0%", value: "7/7" },
    { label: "Hard SL Set", value: "7/7" },
    { label: "Revenge Breaches", value: "0" },
] as const;

export function PreviewImproveView() {
    return (
        <div className="h-full flex-1 flex flex-col justify-between gap-2 animate-in fade-in duration-300">
            {/* Top: AI Weekly Coach Diagnosis & Prescribed Fix */}
            <div className="p-2.5 rounded-xl bg-gold/[0.06] dark:bg-gold/[0.04] border border-gold/30 shadow-sm space-y-2 shrink-0">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                        <Bot size={12} className="text-gold shrink-0" />
                        <span className="text-[10px] text-amber-700 dark:text-gold font-black uppercase tracking-wider">
                            AI Weekly Coach
                        </span>
                        <span className="text-[10px] tabular-nums font-bold text-gray-500 dark:text-gray-400">· Week 42</span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gold/15 border border-gold/25 text-[9px] text-amber-700 dark:text-gold font-bold uppercase tracking-wider">
                        <Sparkles size={9} /> Action Ready
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2 rounded-lg bg-rose-50/70 dark:bg-rose-500/[0.06] border border-rose-200/70 dark:border-rose-500/20">
                        <div className="flex items-center gap-1 mb-0.5">
                            <AlertTriangle size={11} className="text-rose-500 shrink-0" />
                            <span className="text-[9px] text-rose-600 dark:text-rose-400 font-black uppercase tracking-wider">
                                Dominant Leak
                            </span>
                        </div>
                        <p className="text-xs font-extrabold text-gray-900 dark:text-white leading-snug">
                            Revenge sizing after loss
                        </p>
                        <p className="mt-0.5 text-[10px] tabular-nums font-medium text-gray-600 dark:text-gray-400">
                            2.4× lot spike · 3× this week
                        </p>
                    </div>

                    <div className="p-2 rounded-lg bg-white/95 dark:bg-[#151925] border border-gold/25">
                        <div className="flex items-center gap-1 mb-0.5">
                            <ShieldCheck size={11} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="text-[9px] text-gray-500 dark:text-gray-400 font-black uppercase tracking-wider">
                                High Priority Rule Fix
                            </span>
                        </div>
                        <p className="text-xs font-extrabold text-gray-900 dark:text-white leading-snug">
                            &quot;Reduce position size by 50% after 2 consecutive losses.&quot;
                        </p>
                    </div>
                </div>
            </div>

            {/* Middle: 10-Trade Discipline Sprint Tracker */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#151925] border border-gray-200 dark:border-white/10 shadow-sm flex-1 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <Target size={12} className="text-gold shrink-0" />
                        <span className="text-[10px] font-black uppercase tracking-wider text-gray-800 dark:text-gray-200 truncate">
                            10-Trade Discipline Sprint
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <span className="text-[10px] font-black text-gray-900 dark:text-white">7 / 10 Passed</span>
                        <span className="px-1.5 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[9px] font-black uppercase">
                            100% On-Rule
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-10 gap-1">
                    {SPRINT_SLOTS.map((slot) => {
                        const isPassed = slot <= 7;
                        const isNext = slot === 8;
                        const slotStyle = isPassed
                            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                            : isNext
                              ? "bg-gold/15 border-gold/40 ring-1 ring-gold/40 text-amber-700 dark:text-gold font-black"
                              : "bg-gray-100 dark:bg-white/[0.04] border-gray-200 dark:border-white/10 text-gray-400 font-bold";
                        return (
                            <div
                                key={slot}
                                className={`h-7 rounded-lg border text-[10px] tabular-nums flex items-center justify-center ${slotStyle}`}
                            >
                                {isPassed ? <Check size={12} strokeWidth={2.5} /> : slot}
                            </div>
                        );
                    })}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                    {COMPLIANCE_METRICS.map((metric) => (
                        <div
                            key={metric.label}
                            className="px-2 py-1.5 rounded-lg bg-gray-50/90 dark:bg-white/[0.03] border border-gray-200/80 dark:border-white/10 flex items-center justify-between gap-1 min-w-0"
                        >
                            <span className="text-[9px] font-semibold text-gray-500 dark:text-gray-400 truncate">{metric.label}</span>
                            <span className="text-[10px] tabular-nums font-black text-emerald-600 dark:text-emerald-400 shrink-0">{metric.value}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Bottom: Trading Persona & Discipline Score */}
            <div className="grid grid-cols-2 gap-2 shrink-0">
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#151925] border border-gray-200 dark:border-white/10 shadow-sm flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-gold/10 text-gold flex items-center justify-center shrink-0">
                            <Award size={14} />
                        </div>
                        <div className="min-w-0">
                            <span className="text-[8.5px] text-gray-400 font-bold uppercase block">Trading Style</span>
                            <span className="text-xs font-black text-gray-900 dark:text-white truncate block">Disciplined Sniper</span>
                        </div>
                    </div>
                    <Link href="/trading-style" className="text-[9.5px] text-amber-600 dark:text-gold font-bold hover:underline whitespace-nowrap shrink-0">
                        Audit Style →
                    </Link>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-[#151925] border border-gray-200 dark:border-white/10 shadow-sm flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <span className="text-[8.5px] text-gray-400 font-bold uppercase block">Discipline Score</span>
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-xs tabular-nums font-black text-emerald-600 dark:text-emerald-400">94 / 100</span>
                            <span className="text-[9px] tabular-nums font-semibold text-gray-400 truncate">+12 vs last sprint</span>
                        </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded-lg tabular-nums text-[9px] font-black uppercase bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 shrink-0">
                        Top 5%
                    </span>
                </div>
            </div>
        </div>
    );
}
