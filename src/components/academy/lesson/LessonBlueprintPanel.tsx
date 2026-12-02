"use client";

import DOMPurify from "isomorphic-dompurify";
import { ShieldAlert } from "lucide-react";
import type { KnowledgeTreeLessonSpec } from "@/lib/academy/knowledge-tree-curriculum";
import { PlaybookSchematicSvg } from "@/components/strategies/PlaybookSchematicSvg";

interface LessonBlueprintPanelProps {
    meta: KnowledgeTreeLessonSpec;
    contentHtml: string;
}

export function LessonBlueprintPanel({
    meta,
    contentHtml,
}: LessonBlueprintPanelProps) {
    return (
        <div className="space-y-6">
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-gold block">
                    Execution Objective
                </span>
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 leading-relaxed">
                    {meta.objective}
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-5">
                    <PlaybookSchematicSvg type={meta.schematicType} />
                </div>
                <div className="md:col-span-7 space-y-2.5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200">
                        4-Step Execution Checklist
                    </h3>
                    {meta.steps.map((step) => (
                        <div
                            key={step}
                            className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-200 leading-relaxed"
                        >
                            {step}
                        </div>
                    ))}
                </div>
            </div>

            <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-4 flex items-start gap-3">
                <ShieldAlert size={18} className="text-rose-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                        Binary Invalidation Rule
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-200 leading-relaxed">
                        {meta.invalidationRule}
                    </p>
                </div>
            </div>

            <article
                className="prose prose-base dark:prose-invert max-w-none prose-headings:font-bold prose-h2:text-lg prose-h2:mt-6 prose-h2:mb-3 prose-p:leading-relaxed prose-p:text-gray-600 dark:prose-p:text-gray-300 prose-li:text-gray-600 dark:prose-li:text-gray-300 [&_table]:block [&_table]:overflow-x-auto sm:[&_table]:table [&_table]:w-full [&_table]:border-collapse [&_th]:bg-gray-50 dark:[&_th]:bg-white/5 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:border [&_th]:border-gray-200 dark:[&_th]:border-white/10 [&_td]:px-3 [&_td]:py-2 [&_td]:border [&_td]:border-gray-200 dark:[&_td]:border-white/10"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(contentHtml) }}
            />
        </div>
    );
}
