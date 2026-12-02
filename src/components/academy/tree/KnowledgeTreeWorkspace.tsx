"use client";

import { useState } from "react";
import { Flower2, Sprout, Swords, TreeDeciduous } from "lucide-react";
import type { KnowledgeTreeState } from "@/lib/academy/knowledge-tree";
import { Button } from "@/components/ui/Button";
import { buildPreviewMaxNodes } from "./world-tree-layout";
import { KnowledgeTreeSvg } from "./KnowledgeTreeSvg";
import { SelectedGemHudBar } from "./SelectedGemHudBar";
import { BranchDetailPanel } from "./BranchDetailPanel";

interface KnowledgeTreeWorkspaceProps {
    treeState: KnowledgeTreeState;
    basePath: string;
    isGuest?: boolean;
}

export function KnowledgeTreeWorkspace({
    treeState,
    basePath,
    isGuest = false,
}: KnowledgeTreeWorkspaceProps) {
    const defaultOrder = treeState.nodes.find((n) => n.isUnlocked && !n.isCompleted)?.spec.order ?? 1;
    const defaultNode = treeState.nodes.find((n) => n.spec.order === defaultOrder) ?? treeState.nodes[0];

    const [selectedOrder, setSelectedOrder] = useState<number>(defaultOrder);
    const [selectedLessonSlug, setSelectedLessonSlug] = useState<string | null>(
        treeState.nextActionLesson?.slug ?? defaultNode?.lessons[0]?.slug ?? null
    );
    const [isPreviewMax, setIsPreviewMax] = useState(false);

    const activeNode = treeState.nodes.find((n) => n.spec.order === selectedOrder) ?? treeState.nodes[0];
    const displayNodes = isPreviewMax ? buildPreviewMaxNodes(treeState.nodes) : treeState.nodes;
    const activeIndex = activeNode ? Math.max(0, activeNode.lessons.findIndex((l) => l.slug === selectedLessonSlug)) : 0;
    const activeLesson = activeNode?.lessons[activeIndex] ?? activeNode?.lessons[0];

    const handleSelectOrder = (order: number) => {
        setSelectedOrder(order);
        const node = treeState.nodes.find((n) => n.spec.order === order);
        const focusLesson = node?.lessons.find((l) => l.isUnlocked && !l.isCompleted) ?? node?.lessons[0];
        setSelectedLessonSlug(focusLesson?.slug ?? null);
    };

    const handleSelectGem = (order: number, slug: string) => {
        setSelectedOrder(order);
        setSelectedLessonSlug(slug);
    };

    const metrics = [
        { label: "Tree Stage", value: treeState.rankTitle, icon: TreeDeciduous, badgeCls: "bg-amber-500/10 text-amber-600 dark:text-gold", valueCls: "text-gray-900 dark:text-white truncate" },
        { label: "Emerald Leaves", value: `${treeState.totalLeavesEarned} / ${treeState.totalLeaves}`, icon: Sprout, badgeCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", valueCls: "text-gray-900 dark:text-white tabular-nums" },
        { label: "Strategies Claimed", value: `${treeState.totalStrategiesClaimed} / ${treeState.totalBranchStrategies}`, icon: Swords, badgeCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", valueCls: "text-gray-900 dark:text-white tabular-nums" },
        { label: "Gold Blooms (5+ Trades)", value: `${treeState.totalBlooms} / 4 Branches`, icon: Flower2, badgeCls: "bg-amber-500/15 text-amber-600 dark:text-gold", valueCls: "text-amber-600 dark:text-gold tabular-nums" },
    ];

    return (
        <section className="space-y-4">
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] shadow-sm overflow-hidden">
                <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-gray-200/70 dark:divide-white/10">
                    {metrics.map((m) => {
                        const Icon = m.icon;
                        return (
                            <div key={m.label} className="px-4 py-3 flex items-center gap-3 min-w-0">
                                <div className={`p-2 rounded-lg shrink-0 ${m.badgeCls}`}><Icon size={18} /></div>
                                <div className="min-w-0">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 block">{m.label}</span>
                                    <span className={`text-sm font-bold block ${m.valueCls}`}>{m.value}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-1">
                {treeState.nodes.map((node) => (
                    <Button
                        key={node.spec.id}
                        type="button"
                        size="sm"
                        variant={node.spec.order === selectedOrder ? "primary" : "outline"}
                        onClick={() => handleSelectOrder(node.spec.order)}
                        className="rounded-lg shrink-0 whitespace-nowrap gap-1.5 text-xs font-bold tabular-nums"
                    >
                        <span>{node.spec.shortLabel}</span>
                        <span className="opacity-80">{node.completedLessons}/{node.totalLessons}</span>
                    </Button>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-7 flex flex-col justify-between gap-3">
                    <KnowledgeTreeSvg
                        nodes={displayNodes}
                        selectedOrder={selectedOrder}
                        selectedLessonSlug={activeLesson?.slug ?? null}
                        rankTitle={treeState.rankTitle}
                        totalLeavesEarned={isPreviewMax ? treeState.totalLeaves : treeState.totalLeavesEarned}
                        totalLeaves={treeState.totalLeaves}
                        isPreviewMax={isPreviewMax}
                        onSelectOrder={handleSelectOrder}
                        onSelectGem={handleSelectGem}
                        onTogglePreviewMax={() => setIsPreviewMax((v) => !v)}
                    />
                    {activeNode && (
                        <SelectedGemHudBar
                            node={activeNode}
                            lesson={activeLesson}
                            lessonIndex={activeIndex}
                            basePath={basePath}
                            isGuest={isGuest}
                        />
                    )}
                </div>

                <div className="lg:col-span-5">
                    {activeNode && (
                        <BranchDetailPanel
                            node={activeNode}
                            basePath={basePath}
                            isGuest={isGuest}
                            selectedLessonSlug={activeLesson?.slug ?? null}
                            onSelectLesson={(slug) => setSelectedLessonSlug(slug)}
                        />
                    )}
                </div>
            </div>
        </section>
    );
}
