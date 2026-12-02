import { CheckCircle2, ListChecks } from "lucide-react";
import type { PlaybookDeepGuide } from "@/lib/strategies/playbook-guides-types";

interface PlaybookReasonsSidebarCardProps {
    guide: PlaybookDeepGuide;
    primaryDirection: "LONG" | "SHORT";
    selectedDirection: "LONG" | "SHORT";
}

export function PlaybookReasonsSidebarCard({
    guide,
    primaryDirection,
    selectedDirection,
}: PlaybookReasonsSidebarCardProps) {
    const isMirrored = selectedDirection !== primaryDirection;
    const isBuySetup = selectedDirection === "LONG";

    return (
        <div className="rounded-xl border border-dashboard bg-gray-50/70 dark:bg-[#151925] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashboard">
                <div className="flex items-center gap-1.5 min-w-0">
                    <ListChecks className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <h2 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-white truncate">
                        Reasons of Entry
                    </h2>
                </div>
                <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider tabular-nums ${
                        isBuySetup
                            ? "bg-[#089981]/15 text-[#089981]"
                            : "bg-[#F23645]/15 text-[#F23645]"
                    }`}
                >
                    {isBuySetup ? "BUY SETUP" : "SELL SETUP"}
                </span>
            </div>

            <div className="space-y-2.5">
                {guide.reasonsOfEntry.map((step) => {
                    const active = isMirrored ? step.mirror : step;
                    return (
                        <div
                            key={step.stepLabel}
                            className="rounded-lg border border-dashboard bg-white dark:bg-[#11141E] p-3 space-y-2"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-1.5 min-w-0">
                                    <CheckCircle2 className="w-4 h-4 text-[#089981] shrink-0 mt-0.5" />
                                    <span className="text-xs sm:text-[13px] font-black tabular-nums text-gray-400 shrink-0">
                                        {step.stepLabel}
                                    </span>
                                    <span className="text-xs sm:text-[13px] font-black text-gray-800 dark:text-white leading-snug">
                                        {active.title}
                                    </span>
                                </div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 tabular-nums shrink-0 mt-0.5">
                                    {step.timeframeTag}
                                </span>
                            </div>

                            <ul className="pl-6 space-y-1.5">
                                {active.checks.map((item) => (
                                    <li
                                        key={item}
                                        className="flex items-start gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 leading-snug"
                                    >
                                        <CheckCircle2 className="w-3.5 h-3.5 text-[#089981] shrink-0 mt-0.5" />
                                        <span>{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
