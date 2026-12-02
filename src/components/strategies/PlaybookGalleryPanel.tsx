"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, BookOpen, Check, Copy, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buttonVariants } from "@/components/ui/button-variants";
import { PremiumInput } from "@/components/ui/PremiumInput";
import { createStrategy } from "@/actions/strategies";
import {
    PLAYBOOK_PRESETS,
    getAllStrategyMatchKeys,
    stripStrategyNumberPrefix,
    type PlaybookPreset,
    type PlaybookStyle,
} from "@/lib/strategies/playbook-presets";
import { PlaybookSchematicSvg } from "./PlaybookSchematicSvg";
import { cn } from "@/lib/utils";

interface PlaybookGalleryPanelProps {
    existingStrategyNames: string[];
    onCloned: () => void;
}

type StyleFilter = "ALL" | PlaybookStyle;

export function PlaybookGalleryPanel({
    existingStrategyNames,
    onCloned,
}: PlaybookGalleryPanelProps) {
    const [styleFilter, setStyleFilter] = useState<StyleFilter>("ALL");
    const [query, setQuery] = useState("");
    const [cloningId, setCloningId] = useState<string | null>(null);

    const existingSet = useMemo(() => {
        const keys = new Set<string>();
        for (const name of existingStrategyNames) {
            for (const k of getAllStrategyMatchKeys(name)) {
                keys.add(k);
            }
        }
        return keys;
    }, [existingStrategyNames]);

    const filteredPresets = useMemo(() => {
        const q = query.trim().toLowerCase();
        return PLAYBOOK_PRESETS.filter((preset) => {
            if (styleFilter !== "ALL" && preset.style !== styleFilter) {
                return false;
            }
            if (!q) return true;
            return (
                preset.name.toLowerCase().includes(q) ||
                preset.formula.toLowerCase().includes(q) ||
                preset.pairs.some((p) => p.toLowerCase().includes(q)) ||
                preset.setupType.toLowerCase().includes(q)
            );
        });
    }, [styleFilter, query]);

    const handleClone = async (preset: PlaybookPreset) => {
        setCloningId(preset.id);
        try {
            const baseName = preset.name;
            const targetName =
                existingSet.has(baseName.toLowerCase()) ||
                existingSet.has(stripStrategyNumberPrefix(baseName).toLowerCase())
                    ? `${baseName} (Copy)`
                    : baseName;

            const res = await createStrategy({
                name: targetName,
                description: preset.description,
                rules: null,
                ruleItems: preset.ruleItems.map((r) => ({ ...r, isActive: true })),
                color: preset.color,
                isPlaybook: true,
                setupType: preset.setupType,
                timeframes: preset.timeframes,
                pairs: preset.pairs,
                idealEntry: preset.idealEntry,
                idealStopLoss: preset.idealStopLoss,
                idealTakeProfit: preset.idealTakeProfit,
                riskRewardMin: preset.riskRewardMin,
                referenceImages: [],
            });

            if (res.error) throw new Error(res.error);

            toast.success(`Cloned "${targetName}" with ${preset.ruleItems.length} rules!`);
            onCloned();
        } catch (err) {
            toast.error(
                err instanceof Error ? err.message : "Failed to clone strategy"
            );
        } finally {
            setCloningId(null);
        }
    };

    return (
        <div className="space-y-4 md:space-y-6">
            {/* Filter & Search Bar */}
            <div className="bg-white dark:bg-[#1E2028] border border-dashboard rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                <div className="w-full sm:max-w-xs">
                    <PremiumInput
                        icon={Search}
                        aria-label="Filter strategy templates by setup or pair"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="py-2 text-xs sm:text-sm"
                    />
                </div>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-gray-50 dark:bg-white/5 border border-dashboard overflow-x-auto scrollbar-hide">
                    {(["ALL", "Scalp", "Intraday", "Swing"] as const).map((style) => (
                        <Button
                            key={style}
                            type="button"
                            size="sm"
                            variant={styleFilter === style ? "gold" : "ghost"}
                            onClick={() => setStyleFilter(style)}
                            className="h-auto px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap"
                        >
                            {style === "ALL" ? `All (${PLAYBOOK_PRESETS.length})` : style}
                        </Button>
                    ))}
                </div>
            </div>

            {/* Illustrated Template Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {filteredPresets.map((preset) => {
                    const isCloned =
                        existingSet.has(preset.name.toLowerCase()) ||
                        existingSet.has(stripStrategyNumberPrefix(preset.name).toLowerCase());
                    const isCloning = cloningId === preset.id;

                    return (
                        <div
                            key={preset.id}
                            className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-3.5 flex flex-col justify-between gap-3 shadow-sm hover:border-amber-500/40 transition-all min-w-0"
                        >
                            <div className="space-y-3">
                                <Link
                                    href={`/dashboard/strategies/templates/${preset.id}`}
                                    aria-label={`View ${preset.name} full guide`}
                                    className="block rounded-lg hover:ring-2 hover:ring-amber-500/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 transition-shadow"
                                >
                                    <PlaybookSchematicSvg
                                        type={preset.schematicType}
                                        accentColor={preset.color}
                                    />
                                </Link>

                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5">
                                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase bg-amber-500/10 text-amber-600 dark:text-gold">
                                            {preset.style}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300">
                                            {preset.setupType}
                                        </span>
                                    </div>
                                    <span className="text-[10px] tabular-nums font-bold text-emerald-500">
                                        Min 1:{preset.riskRewardMin.toFixed(1)} R:R ·{" "}
                                        {preset.ruleItems.length} Rules
                                    </span>
                                </div>

                                <div>
                                    <h3 className="text-sm sm:text-base font-black text-gray-900 dark:text-white leading-snug">
                                        <Link
                                            href={`/dashboard/strategies/templates/${preset.id}`}
                                            className="hover:text-amber-600 dark:hover:text-gold transition-colors focus:outline-none focus-visible:underline"
                                        >
                                            {preset.name}
                                        </Link>
                                    </h3>
                                    <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-1 line-clamp-1">
                                        {preset.formula}
                                    </p>
                                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1.5 line-clamp-2 leading-relaxed">
                                        {preset.description}
                                    </p>
                                </div>

                                <div className="p-2.5 rounded-lg bg-red-500/[0.04] dark:bg-red-500/[0.06] border border-red-500/15 flex items-start gap-2">
                                    <AlertTriangle
                                        size={13}
                                        className="text-red-500 shrink-0 mt-0.5"
                                    />
                                    <p className="text-[11px] text-gray-600 dark:text-gray-300 line-clamp-2 leading-snug">
                                        <span className="font-bold text-red-600 dark:text-red-400">
                                            Avoid:{" "}
                                        </span>
                                        {preset.commonTrap}
                                    </p>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-gray-100 dark:border-white/5 flex items-center gap-1.5">
                                <Link
                                    href={`/dashboard/strategies/templates/${preset.id}`}
                                    className={cn(
                                        buttonVariants({ variant: "outline", size: "sm" }),
                                        "flex-1 px-2 gap-1 text-[11px] font-bold min-w-0"
                                    )}
                                >
                                    <BookOpen size={12} className="shrink-0" />
                                    <span className="truncate">Full Guide</span>
                                </Link>
                                <Button
                                    type="button"
                                    variant={isCloned ? "outline" : "gold"}
                                    size="sm"
                                    disabled={isCloning}
                                    onClick={() => handleClone(preset)}
                                    className="flex-1 px-2 gap-1 text-[11px] font-bold min-w-0"
                                >
                                    {isCloned ? (
                                        <>
                                            <Check
                                                size={13}
                                                className="text-emerald-500"
                                            />
                                            <span>Added</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy size={13} />
                                            <span>
                                                {isCloning ? "Cloning..." : "Clone"}
                                            </span>
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
