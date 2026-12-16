"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { X, Bug, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { dashboardMenuGroups, adminMenuGroups } from "@/config/navigation";
import { useFeatureFlags, useSystemConfig } from "@/lib/dashboard-context";
import { Button } from "@/components/ui/Button";
import { SPRING_SOFT, backdropVariants } from "@/lib/animations";

const ACCOUNT_SCOPED_ROUTES = new Set([
    "/dashboard",
    "/dashboard/journal",
    "/dashboard/strategies",
    "/dashboard/rules",
    "/dashboard/analytics",
    "/dashboard/sessions",
    "/dashboard/intelligence",
    "/dashboard/reports",
]);

function buildScopedHref(
    rawHref: string,
    searchParams: ReturnType<typeof useSearchParams>
): string {
    if (!rawHref || rawHref === "#") return rawHref;
    const cleanPath = rawHref.split("?")[0];
    if (!ACCOUNT_SCOPED_ROUTES.has(cleanPath)) return rawHref;

    const params = new URLSearchParams(rawHref.split("?")[1] || "");
    const accountId = searchParams?.get("accountId");

    if (accountId && !params.has("accountId")) {
        params.set("accountId", accountId);
    }

    const qs = params.toString();
    return qs ? `${cleanPath}?${qs}` : cleanPath;
}

export function MobileBottomTabBar() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const { disabledFlags, loaded } = useFeatureFlags();
    const { feedbackEnabled } = useSystemConfig();

    // Determine which groups to use based on the path
    const isAdmin = pathname?.startsWith("/admin");
    const rawGroups = isAdmin ? adminMenuGroups : dashboardMenuGroups;

    // Filter groups: remove items with disabled feature flags
    const filteredGroups = useMemo(() => {
        return rawGroups.map((group) => ({
            ...group,
            items: group.items.filter((item) => {
                const flag = (item as any).featureFlag;
                if (!flag) return true;
                if (!loaded) return false;
                return !disabledFlags.has(flag);
            }),
        }));
    }, [rawGroups, disabledFlags, loaded]);

    // Close sheet on route change
    useEffect(() => {
        setOpenGroup(null);
    }, [pathname]);

    // Close on Escape
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpenGroup(null);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // Determine which group the current page belongs to
    const activeGroupLabel = (() => {
        if (!pathname) return null;

        // Map child tab routes to parent
        const childRouteMap: Record<string, string> = {
            "/dashboard/sessions": "/dashboard/analytics",
            "/dashboard/intelligence": "/dashboard/analytics",
            "/dashboard/reports": "/dashboard/analytics",
            "/dashboard/reports/weekly": "/dashboard/analytics",
            "/dashboard/reports/monthly": "/dashboard/analytics",
        };
        const effectivePath = childRouteMap[pathname] || pathname;

        let bestMatch: { label: string; length: number } | null = null;
        for (const group of filteredGroups) {
            for (const item of group.items) {
                const isRoot = item.href === "/dashboard" || item.href === "/admin";
                const matches =
                    effectivePath === item.href ||
                    (!isRoot && effectivePath.startsWith(`${item.href}/`));
                if (matches && (!bestMatch || item.href.length > bestMatch.length)) {
                    bestMatch = { label: group.label, length: item.href.length };
                }
            }
        }
        return bestMatch?.label ?? null;
    })();

    const handleTabClick = useCallback((label: string) => {
        setOpenGroup((prev) => (prev === label ? null : label));
    }, []);

    const activeSheet = openGroup
        ? filteredGroups.find((g) => g.label === openGroup)
        : null;

    return (
        <>
            {/* Bottom Sheet Overlay + Panel */}
            <AnimatePresence>
                {activeSheet && (
                <>
                    <motion.div
                        variants={backdropVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={{ type: "tween", duration: 0.2 }}
                        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
                        onClick={() => setOpenGroup(null)}
                    />
                    <motion.div
                        initial={{ y: "100%" }}
                        animate={{ y: 0 }}
                        exit={{ y: "100%" }}
                        transition={SPRING_SOFT}
                        className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-0 right-0 z-40 lg:hidden"
                    >
                    <div className="bg-white dark:bg-[#1E2028] rounded-t-2xl shadow-2xl shadow-black/20 border-t border-x border-dashboard overflow-hidden">
                        {/* Drag Handle */}
                        <div className="flex justify-center pt-3 pb-1">
                            <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full" />
                        </div>

                        {/* Sheet Header */}
                        <div className="flex items-center justify-between px-5 pb-3">
                            <h3 className="text-sm font-bold text-gray-700 dark:text-white">
                                {activeSheet.label}
                            </h3>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => setOpenGroup(null)}
                                className="h-8 w-8 rounded-full text-gray-500 hover:text-gray-600 hover:bg-gray-100 dark:hover:text-gray-300 dark:hover:bg-white/10 transition-colors"
                                aria-label="Close menu"
                            >
                                <X size={18} />
                            </Button>
                        </div>

                        {/* Sheet Items */}
                        <div className="px-3 pb-4 space-y-0.5 max-h-[65dvh] overflow-y-auto custom-scrollbar">
                            {activeSheet.items.map((item) => {
                                const Icon = item.icon;
                                const isRoot =
                                    item.href === "/dashboard" ||
                                    item.href === "/admin";
                                const isActive =
                                    pathname === item.href ||
                                    (!isRoot &&
                                        pathname.startsWith(`${item.href}/`));
                                const resolvedHref = buildScopedHref(
                                    item.href,
                                    searchParams
                                );

                                return (
                                    <Link
                                        key={item.href}
                                        href={resolvedHref}
                                        prefetch={false}
                                        className={cn(
                                            "flex items-center gap-3 px-4 py-3 rounded-lg text-sm nav-menu-text transition-colors",
                                            isActive
                                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold"
                                                : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5"
                                        )}
                                    >
                                        <Icon
                                            size={20}
                                            className={cn(
                                                isActive
                                                    ? "text-amber-500 dark:text-amber-400"
                                                    : "text-gray-600 dark:text-gray-300"
                                            )}
                                        />
                                        <span>{item.name}</span>
                                    </Link>
                                );
                            })}

                            {/* Feedback actions - only in More sheet for Users */}
                            {activeSheet.label === "More" && !isAdmin && feedbackEnabled && (
                                <>
                                    <div className="mx-4 my-2 h-px bg-gray-100 dark:bg-white/10" />
                                    <Button
                                        variant="ghost"
                                        onClick={() => {
                                            setOpenGroup(null);
                                            window.dispatchEvent(
                                                new CustomEvent(
                                                    "open-feedback",
                                                    { detail: "BUG" }
                                                )
                                            );
                                        }}
                                        className="flex items-center justify-start gap-3 px-4 py-3 h-auto rounded-lg text-sm nav-menu-text text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors w-full text-left font-normal"
                                    >
                                        <Bug
                                            size={20}
                                            className="text-red-400"
                                        />
                                        <span>Bug Report</span>
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        onClick={() => {
                                            setOpenGroup(null);
                                            window.dispatchEvent(
                                                new CustomEvent(
                                                    "open-feedback",
                                                    { detail: "FEATURE" }
                                                )
                                            );
                                        }}
                                        className="flex items-center justify-start gap-3 px-4 py-3 h-auto rounded-lg text-sm nav-menu-text text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors w-full text-left font-normal"
                                    >
                                        <Lightbulb
                                            size={20}
                                            className="text-amber-400"
                                        />
                                        <span>Feature Request</span>
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                    </motion.div>
                </>
                )}
            </AnimatePresence>

            {/* Tab Bar */}
            <nav
                data-tour={!isAdmin ? "mobile-bottom-nav" : undefined}
                className="fixed bottom-0 inset-x-0 z-50 lg:hidden bg-white dark:bg-[#1E2028] border-t border-dashboard safe-area-bottom"
            >
                <div className="flex items-center justify-around h-16 px-2">
                    {filteredGroups.map((group) => {
                        const Icon = group.icon;
                        const isActive = activeGroupLabel === group.label;
                        const isSheetOpen = openGroup === group.label;
                        const singleDirectHref =
                            group.items.length === 1 && group.label !== "More"
                                ? buildScopedHref(
                                      group.items[0].href,
                                      searchParams
                                  )
                                : null;

                        if (singleDirectHref) {
                            return (
                                <Link
                                    key={group.label}
                                    href={singleDirectHref}
                                    onClick={() => setOpenGroup(null)}
                                    prefetch={false}
                                    className={cn(
                                        "flex flex-col items-center justify-center gap-1 flex-1 h-full transition-colors relative font-normal",
                                        isActive
                                            ? "text-amber-500 dark:text-amber-400"
                                            : "text-gray-600 dark:text-gray-300"
                                    )}
                                    aria-label={group.label}
                                >
                                    <Icon
                                        size={22}
                                        className={cn(
                                            "transition-colors",
                                            isActive
                                                ? "text-amber-500 dark:text-amber-400"
                                                : "text-gray-600 dark:text-gray-300"
                                        )}
                                    />
                                    <span
                                        className={cn(
                                            "text-[10px] font-semibold",
                                            isActive
                                                ? "text-amber-500 dark:text-amber-400"
                                                : "text-gray-600 dark:text-gray-300"
                                        )}
                                    >
                                        {group.label}
                                    </span>
                                </Link>
                            );
                        }

                        return (
                            <Button
                                variant="ghost"
                                key={group.label}
                                onClick={() => handleTabClick(group.label)}
                                className={cn(
                                    "flex flex-col items-center justify-center gap-1 flex-1 h-full rounded-none transition-colors relative font-normal hover:bg-transparent",
                                    isActive || isSheetOpen
                                        ? "text-amber-500 dark:text-amber-400"
                                        : "text-gray-600 dark:text-gray-300"
                                )}
                                aria-label={group.label}
                            >
                                {/* Active indicator dot */}
                                {isSheetOpen && (
                                    <div className="absolute top-1.5 w-1 h-1 rounded-full bg-amber-500" />
                                )}
                                <Icon
                                    size={22}
                                    className={cn(
                                        "transition-colors",
                                        isActive || isSheetOpen
                                            ? "text-amber-500 dark:text-amber-400"
                                            : "text-gray-600 dark:text-gray-300"
                                    )}
                                />
                                <span
                                    className={cn(
                                        "text-[10px] font-semibold",
                                        isActive || isSheetOpen
                                            ? "text-amber-500 dark:text-amber-400"
                                            : "text-gray-600 dark:text-gray-300"
                                    )}
                                >
                                    {group.label}
                                </span>
                            </Button>
                        );
                    })}
                </div>
            </nav>
        </>
    );
}
