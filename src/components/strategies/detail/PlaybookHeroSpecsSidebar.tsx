import { AlertTriangle } from "lucide-react";
import type { PlaybookPreset } from "@/lib/strategies/playbook-presets";
import type { PlaybookDeepGuide } from "@/lib/strategies/playbook-guides-types";
import { PlaybookReasonsSidebarCard } from "./PlaybookReasonsSidebarCard";
import { StrategyRiskDisclaimerCard } from "../StrategyRiskDisclaimerCard";
import { StrategySpecsMatrixCard } from "../StrategySpecsMatrixCard";

interface PlaybookHeroSpecsSidebarProps {
    preset: PlaybookPreset;
    guide: PlaybookDeepGuide;
    primaryDirection: "LONG" | "SHORT";
    selectedDirection: "LONG" | "SHORT";
}

export function PlaybookHeroSpecsSidebar({
    preset,
    guide,
    primaryDirection,
    selectedDirection,
}: PlaybookHeroSpecsSidebarProps) {
    return (
        <div className="lg:col-span-4 space-y-3">
            <StrategySpecsMatrixCard
                timeframes={preset.timeframes}
                pairs={preset.pairs}
                riskRewardMin={preset.riskRewardMin}
                fourthSpec={{
                    label: "Best Session",
                    value: guide.sessionBestWindow,
                    tone: "session",
                }}
            />

            <PlaybookReasonsSidebarCard
                guide={guide}
                primaryDirection={primaryDirection}
                selectedDirection={selectedDirection}
            />

            <div className="rounded-xl border border-red-500/20 bg-red-500/[0.05] dark:bg-red-500/[0.08] p-3 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#F23645] shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-red-600 dark:text-red-400">
                        Mistake to Avoid
                    </p>
                    <p className="text-xs font-medium text-gray-700 dark:text-gray-200 leading-snug">
                        {preset.commonTrap}
                    </p>
                </div>
            </div>

            <StrategyRiskDisclaimerCard />
        </div>
    );
}
