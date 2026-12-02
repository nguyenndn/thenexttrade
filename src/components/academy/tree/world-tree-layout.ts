import type { KnowledgeTreeNodeState } from "@/lib/academy/knowledge-tree";

export const WORLD_TREE_VIEWBOX = {
    width: 1376,
    height: 768,
} as const;

export const HEART_CORE_COORD: readonly [number, number] = [688, 342];

export const ROOT_WORLD_LAYOUT = {
    sapPaths: [
        "M688 356 C676 420 620 462 455 514",
        "M688 356 C678 430 630 486 566 535",
        "M688 356 C698 430 746 486 805 536",
        "M688 356 C700 420 756 462 908 512",
    ] as const,
    gemCoords: [
        [455, 514],
        [566, 535],
        [805, 536],
        [908, 512],
    ] as const,
    crestCoord: [688, 696] as const,
};

export interface WorldBranchLayout {
    sapPath: string;
    gemCoords: readonly (readonly [number, number])[];
    leafAngles: readonly number[];
    crownCoord: readonly [number, number];
    crestCoord: readonly [number, number];
}

export const BRANCH_WORLD_LAYOUT: Record<number, WorldBranchLayout> = {
    2: {
        sapPath:
            "M688 342 C686 284 684 244 676 232 C618 220 554 226 524 248 C484 274 418 264 374 236 C342 215 322 194 308 170",
        gemCoords: [
            [602, 226],
            [524, 248],
            [446, 266],
            [374, 236],
        ],
        leafAngles: [-24, -18, 12, 34],
        crownCoord: [308, 170],
        crestCoord: [285, 84],
    },
    3: {
        sapPath:
            "M688 342 C690 284 692 244 700 232 C758 220 822 226 848 248 C888 274 954 264 998 234 C1030 214 1048 194 1062 170",
        gemCoords: [
            [772, 226],
            [848, 248],
            [926, 264],
            [998, 234],
        ],
        leafAngles: [24, 18, -12, -34],
        crownCoord: [1062, 170],
        crestCoord: [1085, 84],
    },
    4: {
        sapPath:
            "M688 342 C676 334 640 314 592 316 C552 320 480 384 426 386 C378 388 310 374 252 326",
        gemCoords: [
            [592, 316],
            [512, 354],
            [426, 386],
            [336, 376],
        ],
        leafAngles: [-28, -20, 10, 28],
        crownCoord: [252, 326],
        crestCoord: [220, 448],
    },
    5: {
        sapPath:
            "M688 342 C700 334 736 314 782 316 C822 320 894 384 948 386 C996 388 1066 374 1124 326",
        gemCoords: [
            [782, 316],
            [862, 354],
            [948, 386],
            [1038, 376],
        ],
        leafAngles: [28, 20, -10, -28],
        crownCoord: [1124, 326],
        crestCoord: [1156, 448],
    },
};

export interface AmbientMoteSpec {
    x: number;
    y: number;
    r: number;
    tone: "gold" | "emerald";
}

export const AMBIENT_MOTES: readonly AmbientMoteSpec[] = [
    { x: 486, y: 112, r: 2.4, tone: "gold" },
    { x: 868, y: 98, r: 2.2, tone: "gold" },
    { x: 954, y: 128, r: 2.0, tone: "emerald" },
    { x: 526, y: 204, r: 2.2, tone: "gold" },
    { x: 642, y: 274, r: 2.0, tone: "emerald" },
    { x: 752, y: 266, r: 2.1, tone: "gold" },
    { x: 416, y: 312, r: 1.9, tone: "gold" },
    { x: 924, y: 304, r: 2.1, tone: "emerald" },
    { x: 358, y: 422, r: 2.0, tone: "emerald" },
    { x: 988, y: 468, r: 2.2, tone: "gold" },
    { x: 1054, y: 448, r: 1.8, tone: "emerald" },
    { x: 184, y: 294, r: 2.0, tone: "gold" },
];

export function buildPreviewMaxNodes(
    nodes: readonly KnowledgeTreeNodeState[]
): KnowledgeTreeNodeState[] {
    return nodes.map((node) => ({
        ...node,
        isUnlocked: true,
        isCompleted: true,
        completedLessons: node.totalLessons,
        bloomState: node.spec.kind === "branch" ? "blooming" : "dormant",
        bestTradeCount:
            node.spec.kind === "branch"
                ? Math.max(node.bestTradeCount, 5)
                : node.bestTradeCount,
        lessons: node.lessons.map((lesson) => ({
            ...lesson,
            isCompleted: true,
            isUnlocked: true,
        })),
    }));
}
