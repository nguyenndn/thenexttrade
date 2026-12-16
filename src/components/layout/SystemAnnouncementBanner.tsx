"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";
import { Megaphone, X } from "lucide-react";
import { SPRING_SOFT, backdropVariants, panelVariants } from "@/lib/animations";
import { Button } from "@/components/ui/Button";

// Only show on public pages + user dashboard, NOT on admin
const HIDDEN_PREFIXES = ["/admin", "/auth", "/onboarding"];

export function SystemAnnouncementBanner() {
    const pathname = usePathname();
    const [announcement, setAnnouncement] = useState("");
    const [visible, setVisible] = useState(false);

    // Hide on admin/auth pages
    const isHiddenRoute = HIDDEN_PREFIXES.some((prefix) =>
        pathname.startsWith(prefix)
    );

    useEffect(() => {
        if (isHiddenRoute) return;

        // Check if user already dismissed this specific announcement in this session
        const dismissedAnnouncement = sessionStorage.getItem(
            "dismissed_announcement"
        );

        fetch("/api/system/config")
            .then((res) => (res.ok ? res.json() : { systemAnnouncement: "" }))
            .then((data) => {
                if (
                    data.systemAnnouncement &&
                    dismissedAnnouncement !== data.systemAnnouncement
                ) {
                    setAnnouncement(data.systemAnnouncement);
                    setVisible(true);
                }
            })
            .catch(() => {});
    }, [isHiddenRoute]); // Fetch once per session when entering visible routes (not on every route navigation)

    const dismiss = () => {
        setVisible(false);
        if (announcement) {
            sessionStorage.setItem("dismissed_announcement", announcement);
        }
    };

    // Body scroll lock while the announcement banner is visible.
    useEffect(() => {
        if (visible) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
    }, [visible]);

    if (!announcement || isHiddenRoute) return null;

    return (
        <AnimatePresence>
            {visible && (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="System Announcement"
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
        >
            <motion.div
                variants={backdropVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ type: "tween", duration: 0.2 }}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
                variants={panelVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_SOFT}
                className="relative w-full max-w-md bg-white dark:bg-[#151925] border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden"
            >
                {/* Decorative header */}
                <div className="h-2 bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400" />

                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={dismiss}
                    className="absolute top-4 right-4 h-8 w-8 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-white"
                    aria-label="Dismiss announcement"
                >
                    <X size={16} />
                </Button>

                <div className="p-6 sm:p-8 flex flex-col items-center text-center">
                    <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center mb-4">
                        <Megaphone
                            size={24}
                            className="text-amber-600 dark:text-amber-500 animate-pulse"
                        />
                    </div>

                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                        System Announcement
                    </h3>

                    <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed whitespace-pre-wrap">
                        {announcement}
                    </p>

                    <Button
                        onClick={dismiss}
                        className="w-full sm:w-auto px-8 bg-amber-500 hover:bg-amber-600 text-white"
                    >
                        Got it, thanks!
                    </Button>
                </div>
            </motion.div>
        </div>
            )}
        </AnimatePresence>
    );
}
