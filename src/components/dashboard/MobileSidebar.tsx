"use client";

import { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useFeatureFlags, useSystemConfig } from "@/lib/dashboard-context";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { X, LogOut, ChevronDown, BookOpen, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SPRING_SOFT, backdropVariants } from "@/lib/animations";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggleSwitch } from "@/components/ui/ThemeToggleSwitch";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { VipStatusWidget } from "@/components/dashboard/VipStatusWidget";
import { cn } from "@/lib/utils";
import {
    dashboardMenuItems,
    adminMenuItems,
    type DashboardSidebarSection,
} from "@/config/navigation";
import { signout } from "@/app/auth/actions";

const adminSectionNames: Record<string, string> = {
    Monitoring: "MONITORING",
    Content: "CONTENT",
    Academy: "EDUCATION",
    "IB & VIP": "IB & VIP",
    System: "SYSTEM",
};

interface MobileSidebarProps {
    isOpen: boolean;
    onClose: () => void;
    items?: any[];
}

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

function MobileSidebarItem({
    item,
    activeHref,
    onClose,
}: {
    item: any;
    activeHref: string | null;
    onClose: () => void;
}) {
    const searchParams = useSearchParams();
    const Icon = item.icon;
    const hasSubItems = item.items && item.items.length > 0;
    const resolvedItemHref = buildScopedHref(item.href, searchParams);
    const [isExpanded, setIsExpanded] = useState(() => {
        if (hasSubItems) {
            return item.items.some((sub: any) => sub.href === activeHref);
        }
        return false;
    });

    const isActive = !hasSubItems && item.href === activeHref;
    const isChildActive =
        hasSubItems && item.items.some((sub: any) => sub.href === activeHref);

    return (
        <div>
            {hasSubItems ? (
                <div>
                    <Button
                        variant="ghost"
                        onClick={() => setIsExpanded(!isExpanded)}
                        className={cn(
                            "flex items-center justify-start gap-3 w-full px-3 py-2.5 h-auto rounded-lg text-sm nav-menu-text transition-colors mb-0.5 text-left select-none relative font-normal hover:bg-gray-100 dark:hover:bg-white/5",
                            isChildActive
                                ? "text-amber-600 dark:text-amber-400 font-bold bg-transparent"
                                : "text-gray-600 dark:text-gray-300"
                        )}
                    >
                        {Icon && (
                            <Icon
                                size={18}
                                className={
                                    isChildActive
                                        ? "text-amber-500 dark:text-amber-400"
                                        : "text-gray-600 dark:text-gray-300"
                                }
                            />
                        )}
                        <span className="flex-1">{item.name}</span>
                        <ChevronDown
                            size={16}
                            className={cn(
                                "transition-transform duration-200 text-gray-400 shrink-0",
                                isExpanded
                                    ? "transform rotate-0"
                                    : "transform -rotate-90"
                            )}
                        />
                    </Button>
                    {isExpanded && (
                        <div className="relative pl-3 pr-3 py-1 flex flex-col gap-1">
                            <div className="absolute left-[21px] top-0 bottom-4 w-px bg-gray-200 dark:bg-white/10" />
                            {item.items.map((sub: any) => {
                                const isSubActive = sub.href === activeHref;
                                const resolvedSubHref = buildScopedHref(
                                    sub.href,
                                    searchParams
                                );
                                return (
                                    <Link
                                        key={sub.name}
                                        href={resolvedSubHref}
                                        onClick={onClose}
                                        prefetch={false}
                                        className={cn(
                                            "flex items-center gap-2 py-1.5 pl-1.5 pr-3 rounded-lg text-[13px] font-semibold transition-colors relative",
                                            isSubActive
                                                ? "text-amber-600 dark:text-amber-400 bg-amber-500/10 dark:bg-amber-500/15"
                                                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-white"
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                "w-1.5 h-1.5 rounded-full shrink-0 transition-colors",
                                                isSubActive
                                                    ? "bg-amber-500 dark:bg-amber-400"
                                                    : "bg-gray-300 dark:bg-gray-700"
                                            )}
                                        />
                                        <span>{sub.name}</span>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>
            ) : (
                <Link
                    href={resolvedItemHref}
                    onClick={onClose}
                    prefetch={false}
                    className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm nav-menu-text transition-colors mb-0.5",
                        isActive
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold"
                            : "text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-gray-700 dark:hover:text-white"
                    )}
                >
                    {Icon && (
                        <Icon
                            size={18}
                            className={
                                isActive
                                    ? "text-amber-500 dark:text-amber-400"
                                    : "text-gray-600 dark:text-gray-300"
                            }
                        />
                    )}
                    <span className="flex-1">{item.name}</span>
                </Link>
            )}
        </div>
    );
}

export function MobileSidebar({ isOpen, onClose, items }: MobileSidebarProps) {
    const pathname = usePathname();
    const { disabledFlags, loaded } = useFeatureFlags();
    const { feedbackEnabled } = useSystemConfig();

    const rawItems = items ?? dashboardMenuItems;

    const navItems = useMemo(
        () =>
            rawItems.filter((item: any) => {
                if (!item.featureFlag) return true;
                if (!loaded) return false;
                return !disabledFlags.has(item.featureFlag);
            }),
        [rawItems, disabledFlags, loaded]
    );

    // Body scroll lock while the drawer is open.
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
    }, [isOpen]);

    const isAdmin = navItems[0]?.href === "/admin";

    return (
        <AnimatePresence>
            {isOpen && (
            <motion.div
                variants={backdropVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ type: "tween", duration: 0.2 }}
                className="fixed inset-0 z-50 lg:hidden"
            >
                {/* Backdrop */}
                <motion.div
                    className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                    onClick={onClose}
                />

                {/* Sidebar panel */}
                <motion.div
                    initial={{ x: "-100%" }}
                    animate={{ x: 0 }}
                    exit={{ x: "-100%" }}
                    transition={SPRING_SOFT}
                    className="absolute left-0 top-0 bottom-0 w-[272px] max-w-[calc(100vw-3rem)] bg-white dark:bg-[#1E2028] shadow-2xl flex flex-col"
                >
                {/* ── Header: Logo + Close ── */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-dashboard">
                    <Logo />
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={onClose}
                        className="p-1.5 h-auto w-auto text-gray-600 hover:text-gray-700 dark:text-gray-500 dark:hover:text-white rounded-full hover:bg-gray-100 dark:hover:bg-white/10"
                        aria-label="Close sidebar"
                    >
                        <X size={18} />
                    </Button>
                </div>

                {/* -- Nav Items (scrollable) -- */}
                <div className="flex-1 overflow-y-auto py-3 px-3">
                    {/* Longest prefix match - only one item active */}
                    {(() => {
                        // Map child tab routes to parent menu items
                        const childRouteMap: Record<string, string> = {
                            "/dashboard/sessions": "/dashboard/analytics",
                            "/dashboard/intelligence": "/dashboard/analytics",
                            "/dashboard/reports": "/dashboard/analytics",
                            "/dashboard/reports/weekly": "/dashboard/analytics",
                            "/dashboard/reports/monthly":
                                "/dashboard/analytics",
                            "/admin/comments": "/admin/articles",
                            "/admin/taxonomy": "/admin/articles",
                            "/admin/quotes": "/admin/articles",
                        };
                        const effectivePath =
                            childRouteMap[pathname] || pathname;

                        let bestMatch = "";
                        navItems.forEach((item: any) => {
                            if (
                                item.href &&
                                item.href !== "#" &&
                                (effectivePath === item.href ||
                                    effectivePath.startsWith(`${item.href}/`))
                            ) {
                                if (item.href.length > bestMatch.length)
                                    bestMatch = item.href;
                            }
                            if (item.items) {
                                item.items.forEach((sub: any) => {
                                    if (
                                        sub.href &&
                                        (effectivePath === sub.href ||
                                            effectivePath.startsWith(
                                                `${sub.href}/`
                                            ))
                                    ) {
                                        if (sub.href.length > bestMatch.length)
                                            bestMatch = sub.href;
                                    }
                                });
                            }
                        });
                        let prevUserSection: DashboardSidebarSection | undefined;
                        return navItems.map((item: any, index: number) => {
                            const sectionLabel = isAdmin
                                ? adminSectionNames[item.name]
                                : item.section && item.section !== prevUserSection
                                  ? item.section
                                  : undefined;

                            if (!isAdmin && item.section) {
                                prevUserSection = item.section;
                            }

                            return (
                                <div key={item.name}>
                                    {/* Section Label */}
                                    {sectionLabel && (
                                        <div
                                            className={cn(
                                                "px-3 pb-1.5",
                                                index > 0 &&
                                                    "mt-4 pt-3 border-t border-dashboard dark:border-white/10"
                                            )}
                                        >
                                            <span className="text-[10px] font-black text-gray-600 dark:text-gray-300 tracking-widest uppercase">
                                                {sectionLabel}
                                            </span>
                                        </div>
                                    )}

                                    {/* Nav Item */}
                                    <MobileSidebarItem
                                        item={item}
                                        activeHref={bestMatch || null}
                                        onClose={onClose}
                                    />
                                </div>
                            );
                        });
                    })()}
                </div>

                {/* ── VIP Status (user sidebar only) ── */}
                {!isAdmin && (
                    <div className="px-3 py-2 border-t border-dashboard">
                        <VipStatusWidget />
                    </div>
                )}

                {/* ── Bottom: Report Bug / Feedback, User Guide & Logout ── */}
                <div className="px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-dashboard space-y-1">
                    {!isAdmin && feedbackEnabled && (
                        <Button
                            variant="ghost"
                            type="button"
                            aria-label="Report Bug / Feedback"
                            onClick={() => {
                                onClose();
                                window.dispatchEvent(
                                    new CustomEvent("open-feedback")
                                );
                            }}
                            className="flex items-center gap-3 w-full px-3 py-2.5 h-auto rounded-lg text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-gray-700 dark:hover:text-white transition-colors text-left justify-start nav-menu-text text-sm font-normal"
                        >
                            <MessageSquarePlus
                                size={18}
                                className="shrink-0 text-gray-600 dark:text-gray-300"
                            />
                            <span>Report Bug / Feedback</span>
                        </Button>
                    )}

                    {!isAdmin && (
                        <Link
                            href="/dashboard/guide"
                            onClick={onClose}
                            prefetch={false}
                            className={cn(
                                "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm nav-menu-text transition-colors",
                                pathname === "/dashboard/guide"
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold"
                                    : "text-gray-600 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-gray-700 dark:hover:text-white"
                            )}
                        >
                            <BookOpen
                                size={18}
                                className={cn(
                                    "shrink-0",
                                    pathname === "/dashboard/guide"
                                        ? "text-amber-500 dark:text-amber-400"
                                        : "text-gray-600 dark:text-gray-300"
                                )}
                            />
                            <span>User Guide</span>
                        </Link>
                    )}

                    <Button
                        variant="ghost"
                        onClick={() => {
                            onClose();
                            signout();
                        }}
                        className="flex items-center gap-3 w-full px-3 py-2.5 h-auto rounded-lg text-gray-600 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors text-left justify-start nav-menu-text text-sm"
                    >
                        <LogOut size={18} className="shrink-0" />
                        <span>Logout</span>
                    </Button>
                </div>
                </motion.div>
            </motion.div>
            )}
        </AnimatePresence>
    );
}
