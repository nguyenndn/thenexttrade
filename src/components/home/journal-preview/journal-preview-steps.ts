import { BarChart3, BookOpen, PlugZap, Target, type LucideIcon } from "lucide-react";

export interface WorkflowStepItem {
    id: number;
    number: string;
    title: string;
    icon: LucideIcon;
    description: string;
    tag: string;
}

export const WORKFLOW_STEPS: readonly WorkflowStepItem[] = [
    {
        id: 0,
        number: "01",
        title: "1. Sync Your Trades",
        icon: PlugZap,
        description: "Works with almost any MT5 broker (Demo, Live & Prop Firms) via Trade Manager EA or 1-Click Mobile Cloud Sync — zero manual CSV uploads.",
        tag: "Sync Your Trades",
    },
    {
        id: 1,
        number: "02",
        title: "2. Strategy Library",
        icon: BookOpen,
        description: "Browse 28 ready-made SMC, ICT & Price Action playbooks with TradingView schematics and rule checklists — clone any setup in 1 click.",
        tag: "28 Playbooks",
    },
    {
        id: 2,
        number: "03",
        title: "3. Audit Playbooks & Leaks",
        icon: BarChart3,
        description: "Score trades against playbook checklists (A+ to C) and expose hidden leaks: off-session FOMO, news chasing, and lot size spikes.",
        tag: "Audit Leaks",
    },
    {
        id: 3,
        number: "04",
        title: "4. Execute The Fix",
        icon: Target,
        description: "Receive one strict weekly action plan. Fix one specific execution habit across your next 10 trades.",
        tag: "10-Trade Sprint",
    },
] as const;
