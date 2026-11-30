import Link from "next/link";
import { unstable_cache } from "next/cache";
import { SafeImage } from "@/components/ui/SafeImage";
import { Calendar } from "lucide-react";
import { prisma } from "@/lib/prisma"; // Assumes server component usage

interface RelatedArticle {
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    thumbnail: string | null;
    createdAt: Date;
}

const getCachedRelatedArticles = unstable_cache(
    async (currentArticleId: string, categoryId?: string): Promise<RelatedArticle[]> => {
        // Primary: same category articles first
        const sameCategoryArticles = categoryId
            ? await prisma.article.findMany({
                  where: {
                      categoryId,
                      id: { not: currentArticleId },
                      status: "PUBLISHED",
                  },
                  take: 3,
                  orderBy: { createdAt: "desc" },
                  select: {
                      id: true,
                      title: true,
                      slug: true,
                      excerpt: true,
                      thumbnail: true,
                      createdAt: true,
                  },
              })
            : [];

        if (sameCategoryArticles.length >= 3) {
            return sameCategoryArticles.slice(0, 3);
        }

        const existingIds = [
            currentArticleId,
            ...sameCategoryArticles.map((a) => a.id),
        ];
        const recentFallback = await prisma.article.findMany({
            where: {
                id: { notIn: existingIds },
                status: "PUBLISHED",
            },
            take: 3 - sameCategoryArticles.length,
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                title: true,
                slug: true,
                excerpt: true,
                thumbnail: true,
                createdAt: true,
            },
        });
        return [...sameCategoryArticles, ...recentFallback];
    },
    ["related-articles-bottom"],
    { revalidate: 300, tags: ["articles"] }
);

interface RelatedArticlesBottomProps {
    categoryId?: string;
    currentArticleId: string;
    initialArticles?: RelatedArticle[];
}

export default async function RelatedArticlesBottom({
    categoryId,
    currentArticleId,
    initialArticles,
}: RelatedArticlesBottomProps) {
    // Strategy: fetch more candidates from same category, then supplement with popular articles
    const articles =
        initialArticles ??
        (await getCachedRelatedArticles(currentArticleId, categoryId));

    if (articles.length === 0) return null;

    return (
        <div className="mt-8 pt-8 border-t border-dashboard">
            <h3 className="text-xl font-black text-gray-700 dark:text-white mb-6 tracking-tight text-center relative inline-block pl-3 before:content-[''] before:absolute before:left-0 before:top-0.5 before:bottom-0.5 before:w-1 before:bg-gold before:rounded-full mx-auto block w-fit">
                You Might Also Like
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {articles.map((article) => (
                    <Link
                        key={article.id}
                        href={`/articles/${article.slug}`}
                        className="group bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard shadow-sm hover:shadow-md transition-shadow overflow-hidden"
                    >
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-gray-200 dark:bg-gray-800">
                            {article.thumbnail ? (
                                <SafeImage
                                    src={article.thumbnail}
                                    alt={article.title}
                                    fill
                                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                                    sizes="(max-width: 768px) 100vw, 33vw"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">
                                    No Img
                                </div>
                            )}
                        </div>

                        <div className="p-4">
                            <h4 className="font-bold text-sm text-gray-700 dark:text-gray-100 leading-snug group-hover:text-gold transition-colors mb-2 line-clamp-2">
                                {article.title}
                            </h4>
                            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-gray-500">
                                <Calendar size={12} />
                                <span>
                                    {new Date(
                                        article.createdAt
                                    ).toLocaleDateString("en-US", {
                                        month: "short",
                                        day: "numeric",
                                        year: "numeric",
                                        timeZone: "UTC",
                                    })}
                                </span>
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}
