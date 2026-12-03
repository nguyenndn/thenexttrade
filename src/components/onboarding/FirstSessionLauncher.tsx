"use client";

import { ChevronRight, BarChart3, Cable, Zap, PenLine } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { trackEvent } from "@/lib/track";
import { SetupProgressTrail } from "@/components/onboarding/SetupProgressTrail";
import type { FirstSessionStep } from "@/lib/onboarding/first-session.server";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface FirstSessionLauncherProps {
    currentStep: FirstSessionStep;
    onOpen: () => void;
}

// ---------------------------------------------------------------------------
// Step config
// ---------------------------------------------------------------------------

const STEP_CONFIG: Record<
    FirstSessionStep,
    { subtitle: string; icon: React.ReactNode }
> = {
    CONNECT_ACCOUNT: {
        subtitle: "Add your first account",
        icon: <Cable size={14} className="text-amber-500 dark:text-gold" />,
    },
    CHOOSE_SYNC_METHOD: {
        subtitle: "Choose your sync method",
        icon: <Zap size={14} className="text-amber-500" />,
    },
    BRING_FIRST_DATA: {
        subtitle: "Sync or log your first trade",
        icon: (
            <PenLine size={14} className="text-gray-500 dark:text-gray-400" />
        ),
    },
    REVIEW_DASHBOARD: {
        subtitle: "Your dashboard is ready",
        icon: <BarChart3 size={14} className="text-emerald-500" />,
    },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function FirstSessionLauncher({
    currentStep,
    onOpen,
}: FirstSessionLauncherProps) {
    const config = STEP_CONFIG[currentStep];
    const isGold = currentStep === "CONNECT_ACCOUNT";

    const handleClick = () => {
        trackEvent("first_session_launcher_clicked", { step: currentStep });
        trackEvent("first_session_wizard_shown", {
            step: currentStep,
            source: "launcher",
        });
        onOpen();
    };

    return (
        <Button
            type="button"
            variant="ghost"
            onClick={handleClick}
            className={`w-full text-left relative overflow-hidden rounded-lg border backdrop-blur-md px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 sm:gap-4 shadow-sm transition-all duration-300 group cursor-pointer h-auto font-normal ${
                isGold
                    ? "border-amber-500/35 dark:border-amber-500/30 bg-amber-500/[0.04] dark:bg-amber-500/[0.04] hover:border-gold/40 hover:shadow-md"
                    : "border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] hover:border-gold/30 hover:shadow-md"
            }`}
        >
            {/* Glowing highlight animation */}
            <div
                className={`absolute inset-0 bg-gradient-to-r from-transparent to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out ${
                    isGold ? "via-amber-500/[0.05]" : "via-primary/[0.03]"
                }`}
            />

            {/* Ambient glow for gold variant */}
            {isGold && (
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-amber-400/[0.12] dark:bg-amber-500/[0.08] rounded-full blur-[60px] pointer-events-none" />
            )}

            <div className="flex flex-col gap-1.5 min-w-0 relative z-10">
                <div className="flex items-center gap-2 min-w-0">
                    {config.icon}
                    <span
                        className={`text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-lg shrink-0 ${
                            isGold
                                ? "text-amber-600 dark:text-amber-400 bg-amber-500/15 dark:bg-amber-500/20"
                                : "text-primary bg-primary/10"
                        }`}
                    >
                        Finish Setup
                    </span>
                    <p className="text-xs font-bold text-gray-700 dark:text-gray-200 truncate leading-none">
                        {config.subtitle}
                    </p>
                </div>
                <div className="pl-0 sm:pl-6">
                    <SetupProgressTrail
                        currentStep={currentStep}
                        compact
                        source="launcher"
                    />
                </div>
            </div>

            <div
                className={`shrink-0 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider transition-colors relative z-10 ${
                    isGold
                        ? "text-amber-600 dark:text-amber-400 group-hover:text-amber-700 dark:group-hover:text-gold"
                        : "text-primary group-hover:text-primary/80"
                }`}
            >
                <span className="hidden sm:inline">Continue</span>
                <ChevronRight
                    size={12}
                    aria-label="Continue"
                    className="transition-transform group-hover:translate-x-0.5"
                />
            </div>
        </Button>
    );
}
