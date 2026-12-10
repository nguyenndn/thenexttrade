"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronUp, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buttonVariants } from "@/components/ui/button-variants";
import { DASHBOARD_GUIDE_FAQS } from "@/lib/guide/dashboard-guide-data";
import type { GuideFaqItem } from "@/lib/guide/dashboard-guide-types";

type FaqCategory = "all" | GuideFaqItem["category"];

const CATEGORIES: Array<{ id: FaqCategory; label: string }> = [
    { id: "all", label: "All Topics" },
    { id: "sync", label: "MT5 Sync" },
    { id: "accounts", label: "Accounts & Cent" },
    { id: "plans", label: "Trial & Partner PRO" },
    { id: "analytics", label: "Analytics & Sample Data" },
    { id: "support", label: "Support & Bugs" },
];

export function GuideFaqTab({ initialFaqId }: { initialFaqId?: string | null }) {
    const [category, setCategory] = useState<FaqCategory>("all");
    const [openId, setOpenId] = useState<string | null>(
        () => initialFaqId ?? DASHBOARD_GUIDE_FAQS[0]?.id ?? null
    );

    useEffect(() => {
        if (initialFaqId) {
            setCategory("all");
            setOpenId(initialFaqId);
        }
    }, [initialFaqId]);

    const filteredFaqs = useMemo(
        () =>
            category === "all"
                ? DASHBOARD_GUIDE_FAQS
                : DASHBOARD_GUIDE_FAQS.filter((item) => item.category === category),
        [category]
    );

    return (
        <div className="space-y-6">
            {/* Category Filter */}
            <div className="flex flex-wrap items-center gap-2">
                {CATEGORIES.map((cat) => (
                    <Button
                        key={cat.id}
                        type="button"
                        size="sm"
                        variant={category === cat.id ? "primary" : "outline"}
                        onClick={() => setCategory(cat.id)}
                    >
                        {cat.label}
                    </Button>
                ))}
            </div>

            {/* Accordion */}
            <section className="space-y-2.5">
                {filteredFaqs.map((item) => {
                    const isOpen = openId === item.id;
                    return (
                        <div
                            key={item.id}
                            className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] overflow-hidden"
                        >
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setOpenId(isOpen ? null : item.id)}
                                aria-expanded={isOpen}
                                className="w-full h-auto px-4 sm:px-5 py-3.5 justify-between text-left rounded-none hover:bg-gray-50 dark:hover:bg-white/5"
                            >
                                <span className="text-sm font-bold text-gray-800 dark:text-white pr-4">
                                    {item.question}
                                </span>
                                {isOpen ? (
                                    <ChevronUp size={16} className="shrink-0 text-amber-500" />
                                ) : (
                                    <ChevronDown size={16} className="shrink-0 text-gray-400" />
                                )}
                            </Button>

                            {isOpen && (
                                <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-gray-100 dark:border-white/5 space-y-3">
                                    <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {item.answer}
                                    </p>
                                    {item.actionHref && item.actionLabel && (
                                        <Link
                                            href={item.actionHref}
                                            className={buttonVariants({ variant: "outline", size: "sm" })}
                                        >
                                            <span>{item.actionLabel}</span>
                                            <ArrowRight size={13} />
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </section>

            {/* Support / Feedback CTA */}
            <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-amber-500/15 p-2.5 text-amber-500 shrink-0">
                        <MessageSquarePlus size={18} />
                    </div>
                    <div className="space-y-1">
                        <h3 className="text-sm sm:text-base font-bold text-gray-800 dark:text-white">
                            Need Help or Found a Bug?
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                            Send a sync question, bug report, or feature idea straight to our support team.
                        </p>
                    </div>
                </div>
                <Link
                    href="/dashboard/settings/feedback"
                    className={buttonVariants({ variant: "primary", size: "md", className: "shrink-0" })}
                >
                    <span>Report Bug / Feedback</span>
                    <ArrowRight size={15} />
                </Link>
            </section>
        </div>
    );
}
