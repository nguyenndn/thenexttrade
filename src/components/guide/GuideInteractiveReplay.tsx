"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { GuideModuleSpec } from "@/lib/guide/dashboard-guide-types";
import { cn } from "@/lib/utils";
import { GuideReplayStage } from "./GuideReplayStage";

interface GuideInteractiveReplayProps {
    module: GuideModuleSpec;
    compact?: boolean;
}

const STEP_INTERVAL_MS = 2600;

function prefersReducedMotion(): boolean {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function GuideInteractiveReplay({ module, compact = false }: GuideInteractiveReplayProps) {
    const { replayScene } = module;
    const steps = replayScene.steps;
    const total = steps.length;

    const [stepIdx, setStepIdx] = useState(0);
    const [isPlaying, setIsPlaying] = useState(() => total > 1 && !prefersReducedMotion());

    useEffect(() => {
        setStepIdx(0);
        setIsPlaying(steps.length > 1 && !prefersReducedMotion());
    }, [module.id, steps.length]);

    useEffect(() => {
        if (!isPlaying || total <= 1) return;
        if (stepIdx >= total - 1) {
            setIsPlaying(false);
            return;
        }
        const timer = setTimeout(() => setStepIdx((prev) => Math.min(total - 1, prev + 1)), STEP_INTERVAL_MS);
        return () => clearTimeout(timer);
    }, [isPlaying, stepIdx, total]);

    if (total === 0) return null;

    const clampedIdx = Math.max(0, Math.min(stepIdx, total - 1));
    const activeStep = steps[clampedIdx];
    const isAtEnd = clampedIdx >= total - 1 && !isPlaying;
    const primaryLabel = isAtEnd ? "Replay" : isPlaying ? "Pause" : "Play";
    const progressPct = total > 1 ? (clampedIdx / (total - 1)) * 100 : 100;

    const handlePrimaryAction = () => {
        if (isAtEnd) {
            setStepIdx(0);
            setIsPlaying(total > 1);
            return;
        }
        setIsPlaying((prev) => !prev);
    };

    const jumpToStep = (nextIdx: number) => {
        setIsPlaying(false);
        setStepIdx(Math.max(0, Math.min(total - 1, nextIdx)));
    };

    return (
        <div className="relative w-full rounded-xl overflow-hidden flex flex-col select-none bg-white dark:bg-[#131722] border border-[#E0E3EB] dark:border-[#2A2E39]">
            <GuideReplayStage
                moduleId={module.id}
                topBarTitle={replayScene.topBarTitle}
                topBarBadge={replayScene.topBarBadge}
                panels={replayScene.panels}
                activeStep={activeStep}
                compact={compact}
            />

            <div className={cn("border-t border-[#E0E3EB] dark:border-[#2A2E39] bg-slate-50/70 dark:bg-[#161B26]", compact ? "px-2.5 py-2 space-y-2" : "px-3.5 py-3 space-y-2.5")}>
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <span className="inline-flex items-center rounded-sm bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                                {`Step ${clampedIdx + 1}/${total}`}
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">{activeStep.title}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">{activeStep.description}</p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">{`${clampedIdx + 1} / ${total}`}</span>
                </div>

                <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="primary" aria-label={primaryLabel} onClick={handlePrimaryAction} className="h-8 px-3 text-xs rounded-lg shrink-0">
                        {isAtEnd ? <RotateCcw className="w-3.5 h-3.5" /> : isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{primaryLabel}</span>
                    </Button>

                    <Button type="button" size="sm" variant="outline" aria-label="Previous step" disabled={clampedIdx <= 0} onClick={() => jumpToStep(clampedIdx - 1)} className="h-8 w-8 p-0 rounded-lg shrink-0">
                        <ChevronLeft className="w-4 h-4" />
                    </Button>

                    <div className="relative flex-1 min-w-0 h-5 flex items-center">
                        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                            <div className="h-full bg-amber-500 transition-all duration-300 ease-out" style={{ width: `${progressPct}%` }} />
                        </div>
                        {total > 1 && steps.map((step, idx) => (
                            <span
                                key={`${step.targetId}-${idx}`}
                                className={cn(
                                    "pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full transition-colors",
                                    idx <= clampedIdx ? "bg-amber-500 ring-2 ring-white dark:ring-[#161B26]" : "bg-slate-300 dark:bg-slate-600"
                                )}
                                style={{ left: `${(idx / (total - 1)) * 100}%` }}
                            />
                        ))}
                        <input
                            type="range"
                            min={0}
                            max={Math.max(0, total - 1)}
                            step={1}
                            value={clampedIdx}
                            aria-label="Walkthrough step position"
                            onChange={(e) => jumpToStep(Number(e.target.value))}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                    </div>

                    <Button type="button" size="sm" variant="outline" aria-label="Next step" disabled={clampedIdx >= total - 1} onClick={() => jumpToStep(clampedIdx + 1)} className="h-8 w-8 p-0 rounded-lg shrink-0">
                        <ChevronRight className="w-4 h-4" />
                    </Button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {steps.map((step, idx) => {
                        const isActive = idx === clampedIdx;
                        return (
                            <Button
                                key={`${step.activePill}-${idx}`}
                                type="button"
                                size="sm"
                                variant={isActive ? "primary" : "outline"}
                                onClick={() => jumpToStep(idx)}
                                className={cn("h-7 px-2.5 text-xs font-semibold rounded-sm tabular-nums whitespace-nowrap", !isActive && "bg-white/60 dark:bg-white/[0.03]")}
                            >
                                {step.activePill}
                            </Button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
