"use client";

import React, { useState } from "react";
import {
    KeyRound,
    Wrench,
    Download,
    CheckCircle2,
    ArrowRight,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";

interface StepItem {
    step: string;
    title: string;
    description: string;
    icon?: React.ComponentType<{ size?: number; className?: string }>;
}

const ACCESS_STEPS: StepItem[] = [
    {
        step: "01",
        icon: KeyRound,
        title: "Create account",
        description: "Sign up and open your dashboard.",
    },
    {
        step: "02",
        icon: Wrench,
        title: "Submit MT5 account",
        description:
            "Add up to 3 Demo accounts for EA testing, or submit an Exness or partner broker Real account.",
    },
    {
        step: "03",
        icon: Download,
        title: "Approve & unlock",
        description:
            "Up to 3 Demo accounts and Exness Real accounts opened via Partner Link approve automatically via API. Other partner brokers go through quick review.",
    },
    {
        step: "04",
        icon: CheckCircle2,
        title: "Install on MT5",
        description: "Load the preset on your chart and start trading.",
    },
];

const INSTALLATION_STEPS: StepItem[] = [
    {
        step: "01",
        title: "Download .ex5 File",
        description:
            "Get the compiled .ex5 file from your dashboard downloads tab once your account is approved.",
    },
    {
        step: "02",
        title: "Deploy to MT5",
        description:
            "Open MT5, go to File > Open Data Folder, navigate to MQL5/Experts, and paste the .ex5 file.",
    },
    {
        step: "03",
        title: "Allow WebRequest & Algo Trading",
        description:
            "Open Tools -> Options -> Expert Advisors, check 'Allow WebRequest for listed URL', add https://thenexttrade.app (plus Backup Servers from Settings -> Sync Settings), and turn ON Algo Trading.",
    },
    {
        step: "04",
        title: "Attach & Load Preset",
        description:
            "Drag the EA onto your chart and load the recommended .set preset file from your dashboard.",
    },
];

interface TabbedGuideProps {
    primaryCtaUrl: string;
}

export function TradingSystemsTabbedGuide({ primaryCtaUrl }: TabbedGuideProps) {
    const [activeTab, setActiveTab] = useState<"access" | "install">("access");

    const steps = activeTab === "access" ? ACCESS_STEPS : INSTALLATION_STEPS;

    return (
        <section className="mb-12 rounded-xl border border-gold/15 bg-white/80 p-6 shadow-lg shadow-gold/[0.02] dark:border-white/10 dark:bg-[#111318]/45 sm:p-10 relative overflow-hidden">
            <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-gold/5 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute -top-20 -right-20 w-80 h-80 bg-gold/5 rounded-full blur-[100px] pointer-events-none" />

            {/* Title & Navigation Header */}
            <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between relative z-10">
                <div className="max-w-xl text-left">
                    <span className="mb-3 inline-flex items-center gap-2 rounded-lg border border-gold/20 bg-gold/10 px-3.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-gold">
                        <KeyRound size={12} />
                        Setup & Deployment Guide
                    </span>
                    <h2 className="font-heading text-2xl sm:text-3xl font-black text-gray-900 dark:text-white leading-tight">
                        How to Access & Install
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm font-semibold leading-relaxed text-slate-500 dark:text-slate-400">
                        {activeTab === "access"
                            ? "Expert Advisors are free to unlock for eligible partner accounts. Follow the steps below to verify your account."
                            : "Follow these standardized technical steps to deploy the downloaded Expert Advisors or manual panels on MT5."}
                    </p>
                </div>

                {/* Tab Controls */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
                    <Tabs
                        value={activeTab}
                        onValueChange={(val) =>
                            setActiveTab(val as "access" | "install")
                        }
                        tabsId="trading-systems-guide-tabs"
                        className="w-full sm:w-auto"
                    >
                        <div className="overflow-x-auto scrollbar-hide flex w-full sm:w-auto">
                            <TabsList className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg p-1 gap-1 w-full sm:w-auto shrink-0 flex">
                                {[
                                    {
                                        id: "access",
                                        label: "1. Access Path",
                                        icon: KeyRound,
                                    },
                                    {
                                        id: "install",
                                        label: "2. Install on MT5",
                                        icon: Wrench,
                                    },
                                ].map((tab) => {
                                    const IconComp = tab.icon;
                                    return (
                                        <TabsTrigger
                                            key={tab.id}
                                            value={tab.id}
                                            className="px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider whitespace-nowrap border border-transparent hover:border-gray-200 dark:hover:border-white/10 flex-1 sm:flex-none justify-center gap-1.5"
                                            activeIndicatorClassName="!bg-gold shadow-sm border-0"
                                            activeTextClassName="!text-white font-bold"
                                        >
                                            <IconComp size={12} />
                                            <span>{tab.label}</span>
                                        </TabsTrigger>
                                    );
                                })}
                            </TabsList>
                        </div>
                    </Tabs>
                </div>
            </div>

            {/* Grid of Steps */}
            <div className="grid gap-6 md:grid-cols-4 relative z-10 transition-all duration-300">
                {steps.map((item) => {
                    const StepIcon = item.icon;
                    return (
                        <div
                            key={item.step}
                            className="rounded-lg border border-gray-200 bg-white/70 p-5 dark:border-white/10 dark:bg-white/[0.01] flex flex-col justify-between min-h-[160px] shadow-sm hover:border-gold/30 hover:shadow-md transition-all duration-300 relative overflow-hidden group"
                        >
                            {/* Visual glow on card hover */}
                            <div className="absolute top-0 right-0 w-24 h-24 bg-gold/5 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

                            <div className="flex items-center justify-between mb-4 relative z-10">
                                {StepIcon ? (
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/10 text-gold border border-gold/15">
                                        <StepIcon
                                            size={16}
                                            className="stroke-[2.5]"
                                        />
                                    </div>
                                ) : (
                                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-lg bg-gold/10 text-gold border border-gold/20">
                                        Step {item.step}
                                    </span>
                                )}
                                <span className="text-2xl font-black text-gold/20">
                                    {item.step}
                                </span>
                            </div>
                            <div className="relative z-10">
                                <h3 className="text-xs font-black text-gray-900 dark:text-white uppercase tracking-wider leading-tight">
                                    {item.title}
                                </h3>
                                <p className="mt-2 text-[11px] font-semibold leading-relaxed text-slate-500 dark:text-slate-400">
                                    {item.description}
                                </p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {activeTab === "install" && (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3 rounded-lg border border-gold/20 bg-gold/5 px-4 py-3 text-xs font-bold text-gray-800 dark:border-white/10 dark:bg-white/[0.03] dark:text-gray-200 relative z-10">
                    {[
                        "1. Paste .ex5 in MQL5/Experts",
                        "2. Allow WebRequest URLs",
                        "3. Turn ON Algo Trading",
                    ].map((check, idx) => (
                        <React.Fragment key={check}>
                            {idx > 0 && (
                                <span
                                    className="hidden sm:inline text-gray-300 dark:text-white/20"
                                    aria-hidden="true"
                                >
                                    |
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CheckCircle2
                                    size={14}
                                    className="text-amber-600 dark:text-gold shrink-0"
                                />
                                <span>{check}</span>
                            </span>
                        </React.Fragment>
                    ))}
                </div>
            )}

            {activeTab === "access" && (
                <div className="mt-8 flex justify-center relative z-10">
                    <Link
                        href={primaryCtaUrl}
                        className={buttonVariants({
                            variant: "gold",
                            size: "smd",
                            className:
                                "font-black uppercase tracking-wider group",
                        })}
                    >
                        Start Eligibility Check
                        <ArrowRight
                            size={14}
                            className="group-hover:translate-x-1 transition-transform duration-200"
                        />
                    </Link>
                </div>
            )}
        </section>
    );
}
