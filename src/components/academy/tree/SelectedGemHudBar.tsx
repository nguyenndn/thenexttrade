"use client";

import Link from "next/link";
import { CheckCircle, Clock, Flower2, Gem, Lock, PlayCircle, Swords } from "lucide-react";
import type { KnowledgeTreeNodeState, TreeLessonStatus } from "@/lib/academy/knowledge-tree";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

interface SelectedGemHudBarProps {
    node: KnowledgeTreeNodeState;
    lesson: TreeLessonStatus | undefined;
    lessonIndex: number;
    basePath: string;
    isGuest?: boolean;
}

export function SelectedGemHudBar({
    node,
    lesson,
    lessonIndex,
    basePath,
    isGuest = false,
}: SelectedGemHudBarProps) {
    const lessonBase = isGuest ? "/academy/lesson" : `${basePath}/lessons`;
    const canOpen = Boolean(lesson && (isGuest || lesson.isUnlocked || lesson.isCompleted));
    const statusTone = lesson?.isCompleted
        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
        : canOpen
          ? "bg-amber-500/15 text-amber-600 dark:text-gold border-amber-500/30"
          : "bg-gray-100 dark:bg-[#151925] text-gray-500 border-gray-200 dark:border-white/10";

    return (
        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-3.5 shadow-sm space-y-3">
            {lesson && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className={cn("w-10 h-10 rounded-lg border flex items-center justify-center shrink-0", statusTone)}>
                            {lesson.isCompleted ? <CheckCircle size={18} /> : canOpen ? <Gem size={18} /> : <Lock size={16} />}
                        </div>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 tabular-nums">
                                <span className="text-amber-600 dark:text-gold">{node.spec.shortLabel}</span>
                                <span>·</span>
                                <span>Gem {lessonIndex + 1}/{node.totalLessons}</span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                    <Clock size={11} /> {lesson.duration}m
                                </span>
                                {lesson.presetIds.length > 0 && (
                                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-gold">
                                        <Swords size={11} /> Strategy Unlock
                                    </span>
                                )}
                            </div>
                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate mt-0.5">
                                {lesson.title}
                            </p>
                        </div>
                    </div>

                    {canOpen ? (
                        <Link
                            href={`${lessonBase}/${lesson.slug}`}
                            className={buttonVariants({
                                variant: lesson.isCompleted ? "outline" : "primary",
                                size: "sm",
                                className: "rounded-lg shrink-0 gap-1.5 text-xs font-bold whitespace-nowrap",
                            })}
                        >
                            <PlayCircle size={14} />
                            <span>{isGuest ? "Read Lesson" : lesson.isCompleted ? "Review Lesson" : "Start Lesson"}</span>
                        </Link>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-[#151925] border border-gray-200 dark:border-white/10 text-[11px] font-bold text-gray-500 dark:text-gray-400 shrink-0">
                            <Lock size={12} /> Locked — Finish prior gem
                        </span>
                    )}
                </div>
            )}

            <div className="pt-2.5 border-t border-gray-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600 dark:text-gray-400">
                <span className="font-semibold">Tree Awakening:</span>
                <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Emerald Gem (Lesson Done)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Amber Bud (Strategy Claimed)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <Flower2 size={13} className="text-amber-500" /> Gold Bloom (5+ Journal Trades)
                    </span>
                </div>
            </div>
        </div>
    );
}
