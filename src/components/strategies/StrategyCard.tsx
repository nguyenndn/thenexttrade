"use client";

import { useState } from "react";
import Link from "next/link";
import { Edit2, Trash2, Target, TrendingUp, Percent, Save, Layers, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Strategy, StrategyPerformance } from "./StrategyManager";
import { PlaybookLightbox } from "./PlaybookLightbox";
import { formatDashboardCurrency } from "@/lib/utils/cent-account";
import { parseLegacyStrategyRules } from "@/lib/strategies/playbook-presets";

export function StrategyCard({
    strategy,
    performance,
    isGhost,
    currency = "USD",
    onEdit,
    onDelete,
}: {
    strategy: Strategy;
    performance?: StrategyPerformance;
    isGhost?: boolean;
    currency?: string;
    onEdit: () => void;
    onDelete: () => void;
}) {
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const hasSetupDetails = Boolean(
        strategy.setupType ||
            strategy.riskRewardMin != null ||
            strategy.timeframes.length > 0 ||
            strategy.pairs.length > 0 ||
            strategy.idealEntry ||
            strategy.idealStopLoss ||
            strategy.idealTakeProfit ||
            strategy.referenceImages.length > 0
    );

    return (
        <>
            <div
                className={`bg-white dark:bg-[#1E2028] p-3.5 sm:p-4 rounded-xl border shadow-sm group hover:border-primary/50 hover:shadow-md transition-shadow flex flex-col justify-between min-w-0 ${
                    isGhost
                        ? "border-dashed border-gray-300 dark:border-white/20"
                        : "border-dashboard"
                }`}
            >
                <div>
                    {/* Header */}
                    <div className="flex items-start justify-between gap-1.5 mb-2.5">
                        <div className="flex items-start gap-2 min-w-0">
                            <div
                                className="w-3 h-3 rounded-full flex-shrink-0 mt-1"
                                style={{ backgroundColor: strategy.color }}
                            />
                            <h3
                                role="button"
                                tabIndex={0}
                                onClick={onEdit}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        onEdit();
                                    }
                                }}
                                className="font-bold text-sm sm:text-[15px] text-gray-700 dark:text-white flex items-center gap-1.5 flex-wrap leading-snug cursor-pointer hover:text-amber-600 dark:hover:text-gold transition-colors focus:outline-none focus-visible:underline"
                            >
                                {strategy.name}
                                {isGhost && (
                                    <span className="text-[10px] bg-gray-100 dark:bg-white/10 px-2 py-0.5 rounded-lg text-gray-600 font-medium">
                                        Unsaved
                                    </span>
                                )}
                            </h3>
                        </div>
                        <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={onEdit}
                                className="text-gray-500 hover:text-gray-600 dark:hover:text-white border-transparent hover:border-dashboard dark:hover:border-white/10"
                                aria-label="Edit strategy"
                            >
                                <Edit2 size={16} />
                            </Button>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={onDelete}
                                className="hover:bg-red-50 dark:hover:bg-red-500/10 text-gray-500 hover:text-red-500 border-transparent hover:border-red-100 dark:hover:border-red-500/20"
                                aria-label="Delete strategy"
                            >
                                <Trash2 size={16} />
                            </Button>
                        </div>
                    </div>

                    {/* Description */}
                    <div className="min-h-[36px] mb-3">
                        {strategy.description ? (
                            <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2">
                                {strategy.description}
                            </p>
                        ) : (
                            <p className="text-sm text-gray-500 italic">
                                No description
                            </p>
                        )}
                    </div>

                    {/* Setup Metadata */}
                    {hasSetupDetails && (
                        <div className="mb-4 space-y-2.5 p-3 rounded-lg bg-gray-50/80 dark:bg-[#151925] border border-dashboard">
                            {/* Setup type + R:R */}
                            {(strategy.setupType || strategy.riskRewardMin != null) && (
                                <div className="flex items-center justify-between text-xs text-gray-500">
                                    {strategy.setupType ? (
                                        <span className="font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1">
                                            <Layers size={12} className="text-primary" />
                                            {strategy.setupType}
                                        </span>
                                    ) : (
                                        <span />
                                    )}
                                    {strategy.riskRewardMin != null && (
                                        <span>
                                            Min R:R <strong className="text-primary font-mono tabular-nums">{strategy.riskRewardMin}:1</strong>
                                        </span>
                                    )}
                                </div>
                            )}

                            {/* Timeframes + Pairs chips */}
                            {(strategy.timeframes.length > 0 || strategy.pairs.length > 0) && (
                                <div className="flex flex-wrap gap-1.5">
                                    {strategy.timeframes.map((tf) => (
                                        <span
                                            key={tf}
                                            className="px-2 py-0.5 bg-amber-500/10 text-gold dark:text-amber-400 text-[10px] font-bold rounded-lg"
                                        >
                                            {tf}
                                        </span>
                                    ))}
                                    {strategy.pairs.map((pair) => (
                                        <span
                                            key={pair}
                                            className="px-2 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-bold rounded-lg"
                                        >
                                            {pair}
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Ideal zones snippet */}
                            {(strategy.idealEntry || strategy.idealStopLoss || strategy.idealTakeProfit) && (
                                <div className="text-[11px] text-gray-500 space-y-0.5 pt-1 border-t border-dashboard/50">
                                    {strategy.idealEntry && (
                                        <div><span className="font-semibold text-gray-700 dark:text-gray-300">Entry:</span> {strategy.idealEntry}</div>
                                    )}
                                    {strategy.idealStopLoss && (
                                        <div><span className="font-semibold text-gray-700 dark:text-gray-300">SL:</span> {strategy.idealStopLoss}</div>
                                    )}
                                </div>
                            )}

                            {/* Reference image thumbnails */}
                            {strategy.referenceImages.length > 0 && (
                                <div className="pt-1">
                                    <p className="text-[10px] uppercase font-bold text-gray-400 mb-1">
                                        Reference Charts ({strategy.referenceImages.length})
                                    </p>
                                    <div className="flex gap-2">
                                        {strategy.referenceImages.map((url, idx) => (
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                key={url}
                                                onClick={() => setLightboxIndex(idx)}
                                                className="w-16 h-10 p-0 rounded-lg overflow-hidden border border-dashboard hover:border-primary/50 transition-colors relative group/img cursor-pointer"
                                                aria-label={`Preview reference chart ${idx + 1}`}
                                            >
                                                <img
                                                    src={url}
                                                    alt={`Reference ${idx + 1}`}
                                                    className="w-full h-full object-cover group-hover/img:scale-105 transition-transform"
                                                />
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Rules */}
                    {(() => {
                        const structuredRules =
                            strategy.tradingRules && strategy.tradingRules.length > 0
                                ? strategy.tradingRules.filter((r) => r.isActive !== false)
                                : parseLegacyStrategyRules(strategy.rules);

                        if (structuredRules.length === 0) return null;

                        return (
                            <div className="mb-4">
                                <div className="flex items-center justify-between mb-1.5">
                                    <p className="text-xs font-bold text-gray-500 uppercase">
                                        Rules & Checklist
                                    </p>
                                    <span className="text-[10px] font-bold font-mono tabular-nums px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                        {structuredRules.length}
                                    </span>
                                </div>
                                <div className="space-y-1.5 bg-gray-50 dark:bg-white/5 p-2.5 rounded-lg border border-dashboard">
                                    {structuredRules.slice(0, 4).map((r, idx) => (
                                        <div
                                            key={"id" in r && r.id ? r.id : idx}
                                            className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300"
                                        >
                                            <span className="px-1.5 py-0.5 rounded-lg text-[9px] font-black uppercase bg-white dark:bg-[#151925] border border-dashboard text-gray-500 dark:text-gray-400 shrink-0">
                                                {r.category}
                                            </span>
                                            <span className="truncate">{r.title}</span>
                                        </div>
                                    ))}
                                    {structuredRules.length > 4 && (
                                        <p className="text-[11px] font-semibold text-gray-400 pt-0.5">
                                            +{structuredRules.length - 4} more rules
                                        </p>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </div>

                <div>
                    {/* Stats */}
                    {performance ? (
                        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-gray-100 dark:border-white/5">
                            <div className="text-center p-2 bg-gray-50/80 dark:bg-[#151925] rounded-lg min-w-0">
                                <Target
                                    size={14}
                                    className="mx-auto mb-1 text-amber-600 dark:text-gold"
                                />
                                <p className="text-sm font-bold font-mono tabular-nums text-gray-700 dark:text-white truncate">
                                    {(performance.winRate ?? 0).toFixed(0)}%
                                </p>
                                <p className="text-[9px] uppercase font-bold text-gray-500">
                                    Win Rate
                                </p>
                            </div>
                            <div className="text-center p-2 bg-gray-50/80 dark:bg-[#151925] rounded-lg min-w-0">
                                <TrendingUp
                                    size={14}
                                    className={`mx-auto mb-1 ${performance.totalPnL >= 0 ? "text-emerald-500" : "text-red-500"}`}
                                />
                                <p
                                    className={`text-sm font-bold font-mono tabular-nums truncate ${performance.totalPnL >= 0 ? "text-emerald-500" : "text-red-500"}`}
                                >
                                    {formatDashboardCurrency(
                                        performance.totalPnL ?? 0,
                                        currency,
                                        { fractionDigits: 0 }
                                    )}
                                </p>
                                <p className="text-[9px] uppercase font-bold text-gray-500">
                                    P&L
                                </p>
                            </div>
                            <div className="text-center p-2 bg-gray-50/80 dark:bg-[#151925] rounded-lg min-w-0">
                                <Percent
                                    size={14}
                                    className="mx-auto mb-1 text-amber-600 dark:text-gold"
                                />
                                <p className="text-sm font-bold font-mono tabular-nums text-gray-700 dark:text-white truncate">
                                    {performance.profitFactor === Infinity || performance.profitFactor >= 99
                                        ? "MAX"
                                        : (performance.profitFactor ?? 0).toFixed(1)}
                                </p>
                                <p className="text-[9px] uppercase font-bold text-gray-500">
                                    PF
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="py-4 text-center bg-gray-50/80 dark:bg-[#151925] rounded-lg border border-dashed border-dashboard">
                            <p className="text-xs text-gray-500">No trades recorded</p>
                        </div>
                    )}

                    {/* View in Journal Link */}
                    <div className="mt-3 pt-3 border-t border-dashboard flex items-center justify-between">
                        <span className="text-[11px] text-gray-500 font-medium font-mono tabular-nums">
                            {performance?.totalTrades ? `${performance.totalTrades} logged trades` : "0 trades logged"}
                        </span>
                        <Link
                            href={`/dashboard/journal?strategy=${encodeURIComponent(strategy.name)}`}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors group/link"
                        >
                            <span>View in Journal</span>
                            <ArrowRight size={12} className="group-hover/link:translate-x-0.5 transition-transform" />
                        </Link>
                    </div>

                    {/* Save Ghost Button */}
                    {isGhost && (
                        <div className="mt-4 border-t border-gray-100 dark:border-white/5 pt-4">
                            <Button
                                variant="outline"
                                onClick={onEdit}
                                className="w-full bg-amber-500/10 text-gold dark:text-amber-400 hover:bg-amber-500/20 hover:text-gold font-bold border border-amber-500/20 transition-colors"
                            >
                                <Save size={16} />
                                <span>Save to Library</span>
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {/* Lightbox for full chart preview */}
            {lightboxIndex !== null && (
                <PlaybookLightbox
                    isOpen={lightboxIndex !== null}
                    images={strategy.referenceImages}
                    initialIndex={lightboxIndex}
                    title={`${strategy.name} — Reference Chart`}
                    onClose={() => setLightboxIndex(null)}
                />
            )}
        </>
    );
}
