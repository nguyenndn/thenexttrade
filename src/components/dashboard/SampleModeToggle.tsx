"use client";

import { FlaskConical, X } from "lucide-react";
import { useSampleMode } from "@/components/providers/SampleModeProvider";
import { Button } from "@/components/ui/Button";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function SampleModeToggle({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
    const { isSampleMode, toggleSampleMode } = useSampleMode();

    return (
        <TooltipProvider delayDuration={150}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={toggleSampleMode}
                        aria-label={
                            isSampleMode
                                ? "Exit sample data mode"
                                : "Explore sample data playground"
                        }
                        className={cn(
                            "rounded-lg transition-all duration-200 border text-xs font-semibold gap-1.5 shrink-0",
                            isSampleMode
                                ? "inline-flex h-8 sm:h-9 px-2.5 sm:px-3 border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 shadow-sm shadow-amber-500/10"
                                : alwaysVisible
                                  ? "inline-flex h-8 px-3 border-amber-500/35 bg-white dark:bg-[#1E2028] text-amber-700 dark:text-amber-300 hover:border-amber-500/60 hover:bg-amber-500/10"
                                  : "hidden sm:inline-flex h-9 px-2.5 sm:px-3 border-dashboard text-gray-600 dark:text-gray-300 hover:border-amber-500/40 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-500/5"
                        )}
                    >
                        {isSampleMode ? (
                            <>
                                <span className={cn("relative flex h-2 w-2 shrink-0", !alwaysVisible && "hidden sm:flex")}>
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                                </span>
                                <FlaskConical size={14} className="shrink-0 text-amber-500" />
                                <span className={cn("font-bold", !alwaysVisible && "hidden sm:inline")}>Sample Mode</span>
                                <span className={cn("text-[11px] px-1.5 py-0.5 rounded-lg bg-amber-500/20 font-bold uppercase tracking-wider", !alwaysVisible && "hidden md:inline")}>
                                    ON
                                </span>
                                <X
                                    size={13}
                                    className="ml-0.5 text-amber-600/70 dark:text-amber-400/70 hover:text-amber-600 dark:hover:text-amber-300 transition-colors"
                                />
                            </>
                        ) : (
                            <>
                                <FlaskConical
                                    size={14}
                                    className="shrink-0 text-amber-500 dark:text-amber-400"
                                />
                                <span className={cn(!alwaysVisible && "hidden sm:inline")}>Sample Data</span>
                            </>
                        )}
                    </Button>
                </TooltipTrigger>
                <TooltipContent
                    side="bottom"
                    align="end"
                    className="max-w-[240px] bg-gray-950 px-3 py-2 text-xs leading-relaxed text-white shadow-xl dark:bg-white dark:text-gray-950"
                >
                    {isSampleMode
                        ? "Currently viewing 25 sample trades. Click to exit and return to live account data."
                        : "Preview TheNextTrade with 25 sample trades without connecting MT5."}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
