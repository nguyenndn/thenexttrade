import { ArrowLeftRight, Info, ShieldCheck } from "lucide-react";
import type { PlaybookDeepGuide } from "@/lib/strategies/playbook-guides-types";

interface PlaybookMirrorAndNotesSectionProps {
    guide: PlaybookDeepGuide;
    primaryDirection?: "LONG" | "SHORT";
}

export function PlaybookMirrorAndNotesSection({
    guide,
    primaryDirection = "LONG",
}: PlaybookMirrorAndNotesSectionProps) {
    const cleanHeading = guide.oppositeSideMirror.directionLabel.replace(
        "Setup Mirror",
        "Opposite-Side Setup"
    );
    const oppositeDirection = primaryDirection === "LONG" ? "SHORT" : "LONG";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                    <ArrowLeftRight size={16} className="text-amber-600 dark:text-gold shrink-0" />
                    <h2 className="text-sm sm:text-base font-black text-gray-900 dark:text-white">
                        {cleanHeading}
                    </h2>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-500/[0.08] border border-amber-500/20 flex items-start gap-2 text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
                    <Info size={14} className="text-amber-600 dark:text-gold shrink-0 mt-0.5" />
                    <span>
                        {`Main guide shows the ${primaryDirection} setup — when market structure forms in reverse, apply these ${oppositeDirection} opposite-direction rules (the chart above has flipped to match).`}
                    </span>
                </div>
                <ol className="space-y-2 text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                    {guide.oppositeSideMirror.bullets.map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 tabular-nums">
                            <span className="w-5 h-5 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                            </span>
                            <span>{bullet}</span>
                        </li>
                    ))}
                </ol>
            </section>

            <section className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                    <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <h2 className="text-sm sm:text-base font-black text-gray-900 dark:text-white">
                        MT5 &amp; Gold Trading Tips
                    </h2>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-500/[0.08] border border-amber-500/20 space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-gold">
                        Gold (XAUUSD) Pip Guide
                    </p>
                    <p className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed tabular-nums">
                        {guide.xauusdPipCalibration}
                    </p>
                </div>
                <ul className="space-y-2 text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                    {guide.mt5ExecutionNotes.map((note, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-2" />
                            <span>{note}</span>
                        </li>
                    ))}
                </ul>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-white/5 leading-relaxed">
                    Backtest at least 30–50 historical setups on XAUUSD and confirm positive expectancy before risking full size on a live MT5 account.
                </p>
            </section>
        </div>
    );
}
