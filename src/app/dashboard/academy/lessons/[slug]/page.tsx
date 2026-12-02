import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth-cache";
import LessonClientView from "@/components/academy/LessonClientView";
import { getTreeLessonMeta } from "@/lib/academy/knowledge-tree-curriculum";
import {
    buildPresetMasteryStatuses,
    LEGACY_LIBRARY_MIN_ORDER,
} from "@/lib/academy/knowledge-tree";

export const dynamic = "force-dynamic";

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const lesson = await prisma.lesson.findUnique({
        where: { slug },
        select: {
            title: true,
            status: true,
            metaDescription: true,
            module: { select: { title: true } },
        },
    });

    const isPublished = lesson?.status === "published";

    return {
        title:
            lesson && isPublished
                ? `${lesson.title} | Academy`
                : "Lesson Not Found",
        description:
            lesson && isPublished
                ? lesson.metaDescription ||
                  `${lesson.title} - ${lesson.module.title}`
                : undefined,
    };
}

export default async function DashboardLessonPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const user = await getAuthUser();

    if (!user) {
        redirect("/auth/login");
    }

    // Fetch lesson with module context + user progress + user strategies & journal counts
    const [lesson, userProgress, userStrategies, strategyTradeGroups] =
        await Promise.all([
            prisma.lesson.findUnique({
                where: { slug },
                include: {
                    module: {
                        include: {
                            level: {
                                include: {
                                    modules: {
                                        orderBy: { order: "asc" },
                                        include: {
                                            lessons: {
                                                where: { status: "published" },
                                                orderBy: { order: "asc" },
                                                select: {
                                                    id: true,
                                                    title: true,
                                                    slug: true,
                                                    duration: true,
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                            quiz: true,
                            lessons: {
                                where: { status: "published" },
                                orderBy: { order: "asc" },
                                select: {
                                    id: true,
                                    title: true,
                                    slug: true,
                                    duration: true,
                                },
                            },
                        },
                    },
                },
            }),
            prisma.userProgress.findMany({
                where: { userId: user.id, isCompleted: true },
                select: { lessonId: true },
            }),
            prisma.strategy.findMany({
                where: { userId: user.id },
                select: { id: true, name: true },
            }),
            prisma.journalEntry.groupBy({
                by: ["strategy"],
                where: { userId: user.id, strategy: { not: null } },
                _count: { _all: true },
            }),
        ]);

    if (!lesson || lesson.status !== "published") return notFound();

    const courseLessons = lesson.module.lessons;
    const quiz = lesson.module.quiz;

    // Cross-module navigation
    const allLessonsInLevel = lesson.module.level.modules.flatMap(
        (m) => m.lessons
    );
    const globalIndex = allLessonsInLevel.findIndex((l) => l.id === lesson.id);
    const nextLesson = allLessonsInLevel[globalIndex + 1] ?? null;
    const prevLesson = allLessonsInLevel[globalIndex - 1] ?? null;
    const isLastLesson = !nextLesson;
    const isLastLessonInModule =
        courseLessons.length > 0 &&
        courseLessons[courseLessons.length - 1]?.id === lesson.id;

    // Pass completed lesson IDs so client can show progress
    const completedLessonIds = userProgress.map((p) => p.lessonId);
    const completedSet = new Set(completedLessonIds);

    const isAdmin =
        user.profile?.role === "ADMIN" ||
        (
            await prisma.profile.findUnique({
                where: { userId: user.id },
                select: { role: true },
            })
        )?.role === "ADMIN";

    // Server-side parallel branch + intra-branch sequential lock (Reference Library & Admins bypass)
    const levelOrder = lesson.module.level.order;
    if (!isAdmin && levelOrder < LEGACY_LIBRARY_MIN_ORDER) {
        if (levelOrder > 1) {
            const rootLessons = await prisma.lesson.findMany({
                where: {
                    status: "published",
                    module: {
                        level: { order: 1 },
                    },
                },
                select: { id: true },
            });
            const allRootCompleted = rootLessons.every((l) =>
                completedSet.has(l.id)
            );
            if (!allRootCompleted) {
                redirect("/dashboard/academy?locked=1");
            }
        }

        if (globalIndex > 0) {
            const previousLessons = allLessonsInLevel.slice(0, globalIndex);
            const allPreviousCompleted = previousLessons.every((l) =>
                completedSet.has(l.id)
            );
            if (!allPreviousCompleted) {
                redirect("/dashboard/academy?locked=1");
            }
        }
    }

    const tradeCountsByStrategyName: Record<string, number> = {};
    for (const group of strategyTradeGroups) {
        if (group.strategy) {
            tradeCountsByStrategyName[group.strategy] = group._count._all;
        }
    }
    const treeLessonMeta = getTreeLessonMeta(lesson.slug);
    const presetStatuses = treeLessonMeta
        ? buildPresetMasteryStatuses(
              treeLessonMeta.presetIds,
              userStrategies,
              tradeCountsByStrategyName
          )
        : [];

    return (
        <LessonClientView
            lesson={lesson}
            courseLessons={courseLessons}
            nextLesson={nextLesson}
            prevLesson={prevLesson}
            quiz={quiz}
            isLastLesson={isLastLesson}
            isLastLessonInModule={isLastLessonInModule}
            isDashboard
            completedLessonIds={completedLessonIds}
            treeLessonMeta={treeLessonMeta}
            presetStatuses={presetStatuses}
        />
    );
}
