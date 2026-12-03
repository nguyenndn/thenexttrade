"use client";

import { Layers, ShieldAlert, TrendingUp } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { cn } from "@/lib/utils";
import type { PlaybookPreset } from "@/lib/strategies/playbook-presets";
import type {
    PlaybookDeepGuide,
    PlaybookDetailTelemetry,
    PlaybookRuleStat,
} from "@/lib/strategies/playbook-guides-types";
import { PlaybookBlueprintTabContent } from "./PlaybookGuideStepsSection";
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
    const tabItems = [
        { value: "blueprint", label: "Step-by-Step Guide", icon: Layers },
        { value: "checklist", label: `Trading Checklist (${preset.ruleItems.length})`, icon: ShieldAlert },
        { value: "telemetry", label: `My Trade Results (${telemetry.totalTrades})`, icon: TrendingUp },
    ];

    return (
        <section className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] shadow-sm overflow-hidden">
            <Tabs value={activeTab} onValueChange={onTabChange} tabsId={`playbook-detail-${preset.id}`}>
                <div className="px-3 sm:px-6 pt-3.5 pb-3 border-b border-dashboard sm:overflow-x-auto scrollbar-hide">
                    <TabsList className="grid grid-cols-2 w-full overflow-visible sm:flex sm:w-fit sm:overflow-x-auto">
                        {tabItems.map((tab) => {
                            const Icon = tab.icon;
                            return (
                                <TabsTrigger
                                    key={tab.value}
                                    value={tab.value}
                                    activeIndicatorClassName="!bg-gold shadow-md shadow-amber-500/20 border-0"
                                    activeTextClassName="!text-white"
                                    className={cn(
                                        "justify-center min-w-0 w-full sm:w-auto px-2 sm:px-4 py-1.5 text-[11px] sm:text-sm font-bold whitespace-nowrap border-transparent",
                                        tab.value === "blueprint" && "col-span-2 sm:col-span-1"
                                    )}
                                >
                                    <Icon size={14} className="shrink-0" />
                                    <span className="tabular-nums truncate">{tab.label}</span>
                                </TabsTrigger>
                            );
                        })}
                    </TabsList>
                </div>

                <div className="p-3 sm:p-6">
                    <TabsContent value="blueprint" className="mt-0">
                        <PlaybookBlueprintTabContent guide={guide} primaryDirection={primaryDirection} />
                    </TabsContent>
                    <TabsContent value="checklist" className="mt-0">
                        <PlaybookChecklistTabContent preset={preset} ruleStatsByTitle={ruleStatsByTitle} />
                    </TabsContent>
                    <TabsContent value="telemetry" className="mt-0">
                        <PlaybookTelemetryTabContent telemetry={telemetry} />
                    </TabsContent>
                </div>
            </Tabs>
        </section>
    );
}
