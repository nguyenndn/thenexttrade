"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CheckCircle2, Layers, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buttonVariants } from "@/components/ui/button-variants";
import { useFeatureFlags } from "@/lib/dashboard-context";
import { DASHBOARD_GUIDE_MAP, DASHBOARD_GUIDE_MODULES } from "@/lib/guide/dashboard-guide-data";
import type { GuideModuleId, GuideModuleSpec } from "@/lib/guide/dashboard-guide-types";
import { GuideInteractiveReplay } from "./GuideInteractiveReplay";

const SECTION_ORDER: Array<GuideModuleSpec["section"]> = ["TRADING", "GROWTH", "GLOBAL"];

export function GuideMenusTab({
    selectedModuleId,
    onSelectModule,
}: {
    selectedModuleId: GuideModuleId;
    onSelectModule: (id: GuideModuleId) => void;
}) {
    const { isEnabled } = useFeatureFlags();

    const visibleModules = useMemo(
        () =>
            DASHBOARD_GUIDE_MODULES.filter(
                (mod) => !mod.featureFlag || isEnabled(mod.featureFlag)
            ),
        [isEnabled]
    );

    const selectedModule =
        visibleModules.find((m) => m.id === selectedModuleId) ?? visibleModules[0];

    const groupedModules = useMemo(
        () =>
            SECTION_ORDER.map((section) => ({
                section,
                items: visibleModules.filter((m) => m.section === section),
            })).filter((group) => group.items.length > 0),
        [visibleModules]
    );

    if (!selectedModule) return null;

    const visibleConnections = selectedModule.connections.filter((conn) => {
        const target = DASHBOARD_GUIDE_MAP[conn.moduleId];
        return target && (!target.featureFlag || isEnabled(target.featureFlag));
    });

    return (
        <div className="space-y-6">
            {/* Menu Selector */}
            <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-2">
                    <Layers size={16} className="text-amber-500" />
                    <h3 className="text-sm font-bold text-gray-800 dark:text-white">
                        Pick a Screen to Explore
                    </h3>
                </div>
                <div className="space-y-3">
                    {groupedModules.map((group) => (
                        <div key={group.section} className="flex flex-wrap items-center gap-2">
                            <span className="w-16 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                {group.section}
                            </span>
                            {group.items.map((mod) => (
                                <Button
                                    key={mod.id}
                                    type="button"
                                    size="sm"
                                    variant={mod.id === selectedModule.id ? "primary" : "outline"}
                                    onClick={() => onSelectModule(mod.id)}
                                >
                                    {mod.shortTitle}
                                </Button>
                            ))}
                        </div>
                    ))}
                </div>
            </section>

            {/* Interactive Module Viewer */}
            <section
                id="guide-menu-viewer"
                className="scroll-mt-20 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-4 sm:p-6 space-y-5"
            >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-200 dark:border-white/10">
                    <div className="space-y-1">
                        <span className="inline-block rounded-sm bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                            {selectedModule.section}
                        </span>
                        <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                            {selectedModule.title}
                        </h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300">
                            {selectedModule.summary}
                        </p>
                    </div>
                    <Link
                        href={selectedModule.href}
                        className={buttonVariants({ variant: "primary", size: "sm", className: "shrink-0" })}
                    >
                        <span>Open {selectedModule.shortTitle}</span>
                        <ArrowUpRight size={14} />
                    </Link>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-8">
                        <GuideInteractiveReplay module={selectedModule} />
                    </div>

                    <div className="xl:col-span-4 space-y-4">
                        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-4 space-y-3">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                Step-by-Step Guide
                            </h4>
                            <ol className="space-y-2.5">
                                {selectedModule.steps.map((step, index) => (
                                    <li key={step} className="flex items-start gap-2.5 text-sm text-gray-700 dark:text-gray-200">
                                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-amber-500/15 text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                                            {index + 1}
                                        </span>
                                        <span>{step}</span>
                                    </li>
                                ))}
                            </ol>
                        </div>

                        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-4 space-y-2">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                What It Shows
                            </h4>
                            <ul className="space-y-1.5 text-sm text-gray-700 dark:text-gray-200">
                                {selectedModule.whatItShows.map((item) => (
                                    <li key={item} className="flex items-start gap-2">
                                        <CheckCircle2 size={14} className="shrink-0 mt-1 text-emerald-500" />
                                        <span>{item}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-4 space-y-2">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                Why It Helps You
                            </h4>
                            <ul className="space-y-1.5 text-sm text-gray-700 dark:text-gray-200">
                                {selectedModule.benefits.map((benefit) => (
                                    <li key={benefit} className="flex items-start gap-2">
                                        <Sparkles size={14} className="shrink-0 mt-1 text-amber-500" />
                                        <span>{benefit}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Buttons & Controls Glossary */}
                <div className="space-y-3">
                    <h4 className="text-sm font-bold text-gray-800 dark:text-white">
                        Buttons &amp; Controls on This Screen
                    </h4>
                    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
                        <table className="w-full text-left text-xs sm:text-sm">
                            <thead className="bg-gray-50 dark:bg-white/5 text-xs uppercase text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-white/10">
                                <tr>
                                    <th className="px-4 py-2.5 font-bold">Button / Control</th>
                                    <th className="px-4 py-2.5 font-bold">Type</th>
                                    <th className="px-4 py-2.5 font-bold">What It Does</th>
                                    <th className="px-4 py-2.5 font-bold">When to Use</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                                {selectedModule.controls.map((control) => (
                                    <tr key={control.label} className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                                        <td className="px-4 py-3 font-bold text-gray-800 dark:text-white whitespace-nowrap">
                                            {control.label}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="inline-block rounded-sm bg-gray-100 dark:bg-white/10 px-2 py-0.5 text-[11px] font-semibold uppercase text-gray-600 dark:text-gray-300">
                                                {control.kind}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                                            {control.meaning}
                                        </td>
                                        <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                                            {control.whenToUse}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Connected Menus */}
                {visibleConnections.length > 0 && (
                    <div className="space-y-2.5">
                        <h4 className="text-sm font-bold text-gray-800 dark:text-white">
                            Related Screens
                        </h4>
                        <div className="flex flex-wrap gap-2">
                            {visibleConnections.map((conn) => {
                                const target = DASHBOARD_GUIDE_MAP[conn.moduleId];
                                if (!target) return null;
                                return (
                                    <Button
                                        key={`${conn.direction}-${conn.moduleId}`}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onSelectModule(conn.moduleId)}
                                        className="h-auto py-1.5"
                                    >
                                        <span className="text-[11px] uppercase text-gray-400 dark:text-gray-500">
                                            {conn.direction === "from" ? "From" : "Next"}
                                        </span>
                                        <span className="font-bold">{target.shortTitle}</span>
                                        <span className="hidden sm:inline text-xs font-normal text-gray-500 dark:text-gray-400">
                                            · {conn.reason}
                                        </span>
                                        <ArrowRight size={13} className="text-amber-500" />
                                    </Button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}
