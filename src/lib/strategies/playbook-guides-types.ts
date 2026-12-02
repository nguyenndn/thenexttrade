export interface PlaybookGlossaryItem {
    term: string;
    meaning: string;
}

export interface PlaybookExecutionStep {
    stepNumber: number;
    title: string;
    definition: string;
    howToIdentify: string[];
    validityCondition: string;
    warningNote?: string;
}

export interface PlaybookReasonStep {
    stepLabel: string;
    timeframeTag: string;
    title: string;
    checks: string[];
    mirror: {
        title: string;
        checks: string[];
    };
}

export interface PlaybookDeepGuide {
    presetId: string;
    coreProblem: string;
    institutionalEdge: string;
    sessionBestWindow: string;
    xauusdPipCalibration: string;
    reasonsOfEntry: PlaybookReasonStep[];
    glossary: PlaybookGlossaryItem[];
    executionSteps: PlaybookExecutionStep[];
    oppositeSideMirror: {
        directionLabel: string;
        bullets: string[];
    };
    mt5ExecutionNotes: string[];
}

export interface PlaybookRuleStat {
    complianceRate: number | null;
    gradedCount: number;
    followed: number;
}

export interface PlaybookRecentTrade {
    id: string;
    symbol: string;
    type: string;
    entryPrice: number;
    exitPrice: number | null;
    netPnl: number;
    dateIso: string;
}

export interface PlaybookDetailTelemetry {
    totalTrades: number;
    winRate: number;
    totalPnL: number;
    requiredTrades: number;
    recentTrades: PlaybookRecentTrade[];
}
