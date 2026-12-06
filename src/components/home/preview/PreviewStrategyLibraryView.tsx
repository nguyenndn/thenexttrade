"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, Copy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PlaybookSchematicSvg } from "@/components/strategies/PlaybookSchematicSvg";
import {
    PLAYBOOK_PRESETS,
    stripStrategyNumberPrefix,
    type PlaybookPreset,
    type PlaybookStyle,
} from "@/lib/strategies/playbook-presets";
import { cn } from "@/lib/utils";

type StyleFilter = "ALL" | PlaybookStyle;

const STYLE_FILTERS: readonly StyleFilter[] = ["ALL", "Scalp", "Intraday", "Swing"];
const FEATURED_ALL_SCHEMATICS = ["liquidity-sweep", "choch-retest"] as const;

function getFeaturedPresets(styleFilter: StyleFilter): PlaybookPreset[] {
    if (styleFilter !== "ALL") {
        return PLAYBOOK_PRESETS.filter((preset) => preset.style === styleFilter).slice(0, 2);
    }

    const picked: PlaybookPreset[] = [];
    for (const schematic of FEATURED_ALL_SCHEMATICS) {
        const match = PLAYBOOK_PRESETS.find((preset) => preset.schematicType === schematic);
        if (match && !picked.some((item) => item.id === match.id)) {
            picked.push(match);
        }
    }

    for (const preset of PLAYBOOK_PRESETS) {
        if (picked.length >= 2) break;
        if (!picked.some((item) => item.id === preset.id)) {
            picked.push(preset);
        }
    }

    return picked.slice(0, 2);
}

export function PreviewStrategyLibraryView() {
    const [styleFilter, setStyleFilter] = useState<StyleFilter>("ALL");

    const visiblePresets = useMemo(
        () => getFeaturedPresets(styleFilter),
        [styleFilter]
    );

    return (
        <div className="h-full flex-1 flex flex-col justify-between gap-2 animate-in fade-in duration-300">
            {/* Top Header + Style Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white dark:bg-[#151925] border border-gray-200 dark:border-white/10 shadow-sm shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <BookOpen size={12} className="text-gold shrink-0" />
                    <span className="text-[11px] sm:text-xs font-extrabold text-gray-900 dark:text-white tabular-nums truncate">
                        {`Strategy Templates (${PLAYBOOK_PRESETS.length})`}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-gray-100 dark:bg-white/[0.04] border border-gray-200 dark:border-white/10">
                    {STYLE_FILTERS.map((style) => {
                        const isSelected = styleFilter === style;
                        return (
                            <Button
                                key={style}
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-pressed={isSelected}
                                onClick={() => setStyleFilter(style)}
                                className={cn(
                                    "relative z-10 h-auto px-2.5 py-1 rounded-lg text-[10px] font-bold border border-transparent hover:bg-transparent transition-colors duration-200 whitespace-nowrap tabular-nums",
                                    isSelected
                                        ? "!text-white"
                                        : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:border-gray-200 dark:hover:border-white/10"
                                )}
                            >
                                {isSelected && (
                                    <motion.div
                                        layoutId="strategy-preview-style-tab"
                                        className="absolute inset-0 bg-gold shadow-md rounded-lg -z-10"
                                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                    />
                                )}
                                {style === "ALL" ? `All (${PLAYBOOK_PRESETS.length})` : style}
                            </Button>
                        );
                    })}
                </div>
            </div>

            {/* 2 Featured Playbook Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                {visiblePresets.map((preset) => (
                    <div
                        key={preset.id}
                        className="rounded-xl bg-white dark:bg-[#151925] border border-gray-200 dark:border-white/10 p-2.5 flex flex-col justify-between gap-2 shadow-sm min-w-0"
                    >
                        <PlaybookSchematicSvg
                            type={preset.schematicType}
                            accentColor={preset.color}
                            className="h-[124px] sm:h-[132px]"
                        />

                        <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center justify-between gap-1.5">
                                <span className="px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase bg-amber-500/10 text-amber-700 dark:text-gold shrink-0">
                                    {preset.style}
                                </span>
                                <span className="text-[10px] tabular-nums font-bold text-gray-600 dark:text-gray-300 truncate">
                                    {`Min 1:${preset.riskRewardMin} · ${preset.ruleItems.length} rules`}
                                </span>
                            </div>

                            <div className="flex items-center justify-between gap-2 min-w-0">
                                <h5 className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                                    {stripStrategyNumberPrefix(preset.name)}
                                </h5>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-gold/10 border border-gold/25 text-[9px] font-bold text-amber-700 dark:text-gold whitespace-nowrap shrink-0">
                                    <Copy size={10} />
                                    1-Click Clone
                                </span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Bottom Summary Strip */}
            <div className="px-2.5 py-1.5 rounded-lg bg-gray-50/80 dark:bg-[#151925] border border-gray-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[10px] shrink-0">
                <span className="font-bold text-gray-800 dark:text-gray-200">
                    28 Illustrated Playbooks · SMC, ICT &amp; Price Action
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Auto-attaches ENTRY · RISK · SESSION rules
                </span>
            </div>
        </div>
    );
}
