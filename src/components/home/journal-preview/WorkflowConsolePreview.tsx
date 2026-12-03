import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { PreviewConnectView } from "@/components/home/preview/PreviewConnectView";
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
        <div className="lg:col-span-7 flex flex-col min-h-[408px]">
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
                        className="order-last sm:order-none w-full sm:w-auto flex items-center gap-1 bg-gray-100 dark:bg-[#151925] p-1 sm:p-0.5 rounded-lg border border-gray-200/70 dark:border-white/[0.06]"
                    >
                        {steps.map((step) => (
                            <Button
                                variant={activeStep === step.id ? "gold" : "ghost"}
                                size="sm"
                                key={step.id}
                                type="button"
                                role="tab"
                                aria-selected={activeStep === step.id}
                                aria-controls={`preview-panel-${step.id}`}
                                aria-label={`Switch to step ${step.number}: ${step.tag}`}
                                onClick={() => onSelectStep(step.id)}
                                className={cn(
                                    "grow basis-auto sm:grow-0 min-w-0 h-7 sm:h-auto gap-1 text-[9.5px] min-[400px]:text-[10px] font-bold tracking-tight sm:tracking-normal px-1.5 sm:px-2.5 py-1 rounded-md sm:rounded-lg transition-all duration-150 whitespace-nowrap",
                                    activeStep === step.id
                                        ? "bg-gold dark:bg-gold text-white dark:text-white hover:bg-amber-600 dark:hover:bg-amber-600 hover:text-white dark:hover:text-white shadow-sm"
                                        : "bg-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-white/70 dark:hover:bg-white/[0.05]"
                                )}
                            >
                                <span className="hidden xl:inline tabular-nums">
                                    {step.number}
                                </span>
                                <span className="truncate">{step.tag}</span>
                            </Button>
                        ))}
                    </div>

                    {/* Static Sample Telemetry indicator */}
                    <div
                        title="Illustrative sample telemetry preview"
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md sm:rounded-lg bg-amber-500/10 border border-amber-500/20 text-[9px] sm:text-[10px] font-bold text-amber-600 dark:text-gold shrink-0"
                    >
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                        <span className="hidden sm:inline">SAMPLE TELEMETRY</span>
                        <span className="sm:hidden">SAMPLE</span>
                    </div>
                </div>

                <div
                    role="tabpanel"
                    id={`preview-panel-${activeStep}`}
                    aria-label={steps[activeStep]?.tag}
                    className="relative z-10 w-full min-h-[280px] flex flex-1 flex-col"
                >
                    {activeStep === 0 && <PreviewConnectView />}
                    {activeStep === 1 && <PreviewAnalyzeView />}
                    {activeStep === 2 && <PreviewImproveView />}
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
