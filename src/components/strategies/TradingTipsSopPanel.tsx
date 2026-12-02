"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Compass, FlaskConical, Layers, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { createTradingRule } from "@/actions/rulebook";
import {
    TRADING_SOP_PILLARS,
    type TradingSopItem,
    type TradingSopPillarId,
} from "@/lib/strategies/trading-tips-sop";

interface TradingTipsSopPanelProps {
    existingGlobalRuleTitles: string[];
    onRuleAdded: () => void;
}

const PILLAR_ICONS: Record<TradingSopPillarId, typeof Layers> = {
    "sr-drawing": Layers, "entry-execution": Compass,
    "risk-management": ShieldCheck, "backtest-sop": FlaskConical,
};

const PILLAR_TAGS: Record<TradingSopPillarId, string> = {
    "sr-drawing": "CHART S/R", "entry-execution": "EXECUTION",
    "risk-management": "RISK", "backtest-sop": "BACKTEST",
};

export function TradingTipsSopPanel({
    existingGlobalRuleTitles,
    onRuleAdded,
}: TradingTipsSopPanelProps) {
    const [activeFilter, setActiveFilter] = useState<"ALL" | TradingSopPillarId>("ALL");
    const [addingId, setAddingId] = useState<string | null>(null);
    const [addedTitles, setAddedTitles] = useState<string[]>([]);

    const existingSet = useMemo(() => {
        const set = new Set<string>();
        for (const t of existingGlobalRuleTitles) set.add(t.trim().toLowerCase());
        for (const t of addedTitles) set.add(t.trim().toLowerCase());
        return set;
    }, [existingGlobalRuleTitles, addedTitles]);

    const visiblePillars = useMemo(
        () => activeFilter === "ALL"
            ? TRADING_SOP_PILLARS
            : TRADING_SOP_PILLARS.filter((p) => p.id === activeFilter),
        [activeFilter]
    );

    const totalCount = useMemo(
        () => TRADING_SOP_PILLARS.reduce((sum, p) => sum + p.items.length, 0),
        []
    );

    const handleAddRule = async (item: TradingSopItem) => {
        if (!item.ruleDraft) return;
        setAddingId(item.id);
        try {
            const res = await createTradingRule({
                ...item.ruleDraft,
                isActive: true,
                strategyId: null,
                accountId: null,
            });
            if (res.error) throw new Error(res.error);
            setAddedTitles((prev) => [...prev, item.ruleDraft!.title]);
            toast.success("Added rule to Global Rules.");
            onRuleAdded();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to add rule");
        } finally {
            setAddingId(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-sm">
                <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                    Practical rules for <span className="font-bold text-gray-900 dark:text-white">S/R level drawing, entry timing, risk management, and 100-trade backtesting</span>. Click Add Rule to save any rule to your Global Rules.
                </p>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-gray-50 dark:bg-white/5 border border-dashboard overflow-x-auto scrollbar-hide shrink-0">
                    <Button type="button" size="sm" variant={activeFilter === "ALL" ? "gold" : "ghost"} onClick={() => setActiveFilter("ALL")} className="h-auto px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap tabular-nums">
                        {`All (${totalCount})`}
                    </Button>
                    {TRADING_SOP_PILLARS.map((pillar) => (
                        <Button key={pillar.id} type="button" size="sm" variant={activeFilter === pillar.id ? "gold" : "ghost"} onClick={() => setActiveFilter(pillar.id)} className="h-auto px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap">
                            {pillar.title}
                        </Button>
                    ))}
                </div>
            </div>

            <div className="space-y-6">
                {visiblePillars.map((pillar) => {
                    const Icon = PILLAR_ICONS[pillar.id];
                    return (
                        <section key={pillar.id} className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-gold flex items-center justify-center shrink-0"><Icon size={16} /></div>
                                    <div className="min-w-0">
                                        <h2 className="text-sm sm:text-base font-black text-gray-900 dark:text-white truncate">{pillar.title}</h2>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{pillar.subtitle}</p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-gold text-[10px] font-black uppercase tabular-nums shrink-0">{pillar.badgeLabel}</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                                {pillar.items.map((item, idx) => {
                                    const num = String(idx + 1).padStart(2, "0");
                                    const tag = item.ruleDraft ? item.ruleDraft.category : PILLAR_TAGS[pillar.id];
                                    const isSaved = item.ruleDraft ? existingSet.has(item.ruleDraft.title.trim().toLowerCase()) : false;
                                    return (
                                        <article key={item.id} className="rounded-xl border border-dashboard bg-white dark:bg-[#1E2028] p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-sm hover:border-amber-500/40 transition-colors min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5 min-w-0">
                                                    <span className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-700 dark:text-gold text-[11px] font-black tabular-nums inline-flex items-center justify-center shrink-0">{num}</span>
                                                    <span className="px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 truncate">{tag}</span>
                                                </div>
                                                {item.ruleDraft && (
                                                    isSaved ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold shrink-0">
                                                            <Check size={12} /><span>In Rules</span>
                                                        </span>
                                                    ) : (
                                                        <Button type="button" size="sm" variant="outline" isLoading={addingId === item.id} onClick={() => handleAddRule(item)} className="h-auto px-2 py-1 rounded-lg text-[10px] font-bold gap-1 shrink-0 whitespace-nowrap">
                                                            <Plus size={12} /><span>Add Rule</span>
                                                        </Button>
                                                    )
                                                )}
                                            </div>
                                            <div>
                                                <h3 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white leading-snug">{item.title}</h3>
                                                <p className="text-xs text-gray-600 dark:text-gray-400 mt-1.5 leading-relaxed">{item.detail}</p>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    );
                })}
            </div>
        </div>
    );
}
