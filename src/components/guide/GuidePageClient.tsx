"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
    ArrowRight,
    CheckCircle2,
    Circle,
    Compass,
    Crown,
    FlaskConical,
    HelpCircle,
    LayoutGrid,
    RefreshCw,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { buttonVariants } from "@/components/ui/button-variants";
import { SampleModeToggle } from "@/components/dashboard/SampleModeToggle";
import { isValidGuideModuleId } from "@/lib/guide/dashboard-guide-data";
import type {
    GuideModuleId,
    GuideProgressSummary,
    GuideTabId,
} from "@/lib/guide/dashboard-guide-types";
import { cn } from "@/lib/utils";
import { GuideOverviewTab } from "./GuideOverviewTab";
import { GuideMenusTab } from "./GuideMenusTab";
import { GuideSyncPlansTab } from "./GuideSyncPlansTab";
import { GuideFaqTab } from "./GuideFaqTab";

const VALID_TABS: readonly GuideTabId[] = ["overview", "menus", "sync-plans", "faq"];

function parseTab(value: string | null): GuideTabId {
    return VALID_TABS.includes(value as GuideTabId) ? (value as GuideTabId) : "overview";
}

export function GuidePageClient({ progress }: { progress: GuideProgressSummary }) {
    const searchParams = useSearchParams();
    const tabParam = searchParams.get("tab");
    const moduleParam = searchParams.get("module");

    const [activeTab, setActiveTab] = useState<GuideTabId>(() =>
        moduleParam && !tabParam ? "menus" : parseTab(tabParam)
    );
    const [selectedModuleId, setSelectedModuleId] = useState<GuideModuleId>(() =>
        isValidGuideModuleId(moduleParam) ? moduleParam : "dashboard"
    );

    useEffect(() => {
        if (tabParam) setActiveTab(parseTab(tabParam));
        if (isValidGuideModuleId(moduleParam)) {
            setSelectedModuleId(moduleParam);
            if (!tabParam) setActiveTab("menus");
        }
    }, [tabParam, moduleParam]);

    const handleSelectModule = useCallback((id: GuideModuleId) => {
        setSelectedModuleId(id);
        setActiveTab("menus");
        requestAnimationFrame(() => {
            document
                .getElementById("guide-menu-viewer")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    }, []);

    const setupSteps = useMemo(
        () => [
            { label: "Set Username", done: progress.hasUsername, href: "/dashboard/settings/profile" },
            { label: "Connect MT5", done: progress.accountCount > 0, href: "/dashboard/accounts?action=add" },
            {
                label: "Sync First Trades",
                done: progress.syncedAccountCount > 0 || progress.tradeCount > 0,
                href: "/dashboard/accounts",
            },
            {
                label: "Add First Strategy",
                done: progress.strategyCount > 0,
                href: progress.strategyCount === 0 ? "/dashboard/strategies" : "/dashboard/analytics",
            },
        ],
        [progress]
    );

    const completedCount = setupSteps.filter((step) => step.done).length;
    const completionPct = Math.round((completedCount / setupSteps.length) * 100);
    const nextStep = setupSteps.find((step) => !step.done);

    const statusLabel =
        progress.hasProAccess && !progress.isTrial
            ? "PRO Active"
            : progress.isTrial && progress.trialDaysLeft !== null
              ? `PRO Trial · ${progress.trialDaysLeft}d left`
              : "Free Plan";

    return (
        <div className="space-y-5">
            {/* Live Setup Progress */}
            <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold text-gray-800 dark:text-white">
                                Your Setup Checklist
                            </h2>
                            <span
                                className={cn(
                                    "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-bold tabular-nums",
                                    progress.hasProAccess
                                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                        : "bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300"
                                )}
                            >
                                <Crown size={12} />
                                {statusLabel}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 tabular-nums">
                            {completedCount} of {setupSteps.length} steps complete ({completionPct}%).
                        </p>
                    </div>
                    {nextStep && (
                        <Link href={nextStep.href} className={buttonVariants({ variant: "primary", size: "sm" })}>
                            <span>Next: {nextStep.label}</span>
                            <ArrowRight size={14} />
                        </Link>
                    )}
                </div>

                <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-[#151925] overflow-hidden">
                    <div
                        className="h-full rounded-full bg-amber-500 transition-all duration-500"
                        style={{ width: `${completionPct}%` }}
                    />
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {setupSteps.map((step) => (
                        <Link
                            key={step.label}
                            href={step.href}
                            className={cn(
                                "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                                step.done
                                    ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300"
                                    : "border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] text-gray-700 dark:text-gray-300 hover:border-amber-500/40"
                            )}
                        >
                            {step.done ? (
                                <CheckCircle2 size={15} className="shrink-0 text-emerald-500" />
                            ) : (
                                <Circle size={15} className="shrink-0 text-gray-400 dark:text-gray-500" />
                            )}
                            <span className="truncate">{step.label}</span>
                        </Link>
                    ))}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-amber-500/5 border border-amber-500/20 px-3.5 py-2.5 text-xs text-gray-700 dark:text-gray-300">
                    <div className="flex items-start gap-2">
                        <FlaskConical size={14} className="shrink-0 mt-0.5 text-amber-500" />
                        <span>
                            Want to test the charts before connecting your MT5 account? Turn on{" "}
                            <strong className="font-bold text-gray-800 dark:text-white">Sample Data</strong> to explore
                            every screen with 25 sample trades.
                        </span>
                    </div>
                    <SampleModeToggle alwaysVisible />
                </div>
            </section>

            {/* Main Tabs */}
            <Tabs
                tabsId="dashboard-guide"
                value={activeTab}
                onValueChange={(value) => setActiveTab(parseTab(value))}
            >
                <TabsList>
                    <TabsTrigger value="overview">
                        <Compass size={14} />
                        <span>How It Works</span>
                    </TabsTrigger>
                    <TabsTrigger value="menus">
                        <LayoutGrid size={14} />
                        <span>Screens &amp; Buttons</span>
                    </TabsTrigger>
                    <TabsTrigger value="sync-plans">
                        <RefreshCw size={14} />
                        <span>MT5 Sync &amp; Plans</span>
                    </TabsTrigger>
                    <TabsTrigger value="faq">
                        <HelpCircle size={14} />
                        <span>FAQ &amp; Support</span>
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="overview">
                    <GuideOverviewTab onSelectModule={handleSelectModule} />
                </TabsContent>
                <TabsContent value="menus">
                    <GuideMenusTab
                        selectedModuleId={selectedModuleId}
                        onSelectModule={handleSelectModule}
                    />
                </TabsContent>
                <TabsContent value="sync-plans">
                    <GuideSyncPlansTab />
                </TabsContent>
                <TabsContent value="faq">
                    <GuideFaqTab />
                </TabsContent>
            </Tabs>
        </div>
    );
}
