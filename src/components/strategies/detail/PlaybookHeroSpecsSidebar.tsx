import { AlertTriangle } from "lucide-react";
import {
    PRESET_MIN_PROFIT_PIPS_SUFFIX,
    formatPresetMinRr,
    type PlaybookPreset,
} from "@/lib/strategies/playbook-presets";
import type { PlaybookDeepGuide } from "@/lib/strategies/playbook-guides-types";
import { PlaybookReasonsSidebarCard } from "./PlaybookReasonsSidebarCard";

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
            <div className="grid grid-cols-2 divide-x divide-y divide-gray-200 dark:divide-white/10 rounded-xl border border-dashboard bg-gray-50/70 dark:bg-[#151925] overflow-hidden">
                <div className="p-2.5 sm:p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">
                        Timeframes
                    </p>
                    <p className="text-xs font-black tabular-nums text-gray-800 dark:text-white mt-0.5">
                        {preset.timeframes.join(" · ")}
                    </p>
                </div>
                <div className="p-2.5 sm:p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">
                        Best Pairs
                    </p>
                    <p className="text-xs font-black text-gray-800 dark:text-white mt-0.5 truncate">
                        {preset.pairs.join(", ")}
                    </p>
                </div>
                <div className="p-2.5 sm:p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">
                        Min Profit (R:R)
                    </p>
                    <p className="text-[11px] sm:text-xs font-black tabular-nums mt-0.5 whitespace-nowrap truncate">
                        <span className="text-emerald-600 dark:text-emerald-400">
                            {formatPresetMinRr(preset.riskRewardMin)}
                        </span>
                        <span className="text-gray-800 dark:text-white">
                            {` / ${PRESET_MIN_PROFIT_PIPS_SUFFIX}`}
                        </span>
                    </p>
                </div>
                <div className="p-2.5 sm:p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">
                        Best Session
                    </p>
                    <p className="text-xs font-black text-gray-800 dark:text-white mt-0.5 truncate">
                        {guide.sessionBestWindow}
                    </p>
                </div>
            </div>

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
        </div>
    );
}
