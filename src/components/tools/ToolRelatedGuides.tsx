import Link from "next/link";
import { unstable_cache } from "next/cache";
import { BookOpen, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { TOOL_RELATED_ARTICLE_SLUGS } from "@/config/seo-topic-map";

const getRelatedArticlesForTool = unstable_cache(
    async (slugsKey: string) => {
        const slugs = slugsKey ? slugsKey.split(",") : [];
        if (slugs.length === 0 || !prisma.article?.findMany) return [];

        const rows = await prisma.article.findMany({
            where: {
                slug: { in: slugs },
                status: "PUBLISHED",
            },
            select: {
                id: true,
                slug: true,
                title: true,
                category: { select: { name: true } },
            },
        });

        const bySlug = new Map(rows.map((r) => [r.slug, r]));
        return slugs
            .map((slug) => bySlug.get(slug))
            .filter((item): item is NonNullable<typeof item> => Boolean(item));
    },
    ["tool-related-guides"],
    { revalidate: 3600, tags: ["articles"] }
);

interface ToolRelatedGuidesProps {
    toolSlug: string;
}

export async function ToolRelatedGuides({ toolSlug }: ToolRelatedGuidesProps) {
    const slugs = TOOL_RELATED_ARTICLE_SLUGS[toolSlug] || [];
    if (slugs.length === 0) return null;

    let guides: Awaited<ReturnType<typeof getRelatedArticlesForTool>> = [];
    try {
        guides = await getRelatedArticlesForTool(slugs.join(","));
    } catch {
        return null;
    }

    if (guides.length === 0) return null;

    return (
        <section className="mb-16" aria-labelledby="related-guides-heading">
            <div className="flex items-center gap-3 mb-6">
                <BookOpen size={22} className="text-amber-600 dark:text-gold" />
                <h2
                    id="related-guides-heading"
                    className="text-xl font-bold text-gray-800 dark:text-white"
                >
                    Related Guides &amp; Playbooks
                </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {guides.map((guide) => (
                    <Link
                        key={guide.id}
                        href={`/articles/${guide.slug}`}
                        className="group flex items-center justify-between gap-4 p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 hover:border-gold/50 transition-all duration-200 shadow-sm hover:shadow-md"
                    >
                        <div className="min-w-0">
                            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-gold mb-1">
                                {guide.category.name}
                            </span>
                            <p className="text-sm font-bold text-gray-800 dark:text-white group-hover:text-amber-600 dark:group-hover:text-gold transition-colors line-clamp-2">
                                {guide.title}
                            </p>
                        </div>
                        <ArrowRight
                            size={15}
                            className="text-gray-400 group-hover:text-amber-600 dark:group-hover:text-gold shrink-0 transition-transform group-hover:translate-x-0.5"
                        />
                    </Link>
                ))}
            </div>
        </section>
    );
}
