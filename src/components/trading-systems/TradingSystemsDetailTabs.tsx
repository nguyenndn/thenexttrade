"use client";

import { useState } from "react";
import { Cpu, ListChecks, Shield, ShieldAlert } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";

interface SystemData {
    slug: string;
    title: string;
    targetAsset: string;
    strategyStyle: string;
    setupDifficulty: string;
    recommendedLeverage: string;
    specHighlights?: { label: string; value: string }[];
    logic: string[];
    riskControls: { title: string; desc: string }[];
    colorTheme: "gold" | "blue" | "emerald";
    features: { title: string; desc: string }[];
}

const CARD_SURFACE_CLASS =
    "rounded-xl border border-gray-200/80 dark:border-white/[0.08] bg-gray-50/50 dark:bg-[#151925] p-5 sm:p-6";
const CARD_INDEX_CLASS =
    "text-[11px] font-semibold tabular-nums tracking-wider text-amber-600 dark:text-gold";
const CARD_TITLE_CLASS =
    "text-sm sm:text-[15px] font-bold text-gray-900 dark:text-white leading-snug tabular-nums";
const CARD_BODY_CLASS =
    "text-[13px] sm:text-sm font-normal leading-relaxed text-gray-600 dark:text-gray-400 tabular-nums";

const TAB_HEADINGS: Record<string, string> = {
    overview: "Key Features & Functions",
    specs: "Core Specifications",
    logic: "Operational Logic",
    risk: "Risk Controls & Guidelines",
};

const TAB_SUBTITLES: Record<string, string> = {
    overview: "What this tool does on your MT5 chart.",
    specs: "Key settings, timeframes, and order rules.",
    logic: "How the EA checks setups and manages trades step by step.",
    risk: "Practical rules to protect your account balance.",
};

const TABS = [
    { id: "overview", label: "Key Features", icon: ListChecks },
    { id: "specs", label: "Specifications", icon: Cpu },
    { id: "logic", label: "Operational Logic", icon: Shield },
    { id: "risk", label: "Risk Controls", icon: ShieldAlert },
] as const;

export function TradingSystemsDetailTabs({ system }: { system: SystemData }) {
    const [activeTab, setActiveTab] = useState("overview");

    const specItems = system.specHighlights?.length
        ? system.specHighlights
        : [
              { label: "Target Instrument", value: system.targetAsset },
              { label: "Execution Style", value: system.strategyStyle },
              { label: "Setup Difficulty", value: system.setupDifficulty },
              { label: "Recommended Leverage", value: system.recommendedLeverage },
          ];

    const specsGridCols =
        specItems.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3";

    return (
        <section
            id="system-technicals"
            className="relative mx-auto w-full max-w-7xl overflow-hidden rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-6 md:p-8 shadow-sm"
        >
            <div className="relative z-10">
                <Tabs value={activeTab} onValueChange={setActiveTab} tabsId={`system-detail-${system.slug}`}>
                    <div className="mb-8 flex flex-col gap-5 border-b border-gray-200 dark:border-white/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white tracking-tight">
                                {TAB_HEADINGS[activeTab]}
                            </h3>
                            <p className="mt-1 text-xs sm:text-[13px] text-gray-500 dark:text-gray-400">
                                {TAB_SUBTITLES[activeTab]}
                            </p>
                        </div>

                        <div className="overflow-x-auto scrollbar-hide flex w-full lg:w-auto">
                            <TabsList className="bg-gray-50/70 dark:bg-[#151925] border border-gray-200 dark:border-white/10 rounded-lg p-1.5 gap-1 shrink-0 flex w-full sm:w-auto">
                                {TABS.map(({ id, label, icon: Icon }) => (
                                    <TabsTrigger
                                        key={id}
                                        value={id}
                                        className="px-4 py-2 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap border border-transparent hover:border-gray-200 dark:hover:border-white/10 flex-1 sm:flex-none shrink-0 justify-center gap-1.5"
                                        activeIndicatorClassName="!bg-gold shadow-sm border-0"
                                        activeTextClassName="!text-white font-semibold"
                                    >
                                        <Icon size={15} className="shrink-0" />
                                        <span>{label}</span>
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </div>
                    </div>

                    <div className="tab-panels min-h-[200px]">
                        <TabsContent value="overview" className="mt-0">
                            <div className="grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-3">
                                {system.features.map((item, idx) => (
                                    <div key={idx} className={CARD_SURFACE_CLASS}>
                                        <span className={CARD_INDEX_CLASS}>
                                            {String(idx + 1).padStart(2, "0")}
                                        </span>
                                        <p className={`mt-2 ${CARD_TITLE_CLASS}`}>{item.title}</p>
                                        <p className={`mt-2 ${CARD_BODY_CLASS}`}>{item.desc}</p>
                                    </div>
                                ))}
                            </div>
                        </TabsContent>

                        <TabsContent value="specs" className="mt-0">
                            <div className={`grid gap-4 sm:gap-5 grid-cols-1 ${specsGridCols}`}>
                                {specItems.map((item) => (
                                    <div key={item.label} className={CARD_SURFACE_CLASS}>
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                            {item.label}
                                        </p>
                                        <p className={`mt-2 ${CARD_TITLE_CLASS} break-words`}>
                                            {item.value}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </TabsContent>

                        <TabsContent value="logic" className="mt-0">
                            <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
                                {system.logic.map((item, index) => {
                                    const colonIdx = item.indexOf(": ");
                                    return (
                                        <div key={item} className={CARD_SURFACE_CLASS}>
                                            <span className={CARD_INDEX_CLASS}>
                                                Step {String(index + 1).padStart(2, "0")}
                                            </span>
                                            {colonIdx > 0 ? (
                                                <>
                                                    <p className={`mt-1.5 ${CARD_TITLE_CLASS}`}>
                                                        {item.slice(0, colonIdx)}
                                                    </p>
                                                    <p className={`mt-1.5 ${CARD_BODY_CLASS}`}>
                                                        {item.slice(colonIdx + 2)}
                                                    </p>
                                                </>
                                            ) : (
                                                <p className={`mt-1.5 ${CARD_BODY_CLASS}`}>{item}</p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </TabsContent>

                        <TabsContent value="risk" className="mt-0">
                            <div className="grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-3">
                                {system.riskControls.map((item, idx) => (
                                    <div key={item.title} className={CARD_SURFACE_CLASS}>
                                        <span className={CARD_INDEX_CLASS}>
                                            {String(idx + 1).padStart(2, "0")}
                                        </span>
                                        <p className={`mt-2 ${CARD_TITLE_CLASS}`}>{item.title}</p>
                                        <p className={`mt-2 ${CARD_BODY_CLASS}`}>{item.desc}</p>
                                    </div>
                                ))}
                            </div>
                        </TabsContent>
                    </div>
                </Tabs>
            </div>
        </section>
    );
}
