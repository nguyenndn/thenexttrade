import { CheckCircle, HelpCircle, Layers } from "lucide-react";
import type { ToolData } from "@/config/tools-data";
import { FAQAccordion } from "@/components/tools/FAQAccordion";
import { SimilarTools } from "@/components/tools/SimilarTools";
import { ToolRelatedGuides } from "@/components/tools/ToolRelatedGuides";

interface ToolSeoSectionsProps {
    tool: ToolData;
    similarTools: ToolData[];
    howToHeading?: string;
}

export function ToolSeoSections({
    tool,
    similarTools,
    howToHeading,
}: ToolSeoSectionsProps) {
    return (
        <>
            <section className="bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 rounded-xl p-6 md:p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                    <HelpCircle size={22} className="text-amber-600 dark:text-gold" />
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                        {howToHeading || `How to Use ${tool.title}`}
                    </h2>
                </div>
                <div className="space-y-4">
                    {tool.howToUse.map((step, idx) => (
                        <div key={step.step} className="flex gap-4">
                            <div className="w-7 h-7 rounded-lg bg-gold/10 border border-gold/20 text-amber-600 dark:text-gold tabular-nums font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                            </div>
                            <div>
                                <span className="font-bold text-amber-600 dark:text-gold text-sm">
                                    {step.step}
                                </span>
                                <span className="text-gray-600 dark:text-gray-400 text-sm font-semibold">
                                    {" "}
                                    — {step.detail}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-4">
                    {tool.whatIs.heading}
                </h2>
                <div className="space-y-4">
                    {tool.whatIs.paragraphs.map((paragraph, idx) => (
                        <p
                            key={idx}
                            className="text-gray-600 dark:text-gray-400 leading-relaxed font-semibold"
                        >
                            {paragraph}
                        </p>
                    ))}
                </div>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {tool.features.map((feature) => (
                        <div
                            key={feature}
                            className="flex items-center gap-2.5 p-3 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10"
                        >
                            <CheckCircle size={16} className="text-emerald-500 shrink-0" />
                            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                                {feature}
                            </span>
                        </div>
                    ))}
                </div>
            </section>

            <ToolRelatedGuides toolSlug={tool.slug} />

            <section>
                <div className="flex items-center gap-3 mb-6">
                    <Layers size={22} className="text-gold" />
                    <h2 className="text-xl font-bold text-gray-800 dark:text-white">
                        Similar Tools You Might Find Useful
                    </h2>
                </div>
                <SimilarTools tools={similarTools} />
            </section>

            <section>
                <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-6">
                    Frequently Asked Questions
                </h2>
                <FAQAccordion items={tool.faqs} />
            </section>
        </>
    );
}
