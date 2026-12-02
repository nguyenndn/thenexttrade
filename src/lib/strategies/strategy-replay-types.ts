export interface ReplayMilestone {
    id: string;
    stepNumber: number;
    barIdx: number;
    pauseMs: number;
    shortLabel: string;
    title: string;
    caption: string;
    activeFromBar?: number;
}

export interface ReplayLivePipsState {
    triggered: boolean;
    tpHit: boolean;
    pips: number;
    targetPips: number;
}

export interface SceneMilestoneCopy {
    shortLabel: string;
    title: string;
    caption: string;
}

export interface SceneMilestoneStepSpec {
    id: string;
    barIdx: number;
    pauseMs: number;
    activeFromBar?: number;
    primary: SceneMilestoneCopy;
    mirrored: SceneMilestoneCopy;
}

export interface SceneReplayConfig {
    steps: readonly [
        SceneMilestoneStepSpec,
        SceneMilestoneStepSpec,
        SceneMilestoneStepSpec,
        SceneMilestoneStepSpec,
        SceneMilestoneStepSpec,
    ];
    levelLineRevealBars?: Record<number, number>;
    levelBadgeRevealBars?: Record<number, number>;
}
