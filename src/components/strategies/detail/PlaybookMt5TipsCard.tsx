import { ShieldCheck } from "lucide-react";
import type { PlaybookDeepGuide } from "@/lib/strategies/playbook-guides-types";

export function PlaybookMt5TipsCard({
    guide,
}: {
    guide: PlaybookDeepGuide;
}) {
    return (
        <section className="rounded-xl border border-dashboard bg-white dark:bg-[#151925]/60 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-dashboard flex flex-wrap items-center justify-between gap-2 bg-gray-50/80 dark:bg-[#151925]">
                <div className="flex items-center gap-2">
                    <ShieldCheck
                        size={16}
                        className="text-emerald-600 dark:text-emerald-400 shrink-0"
                    />
                    <h2 className="text-sm sm:text-base font-black text-gray-900 dark:text-white">
                        MT5 &amp; Gold Trading Tips
                    </h2>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 md:divide-x divide-gray-200/70 dark:divide-white/5 text-xs">
                <div className="md:col-span-4 p-3.5 sm:p-4 bg-amber-500/[0.05] dark:bg-amber-500/[0.06] space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-gold">
                        Gold (XAUUSD) Pip Guide
                    </p>
                    <p className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed tabular-nums">
                        {guide.xauusdPipCalibration}
                    </p>
                </div>

                <div className="md:col-span-8 p-3.5 sm:p-4">
                    <ul className="space-y-2 text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
                        {guide.mt5ExecutionNotes.map((note, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                                <span>{note}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    );
}
