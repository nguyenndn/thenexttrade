"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SCHEMATIC_SCENES } from "./schematic-scenes";
import { mirrorSchematicScene } from "./schematic-mirror";
import { calculateGoldPips, normToScenePrice } from "./schematic-candle-builder";
import { SchematicReplayCanvas } from "./SchematicReplayCanvas";
import type { PlaybookSchematicType } from "@/lib/strategies/playbook-presets";
import { getStrategyReplayMilestones, resolveStrategyReplayBanner } from "@/lib/strategies/strategy-replay";
import { cn } from "@/lib/utils";

interface StrategyStepReplayPlayerProps {
    type?: PlaybookSchematicType;
    accentColor?: string;
    mirrored?: boolean;
}

export function StrategyStepReplayPlayer({ type = "choch-retest", accentColor = "#F59E0B", mirrored = false }: StrategyStepReplayPlayerProps) {
    const baseScene = SCHEMATIC_SCENES[type] ?? SCHEMATIC_SCENES["choch-retest"];
    const scene = useMemo(() => (mirrored ? mirrorSchematicScene(baseScene) : baseScene), [baseScene, mirrored]);
    const count = scene.candles.length;
    const isLong = scene.direction === "LONG";
    const milestones = useMemo(() => getStrategyReplayMilestones(type, scene, mirrored), [type, scene, mirrored]);

    const entryUsd = normToScenePrice(scene.position.entryPrice, scene.priceBase, scene.priceSpan);
    const slPips = calculateGoldPips(entryUsd, normToScenePrice(scene.position.slPrice, scene.priceBase, scene.priceSpan));
    const tpPips = calculateGoldPips(entryUsd, normToScenePrice(scene.position.tpPrice, scene.priceBase, scene.priceSpan));

    const [currentBar, setCurrentBar] = useState(count - 1);
    const [isPlaying, setIsPlaying] = useState(false);
    const [speed, setSpeed] = useState<1 | 2>(1);

    useEffect(() => {
        setIsPlaying(false);
        setCurrentBar(count - 1);
    }, [type, mirrored, count]);

    useEffect(() => {
        if (!isPlaying) return;
        if (currentBar >= count - 1) {
            setIsPlaying(false);
            return;
        }
        const hit = milestones.find((m) => m.barIdx === currentBar);
        const delay = hit ? Math.round(hit.pauseMs / speed) : speed === 2 ? 140 : 280;
        const timer = setTimeout(() => setCurrentBar((prev) => Math.min(count - 1, prev + 1)), delay);
        return () => clearTimeout(timer);
    }, [isPlaying, currentBar, count, speed, milestones]);

    const activeBanner = useMemo(
        () => resolveStrategyReplayBanner(type, scene, currentBar, mirrored),
        [type, scene, currentBar, mirrored]
    );
    const isAtEnd = currentBar >= count - 1 && !isPlaying;

    const handlePrimaryAction = () => {
        if (isAtEnd) {
            setCurrentBar(0);
            setIsPlaying(true);
            return;
        }
        setIsPlaying((prev) => !prev);
    };

    const jumpToBar = (bar: number) => {
        setIsPlaying(false);
        setCurrentBar(Math.max(0, Math.min(count - 1, bar)));
    };

    return (
        <div className="relative w-full rounded-xl overflow-hidden flex flex-col select-none bg-white dark:bg-[#131722] border border-[#E0E3EB] dark:border-[#2A2E39] [--tv-canvas:#FFFFFF] dark:[--tv-canvas:#131722] [--tv-grid:rgba(42,46,57,0.06)] dark:[--tv-grid:rgba(240,243,250,0.055)] [--tv-axis:#E0E3EB] dark:[--tv-axis:#2A2E39] [--tv-band:rgba(245,158,11,0.06)] dark:[--tv-band:rgba(245,158,11,0.07)]">
            <div className="h-7 px-2.5 shrink-0 flex items-center justify-between gap-2 bg-white dark:bg-[#131722] border-b border-[#E0E3EB] dark:border-[#2A2E39]">
                <div className="flex items-center gap-1.5 min-w-0 tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: isLong ? "#089981" : "#F23645" }} />
                    <span className="text-[10px] font-bold tracking-tight text-[#131722] dark:text-[#D1D4DC]">{scene.symbol}</span>
                    <span className="text-[9px] font-semibold text-[#787B86]">· {scene.timeframe}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                    <span className="text-[9px] font-semibold text-[#787B86]">{`SL ${slPips}p · TP ${tpPips}p`}</span>
                    <span className={cn("text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-[3px] leading-none", isLong ? "bg-[#089981]/12 text-[#089981]" : "bg-[#F23645]/12 text-[#F23645]")}>{scene.direction}</span>
                    <span className="text-[9px] font-bold text-[#787B86]">{`1:${scene.rrLabel.replace("R", "")}`}</span>
                </div>
            </div>

            <SchematicReplayCanvas type={type} scene={scene} currentBar={currentBar} accentColor={accentColor} />

            <div className="px-3 py-2.5 border-t border-[#E0E3EB] dark:border-[#2A2E39] bg-slate-50/70 dark:bg-[#161B26] space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                                Step {activeBanner.stepNumber}/5
                            </span>
                            <span className="text-xs font-bold text-gray-900 dark:text-gray-100">{activeBanner.title}</span>
                        </div>
                        <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-snug">{activeBanner.caption}</p>
                    </div>
                    <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 tabular-nums shrink-0">{currentBar + 1}/{count}</span>
                </div>

                <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant={isPlaying ? "outline" : "primary"} onClick={handlePrimaryAction} className="h-7 px-2.5 text-[11px] rounded-lg shrink-0">
                        {isAtEnd ? <RotateCcw className="w-3.5 h-3.5" /> : isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{isAtEnd ? "Replay Setup" : isPlaying ? "Pause" : "Play"}</span>
                    </Button>
                    <Button type="button" size="sm" variant="outline" aria-label="Previous candle" disabled={currentBar <= 0} onClick={() => jumpToBar(currentBar - 1)} className="h-7 w-7 p-0 rounded-lg shrink-0">
                        <ChevronLeft className="w-3.5 h-3.5" />
                    </Button>
                    <input type="range" min={0} max={count - 1} value={currentBar} aria-label="Replay bar position" onChange={(e) => jumpToBar(Number(e.target.value))} className="flex-1 h-1.5 cursor-pointer accent-amber-500" />
                    <Button type="button" size="sm" variant="outline" aria-label="Next candle" disabled={currentBar >= count - 1} onClick={() => jumpToBar(currentBar + 1)} className="h-7 w-7 p-0 rounded-lg shrink-0">
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                    <Button type="button" size="sm" variant="outline" aria-label="Toggle playback speed" onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))} className="h-7 px-2 text-[11px] font-bold rounded-lg tabular-nums shrink-0">
                        {speed}x
                    </Button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {milestones.map((m) => (
                        <Button key={m.id} type="button" size="sm" variant={activeBanner.stepNumber === m.stepNumber ? "primary" : "outline"} onClick={() => jumpToBar(m.barIdx)} className="h-6 px-2 text-[10px] font-semibold rounded-lg tabular-nums">
                            {m.shortLabel}
                        </Button>
                    ))}
                </div>
            </div>
        </div>
    );
}
