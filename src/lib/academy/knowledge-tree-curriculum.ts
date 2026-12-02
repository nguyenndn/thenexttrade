import rawSeed from "./knowledge-tree-seed-data.json";
import type { PlaybookSchematicType } from "@/lib/strategies/playbook-presets";

export interface KnowledgeTreeNodeSpec {
    order: number;
    id: string;
    kind: "root" | "branch";
    shortLabel: string;
    title: string;
    subtitle: string;
}

export interface KnowledgeTreeModuleSpec {
    levelOrder: number;
    order: number;
    title: string;
    description: string;
}

export interface LessonQuickQuizItem {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
}

export interface LessonGlossaryItem {
    term: string;
    definition: string;
}

export interface LessonDrillSpec {
    title: string;
    tasks: string[];
    toolHref?: string;
    toolLabel?: string;
}

export interface KnowledgeTreeLessonSpec {
    levelOrder: number;
    moduleOrder: number;
    order: number;
    slug: string;
    title: string;
    duration: number;
    metaDescription: string;
    schematicType: PlaybookSchematicType;
    presetIds: string[];
    objective: string;
    steps: string[];
    invalidationRule: string;
    contentHtml: string;
    doDont: {
        doList: string[];
        dontList: string[];
    };
    drill: LessonDrillSpec;
    glossary: LessonGlossaryItem[];
    quickQuiz: LessonQuickQuizItem[];
}

interface RawKnowledgeTreeSeed {
    nodes: KnowledgeTreeNodeSpec[];
    modules: KnowledgeTreeModuleSpec[];
    lessons: KnowledgeTreeLessonSpec[];
}

const seed = rawSeed as RawKnowledgeTreeSeed;

export const KNOWLEDGE_TREE_NODES: readonly KnowledgeTreeNodeSpec[] = seed.nodes;
export const KNOWLEDGE_TREE_MODULES: readonly KnowledgeTreeModuleSpec[] =
    seed.modules;
export const KNOWLEDGE_TREE_LESSONS: readonly KnowledgeTreeLessonSpec[] =
    seed.lessons;

const LESSON_META_BY_SLUG = new Map<string, KnowledgeTreeLessonSpec>(
    KNOWLEDGE_TREE_LESSONS.map((lesson) => [lesson.slug, lesson])
);

export function getTreeLessonMeta(
    slug: string
): KnowledgeTreeLessonSpec | undefined {
    return LESSON_META_BY_SLUG.get(slug);
}
