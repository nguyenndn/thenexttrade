export const revalidate = 86400; // Cache sitemap statically for 24 hours

import { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { getBaseUrl } from "@/lib/url";
import { getActivePublicTradingSystems } from "@/lib/ea/public-systems.server";
import { isAcademyEnabled } from "@/app/admin/academy/actions";
import { LESSON_TO_ARTICLE_CANONICAL_MAP } from "@/config/seo-topic-map";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const baseUrl = getBaseUrl();
    const [academyEnabled, activeSystems] = await Promise.all([
        isAcademyEnabled(),
        getActivePublicTradingSystems(),
    ]);

    // 1. Static Routes - Main pages
    const mainRoutes = [
        { path: "", priority: 1.0, frequency: "daily" as const },
        { path: "/get-started", priority: 0.85, frequency: "monthly" as const },
        { path: "/about", priority: 0.8, frequency: "monthly" as const },
        ...(academyEnabled
            ? [{ path: "/academy", priority: 0.9, frequency: "weekly" as const }]
            : []),
        { path: "/knowledge", priority: 0.9, frequency: "daily" as const },
        { path: "/brokers", priority: 0.85, frequency: "weekly" as const },
        { path: "/tools", priority: 0.95, frequency: "weekly" as const },
        { path: "/trading-style", priority: 0.85, frequency: "monthly" as const },
        { path: "/trading-systems", priority: 0.85, frequency: "monthly" as const },
        { path: "/faq", priority: 0.75, frequency: "monthly" as const },
        { path: "/community", priority: 0.7, frequency: "monthly" as const },
        { path: "/contact", priority: 0.5, frequency: "yearly" as const },
        {
            path: "/knowledge/risk-management",
            priority: 0.9,
            frequency: "weekly" as const,
        },
        {
            path: "/legal/terms-of-service",
            priority: 0.3,
            frequency: "yearly" as const,
        },
        {
            path: "/legal/privacy-policy",
            priority: 0.3,
            frequency: "yearly" as const,
        },
        {
            path: "/legal/cookie-policy",
            priority: 0.3,
            frequency: "yearly" as const,
        },
    ];

    // 1b. Tool sub-pages
    const toolRoutes = [
        "/tools/position-size-calculator",
        "/tools/pip-value-calculator",
        "/tools/margin-calculator",
        "/tools/profit-loss-calculator",
        "/tools/risk-reward-calculator",
        "/tools/drawdown-calculator",
        "/tools/compounding-calculator",
        "/tools/fibonacci-calculator",
        "/tools/pivot-point-calculator",
        "/tools/leverage-calculator",
        "/tools/risk-of-ruin-calculator",
        "/tools/currency-converter",
        "/tools/currency-heat-map",
        "/tools/correlation-matrix",
        "/tools/live-market-rates",
        "/tools/economic-calendar",
        "/tools/market-hours",
    ];

    const STATIC_RELEASE_DATE = new Date("2026-10-01T00:00:00.000Z");

    const tradingSystemRoutes = activeSystems.map(
        (sys) => `/trading-systems/${sys.slug}`
    );

    const routes = [
        ...mainRoutes.map((r) => ({
            url: `${baseUrl}${r.path}`,
            lastModified: STATIC_RELEASE_DATE,
            changeFrequency: r.frequency,
            priority: r.priority,
        })),
        ...toolRoutes.map((path) => ({
            url: `${baseUrl}${path}`,
            lastModified: STATIC_RELEASE_DATE,
            changeFrequency: "weekly" as const,
            priority: 0.9,
        })),
        ...tradingSystemRoutes.map((path) => ({
            url: `${baseUrl}${path}`,
            lastModified: STATIC_RELEASE_DATE,
            changeFrequency: "monthly" as const,
            priority: 0.85,
        })),
    ];

    // 2. Fetch Articles
    const articles = await prisma.article.findMany({
        where: { status: "PUBLISHED" },
        select: {
            slug: true,
            updatedAt: true,
            category: { select: { slug: true } },
        },
        take: 5000,
    });

    const articleUrls = articles.map((article) => ({
        url: `${baseUrl}/articles/${article.slug}`,
        lastModified: article.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
    }));

    // 3. Fetch public, canonical Academy Lessons (only when Academy feature is enabled)
    const lessons = academyEnabled
        ? await prisma.lesson.findMany({
            where: {
                status: "published",
                module: {
                    level: { accessLevel: "PUBLIC" },
                },
            },
            select: {
                slug: true,
                updatedAt: true,
            },
        })
        : [];

    const lessonUrls = lessons
        .filter((lesson) => !LESSON_TO_ARTICLE_CANONICAL_MAP[lesson.slug])
        .map((lesson) => ({
            url: `${baseUrl}/academy/lesson/${lesson.slug}`,
            lastModified: lesson.updatedAt,
            changeFrequency: "monthly" as const,
            priority: 0.7,
        }));

    return [
        ...routes,
        ...articleUrls,
        ...lessonUrls,
    ];
}
