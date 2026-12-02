import { unstable_cache } from "next/cache";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PublicLessonView } from "@/components/academy/PublicLessonView";
import { LESSON_TO_ARTICLE_CANONICAL_MAP } from "@/config/seo-topic-map";
import { parseFaq } from "@/lib/parseFaq";
import { getTreeLessonMeta } from "@/lib/academy/knowledge-tree-curriculum";
import { buildPresetMasteryStatuses } from "@/lib/academy/knowledge-tree";
import {
    resolveSeoDescription,
    resolveSeoTitle,
} from "@/lib/seo/metadata-sanitizer";

export const revalidate = 3600;

const getCachedPublicLesson = unstable_cache(
    async (slug: string) => {
        const lesson = await prisma.lesson.findUnique({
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
        });

        if (!lesson || lesson.status !== "published") return null;

        const mappedArticleSlug = LESSON_TO_ARTICLE_CANONICAL_MAP[slug];
        const canonicalArticle = mappedArticleSlug
            ? await prisma.article.findFirst({
                  where: { slug: mappedArticleSlug, status: "PUBLISHED" },
                  select: { slug: true, title: true },
              })
            : null;

        const faqList = parseFaq(lesson.content);
        const lazyContent = lesson.content.replace(
            /<img\b(?![^>]*\bloading=)/gi,
            '<img loading="lazy" decoding="async"'
        );

        return {
            lesson: { ...lesson, content: lazyContent },
            canonicalArticle,
            faqList,
        };
    },
    ["public-academy-lesson"],
    { revalidate: 300, tags: ["academy-lessons", "articles"] }
);

// SSG for public lessons (gracefully falls back to on-demand rendering if DB is unreachable at build time)
export async function generateStaticParams() {
    try {
        const lessons = await prisma.lesson.findMany({
            where: {
                module: {
                    level: { accessLevel: "PUBLIC" },
                },
                status: "published",
            },
            select: { slug: true },
        });
        return lessons.map((l) => ({ slug: l.slug }));
    } catch {
        return [];
    }
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const cached = await getCachedPublicLesson(slug);

    if (!cached) {
        return {
            title: "Lesson Not Found",
            robots: { index: false, follow: false },
        };
    }

    const { lesson, canonicalArticle } = cached;
    const seoTitle = resolveSeoTitle({
        title: lesson.title,
        maxLength: 48,
    });
    const description = resolveSeoDescription({
        metaDescription: lesson.metaDescription,
        content: lesson.content,
        fallbackTitle: `${lesson.title} — ${lesson.module.level.title}`,
    });
    const canonicalPath = canonicalArticle
        ? `/articles/${canonicalArticle.slug}`
        : `/academy/lesson/${slug}`;

    return {
        title: `${seoTitle} — Academy`,
        description,
        alternates: {
            canonical: canonicalPath,
        },
        openGraph: {
            title: `${seoTitle} — Academy | TheNextTrade`,
            description,
            type: "article",
            section: lesson.module.level.title,
            images: [
                {
                    url: "/images/og-academy.png",
                    width: 1200,
                    height: 630,
                    alt: lesson.title,
                },
            ],
        },
        twitter: {
            card: "summary_large_image",
            title: `${seoTitle} — Academy`,
            description,
            images: ["/images/og-academy.png"],
        },
    };
}

export default async function PublicLessonPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    const cached = await getCachedPublicLesson(slug);

    if (!cached) return notFound();

    const { lesson, canonicalArticle, faqList } = cached;
    const level = lesson.module.level;
    const courseLessons = lesson.module.lessons;

    // Build cross-module flat list for prev/next across modules
    const allLessonsInLevel = level.modules.flatMap((m) => m.lessons);
    const globalIndex = allLessonsInLevel.findIndex((l) => l.id === lesson.id);
    const nextLesson = allLessonsInLevel[globalIndex + 1] || null;
    const prevLesson = allLessonsInLevel[globalIndex - 1] || null;

    const isPremiumLocked = level.accessLevel !== "PUBLIC";

    // For premium levels, do NOT ship the full lesson HTML to anonymous
    // visitors: compute teaser in a new object so cached lesson stays intact.
    let displayContent = lesson.content;
    if (isPremiumLocked) {
        const plainText = lesson.content
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
        const teaser =
            plainText.length > 800
                ? plainText.slice(0, 800).trimEnd() + "…"
                : plainText;
        displayContent = `<p>${teaser
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")}</p>`;
    }

    const resolvedDescription = resolveSeoDescription({
        metaDescription: lesson.metaDescription,
        content: lesson.content,
        fallbackTitle: `${lesson.title} — ${level.title}`,
    });

    const treeLessonMeta = getTreeLessonMeta(lesson.slug);
    const presetStatuses = treeLessonMeta
        ? buildPresetMasteryStatuses(treeLessonMeta.presetIds, [], {})
        : [];

    return (
        <PublicLessonView
            lesson={{ ...lesson, content: displayContent }}
            level={level}
            courseLessons={courseLessons}
            nextLesson={nextLesson}
            prevLesson={prevLesson}
            isPremiumLocked={isPremiumLocked}
            canonicalArticle={canonicalArticle}
            resolvedDescription={resolvedDescription}
            faqList={isPremiumLocked ? [] : faqList}
            treeLessonMeta={treeLessonMeta}
            presetStatuses={presetStatuses}
        />
    );
}
