"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { PreviewConnectView } from "@/components/home/preview/PreviewConnectView";
import { PreviewStrategyLibraryView } from "@/components/home/preview/PreviewStrategyLibraryView";
import { PreviewAnalyzeView } from "@/components/home/preview/PreviewAnalyzeView";
import { PreviewImproveView } from "@/components/home/preview/PreviewImproveView";
import { type WorkflowStepItem } from "./journal-preview-steps";

interface WorkflowConsolePreviewProps {
    steps: readonly WorkflowStepItem[];
    activeStep: number;
    onSelectStep: (stepId: number) => void;
}

export function WorkflowConsolePreview({
    steps,
    activeStep,
    onSelectStep,
}: WorkflowConsolePreviewProps) {
    return (
        <div className="lg:col-span-7 flex flex-col min-h-[430px]">
            <div className="relative p-3.5 sm:p-4 rounded-xl border border-gold/25 dark:border-gold/15 bg-white/95 dark:bg-[#0D111C] shadow-[0_20px_50px_rgba(15,23,42,0.1)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-md overflow-hidden flex flex-1 flex-col justify-between">
                {/* Subtle Ambient Decorative Glows */}
                <div className="absolute -top-12 -left-12 w-48 h-48 bg-gold/15 dark:bg-gold/5 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

                {/* App Window Header Bar */}
                <div className="relative z-10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-2 gap-y-2 px-1 sm:px-1.5 pb-2.5 border-b border-gray-200 dark:border-white/10 mb-2.5 shrink-0">
                    <div className="flex items-center gap-1.5 shrink-0">
                        <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    </div>

                    {/* Step Switcher: Full-width segmented row on mobile; inline center bar on sm+ */}
                    <div
                        role="tablist"
                        aria-label="Workflow preview view tabs"
                        className="order-last sm:order-none w-full sm:w-auto flex flex-wrap sm:flex-nowrap items-center gap-1 bg-gray-100 dark:bg-[#151925] p-1 rounded-xl border border-gray-200 dark:border-white/10"
                    >
                        {steps.map((step) => {
                            const isActive = activeStep === step.id;
                            return (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    key={step.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    aria-controls={`preview-panel-${step.id}`}
                                    aria-label={`Switch to ${step.tag}`}
                                    onClick={() => onSelectStep(step.id)}
                                    className={cn(
                                        "relative z-10 grow basis-auto sm:grow-0 min-w-0 h-7 sm:h-auto text-[10px] sm:text-xs font-bold tracking-tight sm:tracking-normal px-2.5 sm:px-3 py-1.5 rounded-lg border border-transparent hover:bg-transparent transition-colors duration-200 whitespace-nowrap",
                                        isActive
                                            ? "!text-white"
                                            : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:border-gray-200 dark:hover:border-white/10"
                                    )}
                                >
                                    {isActive && (
                                        <motion.div
                                            layoutId="workflow-console-active-tab"
                                            className="absolute inset-0 bg-gold shadow-md rounded-lg -z-10"
                                            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                        />
                                    )}
                                    <span className="truncate">{step.tag}</span>
                                </Button>
                            );
                        })}
                    </div>
                </div>

                <div
                    role="tabpanel"
                    id={`preview-panel-${activeStep}`}
                    aria-label={steps[activeStep]?.tag}
                    className="relative z-10 w-full min-h-[280px] flex flex-1 flex-col"
                >
                    <div
                        key={activeStep}
                        className="flex-1 flex flex-col animate-in fade-in slide-in-from-bottom-2 duration-300"
                    >
                        {activeStep === 0 && <PreviewConnectView />}
                        {activeStep === 1 && <PreviewStrategyLibraryView />}
                        {activeStep === 2 && <PreviewAnalyzeView />}
                        {activeStep === 3 && <PreviewImproveView />}
                    </div>
                </div>

                {/* Cockpit Status Bar Footer */}
                <div className="relative z-10 mt-2.5 pt-2 border-t border-gray-100 dark:border-white/10 flex items-center justify-between gap-2 text-[10px] text-gray-400 shrink-0">
                    <span className="text-[9px]">Illustrative sample data</span>
                    <span className="text-[9px] truncate">1-Click Sample Mode included inside dashboard</span>
                </div>
            </div>
        </div>
    );
}
