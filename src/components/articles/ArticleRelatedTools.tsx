import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { getToolBySlug, type ToolData } from "@/config/tools-data";
import { getToolsForArticleSlug } from "@/config/seo-topic-map";

interface ArticleRelatedToolsProps {
    slug: string;
}

export function ArticleRelatedTools({ slug }: ArticleRelatedToolsProps) {
    const toolSlugs = getToolsForArticleSlug(slug);
    const tools = toolSlugs
        .map((toolSlug) => getToolBySlug(toolSlug))
        .filter((tool): tool is ToolData => Boolean(tool))
        .slice(0, 3);

    if (tools.length === 0) return null;

    return (
        <section className="mt-8 pt-8 border-t border-dashboard">
            <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center text-amber-600 dark:text-gold shrink-0">
                    <Calculator size={16} />
                </div>
                <div>
                    <h3 className="text-base font-black text-gray-800 dark:text-white tracking-tight">
                        Apply This in Live Trading — Free Calculators
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                        Verify lot sizing, pip exposure, and margin requirements before executing your next setup.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {tools.map((tool) => (
                    <Link
                        key={tool.slug}
                        href={`/tools/${tool.slug}`}
                        className="group flex items-center gap-3 p-3.5 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 hover:border-gold/50 transition-all shadow-sm"
                    >
                        <div className="w-9 h-9 rounded-lg bg-gold/10 text-amber-600 dark:text-gold border border-gold/20 flex items-center justify-center shrink-0">
                            <tool.icon size={17} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-gray-800 dark:text-white group-hover:text-amber-600 dark:group-hover:text-gold transition-colors truncate">
                                {tool.shortTitle}
                            </p>
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                                {tool.title}
                            </p>
                        </div>
                        <ArrowRight
                            size={13}
                            className="text-gray-400 group-hover:text-amber-600 dark:group-hover:text-gold shrink-0"
                        />
                    </Link>
                ))}
            </div>
        </section>
    );
}
