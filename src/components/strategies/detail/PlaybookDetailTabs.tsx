"use client";

import { ArrowLeftRight, Layers, ShieldAlert, TrendingUp } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import type { PlaybookPreset } from "@/lib/strategies/playbook-presets";
import type {
    PlaybookDeepGuide,
    PlaybookDetailTelemetry,
    PlaybookRuleStat,
} from "@/lib/strategies/playbook-guides-types";
import { PlaybookBlueprintTabContent } from "./PlaybookGuideStepsSection";
import { PlaybookMirrorAndNotesSection } from "./PlaybookMirrorAndNotesSection";
import {
    PlaybookChecklistTabContent,
    PlaybookTelemetryTabContent,
} from "./PlaybookRulesAndTelemetrySection";

interface PlaybookDetailTabsProps {
    preset: PlaybookPreset;
    guide: PlaybookDeepGuide;
    telemetry: PlaybookDetailTelemetry;
    ruleStatsByTitle: Record<string, PlaybookRuleStat>;
    activeTab: string;
    onTabChange: (tab: string) => void;
    primaryDirection: "LONG" | "SHORT";
}

export function PlaybookDetailTabs({
    preset,
    guide,
    telemetry,
    ruleStatsByTitle,
    activeTab,
    onTabChange,
    primaryDirection,
}: PlaybookDetailTabsProps) {
    const oppositeDir = primaryDirection === "LONG" ? "SHORT" : "LONG";
    const tabItems = [
        { value: "blueprint", label: "Step-by-Step Guide", icon: Layers },
        { value: "checklist", label: `Trading Checklist (${preset.ruleItems.length})`, icon: ShieldAlert },
        { value: "mirror", label: `${oppositeDir} Setup & MT5 Tips`, icon: ArrowLeftRight },
        { value: "telemetry", label: `My Trade Results (${telemetry.totalTrades})`, icon: TrendingUp },
    ];

    return (
        <section className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] shadow-sm overflow-hidden">
            <Tabs value={activeTab} onValueChange={onTabChange} tabsId={`playbook-detail-${preset.id}`}>
                <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-dashboard overflow-x-auto scrollbar-hide">
                    <TabsList className="w-fit max-w-full">
                        {tabItems.map((tab) => {
                            const Icon = tab.icon;
                            return (
                                <TabsTrigger
                                    key={tab.value}
                                    value={tab.value}
                                    activeIndicatorClassName="!bg-gold shadow-md shadow-amber-500/20 border-0"
                                    activeTextClassName="!text-white"
                                    className="px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-bold whitespace-nowrap border-transparent"
                                >
                                    <Icon size={14} className="shrink-0" />
                                    <span className="tabular-nums">{tab.label}</span>
                                </TabsTrigger>
                            );
                        })}
                    </TabsList>
                </div>

                <div className="p-4 sm:p-6">
                    <TabsContent value="blueprint" className="mt-0">
                        <PlaybookBlueprintTabContent guide={guide} />
                    </TabsContent>
                    <TabsContent value="checklist" className="mt-0">
                        <PlaybookChecklistTabContent preset={preset} ruleStatsByTitle={ruleStatsByTitle} />
                    </TabsContent>
                    <TabsContent value="mirror" className="mt-0">
                        <PlaybookMirrorAndNotesSection guide={guide} primaryDirection={primaryDirection} />
                    </TabsContent>
                    <TabsContent value="telemetry" className="mt-0">
                        <PlaybookTelemetryTabContent telemetry={telemetry} />
                    </TabsContent>
                </div>
            </Tabs>
        </section>
    );
}
