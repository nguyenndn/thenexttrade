"use client";

import Link from "next/link";
import {
    AlertTriangle,
    ArrowRight,
    BookOpen,
    CheckCircle,
    Compass,
    ListChecks,
    XCircle,
} from "lucide-react";
import type { KnowledgeTreeLessonSpec } from "@/lib/academy/knowledge-tree-curriculum";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { buttonVariants } from "@/components/ui/button-variants";
import { LessonBlueprintPanel } from "./LessonBlueprintPanel";

interface LessonInteractiveTabsProps {
    meta: KnowledgeTreeLessonSpec;
    contentHtml: string;
}

export function LessonInteractiveTabs({
    meta,
    contentHtml,
}: LessonInteractiveTabsProps) {
    return (
        <Tabs defaultValue="blueprint" tabsId={`lesson-${meta.slug}`}>
            <div className="px-3.5 sm:px-6 pt-3 pb-1 border-b border-gray-200 dark:border-white/10">
                <div className="overflow-x-auto scrollbar-hide flex">
                    <TabsList className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-1 gap-1 shrink-0">
                        {[
                            { id: "blueprint", label: "Blueprint", icon: Compass },
                            { id: "dodont", label: "Do & Don't", icon: ListChecks },
                            { id: "drill", label: "Execution Drill", icon: CheckCircle },
                            { id: "glossary", label: "Glossary", icon: BookOpen },
                        ].map((tab) => {
                            const Icon = tab.icon;
                            return (
                                <TabsTrigger
                                    key={tab.id}
                                    value={tab.id}
                                    className="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap border border-transparent hover:border-gray-200 dark:hover:border-white/10 gap-1.5"
                                    activeIndicatorClassName="!bg-gradient-to-r from-primary to-teal-500 shadow-md border-0"
                                    activeTextClassName="!text-white"
                                >
                                    <Icon size={14} className="shrink-0" />
                                    <span className="whitespace-nowrap">{tab.label}</span>
                                </TabsTrigger>
                            );
                        })}
                    </TabsList>
                </div>
            </div>

            <div className="p-3.5 sm:p-6 lg:p-8">
                <TabsContent value="blueprint" className="mt-0">
                    <LessonBlueprintPanel meta={meta} contentHtml={contentHtml} />
                </TabsContent>

                <TabsContent value="dodont" className="mt-0 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                            <CheckCircle size={16} />
                            <span>Execute This</span>
                        </div>
                        <ul className="space-y-2.5 text-xs sm:text-sm text-gray-700 dark:text-gray-200">
                            {meta.doDont.doList.map((item) => (
                                <li key={item} className="flex items-start gap-2 leading-relaxed">
                                    <CheckCircle size={14} className="text-emerald-500 shrink-0 mt-1" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm">
                            <AlertTriangle size={16} />
                            <span>Avoid This Trap</span>
                        </div>
                        <ul className="space-y-2.5 text-xs sm:text-sm text-gray-700 dark:text-gray-200">
                            {meta.doDont.dontList.map((item) => (
                                <li key={item} className="flex items-start gap-2 leading-relaxed">
                                    <XCircle size={14} className="text-rose-500 shrink-0 mt-1" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </TabsContent>

                <TabsContent value="drill" className="mt-0 space-y-4">
                    <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] p-5 space-y-4">
                        <h3 className="text-base font-bold text-gray-900 dark:text-white">
                            {meta.drill.title}
                        </h3>
                        <ol className="space-y-2.5 text-sm text-gray-700 dark:text-gray-200 list-decimal list-inside">
                            {meta.drill.tasks.map((task) => (
                                <li key={task} className="leading-relaxed">
                                    {task}
                                </li>
                            ))}
                        </ol>
                        {meta.drill.toolHref && meta.drill.toolLabel && (
                            <Link
                                href={meta.drill.toolHref}
                                className={buttonVariants({
                                    variant: "outline",
                                    size: "sm",
                                    className: "rounded-lg gap-1.5 font-bold text-xs",
                                })}
                            >
                                <span>{meta.drill.toolLabel}</span>
                                <ArrowRight size={13} />
                            </Link>
                        )}
                    </div>
                </TabsContent>

                <TabsContent value="glossary" className="mt-0 grid grid-cols-1 md:grid-cols-3 gap-3">
                    {meta.glossary.map((item) => (
                        <div
                            key={item.term}
                            className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] p-4 space-y-1.5"
                        >
                            <h4 className="text-sm font-bold text-amber-600 dark:text-gold">
                                {item.term}
                            </h4>
                            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                {item.definition}
                            </p>
                        </div>
                    ))}
                </TabsContent>
            </div>
        </Tabs>
    );
}
