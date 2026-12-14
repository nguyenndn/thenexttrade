"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
    X,
    BookOpen,
    Play,
    MessageSquare,
    ArrowRight,
    ArrowLeft,
    Compass,
    MousePointerClick,
    GitBranch,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { SPRING_SOFT, backdropVariants } from "@/lib/animations";
import { cn } from "@/lib/utils";
import {
    resolveGuideModuleForPath,
    DASHBOARD_GUIDE_MAP,
} from "@/lib/guide/dashboard-guide-data";
import { useDashboardTour } from "@/components/onboarding/DashboardTourProvider";
import { GuideInteractiveReplay } from "./GuideInteractiveReplay";

interface ContextualHelpDrawerProps {
    isOpen: boolean;
    onClose: () => void;
}

const SECTION_BADGE_STYLES: Record<string, string> = {
    TRADING:
        "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/25",
    GROWTH:
        "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25",
    GLOBAL:
        "bg-blue-500/10 text-blue-700 border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/25",
};

const CONTROL_KIND_LABEL: Record<string, string> = {
    button: "Button",
    tab: "Tab",
    toggle: "Toggle",
    filter: "Filter",
    badge: "Badge",
};

export function ContextualHelpDrawer({
    isOpen,
    onClose,
}: ContextualHelpDrawerProps) {
    const pathname = usePathname();
    const { startTour } = useDashboardTour();
    const currentModule = resolveGuideModuleForPath(pathname);
    const isDashboardHome = pathname === "/dashboard";

    // Escape key to close
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                onClose();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    // Body scroll lock while open, safety net on unmount
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        }
    }, [isOpen]);

    useEffect(() => {
        return () => {
            document.body.style.overflow = "unset";
        };
    }, []);

    const releaseScrollLock = () => {
        document.body.style.overflow = "unset";
    };

    const handleReplayTour = () => {
        onClose();
        startTour();
    };

    const sectionBadgeClass =
        SECTION_BADGE_STYLES[currentModule.section] ??
        SECTION_BADGE_STYLES.GLOBAL;

    return (
        <AnimatePresence onExitComplete={releaseScrollLock}>
            {isOpen && (
                <motion.div
                    variants={backdropVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={{ type: "tween", duration: 0.2 }}
                    className="fixed inset-0 z-50"
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${currentModule.title} help`}
                >
                    {/* Backdrop */}
                    <div
                        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    {/* Right Slide-Over Panel */}
                    <motion.aside
                        initial={{ x: "100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "100%" }}
                        transition={SPRING_SOFT}
                        className="absolute right-0 top-0 bottom-0 w-full max-w-[440px] bg-white dark:bg-[#1E2028] border-l border-gray-200 dark:border-white/10 shadow-2xl flex flex-col"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-white/10 shrink-0">
                            <div className="min-w-0 space-y-1.5">
                                <div className="flex items-center gap-2">
                                    <span
                                        className={cn(
                                            "inline-flex items-center px-2 py-0.5 rounded-sm border text-[10px] font-black uppercase tracking-wider",
                                            sectionBadgeClass
                                        )}
                                    >
                                        {currentModule.section}
                                    </span>
                                    <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                                        Quick Help
                                    </span>
                                </div>
                                <h2 className="text-lg font-black text-gray-900 dark:text-white tracking-tight truncate">
                                    {currentModule.title}
                                </h2>
                                <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                    {currentModule.summary}
                                </p>
                            </div>

                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="Close help drawer"
                                onClick={onClose}
                                className="h-8 w-8 shrink-0 rounded-lg"
                            >
                                <X size={16} />
                            </Button>
                        </div>

                        {/* Scrollable Body */}
                        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5 custom-scrollbar">
                            {/* Live Interactive Replay Preview */}
                            <GuideInteractiveReplay module={currentModule} compact />

                            {/* Step-by-Step */}
                            {currentModule.steps.length > 0 && (
                                <section className="space-y-2.5">
                                    <div className="flex items-center gap-2">
                                        <Compass
                                            size={15}
                                            className="text-amber-500 shrink-0"
                                        />
                                        <h3 className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">
                                            Quick Steps
                                        </h3>
                                    </div>
                                    <ol className="space-y-2">
                                        {currentModule.steps.map(
                                            (stepText, index) => (
                                                <li
                                                    key={index}
                                                    className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 dark:bg-[#151925] border border-gray-200/80 dark:border-white/10"
                                                >
                                                    <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-black shrink-0 tabular-nums">
                                                        {index + 1}
                                                    </span>
                                                    <span className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed pt-0.5">
                                                        {stepText}
                                                    </span>
                                                </li>
                                            )
                                        )}
                                    </ol>
                                </section>
                            )}

                            {/* Key Buttons on This Page */}
                            {currentModule.controls.length > 0 && (
                                <section className="space-y-2.5">
                                    <div className="flex items-center gap-2">
                                        <MousePointerClick
                                            size={15}
                                            className="text-amber-500 shrink-0"
                                        />
                                        <h3 className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">
                                            Buttons on This Page
                                        </h3>
                                    </div>
                                    <div className="space-y-2">
                                        {currentModule.controls.map(
                                            (control) => (
                                                <div
                                                    key={control.label}
                                                    className="p-3 rounded-xl bg-gray-50 dark:bg-[#151925] border border-gray-200/80 dark:border-white/10 space-y-1"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-xs font-bold text-gray-900 dark:text-white">
                                                            {control.label}
                                                        </span>
                                                        <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wide bg-gray-200/70 dark:bg-white/10 text-gray-600 dark:text-gray-300 shrink-0">
                                                            {CONTROL_KIND_LABEL[
                                                                control.kind
                                                            ] ?? control.kind}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                                        {control.meaning}
                                                    </p>
                                                    <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                                                        When to use:{" "}
                                                        {control.whenToUse}
                                                    </p>
                                                </div>
                                            )
                                        )}
                                    </div>
                                </section>
                            )}

                            {/* Connected Menus */}
                            {currentModule.connections.length > 0 && (
                                <section className="space-y-2.5">
                                    <div className="flex items-center gap-2">
                                        <GitBranch
                                            size={15}
                                            className="text-amber-500 shrink-0"
                                        />
                                        <h3 className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">
                                            Related Pages
                                        </h3>
                                    </div>
                                    <div className="space-y-2">
                                        {currentModule.connections.map(
                                            (conn, idx) => {
                                                const target =
                                                    DASHBOARD_GUIDE_MAP[
                                                        conn.moduleId
                                                    ];
                                                if (!target) return null;
                                                const isInbound =
                                                    conn.direction === "from";
                                                return (
                                                    <Link
                                                        key={`${conn.moduleId}-${conn.direction}-${idx}`}
                                                        href={target.href}
                                                        onClick={onClose}
                                                        className="flex items-start justify-between gap-3 p-3 rounded-xl bg-gray-50 dark:bg-[#151925] border border-gray-200/80 dark:border-white/10 hover:border-amber-500/40 dark:hover:border-amber-400/40 transition-colors group"
                                                    >
                                                        <div className="min-w-0 space-y-0.5">
                                                            <div className="flex items-center gap-1.5">
                                                                {isInbound ? (
                                                                    <ArrowLeft
                                                                        size={
                                                                            13
                                                                        }
                                                                        className="text-emerald-500 shrink-0"
                                                                    />
                                                                ) : (
                                                                    <ArrowRight
                                                                        size={
                                                                            13
                                                                        }
                                                                        className="text-amber-500 shrink-0"
                                                                    />
                                                                )}
                                                                <span className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                                                                    {
                                                                        target.shortTitle
                                                                    }
                                                                </span>
                                                                <span className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase">
                                                                    {isInbound
                                                                        ? "Comes from"
                                                                        : "Next step"}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                                                                {conn.reason}
                                                            </p>
                                                        </div>
                                                        <ArrowRight
                                                            size={14}
                                                            className="text-gray-400 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5"
                                                        />
                                                    </Link>
                                                );
                                            }
                                        )}
                                    </div>
                                </section>
                            )}
                        </div>

                        {/* Footer Actions */}
                        <div className="px-5 py-4 border-t border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-[#151925]/80 space-y-2.5 shrink-0">
                            <Link
                                href={`/dashboard/guide?tab=menus&module=${currentModule.id}`}
                                onClick={onClose}
                                className={cn(
                                    buttonVariants({
                                        variant: "primary",
                                        size: "smd",
                                    }),
                                    "w-full"
                                )}
                            >
                                <BookOpen size={15} />
                                <span>Open Full User Guide</span>
                            </Link>

                            <div className="flex items-center gap-2">
                                {isDashboardHome && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="smd"
                                        onClick={handleReplayTour}
                                        className="hidden lg:inline-flex flex-1"
                                    >
                                        <Play size={14} />
                                        <span>Replay Quick Tour</span>
                                    </Button>
                                )}
                                <Link
                                    href="/dashboard/settings/feedback"
                                    onClick={onClose}
                                    className={cn(
                                        buttonVariants({
                                            variant: "outline",
                                            size: "smd",
                                        }),
                                        "flex-1"
                                    )}
                                >
                                    <MessageSquare size={14} />
                                    <span>Report Bug / Feedback</span>
                                </Link>
                            </div>
                        </div>
                    </motion.aside>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
