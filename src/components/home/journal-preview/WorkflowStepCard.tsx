import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import type { WorkflowStepItem } from "./journal-preview-steps";

interface WorkflowStepCardProps {
    step: WorkflowStepItem;
    isActive: boolean;
    onSelect: () => void;
}

export function WorkflowStepCard({
    step,
    isActive,
    onSelect,
}: WorkflowStepCardProps) {
    const Icon = step.icon;

    return (
        <Button
            variant="ghost"
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`preview-panel-${step.id}`}
            aria-label={step.title}
            onClick={onSelect}
            className={cn(
                "group w-full h-auto flex items-start justify-start gap-2.5 sm:gap-3.5 rounded-xl p-3 sm:p-3.5 text-left transition-all duration-300 relative border font-normal",
                isActive
                    ? "border-gold bg-white dark:bg-white/[0.05] shadow-[0_10px_24px_rgba(229,165,10,0.14)] ring-1 ring-gold/40 hover:bg-white dark:hover:bg-white/[0.05]"
                    : "border-gray-200 bg-white/70 dark:border-white/10 dark:bg-white/[0.02] hover:border-gold/30 hover:bg-white dark:hover:bg-white/[0.04]"
            )}
        >
            {/* Icon Container */}
            <div
                className={cn(
                    "flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg transition-all duration-300 mt-0.5 sm:mt-0",
                    isActive
                        ? "bg-gold text-white shadow-md shadow-gold/20 sm:scale-105"
                        : "bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 group-hover:text-gold group-hover:bg-gold/10"
                )}
            >
                <Icon className="w-4 h-4 sm:w-[17px] sm:h-[17px]" strokeWidth={2.2} />
            </div>

            {/* Step Details */}
            <div className="flex-1 min-w-0">
                <div className="mb-1 flex items-center justify-between gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                        <span
                            className={cn(
                                "hidden xl:inline text-[10px] tabular-nums font-black uppercase tracking-wider shrink-0",
                                isActive ? "text-gold" : "text-gray-400"
                            )}
                        >
                            {step.number}
                        </span>
                        <h4
                            className={cn(
                                "text-[12.5px] min-[400px]:text-[13px] sm:text-sm lg:text-[13px] xl:text-sm font-black tracking-tight xl:tracking-normal leading-tight whitespace-nowrap truncate transition-colors",
                                isActive
                                    ? "text-gray-900 dark:text-white"
                                    : "text-gray-700 dark:text-gray-300"
                            )}
                        >
                            {step.title}
                        </h4>
                    </div>

                    {/* Mini Pill */}
                    <span
                        className={cn(
                            "shrink-0 whitespace-nowrap leading-none text-[8px] sm:text-[8.5px] xl:text-[9px] font-bold px-1.5 sm:px-2 py-0.5 rounded-md sm:rounded-full uppercase tracking-normal xl:tracking-wider border",
                            isActive
                                ? "bg-gold/15 border-gold/25 text-amber-700 dark:text-gold"
                                : "bg-gray-100/90 dark:bg-white/5 border-gray-200/80 dark:border-white/10 text-gray-500 dark:text-gray-400"
                        )}
                    >
                        {step.tag}
                    </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-400 leading-snug font-medium">
                    {step.description}
                </p>
            </div>
        </Button>
    );
}
