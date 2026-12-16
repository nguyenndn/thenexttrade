"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    ArrowRight,
    BookOpen,
    FlaskConical,
    Link2,
    PlayCircle,
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

const WELCOME_GUIDE_STORAGE_KEY = "tnt_welcome_guide_modal_seen_v1";
const WELCOME_GUIDE_SESSION_KEY = "tnt_welcome_guide_modal_dismissed_session";

function isWelcomeGuidePreview(): boolean {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return (
        params.get("welcome") === "1" ||
        params.get("previewWelcomeGuide") === "1"
    );
}

interface WelcomeGuideModalProps {
    shouldShow: boolean;
    userName?: string | null;
}

const GUIDE_HIGHLIGHTS = [
    {
        icon: PlayCircle,
        title: "2-Minute User Guide",
        description:
            "Animated previews showing what every screen and button does.",
        cardClass:
            "bg-amber-50/70 dark:bg-amber-500/[0.07] border-amber-200/80 dark:border-amber-500/20",
        iconBadgeClass:
            "bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/25",
    },
    {
        icon: Link2,
        title: "Works with Any MT5 Broker",
        description:
            "Sync via Cloud Sync (read-only password) or Trade Manager EA.",
        cardClass:
            "bg-emerald-50/70 dark:bg-emerald-500/[0.07] border-emerald-200/80 dark:border-emerald-500/20",
        iconBadgeClass:
            "bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm shadow-emerald-500/25",
    },
    {
        icon: FlaskConical,
        title: "Preview with Sample Data",
        description:
            "Turn on Sample Data to test every chart with 25 sample trades.",
        cardClass:
            "bg-sky-50/70 dark:bg-sky-500/[0.07] border-sky-200/80 dark:border-sky-500/20",
        iconBadgeClass:
            "bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-sm shadow-sky-500/25",
    },
] as const;

export function WelcomeGuideModal({ shouldShow }: WelcomeGuideModalProps) {
    const pathname = usePathname();
    const [open, setOpen] = useState(false);

    const markPermanentlySeenAndClose = useCallback(() => {
        setOpen(false);
        if (isWelcomeGuidePreview()) return;

        try {
            localStorage.setItem(WELCOME_GUIDE_STORAGE_KEY, "1");
        } catch {
            // Ignore storage errors
        }
        fetch("/api/profile/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ welcomeGuideModal: { seen: true } }),
        }).catch(() => {});
    }, []);

    const dismissForSession = useCallback(() => {
        setOpen(false);
        if (isWelcomeGuidePreview()) return;

        try {
            sessionStorage.setItem(WELCOME_GUIDE_SESSION_KEY, "1");
        } catch {
            // Ignore storage errors
        }
    }, []);

    useEffect(() => {
        if (pathname !== "/dashboard") {
            setOpen(false);
            return;
        }

        if (isWelcomeGuidePreview()) {
            setOpen(true);
            return;
        }

        if (!shouldShow) return;

        try {
            if (
                localStorage.getItem(WELCOME_GUIDE_STORAGE_KEY) === "1" ||
                sessionStorage.getItem(WELCOME_GUIDE_SESSION_KEY) === "1"
            ) {
                return;
            }
        } catch {
            // Ignore storage errors
        }

        const timer = setTimeout(() => {
            if (document.querySelector("[role='dialog']")) return;
            setOpen(true);
        }, 450);

        return () => clearTimeout(timer);
    }, [pathname, shouldShow]);

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    dismissForSession();
                }
            }}
        >
            <DialogContent className="max-w-lg rounded-2xl p-0 overflow-hidden border-amber-500/25 dark:border-gold/25 shadow-2xl gap-0">
                <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-500" />

                <div className="relative overflow-hidden bg-gradient-to-br from-amber-50 via-orange-50/70 to-emerald-50/70 dark:from-[#262118] dark:via-[#1E2028] dark:to-[#132421] px-6 pt-5 pb-5 pr-10 border-b border-amber-500/15 dark:border-white/[0.08]">
                    <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-amber-400/20 blur-2xl" />
                    <div className="pointer-events-none absolute -bottom-12 -left-10 w-36 h-36 rounded-full bg-emerald-400/15 blur-2xl" />

                    <DialogHeader className="relative z-10 space-y-3 text-left">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#151925] border border-amber-500/25 shadow-sm flex items-center justify-center shrink-0">
                                <Image
                                    src="/images/logo_thenexttrade_brain.png"
                                    alt="TheNextTrade"
                                    width={34}
                                    height={34}
                                    className="w-8 h-8 object-contain drop-shadow-[0_2px_8px_rgba(245,158,11,0.35)]"
                                    priority
                                />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <span className="inline-flex w-fit items-center px-2 py-0.5 rounded-sm bg-white/80 dark:bg-white/[0.07] border border-amber-500/25 text-[10px] font-extrabold uppercase tracking-wider text-gray-800 dark:text-gray-200 shadow-xs">
                                    <span>Welcome to TheNext</span>
                                    <span className="text-amber-600 dark:text-gold">
                                        Trade
                                    </span>
                                </span>
                                <DialogTitle className="text-lg sm:text-xl font-black text-gray-900 dark:text-white tracking-tight leading-snug">
                                    Built to Make Your{" "}
                                    <span className="bg-gradient-to-r from-amber-600 via-orange-500 to-amber-500 dark:from-amber-400 dark:to-orange-400 bg-clip-text text-transparent">
                                        Next Trade
                                    </span>{" "}
                                    Better
                                </DialogTitle>
                            </div>
                        </div>
                        <DialogDescription className="text-[13px] leading-relaxed text-gray-700 dark:text-gray-300">
                            TheNextTrade brings your MT5 trade history, win
                            rate, profit factor, and trading habits into one
                            place so you can spot bad patterns early and protect
                            your capital. Not ready to connect MT5 yet? You can
                            test every chart first with Sample Data inside the
                            guide.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="px-6 py-4 space-y-2.5 bg-white dark:bg-[#181A22]">
                    {GUIDE_HIGHLIGHTS.map((item) => {
                        const Icon = item.icon;
                        return (
                            <div
                                key={item.title}
                                className={cn(
                                    "flex items-center gap-3 rounded-xl border p-3 transition-colors",
                                    item.cardClass
                                )}
                            >
                                <div
                                    className={cn(
                                        "p-2 rounded-lg shrink-0",
                                        item.iconBadgeClass
                                    )}
                                >
                                    <Icon size={15} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-extrabold text-gray-900 dark:text-white sm:truncate">
                                        {item.title}
                                    </p>
                                    <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-snug mt-0.5 sm:truncate">
                                        {item.description}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <DialogFooter className="px-6 py-4 bg-gray-50/80 dark:bg-[#14161D] border-t border-dashboard dark:border-white/[0.06] gap-2 sm:gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="smd"
                        onClick={markPermanentlySeenAndClose}
                    >
                        Got it, don&apos;t show again
                    </Button>
                    <Link
                        href="/dashboard/guide"
                        onClick={markPermanentlySeenAndClose}
                        className={cn(
                            buttonVariants({ variant: "primary", size: "smd" }),
                            "inline-flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/25"
                        )}
                    >
                        <BookOpen size={14} />
                        <span>Open User Guide</span>
                        <ArrowRight size={14} />
                    </Link>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
