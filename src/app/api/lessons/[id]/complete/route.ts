import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { addXP, checkAndGrantBadge, XP_AWARDS } from "@/lib/gamification";
import { getAuthUser } from "@/lib/auth-cache";
import { recordEdgeEventOnce } from "@/lib/edge-awards";
import { LEGACY_LIBRARY_MIN_ORDER } from "@/lib/academy/knowledge-tree";

export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> } // params is now a Promise in Next 15+
) {
    try {
        const { id } = await params;
        const user = await getAuthUser();

        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const userId = user.id;

        const existing = await prisma.userProgress.findUnique({
            where: { userId_lessonId: { userId, lessonId: id } },
            select: { isCompleted: true },
        });
        const wasAlreadyCompleted = existing?.isCompleted === true;

        // Always verify lesson exists and is published (even for re-completion calls)
        if (wasAlreadyCompleted && prisma.lesson?.findUnique) {
            const existingLesson = await prisma.lesson.findUnique({
                where: { id },
                select: { status: true },
            });
            if (!existingLesson || existingLesson.status !== "published") {
                return NextResponse.json(
                    { error: "Lesson not found" },
                    { status: 404 }
                );
            }
        }

        // Anti-cheat guard: a NEW completion is only valid when the lesson is
        // published and every lesson ordered before it (level-wide) is already
        // completed. Without this, a logged-in user could POST this endpoint for
        // arbitrary lesson IDs to farm XP, earn badges, and unlock quizzes /
        // certificates without actually learning. Idempotent re-completion of an
        // already-completed lesson stays allowed (no XP is granted anyway).
        if (!wasAlreadyCompleted) {
            const lessonRow = await prisma.lesson.findUnique({
                where: { id },
                select: {
                    status: true,
                    module: {
                        select: {
                            level: {
                                select: {
                                    order: true,
                                    modules: {
                                        orderBy: { order: "asc" },
                                        select: {
                                            lessons: {
                                                where: { status: "published" },
                                                orderBy: { order: "asc" },
                                                select: { id: true },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            });

            if (!lessonRow)
                return NextResponse.json(
                    { error: "Lesson not found" },
                    { status: 404 }
                );
            if (lessonRow.status !== "published") {
                return NextResponse.json(
                    { error: "Lesson is not published" },
                    { status: 403 }
                );
            }

            const isAdmin =
                user.profile?.role === "ADMIN" ||
                (prisma.profile
                    ? (
                          await prisma.profile.findUnique({
                              where: { userId },
                              select: { role: true },
                          })
                      )?.role === "ADMIN"
                    : false);

            if (!isAdmin) {
                const currentLevelOrder = lessonRow.module?.level?.order ?? 1;
                const isReferenceLibrary =
                    currentLevelOrder >= LEGACY_LIBRARY_MIN_ORDER;

                if (!isReferenceLibrary) {
                    // Branches (orders 2..5) unlock in parallel once Root (order 1) is complete.
                    const priorLevelsLessons =
                        currentLevelOrder > 1 && prisma.lesson.findMany
                            ? await prisma.lesson.findMany({
                                  where: {
                                      status: "published",
                                      module: {
                                          level: {
                                              order: 1,
                                          },
                                      },
                                  },
                                  select: { id: true },
                              })
                            : [];

                    const allLessonsInLevel =
                        lessonRow.module.level.modules.flatMap(
                            (m) => m.lessons
                        );
                    const lessonIndex = allLessonsInLevel.findIndex(
                        (l) => l.id === id
                    );
                    const previousInLevelIds =
                        lessonIndex > 0
                            ? allLessonsInLevel
                                  .slice(0, lessonIndex)
                                  .map((l) => l.id)
                            : [];

                    const requiredPriorIds = Array.from(
                        new Set([
                            ...priorLevelsLessons.map((l) => l.id),
                            ...previousInLevelIds,
                        ])
                    );

                    if (requiredPriorIds.length > 0) {
                        const completedPrev = await prisma.userProgress.count({
                            where: {
                                userId,
                                lessonId: { in: requiredPriorIds },
                                isCompleted: true,
                            },
                        });
                        if (completedPrev < requiredPriorIds.length) {
                            return NextResponse.json(
                                {
                                    error: "Complete all previous lessons and prior levels first",
                                },
                                { status: 403 }
                            );
                        }
                    }
                }
            }
        }

        const progress = await prisma.userProgress.upsert({
            where: {
                userId_lessonId: {
                    userId,
                    lessonId: id,
                },
            },
            update: {
                isCompleted: true,
                completedAt: new Date(),
            },
            create: {
                userId,
                lessonId: id,
                isCompleted: true,
                completedAt: new Date(),
            },
        });

        let xpAmount = 0;
        let xpResult: Awaited<ReturnType<typeof addXP>> | null = null;
        let mindsetMasterGranted = false;
        let bonusXpEarned = 0;

        if (!wasAlreadyCompleted) {
            xpAmount = XP_AWARDS.LESSON_COMPLETE;

            // Check if this was the AI-recommended lesson for mental bias correction
            const dbUser = await prisma.user.findUnique({
                where: { id: userId },
                select: { settings: true },
            });
            const userSettings =
                (dbUser?.settings as Record<string, unknown>) || {};
            const recommendedLessonId = userSettings.aiRecommendedLessonId;

            if (recommendedLessonId === id) {
                bonusXpEarned = 100;

                // Grant "MINDSET_MASTER" badge (internally awards 100 Edge if granted)
                const badgeResult = await checkAndGrantBadge(
                    userId,
                    "MINDSET_MASTER"
                );
                if (badgeResult?.granted) {
                    mindsetMasterGranted = true;
                } else {
                    // Already has the badge, but still gets the +100 Edge points bonus!
                    await addXP(userId, bonusXpEarned);
                }

                // Record an EdgeEvent for this specific mindset correction
                await recordEdgeEventOnce({
                    userId,
                    eventType: "MINDSET_BIAS_CORRECTION",
                    sourceType: "Lesson",
                    sourceId: id,
                    xpAwarded: bonusXpEarned,
                });

                // Clear recommendation from settings to make it a one-time award
                await prisma.user.update({
                    where: { id: userId },
                    data: {
                        settings: {
                            ...userSettings,
                            aiRecommendedLessonId: null,
                            aiRecommendedLessonSlug: null,
                        },
                    },
                });
            }

            const recordedLessonEvent = await recordEdgeEventOnce({
                userId,
                eventType: "LESSON_COMPLETE",
                sourceType: "Lesson",
                sourceId: id,
                xpAwarded: xpAmount,
            });
            if (recordedLessonEvent !== null) {
                xpResult = await addXP(userId, xpAmount);
            } else {
                xpAmount = 0;
            }
        }

        // Check for 'STUDIOUS' Badge (Completed 5 lessons)
        const completedCount = await prisma.userProgress.count({
            where: {
                userId,
                isCompleted: true,
            },
        });

        let newBadge = null;
        if (completedCount >= 5) {
            const badgeResult = await checkAndGrantBadge(userId, "STUDIOUS");
            if (badgeResult?.granted) {
                newBadge = badgeResult.badge;
            }
        }

        return NextResponse.json({
            success: true,
            progress,
            gamification: {
                xpEarned: xpAmount,
                newLevel: xpResult?.newLevel,
                leveledUp: xpResult?.leveledUp,
                newBadge: mindsetMasterGranted
                    ? { name: "Mindset Master", icon: "Brain" }
                    : newBadge,
                mindsetMasterGranted,
                bonusXpEarned,
            },
        });
    } catch (error) {
        console.error("Error marking lesson complete:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
