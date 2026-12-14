"use client";

import { Fragment } from "react";
import { ArrowDown, ArrowRight, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useFeatureFlags } from "@/lib/dashboard-context";
import {
    DASHBOARD_FLOW_STAGES,
    DASHBOARD_GUIDE_MAP,
} from "@/lib/guide/dashboard-guide-data";
import type { GuideModuleId } from "@/lib/guide/dashboard-guide-types";

interface GuideSystemFlowMapProps {
    onSelectModule: (id: GuideModuleId) => void;
}

const STAGE_CONNECTOR_LABELS = ["MT5 History", "Tagged Trades"] as const;

export function GuideSystemFlowMap({ onSelectModule }: GuideSystemFlowMapProps) {
    const { isEnabled } = useFeatureFlags();

    return (
        <div className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        How Everything Connects
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Click any screen below to see how it works and what every button does.
                    </p>
                </div>
                <span className="inline-flex items-center rounded-sm bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                    3 Simple Steps
                </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_auto_1fr] items-stretch gap-3">
                {DASHBOARD_FLOW_STAGES.map((stage, stageIndex) => {
                    const visibleModules = stage.moduleIds
                        .map((id) => DASHBOARD_GUIDE_MAP[id])
                        .filter((mod) => {
                            if (!mod) return false;
                            if (mod.featureFlag && !isEnabled(mod.featureFlag)) {
                                return false;
                            }
                            return true;
                        });

                    return (
                        <Fragment key={stage.id}>
                            <div className="rounded-xl border border-slate-200/90 dark:border-white/10 bg-slate-50/70 dark:bg-[#151925] p-3.5 flex flex-col gap-3">
                                <div className="flex items-start gap-2.5">
                                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-sm bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold tabular-nums shrink-0">
                                        {stageIndex + 1}
                                    </span>
                                    <div className="min-w-0">
                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                                            {stage.title}
                                        </h4>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                            {stage.subtitle}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2">
                                    {visibleModules.map((mod) => (
                                        <Button
                                            key={mod.id}
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => onSelectModule(mod.id)}
                                            className="w-full h-auto justify-between text-left px-3 py-2 rounded-lg bg-white dark:bg-[#1E2028] border-slate-200/90 dark:border-white/10 hover:border-amber-500/60 dark:hover:border-amber-500/50 hover:bg-amber-500/5 group"
                                        >
                                            <div className="min-w-0 flex flex-col items-start">
                                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                                    {mod.shortTitle}
                                                </span>
                                                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                                    {mod.section}
                                                </span>
                                            </div>
                                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all shrink-0" />
                                        </Button>
                                    ))}
                                </div>
                            </div>

                            {stageIndex < DASHBOARD_FLOW_STAGES.length - 1 && (
                                <div
                                    aria-hidden="true"
                                    className="flex lg:flex-col items-center justify-center gap-1.5 py-1 lg:py-0 lg:px-1 text-amber-500"
                                >
                                    <span className="rounded-sm border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                                        {STAGE_CONNECTOR_LABELS[stageIndex] ?? ""}
                                    </span>
                                    <ArrowDown className="w-4 h-4 lg:hidden shrink-0" />
                                    <ArrowRight className="w-4 h-4 hidden lg:block shrink-0" />
                                </div>
                            )}
                        </Fragment>
                    );
                })}
            </div>
        </div>
    );
}
