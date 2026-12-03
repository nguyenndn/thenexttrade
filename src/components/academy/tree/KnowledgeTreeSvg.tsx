"use client";

import { RotateCcw, Sparkles, Sprout } from "lucide-react";
import type { KnowledgeTreeNodeState, TreeLessonStatus } from "@/lib/academy/knowledge-tree";
import { Button } from "@/components/ui/Button";
import {
    AMBIENT_MOTES,
    BRANCH_WORLD_LAYOUT,
    HEART_CORE_COORD,
    ROOT_WORLD_LAYOUT,
    WORLD_TREE_VIEWBOX,
} from "./world-tree-layout";
import {
    BranchCrestPlaque,
    CrownBloomMedallion,
    SkillGemNode,
    WorldTreeDefs,
} from "./WorldTreeGlyphs";

function gemState(lesson: TreeLessonStatus | undefined): "completed" | "available" | "locked" {
    if (!lesson) return "locked";
    if (lesson.isCompleted) return "completed";
    return lesson.isUnlocked ? "available" : "locked";
}

interface KnowledgeTreeSvgProps {
    nodes: KnowledgeTreeNodeState[];
    selectedOrder: number;
    selectedLessonSlug: string | null;
    rankTitle: string;
    totalLeavesEarned: number;
    totalLeaves: number;
    isPreviewMax: boolean;
    onSelectOrder: (order: number) => void;
    onSelectGem: (order: number, slug: string) => void;
    onTogglePreviewMax: () => void;
}

export function KnowledgeTreeSvg({
    nodes, selectedOrder, selectedLessonSlug, rankTitle,
    totalLeavesEarned, totalLeaves, isPreviewMax,
    onSelectOrder, onSelectGem, onTogglePreviewMax,
}: KnowledgeTreeSvgProps) {
    const rootNode = nodes.find((n) => n.spec.order === 1);
    const branches = nodes.filter((n) => n.spec.order >= 2);
    const { width, height } = WORLD_TREE_VIEWBOX;
    const isLit = isPreviewMax || totalLeavesEarned > 0;

    return (
        <div className="relative rounded-xl border border-gray-200 dark:border-white/10 bg-[#090F1A] shadow-md overflow-hidden">
            <div className="p-2.5 border-b border-white/10 bg-[#0D1322] flex flex-wrap items-center justify-between gap-2 sm:p-0 sm:border-0 sm:bg-transparent sm:absolute sm:top-3 sm:inset-x-3 z-10 sm:pointer-events-none">
                <div className="pointer-events-auto inline-flex items-center gap-2 rounded-lg bg-[#0D1322]/85 backdrop-blur-md border border-white/15 px-3 py-1.5 text-xs">
                    <Sprout size={14} className="text-emerald-400 shrink-0" />
                    <span className="font-bold text-white">{isPreviewMax ? "Golden Canopy (Preview)" : rankTitle}</span>
                    <span className="text-white/40">·</span>
                    <span className="font-bold text-amber-300 tabular-nums">{totalLeavesEarned}/{totalLeaves} Spirit Gems</span>
                </div>
                <Button
                    type="button"
                    size="sm"
                    variant={isPreviewMax ? "primary" : "outline"}
                    onClick={onTogglePreviewMax}
                    className={isPreviewMax ? "pointer-events-auto rounded-lg text-xs font-bold gap-1.5 shadow-sm" : "pointer-events-auto rounded-lg text-xs font-bold gap-1.5 bg-[#0D1322]/85 text-white border-white/20 hover:bg-[#151925]"}
                >
                    {isPreviewMax ? <RotateCcw size={13} /> : <Sparkles size={13} className="text-amber-400" />}
                    <span>{isPreviewMax ? "Back to My Tree" : "Preview Max Bloom"}</span>
                </Button>
            </div>

            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block select-none" role="img" aria-label="Interactive Mythic World Tree">
                <WorldTreeDefs />
                <image href="/images/academy/world-tree-sanctuary.webp" x={0} y={0} width={width} height={height} preserveAspectRatio="xMidYMid slice" className={isLit ? "opacity-100 transition-opacity duration-500" : "opacity-85 transition-opacity duration-500"} />
                <rect x={0} y={0} width={width} height={height} fill="url(#tree-vignette)" pointerEvents="none" />

                {AMBIENT_MOTES.map((m) => (
                    <circle key={`${m.x}-${m.y}`} cx={m.x} cy={m.y} r={m.r} fill={m.tone === "gold" ? "#FDE68A" : "#6EE7B7"} fillOpacity={isLit ? 0.72 : 0.35} pointerEvents="none" />
                ))}

                {ROOT_WORLD_LAYOUT.sapPaths.map((d, idx) => {
                    const active = gemState(rootNode?.lessons[idx]) !== "locked";
                    return (
                        <path key={d} d={d} fill="none" strokeLinecap="round" stroke={active ? "#10B981" : "rgba(255,255,255,0.14)"} strokeOpacity={active ? 0.75 : 0.4} strokeWidth={active ? 4.5 : 2.5} strokeDasharray={active ? undefined : "6 6"} filter={active ? "url(#tree-glow)" : undefined} />
                    );
                })}

                {branches.map((branch) => {
                    const layout = BRANCH_WORLD_LAYOUT[branch.spec.order];
                    if (!layout) return null;
                    const active = branch.isUnlocked;
                    return (
                        <path key={branch.spec.id} d={layout.sapPath} fill="none" strokeLinecap="round" stroke={branch.bloomState === "blooming" ? "#F59E0B" : active ? "url(#sap-active-grad)" : "rgba(255,255,255,0.14)"} strokeOpacity={active ? 0.85 : 0.4} strokeWidth={active ? 5 : 2.5} strokeDasharray={active ? undefined : "7 7"} filter={active ? "url(#tree-glow)" : undefined} />
                    );
                })}

                <g role="button" tabIndex={0} aria-label="Select Heart Core Roots" onClick={() => onSelectOrder(1)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelectOrder(1)} className="cursor-pointer focus:outline-none">
                    <circle cx={HEART_CORE_COORD[0]} cy={HEART_CORE_COORD[1]} r={isLit ? 22 : 16} fill={isLit ? "#10B981" : "#334155"} fillOpacity={0.25} />
                    <circle cx={HEART_CORE_COORD[0]} cy={HEART_CORE_COORD[1]} r={11} fill={isLit ? "url(#emerald-gem-grad)" : "url(#locked-gem-grad)"} stroke={selectedOrder === 1 ? "#FDE68A" : "#A7F3D0"} strokeWidth={selectedOrder === 1 ? 2.5 : 1.5} filter={isLit ? "url(#tree-glow)" : undefined} />
                </g>

                {ROOT_WORLD_LAYOUT.gemCoords.map(([gx, gy], idx) => {
                    const lesson = rootNode?.lessons[idx];
                    return (
                        <SkillGemNode key={lesson?.slug ?? idx} x={gx} y={gy} index={idx} title={lesson?.title ?? `Root ${idx + 1}`} status={gemState(lesson)} isFocused={lesson?.slug === selectedLessonSlug} leafAngle={idx < 2 ? -25 : 25} onSelect={() => lesson && onSelectGem(1, lesson.slug)} />
                    );
                })}
                <BranchCrestPlaque x={ROOT_WORLD_LAYOUT.crestCoord[0]} y={ROOT_WORLD_LAYOUT.crestCoord[1]} label="Roots & Trunk" completed={rootNode?.completedLessons ?? 0} total={rootNode?.totalLessons ?? 4} isSelected={selectedOrder === 1} isUnlocked={true} onSelect={() => onSelectOrder(1)} />

                {branches.map((branch) => {
                    const layout = BRANCH_WORLD_LAYOUT[branch.spec.order];
                    if (!layout) return null;
                    return (
                        <g key={branch.spec.id}>
                            <CrownBloomMedallion x={layout.crownCoord[0]} y={layout.crownCoord[1]} state={branch.bloomState} isSelected={selectedOrder === branch.spec.order} />
                            {layout.gemCoords.map(([gx, gy], idx) => {
                                const lesson = branch.lessons[idx];
                                return (
                                    <SkillGemNode key={lesson?.slug ?? idx} x={gx} y={gy} index={idx} title={lesson?.title ?? `Lesson ${idx + 1}`} status={gemState(lesson)} isFocused={lesson?.slug === selectedLessonSlug} leafAngle={layout.leafAngles[idx] ?? 0} onSelect={() => lesson && onSelectGem(branch.spec.order, lesson.slug)} />
                                );
                            })}
                            <BranchCrestPlaque x={layout.crestCoord[0]} y={layout.crestCoord[1]} label={branch.spec.shortLabel} completed={branch.completedLessons} total={branch.totalLessons} isSelected={selectedOrder === branch.spec.order} isUnlocked={branch.isUnlocked} onSelect={() => onSelectOrder(branch.spec.order)} />
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}
