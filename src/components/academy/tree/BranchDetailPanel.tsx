"use client";

import Link from "next/link";
import { CheckCircle, Clock, Flower2, Lock, PlayCircle, Sprout, Swords } from "lucide-react";
import type { KnowledgeTreeNodeState } from "@/lib/academy/knowledge-tree";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

interface BranchDetailPanelProps {
    node: KnowledgeTreeNodeState;
    basePath: string;
    isGuest?: boolean;
    selectedLessonSlug?: string | null;
    onSelectLesson?: (slug: string) => void;
}

export function BranchDetailPanel({
    node,
    basePath,
    isGuest = false,
    selectedLessonSlug,
    onSelectLesson,
}: BranchDetailPanelProps) {
    const lessonBase = isGuest ? "/academy/lesson" : `${basePath}/lessons`;

    return (
        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-4 sm:p-5 shadow-sm flex flex-col gap-4 h-full">
            <div className="space-y-1.5 border-b border-gray-200 dark:border-white/10 pb-3.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-gold border border-amber-500/20 shrink-0 whitespace-nowrap">
                        {node.spec.kind === "root" ? <Sprout size={13} className="shrink-0" /> : <Flower2 size={13} className="shrink-0" />}
                        <span className="whitespace-nowrap">{node.spec.shortLabel}</span>
                    </span>
                    <span className="text-xs font-bold tabular-nums text-gray-500 dark:text-gray-400 shrink-0 whitespace-nowrap">
                        {node.completedLessons}/{node.totalLessons} Leaves
                    </span>
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-snug">
                    {node.spec.title}
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                    {node.spec.subtitle}
                </p>
            </div>

            {!node.isUnlocked && !isGuest && (
                <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <Lock size={14} className="shrink-0" />
                    <span>Complete all 4 Roots &amp; Trunk lessons to unlock this branch.</span>
                </div>
            )}

            <div className="space-y-2 flex-1">
                {node.lessons.map((lesson, idx) => {
                    const href = `${lessonBase}/${lesson.slug}`;
                    const canOpen = isGuest || lesson.isUnlocked || lesson.isCompleted;
                    const isFocused = lesson.slug === selectedLessonSlug;
                    return (
                        <div
                            key={lesson.id}
                            onClick={() => onSelectLesson?.(lesson.slug)}
                            className={cn(
                                "rounded-lg border p-3 flex items-center justify-between gap-3 transition-colors cursor-pointer",
                                isFocused && "ring-1 ring-amber-500/60 border-amber-500/50",
                                canOpen
                                    ? "bg-gray-50/70 dark:bg-[#151925] border-gray-200 dark:border-white/10 hover:border-amber-500/40"
                                    : "bg-gray-50/40 dark:bg-[#151925]/50 border-gray-200/70 dark:border-white/5 opacity-60"
                            )}
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <span
                                    className={cn(
                                        "w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums shrink-0",
                                        lesson.isCompleted
                                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                            : canOpen
                                              ? "bg-amber-500/15 text-amber-600 dark:text-gold"
                                              : "bg-gray-200/70 dark:bg-white/5 text-gray-500"
                                    )}
                                >
                                    {lesson.isCompleted ? <CheckCircle size={15} /> : canOpen ? idx + 1 : <Lock size={13} />}
                                </span>
                                <div className="min-w-0">
                                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                                        {lesson.title}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 tabular-nums">
                                        <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                                            <Clock size={11} className="shrink-0" /> {lesson.duration}m
                                        </span>
                                        {lesson.presetIds.length > 0 && (
                                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-gold font-semibold shrink-0 whitespace-nowrap">
                                                <Swords size={11} className="shrink-0" /> Playbook Unlock
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {canOpen ? (
                                <Link
                                    href={href}
                                    onClick={(e) => e.stopPropagation()}
                                    className={buttonVariants({ variant: lesson.isCompleted ? "outline" : "primary", size: "sm", className: "rounded-lg shrink-0 gap-1.5 text-xs font-bold whitespace-nowrap" })}
                                >
                                    <PlayCircle size={13} />
                                    <span>{isGuest ? "Read" : lesson.isCompleted ? "Review" : "Start"}</span>
                                </Link>
                            ) : (
                                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider shrink-0">Locked</span>
                            )}
                        </div>
                    );
                })}
            </div>

            {node.linkedPresets.length > 0 && (
                <div className="pt-3 border-t border-gray-200 dark:border-white/10 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                        <span className="font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                            Gold Bloom Condition (5 Journal Trades)
                        </span>
                        <span className="font-bold tabular-nums text-amber-600 dark:text-gold shrink-0 whitespace-nowrap">
                            {node.bloomState === "blooming" ? "Blooming" : node.bloomState === "budding" ? "Amber Bud" : "Dormant"}
                        </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {node.linkedPresets.map((item) => (
                            <span
                                key={item.preset.id}
                                className={cn(
                                    "px-2.5 py-1 rounded-lg text-[11px] font-semibold border tabular-nums",
                                    item.isClaimed
                                        ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400"
                                        : "bg-gray-50 dark:bg-[#151925] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400"
                                )}
                            >
                                {item.preset.name} {item.isClaimed ? `(${item.tradeCount}/5)` : ""}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
