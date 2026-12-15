import { LucideIcon } from "lucide-react";
import { type Mt5WebRequestServerEntry } from "@/lib/sync/sync-urls";

export interface SystemParameter {
    name: string;
    defaultValue: string;
    description: string;
    group?: string;
    range?: string;
}

export interface SystemFaq {
    question: string;
    answer: string;
}

export interface SystemMetrics {
    winRate: string;
    profitFactor: string;
    maxDrawdown: string;
    monthlyAvg: string;
    verifiedLink: string;
}

export interface SystemFunction {
    title: string;
    desc: string;
}

export interface SystemSetupStep {
    step: string;
    title: string;
    desc: string;
}

export interface SystemRiskControl {
    title: string;
    desc: string;
}

export interface SystemSpecHighlight {
    label: string;
    value: string;
}

export interface SystemData {
    webRequestServers?: Mt5WebRequestServerEntry[];
    slug: string;
    title: string;
    description: string;
    longDescription: string;
    type: "AUTO_TRADE" | "SEMI_AUTO" | "MANUAL_ASSIST" | "INDICATOR";
    platform: "MT5" | "BOTH";
    icon: LucideIcon;
    targetAsset: string;
    strategyStyle: string;
    recommendedLeverage: string;
    setupDifficulty: string;
    specHighlights: SystemSpecHighlight[];
    accentRing: string;
    version?: string;
    thumbnail?: string;
    bullets: string[];
    parameters: SystemParameter[];
    logic: string[];
    faqs: SystemFaq[];
    metrics?: SystemMetrics;
    functions: SystemFunction[];
    setupSteps: SystemSetupStep[];
    riskControls: SystemRiskControl[];
    colorTheme: "gold" | "blue" | "emerald";
}
