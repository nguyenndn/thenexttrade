"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, ChevronUp, Search } from "lucide-react";
import type { AcademyLevelInput } from "@/lib/academy/knowledge-tree";
import { Button } from "@/components/ui/Button";
import { PremiumInput } from "@/components/ui/PremiumInput";

interface ReferenceLibrarySectionProps {
    libraryLevels: readonly AcademyLevelInput[];
    basePath: string;
    isGuest?: boolean;
}

export function ReferenceLibrarySection({ libraryLevels, basePath, isGuest = false }: ReferenceLibrarySectionProps) {
    const [expanded, setExpanded] = useState(false);
    const [query, setQuery] = useState("");
    const [selectedLevelId, setSelectedLevelId] = useState<string>("ALL");

    const lessonCount = useMemo(
        () => libraryLevels.reduce((s, lvl) => s + lvl.modules.reduce((mS, m) => mS + m.lessons.length, 0), 0),
        [libraryLevels]
    );

    const flatEntries = useMemo(() => {
        const q = query.trim().toLowerCase();
        const items: { id: string; slug: string; title: string; levelTitle: string }[] = [];
        for (const lvl of libraryLevels) {
            if (selectedLevelId !== "ALL" && lvl.id !== selectedLevelId) continue;
            for (const mod of lvl.modules) {
                for (const lesson of mod.lessons) {
                    if (q && !lesson.title.toLowerCase().includes(q) && !mod.title.toLowerCase().includes(q) && !lvl.title.toLowerCase().includes(q)) continue;
                    items.push({ id: lesson.id, slug: lesson.slug, title: lesson.title, levelTitle: lvl.title });
                }
            }
        }
        return items;
    }, [libraryLevels, query, selectedLevelId]);

    if (libraryLevels.length === 0) return null;
    const lessonBase = isGuest ? "/academy/lesson" : `${basePath}/lessons`;

    return (
        <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <BookOpen size={17} className="text-amber-600 dark:text-gold shrink-0" />
                        <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">A-Z Forex Reference Library</h2>
                        <span className="px-2 py-0.5 rounded-lg bg-gray-100 dark:bg-white/5 text-xs font-bold tabular-nums text-gray-600 dark:text-gray-300 shrink-0 whitespace-nowrap">
                            {lessonCount} topics
                        </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        Direct lookup archive covering currency terminology, chart basics, indicators, and macro definitions.
                    </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setExpanded((prev) => !prev)} className="rounded-lg gap-1.5 shrink-0 font-bold text-xs whitespace-nowrap">
                    <span>{expanded ? "Hide Archive" : "Browse Reference Archive"}</span>
                    {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </Button>
            </div>
            {expanded && (
                <div className="border-t border-gray-200 dark:border-white/10 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
                        <div className="w-full sm:max-w-xs">
                            <PremiumInput icon={Search} aria-label="Filter reference archive topics" value={query} onChange={(e) => setQuery(e.target.value)} className="py-2 text-xs sm:text-sm" />
                        </div>
                        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1">
                            <Button type="button" size="sm" variant={selectedLevelId === "ALL" ? "primary" : "outline"} onClick={() => setSelectedLevelId("ALL")} className="rounded-lg text-xs font-bold whitespace-nowrap">
                                All Topics
                            </Button>
                            {libraryLevels.map((lvl) => (
                                <Button key={lvl.id} type="button" size="sm" variant={selectedLevelId === lvl.id ? "primary" : "outline"} onClick={() => setSelectedLevelId(lvl.id)} className="rounded-lg text-xs font-bold whitespace-nowrap">
                                    {lvl.title}
                                </Button>
                            ))}
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                        {flatEntries.map((item) => (
                            <Link key={item.id} href={`${lessonBase}/${item.slug}`} className="rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] p-3 hover:border-amber-500/40 transition-colors">
                                <p className="text-xs font-bold text-gray-900 dark:text-white line-clamp-1">{item.title}</p>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate mt-1">{item.levelTitle}</p>
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
