"use client";

import { useState } from "react";
import { AlertTriangle, BookOpen, CheckCircle2, ChevronDown, Layers } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { PlaybookDeepGuide } from "@/lib/strategies/playbook-guides-types";

type ExecutionStep = PlaybookDeepGuide["executionSteps"][number];

function renderStepCard(step: ExecutionStep) {
    return (
        <article
            key={step.stepNumber}
            className="min-w-0 rounded-lg border border-dashboard bg-white dark:bg-[#11141E] p-3 flex flex-col justify-between gap-2.5 transition-colors hover:border-gray-300 dark:hover:border-white/15"
        >
            <div className="space-y-2">
                <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-gold text-[10px] font-black tabular-nums inline-flex items-center justify-center shrink-0 mt-0.5">
                        {`0${step.stepNumber}`}
                    </span>
                    <h3 className="text-xs sm:text-[13px] font-black text-gray-900 dark:text-white leading-snug">
                        {step.title}
                    </h3>
                </div>

                <ol className="space-y-1 text-xs text-gray-700 dark:text-gray-200 leading-snug">
                    {step.howToIdentify.map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 tabular-nums">
                            <span className="font-black text-amber-600 dark:text-gold shrink-0">
                                {`${idx + 1}.`}
                            </span>
                            <span>{bullet}</span>
                        </li>
                    ))}
                </ol>
            </div>

            <div className="pt-2 border-t border-gray-100 dark:border-white/5 space-y-1">
                <div className="flex items-start gap-1.5 text-[11px] font-semibold text-[#089981] dark:text-emerald-400 leading-snug">
                    <CheckCircle2 size={13} className="shrink-0 mt-0.5" />
                    <span>{step.validityCondition}</span>
                </div>
                {step.warningNote && (
                    <div className="flex items-start gap-1.5 text-[11px] font-medium text-[#F23645] dark:text-red-400 leading-snug">
                        <AlertTriangle size={12} className="shrink-0 mt-0.5" />
                        <span>{step.warningNote}</span>
                    </div>
                )}
            </div>
        </article>
    );
}

export function PlaybookBlueprintTabContent({
    guide,
    primaryDirection,
}: {
    guide: PlaybookDeepGuide;
    primaryDirection: "LONG" | "SHORT";
}) {
    const [isTermsOpen, setIsTermsOpen] = useState(false);
    const topSteps = guide.executionSteps.slice(0, 3);
    const bottomSteps = guide.executionSteps.slice(3);
    const glossaryGridClass =
        guide.glossary.length <= 2
            ? "grid-cols-1 sm:grid-cols-2"
            : guide.glossary.length === 4
              ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

    return (
        <div className="space-y-3">
            <section className="rounded-xl border border-dashboard bg-gray-50/70 dark:bg-[#151925] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-dashboard flex flex-wrap items-center justify-between gap-2 bg-white/80 dark:bg-[#151925]">
                    <div className="flex items-center gap-2 min-w-0">
                        <Layers size={15} className="text-amber-600 dark:text-gold shrink-0" />
                        <h2 className="text-sm font-black text-gray-900 dark:text-white">
                            Step-by-Step Guide
                        </h2>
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

                <div className="p-3 space-y-2.5">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {topSteps.map(renderStepCard)}
                    </div>
                    {bottomSteps.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {bottomSteps.map(renderStepCard)}
                        </div>
                    )}
                </div>
            </section>

            {guide.glossary.length > 0 && (
                <div className="rounded-xl border border-dashboard bg-gray-50/70 dark:bg-[#151925] p-3 sm:px-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <BookOpen size={15} className="text-amber-600 dark:text-gold shrink-0" />
                            <span className="text-xs sm:text-sm font-bold text-gray-800 dark:text-gray-100">
                                Key Trading Terms
                            </span>
                            <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-gold text-[10px] font-bold tabular-nums">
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
                        <div
                            className={cn(
                                "grid gap-2.5 pt-3 mt-3 border-t border-dashboard",
                                glossaryGridClass
                            )}
                        >
                            {guide.glossary.map((item) => (
                                <div
                                    key={item.term}
                                    className="rounded-lg border border-dashboard bg-white dark:bg-[#11141E] p-3 space-y-1"
                                >
                                    <p className="text-xs font-black text-amber-600 dark:text-gold">
                                        {item.term}
                                    </p>
                                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-snug">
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
