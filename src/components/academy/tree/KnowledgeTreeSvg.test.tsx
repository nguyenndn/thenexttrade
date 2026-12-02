import fs from "fs";
import path from "path";
import React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { computeKnowledgeTreeState, type AcademyLevelInput } from "@/lib/academy/knowledge-tree";
import {
    KNOWLEDGE_TREE_LESSONS,
    KNOWLEDGE_TREE_MODULES,
    KNOWLEDGE_TREE_NODES,
} from "@/lib/academy/knowledge-tree-curriculum";
import { KnowledgeTreeWorkspace } from "./KnowledgeTreeWorkspace";
import { buildPreviewMaxNodes } from "./world-tree-layout";

function buildMockLevels(): AcademyLevelInput[] {
    return KNOWLEDGE_TREE_NODES.map((node) => ({
        id: `lvl-${node.order}`,
        title: node.title,
        description: node.subtitle,
        order: node.order,
        modules: KNOWLEDGE_TREE_MODULES.filter((m) => m.levelOrder === node.order).map((m) => ({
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
    }));
}

describe("2.5D World Tree Sanctuary UI", () => {
    it("buildPreviewMaxNodes illuminates all 20 leaves and 4 Gold Blooms without mutating input", () => {
        const treeState = computeKnowledgeTreeState({
            treeLevels: buildMockLevels(),
            completedLessonIds: [],
            userStrategies: [],
            tradeCountsByStrategyName: {},
        });

        const previewNodes = buildPreviewMaxNodes(treeState.nodes);
        expect(previewNodes.reduce((sum, n) => sum + n.completedLessons, 0)).toBe(20);
        expect(previewNodes.filter((n) => n.bloomState === "blooming")).toHaveLength(4);
        expect(treeState.nodes[0].completedLessons).toBe(0);
        expect(treeState.nodes[1].bloomState).toBe("dormant");
    });

    it("renders all 20 Skill Gems, updates SelectedGemHudBar on click, and preserves lock gates during Preview Max Bloom", () => {
        const treeState = computeKnowledgeTreeState({
            treeLevels: buildMockLevels(),
            completedLessonIds: [],
            userStrategies: [],
            tradeCountsByStrategyName: {},
        });

        const { container } = render(
            <KnowledgeTreeWorkspace treeState={treeState} basePath="/dashboard/academy" />
        );

        const svg = container.querySelector('svg[aria-label="Interactive Mythic World Tree"]');
        expect(svg).toBeTruthy();

        const svgScope = within(svg as unknown as HTMLElement);
        for (const lesson of KNOWLEDGE_TREE_LESSONS) {
            const matches = svgScope.getAllByRole("button", {
                name: (acc) => acc.startsWith(`${lesson.title} (`),
            });
            expect(matches.length, `Missing gem for ${lesson.slug}`).toBe(1);
        }

        const secondRootLesson = KNOWLEDGE_TREE_LESSONS[1];
        const lockedGem = svgScope.getByRole("button", {
            name: `${secondRootLesson.title} (locked)`,
        });
        fireEvent.click(lockedGem);

        expect(screen.getAllByText(secondRootLesson.title).length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("Locked — Finish prior gem")).toBeTruthy();

        const previewBtn = screen.getByRole("button", { name: /Preview Max Bloom/i });
        fireEvent.click(previewBtn);

        expect(within(container).getByText("Golden Canopy (Preview)")).toBeTruthy();
        expect(within(container).getByText("20/20 Spirit Gems")).toBeTruthy();
        expect(screen.getByRole("button", { name: /Back to My Tree/i })).toBeTruthy();
        expect(screen.getByText("Locked — Finish prior gem")).toBeTruthy();
    });

    it("enforces component line limits and design tokens across all tree components", () => {
        const treeDir = path.resolve(process.cwd(), "src/components/academy/tree");
        const tsxFiles = fs.readdirSync(treeDir).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));
        expect(tsxFiles.length).toBeGreaterThanOrEqual(5);

        for (const file of tsxFiles) {
            const source = fs.readFileSync(path.join(treeDir, file), "utf8");
            const lineCount = source.split(/\r?\n/).length;
            expect(lineCount, `${file} exceeds 150 lines (${lineCount})`).toBeLessThanOrEqual(150);
            expect(source, `${file} contains raw <button>`).not.toMatch(/<button\b/);
            expect(source, `${file} contains font-mono`).not.toContain("font-mono");
            expect(source.toLowerCase(), `${file} contains banned purple color`).not.toMatch(
                /(purple-|violet-|indigo-|#8b5cf6)/
            );
        }
    });
});
