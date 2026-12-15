"use client";

import React from "react";
import { Button } from "@/components/ui/Button";
import {
    SNR_MODULES,
    SnrEngineKey,
    SnrEngineUnitState,
} from "./snr-system-data";

interface SnrEngineGridProps {
    engines: Record<SnrEngineKey, SnrEngineUnitState>;
    totalZones: number;
    dailyTrades: number;
    onToggleEngine: (key: SnrEngineKey) => void;
}

export function SnrEngineGrid({
    engines,
    totalZones,
    dailyTrades,
    onToggleEngine,
}: SnrEngineGridProps) {
    return (
        <div className="border border-[#1c2b40] bg-[#090d16] px-2.5 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase text-[#ffd21f]">
                    ENTRY STRATEGY
                </span>
                <span className="text-[10px] font-bold text-[#00d4ff] tabular-nums">
                    {`Zones:${totalZones} | Fixed Lot | Day:${dailyTrades}`}
                </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {SNR_MODULES.map(({ key, label }, idx) => {
                    const unit = engines[key];
                    return (
                        <Button
                            key={key}
                            type="button"
                            variant="ghost"
                            onClick={() => onToggleEngine(key)}
                            aria-pressed={unit.enabled}
                            className={`h-auto rounded-none px-1.5 py-1.5 text-[9.5px] uppercase tracking-tight whitespace-nowrap ${
                                idx === SNR_MODULES.length - 1
                                    ? "col-span-2 sm:col-span-1"
                                    : ""
                            } ${
                                unit.enabled
                                    ? "border border-[#00b8d9] bg-[#0c3b47] font-bold text-white hover:bg-[#104c5b] hover:text-white"
                                    : "border border-[#1e293b] bg-[#0c111b] font-semibold text-[#94a3b8] hover:bg-[#141c2b] hover:text-white"
                            }`}
                        >
                            {`${label} : ${unit.enabled ? "ON" : "OFF"}`}
                        </Button>
                    );
                })}
            </div>
        </div>
    );
}
