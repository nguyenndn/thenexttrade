import {
    KNOWLEDGE_TREE_LESSONS,
    KNOWLEDGE_TREE_NODES,
    type KnowledgeTreeLessonSpec,
    type KnowledgeTreeNodeSpec,
} from "./knowledge-tree-curriculum";
import {
    getAllStrategyMatchKeys,
    getPlaybookPresetById,
    stripStrategyNumberPrefix,
    type PlaybookPreset,
} from "@/lib/strategies/playbook-presets";

export const LEGACY_LIBRARY_MIN_ORDER = 100;
export const BLOOM_REQUIRED_TRADES = 5;

export type BranchBloomState = "dormant" | "budding" | "blooming";

export type TreeRankTitle =
    | "Dormant Seed"
    | "Rooting Sprout"
    | "Grounded Sapling"
    | "Branching Canopy"
    | "Flowering Edge"
    | "Golden Canopy";

export interface AcademyLevelLessonInput {
    id: string;
    title: string;
    slug: string;
    duration: number | null;
}

export interface AcademyLevelModuleInput {
    id: string;
    title: string;
    lessons: AcademyLevelLessonInput[];
}

export interface AcademyLevelInput {
    id: string;
    title: string;
    description: string | null;
    order: number;
    modules: AcademyLevelModuleInput[];
}

export interface UserStrategySummary {
    id: string;
    name: string;
}

export interface PresetMasteryStatus {
    preset: PlaybookPreset;
    isClaimed: boolean;
    claimedStrategyName: string | null;
    tradeCount: number;
    requiredTrades: number;
}

export interface TreeLessonStatus {
    id: string;
    slug: string;
    title: string;
    duration: number;
    isCompleted: boolean;
    isUnlocked: boolean;
    presetIds: string[];
}

export interface KnowledgeTreeNodeState {
    spec: KnowledgeTreeNodeSpec;
    levelId: string | null;
    completedLessons: number;
    totalLessons: number;
    isUnlocked: boolean;
    isCompleted: boolean;
    bloomState: BranchBloomState;
    bestTradeCount: number;
    claimedPresetCount: number;
    linkedPresets: PresetMasteryStatus[];
    lessons: TreeLessonStatus[];
}

export interface KnowledgeTreeState {
    nodes: KnowledgeTreeNodeState[];
    totalLeavesEarned: number;
    totalLeaves: number;
    totalStrategiesClaimed: number;
    totalBranchStrategies: number;
    totalBuds: number;
    totalBlooms: number;
    rankTitle: TreeRankTitle;
    nextActionLesson: {
        slug: string;
        title: string;
        nodeTitle: string;
        duration: number;
    } | null;
}

function normalizeStrategyKey(name: string): string {
    return stripStrategyNumberPrefix(name).trim().toLowerCase();
}

export function matchPresetToUserStrategy(
    presetName: string,
    userStrategies: readonly UserStrategySummary[]
): UserStrategySummary | undefined {
    const targetKeys = getAllStrategyMatchKeys(presetName);
    const exact = userStrategies.find((s) =>
        getAllStrategyMatchKeys(s.name).some((k) => targetKeys.includes(k))
    );
    if (exact) return exact;
    return userStrategies.find((s) => {
        const lower = s.name.trim().toLowerCase();
        const base = normalizeStrategyKey(s.name);
        return targetKeys.some((t) => lower.startsWith(`${t} (copy`) || base.startsWith(`${t} (copy`));
    });
}

export function countTradesForPreset(
    presetName: string,
    userStrategies: readonly UserStrategySummary[],
    tradeCountsByStrategyName: Record<string, number>
): number {
    const normalizedMap = new Map<string, number>();
    for (const [name, count] of Object.entries(tradeCountsByStrategyName)) {
        const key = name.trim().toLowerCase();
        normalizedMap.set(key, (normalizedMap.get(key) ?? 0) + count);
    }

    const targetKeys = getAllStrategyMatchKeys(presetName);
    let total = 0;

    for (const strategy of userStrategies) {
        const nameLower = strategy.name.trim().toLowerCase();
        const nameBase = normalizeStrategyKey(strategy.name);
        const matches = targetKeys.some(
            (t) => nameLower === t || nameBase === t || nameLower.startsWith(`${t} (copy`) || nameBase.startsWith(`${t} (copy`)
        );
        if (matches) {
            total += normalizedMap.get(nameLower) ?? 0;
        }
    }

    return total;
}

export function buildPresetMasteryStatuses(
    presetIds: readonly string[],
    userStrategies: readonly UserStrategySummary[],
    tradeCountsByStrategyName: Record<string, number>
): PresetMasteryStatus[] {
    const statuses: PresetMasteryStatus[] = [];
    for (const id of presetIds) {
        const preset = getPlaybookPresetById(id);
        if (!preset) continue;
        const matched = matchPresetToUserStrategy(preset.name, userStrategies);
        const tradeCount = matched
            ? countTradesForPreset(
                  preset.name,
                  userStrategies,
                  tradeCountsByStrategyName
              )
            : 0;
        statuses.push({
            preset,
            isClaimed: !!matched,
            claimedStrategyName: matched?.name ?? null,
            tradeCount,
            requiredTrades: BLOOM_REQUIRED_TRADES,
        });
    }
    return statuses;
}

function collectBranchPresetIds(nodeOrder: number): string[] {
    const seen = new Set<string>();
    for (const lesson of KNOWLEDGE_TREE_LESSONS) {
        if (lesson.levelOrder !== nodeOrder) continue;
        for (const id of lesson.presetIds) {
            seen.add(id);
        }
    }
    return Array.from(seen);
}

function computeRankTitle(
    rootCompleted: boolean,
    totalLeavesEarned: number,
    totalBlooms: number
): TreeRankTitle {
    if (totalBlooms >= 4) return "Golden Canopy";
    if (totalBlooms >= 1) return "Flowering Edge";
    if (totalLeavesEarned >= 10) return "Branching Canopy";
    if (rootCompleted) return "Grounded Sapling";
    if (totalLeavesEarned >= 1) return "Rooting Sprout";
    return "Dormant Seed";
}

export function computeKnowledgeTreeState(params: {
    treeLevels: readonly AcademyLevelInput[];
    completedLessonIds: readonly string[];
    userStrategies: readonly UserStrategySummary[];
    tradeCountsByStrategyName: Record<string, number>;
    isGuest?: boolean;
}): KnowledgeTreeState {
    const {
        treeLevels,
        completedLessonIds,
        userStrategies,
        tradeCountsByStrategyName,
        isGuest = false,
    } = params;

    const completedSet = new Set(completedLessonIds);
    const levelByOrder = new Map<number, AcademyLevelInput>(
        treeLevels.map((level) => [level.order, level])
    );
    const lessonMetaBySlug = new Map<string, KnowledgeTreeLessonSpec>(
        KNOWLEDGE_TREE_LESSONS.map((l) => [l.slug, l])
    );

    const rootLevel = levelByOrder.get(1);
    const rootLessonsFlat =
        rootLevel?.modules.flatMap((mod) => mod.lessons) ?? [];
    const rootCompleted =
        rootLessonsFlat.length > 0 &&
        rootLessonsFlat.every((l) => completedSet.has(l.id));

    let totalLeavesEarned = 0;
    let totalLeaves = 0;
    let totalBuds = 0;
    let totalBlooms = 0;
    const claimedPresetIds = new Set<string>();
    const allBranchPresetIds = new Set<string>();

    let nextActionLesson: KnowledgeTreeState["nextActionLesson"] = null;

    const nodes: KnowledgeTreeNodeState[] = KNOWLEDGE_TREE_NODES.map((spec) => {
        const level = levelByOrder.get(spec.order);
        const flatLessons = level
            ? level.modules.flatMap((mod) => mod.lessons)
            : KNOWLEDGE_TREE_LESSONS.filter((l) => l.levelOrder === spec.order).map(
                  (l) => ({
                      id: l.slug,
                      slug: l.slug,
                      title: l.title,
                      duration: l.duration,
                  })
              );

        const isUnlocked =
            isGuest || spec.order === 1 ? true : rootCompleted;

        const lessons: TreeLessonStatus[] = flatLessons.map((lesson, idx) => {
            const isCompleted = completedSet.has(lesson.id);
            const allPrevDone = flatLessons
                .slice(0, idx)
                .every((prev) => completedSet.has(prev.id));
            const lessonUnlocked = isGuest
                ? true
                : isUnlocked && (isCompleted || allPrevDone);
            const meta = lessonMetaBySlug.get(lesson.slug);
            const duration = lesson.duration ?? meta?.duration ?? 5;

            if (!nextActionLesson && lessonUnlocked && !isCompleted) {
                nextActionLesson = {
                    slug: lesson.slug,
                    title: lesson.title,
                    nodeTitle: spec.title,
                    duration,
                };
            }

            return {
                id: lesson.id,
                slug: lesson.slug,
                title: lesson.title,
                duration,
                isCompleted,
                isUnlocked: lessonUnlocked,
                presetIds: meta?.presetIds ?? [],
            };
        });

        const completedCount = lessons.filter((l) => l.isCompleted).length;
        const isCompleted =
            lessons.length > 0 && completedCount === lessons.length;

        totalLeaves += lessons.length;
        totalLeavesEarned += completedCount;

        const presetIds = collectBranchPresetIds(spec.order);
        for (const id of presetIds) allBranchPresetIds.add(id);

        const linkedPresets = buildPresetMasteryStatuses(
            presetIds,
            userStrategies,
            tradeCountsByStrategyName
        );
        const claimed = linkedPresets.filter((p) => p.isClaimed);
        for (const p of claimed) claimedPresetIds.add(p.preset.id);

        const bestTradeCount = claimed.reduce(
            (best, item) => Math.max(best, item.tradeCount),
            0
        );

        let bloomState: BranchBloomState = "dormant";
        if (spec.kind === "branch" && isCompleted && claimed.length > 0) {
            bloomState =
                bestTradeCount >= BLOOM_REQUIRED_TRADES
                    ? "blooming"
                    : "budding";
        }

        if (bloomState === "budding") totalBuds++;
        if (bloomState === "blooming") totalBlooms++;

        return {
            spec,
            levelId: level?.id ?? null,
            completedLessons: completedCount,
            totalLessons: lessons.length,
            isUnlocked,
            isCompleted,
            bloomState,
            bestTradeCount,
            claimedPresetCount: claimed.length,
            linkedPresets,
            lessons,
        };
    });

    return {
        nodes,
        totalLeavesEarned,
        totalLeaves,
        totalStrategiesClaimed: claimedPresetIds.size,
        totalBranchStrategies: allBranchPresetIds.size,
        totalBuds,
        totalBlooms,
        rankTitle: computeRankTitle(
            rootCompleted,
            totalLeavesEarned,
            totalBlooms
        ),
        nextActionLesson,
    };
}
