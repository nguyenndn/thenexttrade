import { describe, expect, it } from "vitest";
import {
    BLOOM_REQUIRED_TRADES,
    computeKnowledgeTreeState,
    matchPresetToUserStrategy,
    type AcademyLevelInput,
} from "./knowledge-tree";
import {
    KNOWLEDGE_TREE_LESSONS,
    KNOWLEDGE_TREE_MODULES,
    KNOWLEDGE_TREE_NODES,
} from "./knowledge-tree-curriculum";
import { getPlaybookPresetById } from "@/lib/strategies/playbook-presets";

const BANNED_AI_CLICHES = [
    "unlock your potential",
    "elevate your trading journey",
    "master the art of",
    "deep dive",
    "delve into",
    "seamlessly integrate",
    "game-changing",
    "revolutionize",
    "supercharge",
    "empowering traders worldwide",
    "a testament to",
    "beacon of hope",
];

function buildMockTreeLevels(): AcademyLevelInput[] {
    return KNOWLEDGE_TREE_NODES.map((node) => {
        const mods = KNOWLEDGE_TREE_MODULES.filter(
            (m) => m.levelOrder === node.order
        );
        return {
            id: `lvl-${node.order}`,
            title: node.title,
            description: node.subtitle,
            order: node.order,
            modules: mods.map((m) => ({
                id: `mod-${node.order}-${m.order}`,
                title: m.title,
                lessons: KNOWLEDGE_TREE_LESSONS.filter(
                    (l) => l.levelOrder === node.order && l.moduleOrder === m.order
                ).map((l) => ({
                    id: `id-${l.slug}`,
                    title: l.title,
                    slug: l.slug,
                    duration: l.duration,
                })),
            })),
        };
    });
}

describe("Knowledge Tree Curriculum & Mastery Engine", () => {
    it("ships 5 tree nodes, 10 modules, and 20 valid practical lessons", () => {
        expect(KNOWLEDGE_TREE_NODES).toHaveLength(5);
        expect(KNOWLEDGE_TREE_MODULES).toHaveLength(10);
        expect(KNOWLEDGE_TREE_LESSONS).toHaveLength(20);

        for (const lesson of KNOWLEDGE_TREE_LESSONS) {
            expect(lesson.slug.startsWith("tnt-")).toBe(true);
            expect(lesson.quickQuiz).toHaveLength(3);
            for (const q of lesson.quickQuiz) {
                expect(q.options).toHaveLength(4);
                expect(q.correctIndex).toBeGreaterThanOrEqual(0);
                expect(q.correctIndex).toBeLessThan(4);
            }
            for (const presetId of lesson.presetIds) {
                expect(
                    getPlaybookPresetById(presetId),
                    `Missing preset ${presetId} for ${lesson.slug}`
                ).toBeDefined();
            }

            const combined = [
                lesson.title,
                lesson.metaDescription,
                lesson.objective,
                lesson.invalidationRule,
                lesson.contentHtml,
                ...lesson.steps,
                ...lesson.doDont.doList,
                ...lesson.doDont.dontList,
            ]
                .join(" ")
                .toLowerCase();

            for (const phrase of BANNED_AI_CLICHES) {
                expect(combined).not.toContain(phrase);
            }
        }
    });

    it("keeps branches 2-5 locked until Root (order 1) is completed, then unlocks all 4 branches in parallel", () => {
        const treeLevels = buildMockTreeLevels();
        const rootLessonIds = treeLevels[0].modules.flatMap((m) =>
            m.lessons.map((l) => l.id)
        );

        const initial = computeKnowledgeTreeState({
            treeLevels,
            completedLessonIds: rootLessonIds.slice(0, 3),
            userStrategies: [],
            tradeCountsByStrategyName: {},
        });
        expect(initial.nodes[0].isUnlocked).toBe(true);
        expect(initial.nodes[0].isCompleted).toBe(false);
        expect(initial.nodes[1].isUnlocked).toBe(false);
        expect(initial.nodes[4].isUnlocked).toBe(false);
        expect(initial.rankTitle).toBe("Rooting Sprout");

        const afterRoot = computeKnowledgeTreeState({
            treeLevels,
            completedLessonIds: rootLessonIds,
            userStrategies: [],
            tradeCountsByStrategyName: {},
        });
        expect(afterRoot.nodes[0].isCompleted).toBe(true);
        expect(afterRoot.nodes[1].isUnlocked).toBe(true);
        expect(afterRoot.nodes[2].isUnlocked).toBe(true);
        expect(afterRoot.nodes[3].isUnlocked).toBe(true);
        expect(afterRoot.nodes[4].isUnlocked).toBe(true);
        expect(afterRoot.rankTitle).toBe("Grounded Sapling");
    });

    it("requires branch completion + claimed strategy + 5 Journal trades to reach Gold Bloom", () => {
        const treeLevels = buildMockTreeLevels();
        const rootIds = treeLevels[0].modules.flatMap((m) =>
            m.lessons.map((l) => l.id)
        );
        const msnrIds = treeLevels[1].modules.flatMap((m) =>
            m.lessons.map((l) => l.id)
        );

        const msnrStrategyName = "MSNR Line-Chart Body & QML";

        // Case 1: Logged 5 trades BEFORE finishing branch lessons -> still dormant
        const incompleteBranch = computeKnowledgeTreeState({
            treeLevels,
            completedLessonIds: [...rootIds, ...msnrIds.slice(0, 2)],
            userStrategies: [{ id: "s1", name: msnrStrategyName }],
            tradeCountsByStrategyName: { [msnrStrategyName]: BLOOM_REQUIRED_TRADES },
        });
        expect(incompleteBranch.nodes[1].bloomState).toBe("dormant");

        // Case 2: Finished branch lessons + claimed strategy + 4 trades -> budding (amber bud)
        const fourTrades = computeKnowledgeTreeState({
            treeLevels,
            completedLessonIds: [...rootIds, ...msnrIds],
            userStrategies: [{ id: "s1", name: msnrStrategyName }],
            tradeCountsByStrategyName: { [msnrStrategyName]: 4 },
        });
        expect(fourTrades.nodes[1].bloomState).toBe("budding");
        expect(fourTrades.totalBuds).toBe(1);
        expect(fourTrades.totalBlooms).toBe(0);

        // Case 3: Finished branch + claimed copy + 5 trades -> blooming (Gold Bloom!)
        const fiveTrades = computeKnowledgeTreeState({
            treeLevels,
            completedLessonIds: [...rootIds, ...msnrIds],
            userStrategies: [
                { id: "s1", name: `${msnrStrategyName} (Copy)` },
            ],
            tradeCountsByStrategyName: { [`${msnrStrategyName} (Copy)`]: 5 },
        });
        expect(fiveTrades.nodes[1].bloomState).toBe("blooming");
        expect(fiveTrades.totalBlooms).toBe(1);
        expect(fiveTrades.rankTitle).toBe("Flowering Edge");
    });

    it("matches both numbered Strategy X - Name presets and legacy unprefixed strategy names", () => {
        const numberedPreset = "Strategy 5 - MSNR Line-Chart Body & QML";
        expect(
            matchPresetToUserStrategy(numberedPreset, [
                { id: "1", name: "MSNR Line-Chart Body & QML" },
            ])?.id
        ).toBe("1");
        expect(
            matchPresetToUserStrategy(numberedPreset, [
                { id: "2", name: "Strategy 5 - MSNR Line-Chart Body & QML" },
            ])?.id
        ).toBe("2");
        expect(
            matchPresetToUserStrategy(numberedPreset, [
                { id: "3", name: "MSNR Line-Chart Body & QML (Copy)" },
            ])?.id
        ).toBe("3");
    });
});
