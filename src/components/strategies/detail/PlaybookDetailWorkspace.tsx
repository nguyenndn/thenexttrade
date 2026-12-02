"use client";

import { useState } from "react";
import type { PlaybookPreset } from "@/lib/strategies/playbook-presets";
import type {
    PlaybookDeepGuide,
    PlaybookDetailTelemetry,
    PlaybookRuleStat,
} from "@/lib/strategies/playbook-guides-types";
import { PlaybookDetailHeader } from "./PlaybookDetailHeader";
import { PlaybookDetailTabs } from "./PlaybookDetailTabs";
import { PlaybookPrevNextFooter } from "./PlaybookRulesAndTelemetrySection";

interface PlaybookDetailWorkspaceProps {
    preset: PlaybookPreset;
    guide: PlaybookDeepGuide;
    primaryDirection: "LONG" | "SHORT";
    isInitiallyCloned: boolean;
    telemetry: PlaybookDetailTelemetry;
    ruleStatsByTitle: Record<string, PlaybookRuleStat>;
    relatedLesson?: { slug: string; title: string } | null;
    prevPreset?: { id: string; name: string } | null;
    nextPreset?: { id: string; name: string } | null;
}

export function PlaybookDetailWorkspace({
    preset,
    guide,
    primaryDirection,
    isInitiallyCloned,
    telemetry,
    ruleStatsByTitle,
    relatedLesson,
    prevPreset,
    nextPreset,
}: PlaybookDetailWorkspaceProps) {
    const [selectedDirection, setSelectedDirection] = useState<"LONG" | "SHORT">(primaryDirection);
    const [activeTab, setActiveTab] = useState("blueprint");

    const handleTabChange = (nextTab: string) => {
        setActiveTab(nextTab);
        if (nextTab === "mirror") {
            setSelectedDirection(primaryDirection === "LONG" ? "SHORT" : "LONG");
        } else if (nextTab === "blueprint") {
            setSelectedDirection(primaryDirection);
        }
    };

    return (
        <>
            <PlaybookDetailHeader
                preset={preset}
                guide={guide}
                primaryDirection={primaryDirection}
                selectedDirection={selectedDirection}
                onSelectDirection={setSelectedDirection}
                isInitiallyCloned={isInitiallyCloned}
                relatedLesson={relatedLesson}
                prevPreset={prevPreset}
                nextPreset={nextPreset}
            />
            <PlaybookDetailTabs
                preset={preset}
                guide={guide}
                telemetry={telemetry}
                ruleStatsByTitle={ruleStatsByTitle}
                activeTab={activeTab}
                onTabChange={handleTabChange}
                primaryDirection={primaryDirection}
            />
            <PlaybookPrevNextFooter prevPreset={prevPreset} nextPreset={nextPreset} />
        </>
    );
}
