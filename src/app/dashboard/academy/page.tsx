import { prisma } from "@/lib/prisma";
import {
    GraduationCap,
    Trophy,
    ArrowRight,
    Zap,
    Target,
    Flower2,
    Award,
    Clock,
    Check,
    AlertTriangle,
    Sprout,
} from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button-variants";
import {
    computeKnowledgeTreeState,
    LEGACY_LIBRARY_MIN_ORDER,
} from "@/lib/academy/knowledge-tree";
import { KnowledgeTreeWorkspace } from "@/components/academy/tree/KnowledgeTreeWorkspace";
import { ReferenceLibrarySection } from "@/components/academy/tree/ReferenceLibrarySection";

import { getAuthUser } from "@/lib/auth-cache";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

export default async function UserAcademyDashboard() {
    const user = await getAuthUser();

    if (!user) {
        redirect("/auth/login");
    }

    const userId = user.id;

    // Parallel Fetching for Performance
    const [
        levels,
        userData,
        allQuizzes,
        certificates,
        lastProgress,
        lastQuizAttempt,
        userStrategies,
        strategyTradeGroups,
    ] = await Promise.all([
        prisma.level.findMany({
            include: {
                modules: {
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                        title: true,
                        description: true,
                        _count: {
                            select: {
                                lessons: { where: { status: "published" } },
                            },
                        },
                        quiz: {
                            select: {
                                id: true,
                                title: true,
                                attempts: {
                                    where: { userId },
                                    orderBy: { completedAt: "desc" },
                                    take: 1,
                                    select: { score: true, passed: true },
                                },
                            },
                        },
                        lessons: {
                            where: { status: "published" },
                            orderBy: { order: "asc" },
                            select: {
                                id: true,
                                title: true,
                                slug: true,
                                duration: true,
                                progress: {
                                    where: { userId },
                                    select: { isCompleted: true },
                                },
                            },
                        },
                    },
                },
            },
            orderBy: { order: "asc" },
        }),
        prisma.user.findUnique({
            where: { id: userId },
            select: { streak: true },
        }),
        prisma.quiz.findMany({
            select: {
                id: true,
                title: true,
                moduleId: true,
                module: { select: { title: true } },
                _count: { select: { attempts: { where: { userId } } } },
                attempts: {
                    where: { userId },
                    orderBy: { score: "desc" },
                    take: 1,
                    select: { score: true, passed: true },
                },
            },
        }),
        prisma.certificate.findMany({
            where: { userId },
            select: { levelId: true },
        }),
        prisma.userProgress.findFirst({
            where: {
                userId,
                isCompleted: true,
                lesson: { status: "published" },
            },
            orderBy: { completedAt: "desc" },
            select: { completedAt: true },
        }),
        prisma.userQuizAttempt.findFirst({
            where: { userId },
            orderBy: { completedAt: "desc" },
            select: { completedAt: true },
        }),
        prisma.strategy.findMany({
            where: { userId },
            select: { id: true, name: true },
        }),
        prisma.journalEntry.groupBy({
            by: ["strategy"],
            where: { userId, strategy: { not: null } },
            _count: { _all: true },
        }),
    ]);

    const treeLevels = levels.filter((l) => l.order < LEGACY_LIBRARY_MIN_ORDER);
    const libraryLevels = levels.filter(
        (l) => l.order >= LEGACY_LIBRARY_MIN_ORDER
    );

    const completedLessonIds: string[] = [];
    for (const level of levels) {
        for (const mod of level.modules) {
            for (const lesson of mod.lessons) {
                if (lesson.progress.some((p) => p.isCompleted)) {
                    completedLessonIds.push(lesson.id);
                }
            }
        }
    }

    const tradeCountsByStrategyName: Record<string, number> = {};
    for (const group of strategyTradeGroups) {
        if (group.strategy) {
            tradeCountsByStrategyName[group.strategy] = group._count._all;
        }
    }

    const treeState = computeKnowledgeTreeState({
        treeLevels,
        completedLessonIds,
        userStrategies,
        tradeCountsByStrategyName,
    });

    const totalLevels = treeLevels.length;
    const completedLessons = treeState.totalLeavesEarned;
    const totalLessons = treeState.totalLeaves;
    const overallProgress =
        totalLessons > 0 ? (completedLessons / totalLessons) * 100 : 0;
    const currentStreak = userData?.streak || 0;
    const hasStarted = completedLessons > 0;
    const earnedCerts = certificates.length;

    const nextLesson = treeState.nextActionLesson
        ? {
              slug: treeState.nextActionLesson.slug,
              title: treeState.nextActionLesson.title,
              duration: treeState.nextActionLesson.duration,
          }
        : null;
    const nextLessonModuleTitle =
        treeState.nextActionLesson?.nodeTitle ?? "";

    // Calculate Inactivity Days
    const lastActivityDate = [
        lastProgress?.completedAt,
        lastQuizAttempt?.completedAt,
    ]
        .filter((d): d is Date => !!d)
        .sort((a, b) => b.getTime() - a.getTime())[0];

    let idleDays = 0;
    if (lastActivityDate) {
        const diffMs = new Date().getTime() - lastActivityDate.getTime();
        idleDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    }

    return (
        <div className="space-y-2 md:space-y-4">
            <PageHeader
                title="Academy"
                description="Grow your Personal Knowledge Tree, unlock MT5 Playbook strategies, and bloom branches with real Journal trades."
            >
                <div className="flex items-center gap-1.5 sm:gap-3 text-sm font-bold w-full sm:w-auto">
                    <div className="flex items-center justify-center gap-1.5 text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-white/[0.05] border border-dashboard dark:border-white/[0.08] px-3 sm:px-3.5 py-1.5 rounded-lg flex-1 sm:flex-none text-xs font-semibold tabular-nums">
                        <Sprout size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{Math.round(overallProgress)}% · {completedLessons}/{totalLessons} Leaves</span>
                    </div>
                    <div className="flex items-center justify-center gap-1.5 text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-white/[0.05] border border-dashboard dark:border-white/[0.08] px-3 sm:px-3.5 py-1.5 rounded-lg flex-1 sm:flex-none text-xs font-semibold tabular-nums">
                        <Flower2 size={15} className="text-amber-600 dark:text-gold shrink-0" />
                        <span className="truncate">
                            {treeState.totalBlooms}/4 Gold Blooms
                        </span>
                    </div>
                </div>
            </PageHeader>

            {/* Mobile Quick-Jump Strip (avoids scrolling 3,500px past 12 levels) */}
            <div className="flex items-center gap-1.5 sm:gap-2 lg:hidden">
                <a
                    href="#quizzes"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#1E2028] border border-dashboard text-xs font-bold text-gray-700 dark:text-gray-200 shadow-sm hover:border-gold/40 transition-colors"
                >
                    <Trophy size={14} className="text-amber-600 dark:text-gold shrink-0" />
                    <span className="whitespace-nowrap">Quizzes</span>
                </a>
                <Link
                    href="/dashboard/academy/certificates"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#1E2028] border border-dashboard text-xs font-bold text-gray-700 dark:text-gray-200 shadow-sm hover:border-gold/40 transition-colors"
                >
                    <Award size={14} className="text-amber-600 dark:text-gold shrink-0" />
                    <span className="whitespace-nowrap tabular-nums">
                        Certificates ({earnedCerts}/{totalLevels})
                    </span>
                </Link>
            </div>

            {/* Interactive Personal Knowledge Tree */}
            <KnowledgeTreeWorkspace
                treeState={treeState}
                basePath="/dashboard/academy"
            />

            <div className="grid lg:grid-cols-3 gap-2 md:gap-4">
                {/* Main Next Action & Reference Archive Column */}
                <div className="lg:col-span-2 space-y-2 md:space-y-4">
                    {/* Focus Banner (Next Lesson) */}
                    {nextLesson ? (
                        <div
                            id="onborda-academy-resume"
                            className={cn(
                                "relative overflow-hidden rounded-xl border p-3.5 sm:p-6 shadow-sm transition-all duration-300",
                                idleDays >= 7
                                    ? "bg-white dark:bg-[#1E2028] border-amber-500/30 dark:border-amber-500/20"
                                    : "bg-white dark:bg-[#1E2028] border-dashboard dark:border-white/[0.08]"
                            )}
                        >
                            <div className="relative z-10 flex flex-col items-start gap-4">
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                                        <span className="text-emerald-600 dark:text-emerald-400 font-bold text-xs uppercase tracking-wider">
                                            {hasStarted
                                                ? "Next Tree Lesson"
                                                : "Plant Your Roots"}
                                        </span>
                                    </div>
                                    {idleDays >= 7 && (
                                        <span className="flex items-center gap-1 bg-gold/10 text-amber-600 dark:text-gold font-bold tabular-nums text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-lg border border-gold/20">
                                            <Clock
                                                size={10}
                                                className="shrink-0"
                                            />
                                            Paused {idleDays} days
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-1">
                                    <h3 className="text-xl md:text-2xl font-black text-gray-800 dark:text-white leading-snug">
                                        {nextLesson.title}
                                    </h3>
                                    <p className="text-gray-500 text-sm font-medium">
                                        Branch: {nextLessonModuleTitle}
                                    </p>
                                </div>

                                {idleDays >= 7 && (
                                    <p className="text-xs font-bold text-amber-600 dark:text-gold mt-1 flex items-start gap-1.5 leading-relaxed max-w-2xl">
                                        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                                        <span>
                                            You paused your learning path for{" "}
                                            <span className="tabular-nums">{idleDays}</span> days. Resume to keep your execution discipline sharp.
                                        </span>
                                    </p>
                                )}

                                <div className="flex flex-wrap items-center gap-4 mt-2 pt-4 w-full border-t border-dashboard/40">
                                    <Link
                                        href={`/dashboard/academy/lessons/${nextLesson.slug}`}
                                        className={buttonVariants({
                                            variant: "primary",
                                            size: "smd",
                                            className:
                                                "group whitespace-nowrap bg-gold hover:bg-amber-600 !text-white shadow-lg shadow-amber-500/20 gap-1.5 font-bold rounded-lg",
                                        })}
                                    >
                                        {hasStarted
                                            ? "Continue Growing Tree"
                                            : "Start Root Lesson"}{" "}
                                        <ArrowRight
                                            size={14}
                                            className="group-hover:translate-x-0.5 transition-transform"
                                        />
                                    </Link>
                                    {nextLesson.duration && (
                                        <span className="text-xs tabular-nums text-gray-400 dark:text-gray-500 font-semibold">
                                            Estimated: {nextLesson.duration} mins
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="p-4 sm:p-6 rounded-xl bg-gold/10 border border-gold/20 text-amber-600 dark:text-gold flex items-center gap-4">
                            <Trophy size={24} className="shrink-0" />
                            <div>
                                <h3 className="font-bold">All Tree Leaves Complete!</h3>
                                <p className="text-sm opacity-80">
                                    Keep logging tagged trades in your Journal so every branch blooms gold.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Reference Library (Legacy 133 SEO Lessons Preserved under Option A) */}
                    <ReferenceLibrarySection
                        libraryLevels={libraryLevels}
                        basePath="/dashboard/academy"
                    />
                </div>

                {/* Sidebar Stats */}
                <div id="onborda-academy-sidebar" className="space-y-2 md:space-y-4">
                    {/* Daily Streak */}
                    <div className="bg-white dark:bg-[#1E2028] p-3.5 sm:p-5 rounded-xl border border-dashboard dark:border-white/[0.08] shadow-sm relative overflow-hidden">
                        <div className="relative z-10">
                            <div className="flex items-center gap-2.5 mb-3">
                                <div className="p-2 bg-gold/10 rounded-lg text-amber-600 dark:text-gold">
                                    <Zap
                                        size={18}
                                        className="fill-current"
                                    />
                                </div>
                                <h3 className="font-bold text-xs tracking-wider uppercase text-gray-500 dark:text-gray-400">
                                    Execution Streak
                                </h3>
                            </div>
                            <p className="text-gray-500 dark:text-gray-400 text-xs mb-4">
                                Daily discipline and playbook consistency.
                            </p>
                            <div className="flex items-baseline gap-2">
                                <span className="text-4xl font-black text-gray-900 dark:text-white tabular-nums">
                                    {currentStreak}
                                </span>
                                <span className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">
                                    Days Active
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Gold Bloom Rule Guide */}
                    <div className="bg-white dark:bg-[#1E2028] p-3.5 sm:p-5 rounded-xl border border-dashboard dark:border-white/[0.08] shadow-sm space-y-2.5">
                        <h3 className="font-extrabold text-sm text-gray-700 dark:text-white flex items-center gap-2 tracking-wider uppercase">
                            <GraduationCap size={17} className="text-amber-600 dark:text-gold shrink-0" />{" "}
                            How Your Tree Blooms
                        </h3>
                        <ul className="space-y-2 text-xs text-gray-600 dark:text-gray-400">
                            <li>1. Finish the 4 Roots &amp; Trunk lessons to unlock all 4 Execution Branches.</li>
                            <li>2. Pass each lesson quiz (3/3) to grow an Emerald Leaf and unlock its Playbook.</li>
                            <li>3. Tag 5+ real trades with that Strategy in Journal to trigger a Gold Bloom.</li>
                        </ul>
                    </div>

                    {/* Available Quizzes */}
                    <div
                        id="quizzes"
                        className="scroll-mt-24 bg-white dark:bg-[#1E2028] p-3.5 sm:p-5 rounded-xl border border-dashboard dark:border-white/[0.08] shadow-sm"
                    >
                        <h3 className="font-extrabold text-sm text-gray-700 dark:text-white mb-4 flex items-center gap-2 tracking-wider uppercase">
                            <Trophy size={18} className="text-amber-600 dark:text-gold" />{" "}
                            Quizzes
                        </h3>

                        {(() => {
                            // Build set of moduleIds where ALL lessons are completed
                            const completedModuleIds = new Set<string>();
                            for (const level of levels) {
                                for (const mod of level.modules) {
                                    const allDone =
                                        mod.lessons.length > 0 &&
                                        mod.lessons.every((l) =>
                                            l.progress.some(
                                                (p) => p.isCompleted
                                            )
                                        );
                                    if (allDone) completedModuleIds.add(mod.id);
                                }
                            }

                            // Filter: show quizzes that are unlocked OR already attempted
                            const actionableQuizzes = allQuizzes.filter((q) => {
                                const hasAttempt =
                                    (q._count?.attempts ?? 0) > 0;
                                const isUnlocked = q.moduleId
                                    ? completedModuleIds.has(q.moduleId)
                                    : true;
                                return hasAttempt || isUnlocked;
                            });

                            const passedCount = allQuizzes.filter(
                                (q) => q.attempts[0]?.passed
                            ).length;

                            if (actionableQuizzes.length === 0) {
                                return (
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-gray-500">
                                            <span>
                                                {passedCount}/
                                                {allQuizzes.length} passed
                                            </span>
                                        </div>
                                        <EmptyState
                                            icon={Target}
                                            description="Complete all lessons in a module to unlock its quiz."
                                            className="border border-dashed border-dashboard rounded-xl"
                                        />
                                    </div>
                                );
                            }

                            return (
                                <div className="space-y-1 max-h-[280px] overflow-y-auto">
                                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-gray-500 mb-2 px-1">
                                        <span>
                                            {passedCount}/{allQuizzes.length}{" "}
                                            passed
                                        </span>
                                        <span>
                                            {actionableQuizzes.length} available
                                        </span>
                                    </div>
                                    {actionableQuizzes.map((quiz) => {
                                        const bestAttempt = quiz.attempts[0];
                                        const hasPassed = bestAttempt?.passed;
                                        const attemptCount =
                                            quiz._count?.attempts ?? 0;
                                        return (
                                            <a
                                                key={quiz.id}
                                                href={`/dashboard/academy/quiz/${quiz.id}`}
                                                className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 border border-transparent hover:border-dashboard/50 transition-all group"
                                            >
                                                <div className="flex-1 truncate pr-3">
                                                    <p className="text-sm font-bold text-gray-700 dark:text-gray-200 truncate group-hover:text-amber-600 dark:group-hover:text-gold transition-colors">
                                                        {quiz.title}
                                                    </p>
                                                    <p className="text-[11px] text-gray-400 dark:text-gray-500 font-semibold truncate mt-0.5">
                                                        {quiz.module?.title ??
                                                            "General"}
                                                        {attemptCount > 0 && (
                                                            <span className="font-mono tabular-nums">
                                                                {" "}
                                                                · {
                                                                    attemptCount
                                                                }{" "}
                                                                attempt
                                                                {attemptCount !==
                                                                1
                                                                    ? "s"
                                                                    : ""}
                                                            </span>
                                                        )}
                                                    </p>
                                                </div>
                                                {hasPassed ? (
                                                    <span className="flex-shrink-0 text-[10px] font-black font-mono tabular-nums px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                        <Check size={12} className="inline-block mr-1 align-[-1px]" /> {bestAttempt.score}%
                                                    </span>
                                                ) : bestAttempt ? (
                                                    <span className="flex-shrink-0 text-[10px] font-black font-mono tabular-nums px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                                        {bestAttempt.score}%
                                                    </span>
                                                ) : (
                                                    <span className="flex-shrink-0 text-[10px] font-black px-2.5 py-1 rounded-lg bg-gold/10 text-amber-600 dark:text-gold border border-gold/20">
                                                        New
                                                    </span>
                                                )}
                                            </a>
                                        );
                                    })}
                                </div>
                            );
                        })()}
                    </div>

                    {/* Certificates Progress */}
                    <Link
                        href="/dashboard/academy/certificates"
                        className="block"
                    >
                        <div className="bg-white dark:bg-[#1E2028] p-3.5 sm:p-5 rounded-xl border border-dashboard dark:border-white/[0.08] shadow-sm hover:border-gold/30 hover:shadow-md transition-all group">
                            <h3 className="font-extrabold text-sm text-gray-700 dark:text-white mb-3 flex items-center gap-2 tracking-wider uppercase">
                                <Award size={18} className="text-amber-600 dark:text-gold" />{" "}
                                Certificates
                            </h3>
                            <div className="flex items-baseline gap-2 mb-3 font-mono tabular-nums">
                                <span className="text-3xl font-black text-amber-600 dark:text-gold">
                                    {earnedCerts}
                                </span>
                                <span className="text-gray-400 text-xs font-bold uppercase tracking-wider">
                                    / {totalLevels} levels
                                </span>
                            </div>
                            <div className="w-full h-2 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden mb-4 border border-dashboard/20">
                                <div
                                    className="h-full bg-gold rounded-full transition-all duration-500"
                                    style={{
                                        width: `${totalLevels > 0 ? (earnedCerts / totalLevels) * 100 : 0}%`,
                                    }}
                                />
                            </div>
                            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 group-hover:text-amber-600 dark:group-hover:text-gold transition-colors flex items-center gap-1">
                                {earnedCerts > 0
                                    ? `${earnedCerts} certificate${earnedCerts > 1 ? "s" : ""} earned`
                                    : "Pass all quizzes to earn certificates"}
                                <ArrowRight
                                    size={14}
                                    className="group-hover:translate-x-0.5 transition-transform"
                                />
                            </p>
                        </div>
                    </Link>
                </div>
            </div>
        </div>
    );
}
