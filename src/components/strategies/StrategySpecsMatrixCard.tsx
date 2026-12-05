import {
    CandlestickChart,
    Clock,
    Globe,
    ShieldAlert,
    Target,
} from "lucide-react";
import {
    PRESET_MIN_PROFIT_PIPS_SUFFIX,
    formatPresetMinRr,
} from "@/lib/strategies/playbook-presets";

interface StrategySpecsMatrixCardProps {
    timeframes: string[];
    pairs: string[];
    riskRewardMin: number;
    pairsLabel?: string;
    fourthSpec: {
        label: string;
        value: string;
        tone?: "session" | "stopLoss";
    };
}

/**
 * Polished 2x2 strategy specification matrix card styled to match
 * the sibling Reasons of Entry tray while preserving Breek tokens.
 */
export function StrategySpecsMatrixCard({
    timeframes,
    pairs,
    riskRewardMin,
    pairsLabel = "Best Pairs",
    fourthSpec,
}: StrategySpecsMatrixCardProps) {
    const isStopLossTone = fourthSpec.tone === "stopLoss";

    return (
        <div className="rounded-xl border border-dashboard bg-gray-50/70 dark:bg-[#151925] p-2.5">
            <div className="grid grid-cols-2 gap-2">
                {/* Tile 1: Timeframes */}
                <div className="min-w-0 rounded-lg border border-dashboard bg-white dark:bg-[#11141E] p-3 flex flex-col justify-between gap-2 transition-colors hover:border-gray-300 dark:hover:border-white/15">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 h-5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-gold inline-flex items-center justify-center shrink-0">
                            <Clock className="w-3 h-3" />
                        </span>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">
                            Timeframes
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                        {timeframes.map((tf) => (
                            <span
                                key={tf}
                                className="inline-flex items-center px-1.5 py-0.5 rounded-lg text-[11px] font-bold tabular-nums bg-gray-100 dark:bg-white/[0.06] text-gray-800 dark:text-gray-100 border border-gray-200/70 dark:border-white/10"
                            >
                                {tf}
                            </span>
                        ))}
                    </div>
                </div>

                {/* Tile 2: Pairs */}
                <div className="min-w-0 rounded-lg border border-dashboard bg-white dark:bg-[#11141E] p-3 flex flex-col justify-between gap-2 transition-colors hover:border-gray-300 dark:hover:border-white/15">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 h-5 rounded-lg bg-gray-100 dark:bg-white/[0.07] text-gray-600 dark:text-gray-300 inline-flex items-center justify-center shrink-0">
                            <CandlestickChart className="w-3 h-3" />
                        </span>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">
                            {pairsLabel}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                        {pairs.map((pair) => (
                            <span
                                key={pair}
                                className="inline-flex items-center px-1.5 py-0.5 rounded-lg text-[11px] font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-800 dark:text-gray-100 border border-gray-200/70 dark:border-white/10"
                            >
                                {pair}
                            </span>
                        ))}
                    </div>
                </div>

                {/* Tile 3: Min Profit (R:R) */}
                <div className="min-w-0 rounded-lg border border-dashboard bg-white dark:bg-[#11141E] p-3 flex flex-col justify-between gap-2 transition-colors hover:border-gray-300 dark:hover:border-white/15">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 h-5 rounded-lg bg-[#089981]/10 dark:bg-emerald-500/15 text-[#089981] dark:text-emerald-400 inline-flex items-center justify-center shrink-0">
                            <Target className="w-3 h-3" />
                        </span>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">
                            Min Profit (R:R)
                        </p>
                    </div>
                    <p className="text-[11px] sm:text-xs font-black tabular-nums whitespace-nowrap truncate">
                        <span className="text-sm font-black text-[#089981] dark:text-emerald-400">
                            {formatPresetMinRr(riskRewardMin)}
                        </span>
                        <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                            {` / ${PRESET_MIN_PROFIT_PIPS_SUFFIX}`}
                        </span>
                    </p>
                </div>

                {/* Tile 4: Session or Stop-Loss */}
                <div className="min-w-0 rounded-lg border border-dashboard bg-white dark:bg-[#11141E] p-3 flex flex-col justify-between gap-2 transition-colors hover:border-gray-300 dark:hover:border-white/15">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <span
                            className={
                                isStopLossTone
                                    ? "w-5 h-5 rounded-lg bg-red-500/10 text-[#F23645] dark:text-red-400 inline-flex items-center justify-center shrink-0"
                                    : "w-5 h-5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-gold inline-flex items-center justify-center shrink-0"
                            }
                        >
                            {isStopLossTone ? (
                                <ShieldAlert className="w-3 h-3" />
                            ) : (
                                <Globe className="w-3 h-3" />
                            )}
                        </span>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 truncate">
                            {fourthSpec.label}
                        </p>
                    </div>
                    <p className="text-xs sm:text-[13px] font-bold text-gray-900 dark:text-white leading-snug line-clamp-2">
                        {fourthSpec.value}
                    </p>
                </div>
            </div>
        </div>
    );
}
