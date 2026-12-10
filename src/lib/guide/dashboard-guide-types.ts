export type GuideModuleId =
    | "dashboard"
    | "accounts"
    | "journal"
    | "strategies"
    | "analytics"
    | "academy"
    | "leaderboard"
    | "trading-systems"
    | "loyalty"
    | "header-tools"
    | "settings";

export type GuideTabId = "overview" | "menus" | "sync-plans" | "faq";

export interface GuideControlItem {
    label: string;
    kind: "button" | "tab" | "toggle" | "filter" | "badge";
    meaning: string;
    whenToUse: string;
}

export interface GuideReplayPanel {
    id: string;
    label: string;
    sublabel?: string;
    x: number;
    y: number;
    w: number;
    h: number;
    kind: "card" | "button" | "tab" | "chart" | "table" | "badge" | "input";
    tone?: "gold" | "emerald" | "blue" | "rose" | "slate";
}

export interface GuideReplayStep {
    stepLabel: string;
    title: string;
    description: string;
    targetId: string;
    cursorX: number;
    cursorY: number;
    calloutText: string;
    activePill: string;
}

export interface GuideConnection {
    moduleId: GuideModuleId;
    direction: "from" | "to";
    reason: string;
}

export interface GuideModuleSpec {
    id: GuideModuleId;
    title: string;
    shortTitle: string;
    section: "TRADING" | "GROWTH" | "GLOBAL";
    href: string;
    routePrefixes: string[];
    featureFlag?: "feature_academy" | "feature_loyalty";
    summary: string;
    whatItShows: string[];
    benefits: string[];
    steps: string[];
    controls: GuideControlItem[];
    connections: GuideConnection[];
    replayScene: {
        topBarTitle: string;
        topBarBadge: string;
        panels: GuideReplayPanel[];
        steps: GuideReplayStep[];
    };
}

export interface GuideFaqItem {
    id: string;
    category: "sync" | "accounts" | "plans" | "analytics" | "support";
    question: string;
    answer: string;
    actionLabel?: string;
    actionHref?: string;
}

export interface GuideProgressSummary {
    userName: string;
    hasUsername: boolean;
    accountCount: number;
    syncedAccountCount: number;
    tradeCount: number;
    strategyCount: number;
    hasProAccess: boolean;
    isTrial: boolean;
    trialDaysLeft: number | null;
}

export interface GuideFlowStage {
    id: string;
    title: string;
    subtitle: string;
    moduleIds: GuideModuleId[];
}

export interface GuideRoutineBlock {
    id: string;
    cadence: string;
    duration: string;
    title: string;
    summary: string;
    steps: Array<{ label: string; detail: string; moduleId: GuideModuleId }>;
}
