"use client";

import { useState } from "react";
import { AlertTriangle, BookOpen, CheckCircle2, ChevronDown, Layers } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { PlaybookDeepGuide } from "@/lib/strategies/playbook-guides-types";
import { PlaybookMt5TipsCard } from "./PlaybookMt5TipsCard";

export function PlaybookBlueprintTabContent({
    guide,
    primaryDirection,
}: {
    guide: PlaybookDeepGuide;
    primaryDirection: "LONG" | "SHORT";
}) {
    const [isTermsOpen, setIsTermsOpen] = useState(false);

    return (
        <div className="space-y-3.5">
            <section className="rounded-xl border border-dashboard bg-white dark:bg-[#151925]/60 overflow-hidden">
                <div className="px-4 py-3 border-b border-dashboard flex flex-wrap items-center justify-between gap-2 bg-gray-50/80 dark:bg-[#151925]">
                    <div className="flex items-center gap-2 min-w-0">
                        <Layers size={16} className="text-amber-600 dark:text-gold shrink-0" />
                        <h2 className="text-sm sm:text-base font-black text-gray-900 dark:text-white">Step-by-Step Guide</h2>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-lg bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 text-[10px] font-bold uppercase tracking-wider">
                            {`Primary ${primaryDirection}`}
                        </span>
                        <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-gold text-[11px] font-bold tabular-nums">
                            {`${guide.executionSteps.length} Steps`}
                        </span>
                    </div>
                </div>

                <div className="hidden md:grid md:grid-cols-12 md:divide-x divide-gray-200/70 dark:divide-white/5 border-b border-dashboard bg-gray-50/40 dark:bg-white/[0.02] text-[10px] font-black uppercase tracking-wider text-gray-400">
                    <div className="md:col-span-4 px-4 py-2">What to Do</div>
                    <div className="md:col-span-5 px-4 py-2">How to Identify</div>
                    <div className="md:col-span-3 px-4 py-2">Valid Setup Check</div>
                </div>

                <div className="divide-y divide-gray-200/70 dark:divide-white/5">
                    {guide.executionSteps.map((step) => (
                        <article key={step.stepNumber} className="grid grid-cols-1 md:grid-cols-12 md:divide-x divide-gray-200/70 dark:divide-white/5 hover:bg-gray-50/50 dark:hover:bg-white/[0.015] transition-colors text-xs">
                            <div className="md:col-span-4 p-3.5 sm:p-4 space-y-1.5">
                                <div className="flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-700 dark:text-gold text-[11px] font-black tabular-nums inline-flex items-center justify-center shrink-0">
                                        {`0${step.stepNumber}`}
                                    </span>
                                    <h3 className="text-xs sm:text-sm font-black text-gray-900 dark:text-white leading-snug">{step.title}</h3>
                                </div>
                                <p className="pl-8 text-xs text-gray-600 dark:text-gray-400 leading-relaxed">{step.definition}</p>
                            </div>

                            <div className="md:col-span-5 p-3.5 sm:p-4">
                                <p className="md:hidden text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">How to Identify</p>
                                <ol className="space-y-1 text-gray-700 dark:text-gray-200 leading-snug">
                                    {step.howToIdentify.map((bullet, idx) => (
                                        <li key={idx} className="flex items-start gap-1.5 tabular-nums">
                                            <span className="font-black text-amber-600 dark:text-gold shrink-0">{`${idx + 1}.`}</span>
                                            <span>{bullet}</span>
                                        </li>
                                    ))}
                                </ol>
                            </div>

                            <div className="md:col-span-3 p-3.5 sm:p-4 space-y-1.5">
                                <p className="md:hidden text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">Valid Setup Check</p>
                                <div className="flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold leading-snug">
                                    <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
                                    <span>{step.validityCondition}</span>
                                </div>
                                {step.warningNote && (
                                    <div className="flex items-start gap-1.5 text-[11px] text-red-600 dark:text-red-400 leading-snug pt-1 border-t border-gray-200/60 dark:border-white/5">
                                        <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                                        <span>{step.warningNote}</span>
                                    </div>
                                )}
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <PlaybookMt5TipsCard guide={guide} />

            {guide.glossary.length > 0 && (
                <div className="rounded-xl border border-dashboard bg-gray-50/60 dark:bg-[#151925]/60 p-3 sm:px-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <BookOpen size={15} className="text-amber-600 dark:text-gold shrink-0" />
                            <span className="text-xs sm:text-sm font-bold text-gray-800 dark:text-gray-100">
                                Key Trading Terms
                            </span>
                            <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-gold text-[10px] font-bold tabular-nums">
                                {guide.glossary.length}
                            </span>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-expanded={isTermsOpen}
                            onClick={() => setIsTermsOpen((prev) => !prev)}
                            className="rounded-lg h-7 px-2.5 text-xs font-bold gap-1 shrink-0 whitespace-nowrap"
                        >
                            <span>{isTermsOpen ? "Hide Terms" : "Show Terms"}</span>
                            <ChevronDown
                                size={14}
                                className={cn("transition-transform", isTermsOpen && "rotate-180")}
                            />
                        </Button>
                    </div>
                    {isTermsOpen && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 mt-3 border-t border-dashboard">
                            {guide.glossary.map((item) => (
                                <div
                                    key={item.term}
                                    className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-[#11141E] p-3 space-y-1"
                                >
                                    <p className="text-xs font-black text-amber-600 dark:text-gold">
                                        {item.term}
                                    </p>
                                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {item.meaning}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
