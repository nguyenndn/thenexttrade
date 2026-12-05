import { ShieldAlert } from "lucide-react";

/**
 * Educational disclaimer and risk warning displayed directly underneath
 * "Mistake to Avoid" across all strategy template views.
 */
export function StrategyRiskDisclaimerCard() {
    return (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] dark:bg-amber-500/[0.08] p-3 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-0.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Educational Risk Disclaimer
                </p>
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 leading-snug">
                    This strategy is for educational purposes only. Study the rules
                    thoroughly and practice repeatedly on demo or backtesting before
                    risking live capital. No strategy guarantees profit in all market
                    conditions or on every trade.
                </p>
            </div>
        </div>
    );
}
