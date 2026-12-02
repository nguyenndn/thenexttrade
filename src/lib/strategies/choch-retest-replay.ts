import { SCHEMATIC_SCENES } from "@/components/strategies/schematic-scenes";
import { mirrorSchematicScene } from "@/components/strategies/schematic-mirror";
import {
    computeReplayLivePips,
    getStrategyReplayMilestones,
    resolveStrategyReplayBanner,
    type ReplayLivePipsState,
    type ReplayMilestone,
} from "./strategy-replay";

export const CHOCH_RETEST_PRESET_ID = "choch-open-retest";

export const CHOCH_TP_HIT_BAR_IDX = 40;

export type { ReplayLivePipsState, ReplayMilestone };
export { computeReplayLivePips };

export function getChochRetestMilestones(direction: "LONG" | "SHORT"): ReplayMilestone[] {
    const base = SCHEMATIC_SCENES["choch-retest"];
    const mirrored = direction === "LONG";
    const scene = mirrored ? mirrorSchematicScene(base) : base;
    return getStrategyReplayMilestones("choch-retest", scene, mirrored);
}

export function resolveReplayStepBanner(
    currentBar: number,
    direction: "LONG" | "SHORT"
): ReplayMilestone {
    const base = SCHEMATIC_SCENES["choch-retest"];
    const mirrored = direction === "LONG";
    const scene = mirrored ? mirrorSchematicScene(base) : base;
    return resolveStrategyReplayBanner("choch-retest", scene, currentBar, mirrored);
}
