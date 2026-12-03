"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, BookOpen, CheckCircle, Flower2, Lock, PlusCircle, Swords } from "lucide-react";
import type { PresetMasteryStatus } from "@/lib/academy/knowledge-tree";
import { createStrategy } from "@/actions/strategies";
import { PlaybookSchematicSvg } from "@/components/strategies/PlaybookSchematicSvg";
import { Button } from "@/components/ui/Button";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

interface LessonStrategyUnlockCardProps {
    slug: string;
    isLessonCompleted: boolean;
    isGuest?: boolean;
    presetStatuses: PresetMasteryStatus[];
}

export function LessonStrategyUnlockCard({
    slug, isLessonCompleted, isGuest = false, presetStatuses,
}: LessonStrategyUnlockCardProps) {
    const router = useRouter();
    const [claimingId, setClaimingId] = useState<string | null>(null);
    const [locallyClaimed, setLocallyClaimed] = useState<Record<string, boolean>>({});

    if (presetStatuses.length === 0) return null;

    const handleClaim = async (item: PresetMasteryStatus) => {
        if (!isLessonCompleted || isGuest) return;
        setClaimingId(item.preset.id);
        try {
            const p = item.preset;
            const res = await createStrategy({
                name: p.name, description: p.description, rules: null,
                ruleItems: p.ruleItems.map((r) => ({ ...r, isActive: true })),
                color: p.color, isPlaybook: true, setupType: p.setupType,
                timeframes: p.timeframes, pairs: p.pairs, idealEntry: p.idealEntry,
                idealStopLoss: p.idealStopLoss, idealTakeProfit: p.idealTakeProfit,
                riskRewardMin: p.riskRewardMin, referenceImages: [],
            });
            if (res.error) throw new Error(res.error);
            setLocallyClaimed((prev) => ({ ...prev, [p.id]: true }));
            toast.success(`Added "${p.name}" to your Playbook.`);
            router.refresh();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to add strategy");
        } finally {
            setClaimingId(null);
        }
    };

    return (
        <section className="rounded-xl border border-amber-500/25 bg-white dark:bg-[#1E2028] p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Swords size={18} className="text-amber-600 dark:text-gold shrink-0" />
                    <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">Linked Playbook Strategy</h3>
                </div>
                <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 whitespace-nowrap", isLessonCompleted ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-gray-100 dark:bg-white/5 text-gray-500")}>
                    {isLessonCompleted ? <CheckCircle size={13} className="shrink-0" /> : <Lock size={13} className="shrink-0" />}
                    <span>{isLessonCompleted ? "Unlocked" : "Complete lesson to unlock"}</span>
                </span>
            </div>

            <div className="grid grid-cols-1 gap-4">
                {presetStatuses.map((item) => {
                    const isClaimed = item.isClaimed || !!locallyClaimed[item.preset.id];
                    const tradePct = Math.min(100, Math.round((item.tradeCount / item.requiredTrades) * 100));
                    const detailHref = `/dashboard/strategies/templates/${item.preset.id}`;
                    return (
                        <div key={item.preset.id} className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925] p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                            <Link
                                href={detailHref}
                                aria-label={`View ${item.preset.name} full guide`}
                                className="block md:col-span-4 rounded-lg hover:ring-2 hover:ring-amber-500/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 transition-shadow"
                            >
                                <PlaybookSchematicSvg type={item.preset.schematicType} accentColor={item.preset.color} />
                            </Link>
                            <div className="md:col-span-8 space-y-3">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                        <h4 className="text-base font-bold text-gray-900 dark:text-white">
                                            <Link href={detailHref} className="hover:text-amber-600 dark:hover:text-gold transition-colors focus:outline-none focus-visible:underline">
                                                {item.preset.name}
                                            </Link>
                                        </h4>
                                        <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 text-[11px] font-bold tabular-nums text-gray-600 dark:text-gray-300 shrink-0 whitespace-nowrap">
                                            Min 1:{item.preset.riskRewardMin} R:R
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">{item.preset.formula}</p>
                                </div>

                                {isGuest ? (
                                    <div className="flex flex-wrap gap-2">
                                        <Link href={`/auth/signup?next=/dashboard/academy/lessons/${slug}`} className={buttonVariants({ variant: "primary", size: "sm", className: "rounded-lg gap-1.5 font-bold text-xs" })}>
                                            <Lock size={13} /><span>Sign In &amp; Complete Lesson to Claim</span>
                                        </Link>
                                        <Link href={detailHref} className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg gap-1.5 font-bold text-xs" })}>
                                            <BookOpen size={13} /><span>Full Guide</span>
                                        </Link>
                                    </div>
                                ) : !isLessonCompleted ? (
                                    <div className="flex flex-wrap gap-2">
                                        <Button type="button" size="sm" variant="outline" disabled className="rounded-lg gap-1.5 font-bold text-xs opacity-60 cursor-not-allowed">
                                            <Lock size={13} /><span>Complete Lesson Quiz to Unlock Strategy</span>
                                        </Button>
                                        <Link href={detailHref} className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg gap-1.5 font-bold text-xs" })}>
                                            <BookOpen size={13} /><span>Full Guide</span>
                                        </Link>
                                    </div>
                                ) : isClaimed ? (
                                    <div className="space-y-2.5">
                                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs tabular-nums">
                                            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 shrink-0 whitespace-nowrap"><CheckCircle size={14} className="shrink-0" /> Added to Playbook</span>
                                            <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-gold"><Flower2 size={13} className="shrink-0" /> {Math.min(item.tradeCount, item.requiredTrades)}/{item.requiredTrades} Journal Trades to Gold Bloom</span>
                                        </div>
                                        <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                                            <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${tradePct}%` }} />
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Link href="/dashboard/journal" className={buttonVariants({ variant: "primary", size: "sm", className: "rounded-lg gap-1.5 font-bold text-xs" })}><span>Tag Trades in Journal</span><ArrowRight size={13} /></Link>
                                            <Link href={detailHref} className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg gap-1.5 font-bold text-xs" })}><BookOpen size={13} /><span>Full Guide</span></Link>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap gap-2">
                                        <Button type="button" size="sm" variant="primary" isLoading={claimingId === item.preset.id} onClick={() => handleClaim(item)} className="rounded-lg gap-1.5 font-bold text-xs">
                                            <PlusCircle size={14} /><span>Add to My Playbook ({item.preset.ruleItems.length} Rules)</span>
                                        </Button>
                                        <Link href={detailHref} className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg gap-1.5 font-bold text-xs" })}>
                                            <BookOpen size={13} /><span>Full Guide</span>
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
