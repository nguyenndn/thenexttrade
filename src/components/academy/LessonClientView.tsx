"use client";

import { useCallback, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DOMPurify from "isomorphic-dompurify";
import { SPRING_SOFT, backdropVariants, panelVariants } from "@/lib/animations";
import type { KnowledgeTreeLessonSpec } from "@/lib/academy/knowledge-tree-curriculum";
import type { PresetMasteryStatus } from "@/lib/academy/knowledge-tree";
import { LessonInteractiveTabs } from "@/components/academy/lesson/LessonInteractiveTabs";
import { LessonQuickQuizCard } from "@/components/academy/lesson/LessonQuickQuizCard";
import { LessonStrategyUnlockCard } from "@/components/academy/lesson/LessonStrategyUnlockCard";
import {
    ChevronLeft,
    ChevronRight,
    CheckCircle,
    GraduationCap,
    BookOpen,
    Clock,
    Menu,
    X,
    Lock,
    Trophy,
} from "lucide-react";
import { celebrateXP } from "@/lib/celebrate";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

interface LessonSummaryItem {
    id: string;
    title: string;
    slug: string;
    duration?: number | null;
}

interface LessonQuizSummary {
    id: string;
    title?: string;
}

interface LessonDetail {
    id: string;
    title: string;
    slug: string;
    content: string;
    videoUrl?: string | null;
    module: {
        title: string;
        description?: string | null;
        level?: {
            title: string;
        } | null;
    };
}

interface Props {
    lesson: LessonDetail;
    courseLessons: LessonSummaryItem[];
    nextLesson: LessonSummaryItem | null | undefined;
    prevLesson: LessonSummaryItem | null | undefined;
    quiz: LessonQuizSummary | null | undefined;
    isLastLesson: boolean;
    isLastLessonInModule?: boolean;
    isDashboard?: boolean;
    completedLessonIds?: string[];
    treeLessonMeta?: KnowledgeTreeLessonSpec;
    presetStatuses?: PresetMasteryStatus[];
}

export default function LessonClientView({
    lesson,
    courseLessons,
    nextLesson,
    prevLesson,
    quiz,
    isLastLesson,
    isLastLessonInModule,
    isDashboard,
    completedLessonIds = [],
    treeLessonMeta,
    presetStatuses = [],
}: Props) {
    const router = useRouter();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [completing, setCompleting] = useState(false);
    const [isCompleted, setIsCompleted] = useState(
        completedLessonIds.includes(lesson.id)
    );
    const [quizPassed, setQuizPassed] = useState(
        completedLessonIds.includes(lesson.id) ||
            !treeLessonMeta?.quickQuiz?.length
    );
    const [lockedDialogLesson, setLockedDialogLesson] = useState<string | null>(
        null
    );
    const handleQuizPassChange = useCallback((passed: boolean) => {
        setQuizPassed(passed);
    }, []);

    const lessonPath = (slug: string) =>
        isDashboard
            ? `/dashboard/academy/lessons/${slug}`
            : `/academy/lesson/${slug}`;
    const academyPath = isDashboard ? "/dashboard/academy" : "/academy";

    const effectiveCompletedIds = useMemo(() => {
        if (isCompleted && !completedLessonIds.includes(lesson.id)) {
            return [...completedLessonIds, lesson.id];
        }
        return completedLessonIds;
    }, [completedLessonIds, isCompleted, lesson.id]);

    const currentIndex = courseLessons.findIndex(
        (l) => l.id === lesson.id
    );
    const completedInModule = courseLessons.filter((l) =>
        effectiveCompletedIds.includes(l.id)
    ).length;
    const isFinalModuleLesson = isLastLessonInModule ?? isLastLesson;

    // Precompute which lesson indexes are unlocked (O(n) instead of O(n²))
    const unlockedIndexes = useMemo(() => {
        const set = new Set<number>([0]);
        for (let i = 1; i < courseLessons.length; i++) {
            const allPrevDone = courseLessons
                .slice(0, i)
                .every((l) => effectiveCompletedIds.includes(l.id));
            if (allPrevDone) set.add(i);
            else break; // Sequential: if one isn't done, none after are unlocked
        }
        return set;
    }, [courseLessons, effectiveCompletedIds]);

    const handleComplete = async () => {
        setCompleting(true);

        try {
            const res = await fetch(`/api/lessons/${lesson.id}/complete`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (res.ok) {
                const data = await res.json();
                setIsCompleted(true);

                // Celebration effect
                await celebrateXP({
                    xp: data.gamification?.xpEarned || 50,
                    message:
                        presetStatuses.length > 0
                            ? "Lesson Completed — Playbook Unlocked!"
                            : "Lesson Completed!",
                    badge: data.gamification?.newBadge?.name || null,
                    leveledUp: data.gamification?.leveledUp || false,
                });

                router.refresh();
                if (presetStatuses.length === 0) {
                    setTimeout(() => {
                        if (isFinalModuleLesson && quiz) {
                            router.push(
                                isDashboard
                                    ? `/dashboard/academy/quiz/${quiz.id}`
                                    : `/academy/quiz/${quiz.id}`
                            );
                        } else if (nextLesson) {
                            router.push(lessonPath(nextLesson.slug));
                        }
                    }, 1500);
                }
            } else {
                const errData = await res.json().catch(() => null);
                toast.error(errData?.error || "Failed to mark lesson complete.");
            }
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Failed to save progress."
            );
        } finally {
            setCompleting(false);
        }
    };

    const getVideoId = (url?: string | null) => {
        if (!url) return null;
        if (url.includes("youtube.com") || url.includes("youtu.be")) {
            const match = url.match(
                /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
            );
            return match && match[2].length === 11 ? match[2] : null;
        }
        return null;
    };

    const videoId = getVideoId(lesson.videoUrl);

    return (
        <div className="space-y-2 md:space-y-4">
            {/* Breadcrumb + Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm min-w-0 flex-wrap font-semibold">
                    <Link
                        href={academyPath}
                        className="flex items-center gap-1.5 text-primary hover:underline transition-colors shrink-0"
                    >
                        <GraduationCap size={16} />
                        Academy
                    </Link>
                    <ChevronRight
                        size={14}
                        className="hidden sm:inline text-gray-300 dark:text-gray-600 shrink-0"
                    />
                    <span className="hidden sm:inline text-gray-600 dark:text-gray-300">
                        {lesson.module.level?.title || "Level"}
                    </span>
                    <ChevronRight
                        size={14}
                        className="text-gray-300 dark:text-gray-600 shrink-0"
                    />
                    <span className="text-gray-700 dark:text-gray-200 font-bold min-w-0 truncate">
                        {lesson.module.title}
                    </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-3 text-xs sm:text-sm font-bold w-full sm:w-auto">
                    <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-white/5 px-3 py-1.5 rounded-full tabular-nums">
                        <BookOpen size={14} />
                        <span>
                            {currentIndex + 1}/{courseLessons.length}
                        </span>
                    </div>
                </div>
            </div>

            {/* Grid: Main Content (2 cols) + Sidebar (1 col) */}
            <div className="grid lg:grid-cols-3 gap-2 md:gap-4">
                {/* ── Main Content ── */}
                <div className="lg:col-span-2 space-y-2 md:space-y-4">
                    {/* Video Player */}
                    {videoId && (
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-900 border border-dashboard shadow-lg">
                            <iframe
                                src={`https://www.youtube.com/embed/${videoId}`}
                                title={lesson.title}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                loading="lazy"
                                className="absolute inset-0 w-full h-full"
                            />
                        </div>
                    )}

                    {/* Article Content Card */}
                    <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard shadow-sm overflow-hidden">
                        <div className="px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 pb-3 sm:pb-4">
                            <h1 className="text-2xl lg:text-3xl font-black text-gray-700 dark:text-white leading-tight tracking-tight">
                                {lesson.title}
                            </h1>
                        </div>
                        <div className="h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
                        {treeLessonMeta ? (
                            <LessonInteractiveTabs
                                meta={treeLessonMeta}
                                contentHtml={lesson.content}
                            />
                        ) : (
                            <article
                                className="p-3.5 sm:p-6 lg:p-8 prose prose-base dark:prose-invert max-w-none prose-headings:font-bold prose-headings:tracking-tight prose-h2:text-xl prose-h2:mt-10 prose-h2:mb-4 prose-h2:pb-2 prose-h2:border-b prose-h2:border-dashboard dark:prose-h2:border-white/5 prose-h3:text-lg prose-h3:mt-6 prose-h3:mb-3 prose-p:leading-relaxed prose-p:text-gray-600 dark:prose-p:text-gray-300 prose-a:text-primary prose-a:no-underline hover:prose-a:underline prose-a:font-semibold prose-img:rounded-lg prose-img:shadow-md prose-img:mx-auto prose-blockquote:border-l-primary prose-blockquote:bg-gray-50 dark:prose-blockquote:bg-white/5 prose-blockquote:rounded-r-lg prose-blockquote:py-1 prose-blockquote:px-2 prose-li:text-gray-600 dark:prose-li:text-gray-300 prose-strong:text-gray-700 dark:prose-strong:text-white prose-pre:bg-gray-800 prose-pre:text-gray-100 prose-pre:rounded-lg prose-pre:p-5 prose-pre:text-sm prose-pre:leading-relaxed prose-pre:overflow-x-auto prose-code:bg-gray-100 dark:prose-code:bg-white/10 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-lg prose-code:text-sm prose-code:font-semibold prose-code:text-gray-800 dark:prose-code:text-gray-200 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-gray-100 [&_pre_code]:font-mono [&_table]:block [&_table]:overflow-x-auto sm:[&_table]:table [&_table]:w-full [&_table]:border-collapse [&_th]:bg-gray-50 dark:[&_th]:bg-white/5 [&_th]:px-4 [&_th]:py-2 [&_th]:text-left [&_th]:font-bold [&_th]:border [&_th]:border-dashboard dark:[&_th]:border-white/10 [&_td]:px-4 [&_td]:py-2 [&_td]:border [&_td]:border-dashboard dark:[&_td]:border-white/10 [&_figure]:text-center [&_figure]:my-8 [&_figcaption]:text-center [&_figcaption]:italic [&_figcaption]:text-sm [&_figcaption]:text-gray-500 dark:[&_figcaption]:text-gray-400 [&_figcaption]:mt-3 lesson-footer-compact"
                                dangerouslySetInnerHTML={{
                                    __html: DOMPurify.sanitize(lesson.content),
                                }}
                            />
                        )}
                    </div>

                    {treeLessonMeta && treeLessonMeta.quickQuiz.length > 0 && (
                        <LessonQuickQuizCard
                            questions={treeLessonMeta.quickQuiz}
                            isAlreadyCompleted={isCompleted}
                            onPassChange={handleQuizPassChange}
                        />
                    )}

                    {/* Completion + Navigation */}
                    <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard shadow-sm p-3.5 sm:p-6 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
                        {prevLesson ? (
                            <Link
                                href={lessonPath(prevLesson.slug)}
                                className="order-2 sm:order-1 hover:text-primary flex items-center gap-2 transition-colors text-xs font-bold text-gray-500 uppercase tracking-wider"
                            >
                                <ChevronLeft size={14} /> Previous
                            </Link>
                        ) : (
                            <span className="order-2 sm:order-1"></span>
                        )}

                        <Button
                            size="md"
                            onClick={handleComplete}
                            disabled={
                                isCompleted ||
                                completing ||
                                (!isCompleted &&
                                    !!treeLessonMeta?.quickQuiz?.length &&
                                    !quizPassed)
                            }
                            className={cn(
                                "order-1 sm:order-2 w-full sm:w-auto group rounded-lg font-bold px-8 shadow-lg transition-all",
                                isCompleted
                                    ? "bg-green-50 dark:bg-green-900/10 text-green-600 border-green-200 dark:border-green-800/30 cursor-default"
                                    : "bg-gold hover:bg-amber-600 text-white shadow-amber-500/20",
                                !isCompleted &&
                                    !completing &&
                                    quizPassed &&
                                    "hover:scale-105"
                            )}
                        >
                            {isCompleted ? (
                                <>
                                    {" "}
                                    <CheckCircle size={18} /> Completed{" "}
                                </>
                            ) : !quizPassed && treeLessonMeta?.quickQuiz?.length ? (
                                <>
                                    <Lock size={16} /> Pass 3/3 Check to Complete
                                </>
                            ) : (
                                <>
                                    {completing
                                        ? "Completing..."
                                        : presetStatuses.length > 0
                                          ? "Complete & Unlock Strategy"
                                          : "Mark as Complete"}
                                    <Trophy
                                        size={18}
                                        className={cn(
                                            "text-yellow-300",
                                            !completing && "animate-pulse"
                                        )}
                                    />
                                </>
                            )}
                        </Button>

                        {isFinalModuleLesson && quiz ? (
                            isCompleted ? (
                                <Link
                                    href={
                                        isDashboard
                                            ? `/dashboard/academy/quiz/${quiz.id}`
                                            : `/academy/quiz/${quiz.id}`
                                    }
                                    className="order-3 text-amber-600 dark:text-gold hover:underline flex items-center gap-2 transition-colors text-xs font-bold uppercase tracking-wider"
                                >
                                    Module Quiz <ChevronRight size={14} />
                                </Link>
                            ) : (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled
                                    aria-label="Complete this lesson to unlock module quiz"
                                    className="order-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider opacity-60 cursor-not-allowed rounded-lg"
                                >
                                    <Lock size={13} /> Module Quiz
                                </Button>
                            )
                        ) : nextLesson ? (
                            isCompleted ? (
                                <Link
                                    href={lessonPath(nextLesson.slug)}
                                    className="order-3 hover:text-primary flex items-center gap-2 transition-colors text-xs font-bold text-gray-500 uppercase tracking-wider"
                                >
                                    Next Lesson <ChevronRight size={14} />
                                </Link>
                            ) : (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled
                                    aria-label="Mark current lesson complete to unlock next lesson"
                                    className="order-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider opacity-60 cursor-not-allowed rounded-lg"
                                >
                                    Next Lesson <Lock size={13} />
                                </Button>
                            )
                        ) : (
                            <span className="order-3"></span>
                        )}
                    </div>

                    {presetStatuses.length > 0 && (
                        <LessonStrategyUnlockCard
                            slug={lesson.slug}
                            isLessonCompleted={isCompleted}
                            isGuest={!isDashboard}
                            presetStatuses={presetStatuses}
                        />
                    )}
                </div>

                {/* ── Sidebar ── */}
                <div className="hidden lg:block space-y-4">
                    {/* Module Info Card */}
                    <div className="bg-white dark:bg-[#1E2028] rounded-lg border border-dashboard shadow-sm p-5 space-y-3">
                        <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                            Current Module
                        </h3>
                        <h2 className="text-lg font-bold text-gray-700 dark:text-white leading-tight">
                            {lesson.module.title}
                        </h2>
                        <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
                            {lesson.module.description ||
                                "Master this module to advance your trading skills."}
                        </p>
                        {/* Module Progress */}
                        <div className="pt-2 border-t border-dashboard">
                            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                                <span>
                                    {completedInModule}/{courseLessons.length}{" "}
                                    completed
                                </span>
                                <span>
                                    {courseLessons.length > 0
                                        ? Math.round(
                                              (completedInModule /
                                                  courseLessons.length) *
                                                  100
                                          )
                                        : 0}
                                    %
                                </span>
                            </div>
                            <div className="w-full bg-gray-100 dark:bg-white/5 rounded-full h-1.5 overflow-hidden">
                                <div
                                    className="h-full bg-primary rounded-full transition-all duration-500"
                                    style={{
                                        width: `${courseLessons.length > 0 ? (completedInModule / courseLessons.length) * 100 : 0}%`,
                                    }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Lesson List Card */}
                    <div className="bg-white dark:bg-[#1E2028] rounded-lg border border-dashboard shadow-sm overflow-hidden">
                        <div className="p-4 border-b border-dashboard flex items-center justify-between">
                            <h3 className="font-bold text-sm text-gray-700 dark:text-white">
                                Lessons in Module
                            </h3>
                            <span className="text-[10px] font-bold text-gray-500 bg-gray-50 dark:bg-white/5 px-2 py-0.5 rounded-lg">
                                {courseLessons.length} lessons
                            </span>
                        </div>
                        <div className="divide-y divide-gray-50">
                            {courseLessons.map((l, idx) => {
                                const isActive = l.id === lesson.id;
                                const isLessonCompleted =
                                    effectiveCompletedIds.includes(l.id);
                                // Sequential lock: unlocked if all previous lessons are completed
                                const isUnlocked = unlockedIndexes.has(idx);
                                const isLocked =
                                    !isUnlocked &&
                                    !isActive &&
                                    !isLessonCompleted;

                                if (isLocked) {
                                    return (
                                        <Button
                                            type="button"
                                            key={l.id}
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                setLockedDialogLesson(l.title)
                                            }
                                            className="w-full flex items-center justify-start gap-3 px-4 py-3 text-sm transition-colors hover:bg-gray-50 dark:hover:bg-white/5 border-l-2 border-transparent cursor-not-allowed opacity-60 h-auto rounded-none font-normal"
                                        >
                                            <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] shrink-0 border border-dashed border-gray-300 dark:border-white/20 bg-gray-50 dark:bg-white/5">
                                                <Lock
                                                    size={10}
                                                    className="text-gray-500"
                                                />
                                            </span>
                                            <span className="flex-1 truncate text-gray-500 dark:text-gray-600">
                                                {l.title}
                                            </span>
                                        </Button>
                                    );
                                }

                                return (
                                    <Link
                                        key={l.id}
                                        href={lessonPath(l.slug)}
                                        className={cn(
                                            "flex items-center gap-3 px-4 py-3 text-sm transition-colors",
                                            isActive
                                                ? "bg-primary/5 dark:bg-primary/10 border-l-2 border-primary"
                                                : "hover:bg-gray-50 dark:hover:bg-white/5 border-l-2 border-transparent"
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0",
                                                isLessonCompleted
                                                    ? "bg-primary/10 text-primary"
                                                    : isActive
                                                      ? "bg-primary text-white"
                                                      : "bg-gray-100 dark:bg-white/5 text-gray-500"
                                            )}
                                        >
                                            {isLessonCompleted ? (
                                                <CheckCircle size={12} />
                                            ) : (
                                                idx + 1
                                            )}
                                        </span>
                                        <span
                                            className={cn(
                                                "flex-1 truncate",
                                                isActive
                                                    ? "font-bold text-primary"
                                                    : "text-gray-600 dark:text-gray-500"
                                            )}
                                        >
                                            {l.title}
                                        </span>
                                        {l.duration && (
                                            <span className="text-[10px] text-gray-500 flex items-center gap-1 shrink-0">
                                                <Clock size={10} />
                                                {l.duration}
                                            </span>
                                        )}
                                    </Link>
                                );
                            })}
                        </div>

                        {/* Quiz link if available */}
                        {quiz &&
                            (() => {
                                const allLessonsCompleted = courseLessons.every(
                                    (l) =>
                                        effectiveCompletedIds.includes(l.id)
                                );
                                return (
                                    <div className="p-4 border-t border-dashboard">
                                        {allLessonsCompleted ? (
                                            <Link
                                                href={
                                                    isDashboard
                                                        ? `/dashboard/academy/quiz/${quiz.id}`
                                                        : `/academy/quiz/${quiz.id}`
                                                }
                                                className="flex items-center gap-2 text-sm font-bold text-amber-600 dark:text-amber-400 hover:underline"
                                            >
                                                <Trophy
                                                    size={14}
                                                    className="shrink-0"
                                                />{" "}
                                                Take Module Quiz
                                            </Link>
                                        ) : (
                                            <div className="flex items-center gap-2 text-sm font-bold text-gray-400 dark:text-gray-600 cursor-not-allowed">
                                                <Lock
                                                    size={14}
                                                    className="shrink-0"
                                                />
                                                <span>Take Module Quiz</span>
                                                <span className="text-[10px] font-normal text-gray-400 dark:text-gray-600 ml-auto">
                                                    Complete all lessons first
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                    </div>
                </div>
            </div>

            {/* Mobile Sidebar Drawer */}
            <AnimatePresence>
                {mobileMenuOpen && (
                <motion.div
                    variants={backdropVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={{ type: "tween", duration: 0.2 }}
                    className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm lg:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                >
                    <motion.div
                        initial={{ x: "100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "100%" }}
                        transition={SPRING_SOFT}
                        className="absolute right-0 top-0 bottom-0 w-3/4 max-w-xs bg-white dark:bg-[#1E2028] shadow-2xl p-6 overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="font-bold text-lg">
                                Course Content
                            </h3>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => setMobileMenuOpen(false)}
                                aria-label="Close menu"
                            >
                                <X size={20} />
                            </Button>
                        </div>
                        <div className="space-y-1">
                            {courseLessons.map((l, idx) => {
                                const mobileUnlocked = unlockedIndexes.has(idx);
                                const mobileCompleted =
                                    effectiveCompletedIds.includes(l.id);
                                const mobileLocked =
                                    !mobileUnlocked &&
                                    l.id !== lesson.id &&
                                    !mobileCompleted;

                                if (mobileLocked) {
                                    return (
                                        <Button
                                            type="button"
                                            key={l.id}
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => {
                                                setMobileMenuOpen(false);
                                                setLockedDialogLesson(l.title);
                                            }}
                                            className="w-full flex items-center justify-start gap-3 py-2.5 px-3 text-sm rounded-lg text-gray-500 opacity-50 h-auto font-normal"
                                        >
                                            <Lock
                                                size={10}
                                                className="w-5 text-center"
                                            />
                                            <span className="truncate">
                                                {l.title}
                                            </span>
                                        </Button>
                                    );
                                }

                                return (
                                    <Link
                                        key={l.id}
                                        href={lessonPath(l.slug)}
                                        className={cn(
                                            "flex items-center gap-3 py-2.5 px-3 text-sm rounded-lg transition-colors",
                                            l.id === lesson.id
                                                ? "bg-primary/10 text-primary font-bold"
                                                : "text-gray-600 dark:text-gray-500 hover:bg-gray-50 dark:hover:bg-white/5"
                                        )}
                                    >
                                        <span className="text-xs font-bold text-gray-500 w-5 text-center">
                                            {idx + 1}
                                        </span>
                                        <span className="truncate">
                                            {l.title}
                                        </span>
                                        {mobileCompleted && (
                                            <CheckCircle
                                                size={12}
                                                className="text-primary shrink-0 ml-auto"
                                            />
                                        )}
                                    </Link>
                                );
                            })}
                        </div>
                    </motion.div>
                </motion.div>
                )}
            </AnimatePresence>

            {/* Mobile Menu Button (floating) */}
            <Button
                type="button"
                variant="primary"
                size="icon"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden fixed bottom-20 right-4 z-50 w-12 h-12 rounded-full bg-gold text-white shadow-lg shadow-amber-500/30 flex items-center justify-center hover:bg-amber-600 transition-colors"
                aria-label="Open lesson menu"
            >
                <Menu size={20} />
            </Button>

            {/* Locked Lesson Dialog */}
            <AnimatePresence>
                {lockedDialogLesson && (
                <motion.div
                    variants={backdropVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={{ type: "tween", duration: 0.2 }}
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm"
                    onClick={() => setLockedDialogLesson(null)}
                >
                    <motion.div
                        variants={panelVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={SPRING_SOFT}
                        className="bg-white dark:bg-[#1a1f2e] rounded-2xl shadow-2xl border border-dashboard p-6 mx-4 max-w-sm text-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="w-14 h-14 rounded-full bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center mx-auto mb-4">
                            <Lock
                                size={24}
                                className="text-amber-600 dark:text-amber-400"
                            />
                        </div>
                        <h3 className="text-lg font-bold text-gray-700 dark:text-white mb-2">
                            Lesson Locked
                        </h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mb-1">
                            <strong className="text-gray-700 dark:text-gray-300">
                                &ldquo;{lockedDialogLesson}&rdquo;
                            </strong>
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mb-5">
                            You need to complete the previous lessons first
                            before accessing this one. Keep up the great work!
                        </p>
                        <div className="flex gap-3 justify-center">
                            <Button
                                type="button"
                                variant="primary"
                                onClick={() => setLockedDialogLesson(null)}
                                autoFocus
                                className="px-5 py-2.5 rounded-lg text-sm font-semibold shadow-lg shadow-amber-500/20"
                            >
                                Got it!
                            </Button>
                        </div>
                    </motion.div>
                </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
