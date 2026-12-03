"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buttonVariants } from "@/components/ui/button-variants";
import { createStrategy } from "@/actions/strategies";
import { SHOW_STRATEGY_ACADEMY_LINKS, type PlaybookPreset } from "@/lib/strategies/playbook-presets";
import type { PlaybookDeepGuide } from "@/lib/strategies/playbook-guides-types";
import { StrategyStepReplayPlayer } from "@/components/strategies/StrategyStepReplayPlayer";
import { PlaybookHeroSpecsSidebar } from "./PlaybookHeroSpecsSidebar";
import { useFeatureFlags } from "@/lib/dashboard-context";
import { cn } from "@/lib/utils";

interface PlaybookDetailHeaderProps {
    preset: PlaybookPreset;
    guide: PlaybookDeepGuide;
    primaryDirection: "LONG" | "SHORT";
    selectedDirection: "LONG" | "SHORT";
    onSelectDirection: (dir: "LONG" | "SHORT") => void;
    isInitiallyCloned: boolean;
    relatedLesson?: { slug: string; title: string } | null;
    prevPreset?: { id: string; name: string } | null;
    nextPreset?: { id: string; name: string } | null;
}

export function PlaybookDetailHeader({
    preset, guide, primaryDirection, selectedDirection, onSelectDirection,
    isInitiallyCloned, relatedLesson, prevPreset, nextPreset,
}: PlaybookDetailHeaderProps) {
    const router = useRouter();
    const { isEnabled } = useFeatureFlags();
    const showAcademyLink = SHOW_STRATEGY_ACADEMY_LINKS && isEnabled("feature_academy");
    const [isCloning, setIsCloning] = useState(false);
    const [hasCloned, setHasCloned] = useState(isInitiallyCloned);

    const handleClone = async () => {
        setIsCloning(true);
        try {
            const targetName = hasCloned ? `${preset.name} (Copy)` : preset.name;
            const res = await createStrategy({
                name: targetName, description: preset.description, rules: null,
                ruleItems: preset.ruleItems.map((r) => ({ ...r, isActive: true })),
                color: preset.color, isPlaybook: true, setupType: preset.setupType,
                timeframes: preset.timeframes, pairs: preset.pairs,
                idealEntry: preset.idealEntry, idealStopLoss: preset.idealStopLoss,
                idealTakeProfit: preset.idealTakeProfit, riskRewardMin: preset.riskRewardMin, referenceImages: [],
            });
            if (res.error) throw new Error(res.error);
            setHasCloned(true);
            toast.success(`Cloned "${targetName}" with ${preset.ruleItems.length} rules.`);
            router.refresh();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to clone strategy");
        } finally {
            setIsCloning(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
                <Link href="/dashboard/strategies?tab=templates" aria-label="Back to Gallery" className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg h-8 px-2.5 py-0 gap-1.5 text-xs font-bold shrink-0" })}>
                    <ArrowLeft size={14} /><span className="hidden sm:inline">Back to Gallery</span><span className="sm:hidden">Gallery</span>
                </Link>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {prevPreset && (
                        <Link href={`/dashboard/strategies/templates/${prevPreset.id}`} aria-label={`Previous strategy: ${prevPreset.name}`} className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg h-8 w-8 p-0 sm:w-auto sm:px-2.5 gap-1 text-xs font-bold" })}>
                            <ChevronLeft size={14} /><span className="hidden sm:inline">Prev</span>
                        </Link>
                    )}
                    {nextPreset && (
                        <Link href={`/dashboard/strategies/templates/${nextPreset.id}`} aria-label={`Next strategy: ${nextPreset.name}`} className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg h-8 w-8 p-0 sm:w-auto sm:px-2.5 gap-1 text-xs font-bold" })}>
                            <span className="hidden sm:inline">Next</span><ChevronRight size={14} />
                        </Link>
                    )}
                    <Button type="button" size="sm" variant={hasCloned ? "outline" : "gold"} isLoading={isCloning} onClick={handleClone} className="rounded-lg h-8 px-2.5 py-0 gap-1.5 text-xs font-bold shrink-0">
                        {hasCloned ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                        <span className="sm:hidden">{isCloning ? "Cloning..." : hasCloned ? "Cloned" : "Clone"}</span>
                        <span className="hidden sm:inline">{isCloning ? "Cloning Strategy..." : hasCloned ? "Cloned" : "Clone to My Strategies"}</span>
                    </Button>
                </div>
            </div>

            <section className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-3 sm:p-6 shadow-sm space-y-4 sm:space-y-5">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: preset.color }} />
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase bg-amber-500/10 text-amber-600 dark:text-gold">{preset.style}</span>
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300">{preset.setupType} · {preset.market}</span>
                        {showAcademyLink && relatedLesson && (
                            <Link href={`/dashboard/academy/lessons/${relatedLesson.slug}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors">
                                <GraduationCap size={12} /><span>Academy Lesson: {relatedLesson.title}</span>
                            </Link>
                        )}
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">{preset.name}</h1>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">{preset.description}</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-8 space-y-3">
                        <div className="p-3 rounded-xl bg-amber-500/[0.06] border border-amber-500/20">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-gold">Step-by-Step</p>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700/75 dark:text-gold/75">
                                    {`Primary ${primaryDirection}`}
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-gray-800 dark:text-gray-100 mt-0.5 tabular-nums">{preset.formula}</p>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Chart Example</span>
                            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 w-full sm:w-auto p-1 rounded-lg bg-gray-100 dark:bg-[#151925] border border-dashboard">
                                {(["LONG", "SHORT"] as const).map((dir) => {
                                    const active = selectedDirection === dir;
                                    const tag = dir === primaryDirection ? "Primary" : "Opposite";
                                    const activeCls = dir === "LONG" ? "bg-[#089981] text-white hover:bg-[#089981]/90 hover:text-white" : "bg-[#F23645] text-white hover:bg-[#F23645]/90 hover:text-white";
                                    return (
                                        <Button key={dir} type="button" size="sm" variant="ghost" aria-pressed={active} onClick={() => onSelectDirection(dir)} className={cn("h-auto justify-center whitespace-nowrap px-2.5 py-1 rounded-lg text-[11px] font-bold gap-1", active && activeCls)}>
                                            <span>{dir === "LONG" ? "LONG (Buy)" : "SHORT (Sell)"}</span><span className="opacity-75 text-[10px] font-semibold">· {tag}</span>
                                        </Button>
                                    );
                                })}
                            </div>
                        </div>
                        <StrategyStepReplayPlayer type={preset.schematicType} accentColor={preset.color} mirrored={selectedDirection !== primaryDirection} />
                    </div>
                    <PlaybookHeroSpecsSidebar
                        preset={preset}
                        guide={guide}
                        primaryDirection={primaryDirection}
                        selectedDirection={selectedDirection}
                    />
                </div>
            </section>
        </div>
    );
}
