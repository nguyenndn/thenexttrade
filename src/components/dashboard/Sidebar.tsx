"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/utils";
import {
    dashboardMenuItems,
    USER_SIDEBAR_SECTION_SLUGS,
    type DashboardSidebarSection,
} from "@/config/navigation";
import { ChevronDown, LogOut, BookOpen, MessageSquarePlus } from "lucide-react";
import { useState, useEffect, useMemo, useRef } from "react";
import { signout } from "@/app/auth/actions";
import { useFeatureFlags, useSystemConfig } from "@/lib/dashboard-context";
import { Button } from "@/components/ui/Button";
import { VipStatusWidget } from "@/components/dashboard/VipStatusWidget";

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

export interface SidebarItem {
    name: string;
    href: string;
    icon?: any;
    items?: SidebarItem[];
    section?: DashboardSidebarSection;
}

interface SidebarProps {
    items?: any[];
    className?: string;
    collapsed?: boolean;
    setCollapsed?: (value: boolean) => void;
}

interface SidebarItemComponentProps {
    item: SidebarItem;
    pathname: string | null;
    collapsed: boolean;
    setCollapsed: (value: boolean) => void;
    isExpanded: boolean;
    onToggle: () => void;
    activeHref: string | null;
}

// Extracted component to follow Rules of Hooks
function SidebarItemComponent({
    item,
    pathname,
    collapsed,
    setCollapsed,
    isExpanded,
    onToggle,
    activeHref,
}: SidebarItemComponentProps) {
    const searchParams = useSearchParams();
    const Icon = item.icon;
    const hasSubItems = item.items && item.items.length > 0;
    const resolvedItemHref = buildScopedHref(item.href, searchParams);

    // Active Logic
    // Exact match determined by the parent's longest prefix match
    const isSelfActive = item.href !== "#" && item.href === activeHref;

    // Check if any child is precisely the active one
    const isChildActive =
        item.items && item.items.some((sub) => sub.href === activeHref);

    const isBranchActive = isSelfActive || isChildActive;

    // Handle Main Click
    const handleMainClick = (e: React.MouseEvent) => {
        if (collapsed) {
            setCollapsed(false);
            if (hasSubItems && !isExpanded) {
                onToggle();
            }
        } else if (hasSubItems) {
            onToggle();
        }
    };

    const isActiveStyle = isBranchActive;

    return (
        <div className="mb-1">
            <div className="relative">
                {/* Active indicator bar - flush against sidebar left edge */}
                {isActiveStyle && (
                    <div className="absolute left-0 top-1 bottom-1 w-[3px] rounded-r-full bg-amber-500" />
                )}
                <div
                    className={cn(
                        "flex items-center gap-3 px-3 py-2.5 mx-3 rounded-lg cursor-pointer transition-all duration-300 group relative select-none overflow-hidden",
                        collapsed ? "justify-center px-0 mx-2" : "",
                        isActiveStyle
                            ? "text-amber-600 dark:text-amber-400 font-bold shadow-sm"
                            : "text-gray-500 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 hover:text-gray-700 dark:hover:text-white"
                    )}
                    style={
                        isActiveStyle
                            ? {
                                  background:
                                      "linear-gradient(to right, rgba(245, 158, 11, 0.15), rgba(245, 158, 11, 0.02))",
                              }
                            : undefined
                    }
                    onClick={handleMainClick}
                >
                    {item.href !== "#" && (
                        <Link
                            href={resolvedItemHref}
                            aria-label={item.name}
                            prefetch={false}
                            className="absolute inset-0 z-0"
                        />
                    )}

                    <Icon
                        size={20}
                        className={cn(
                            "transition-colors relative z-10 pointer-events-none min-w-[20px]",
                            isActiveStyle
                                ? "text-amber-500 dark:text-amber-400"
                                : "text-gray-600 dark:text-gray-300 group-hover:text-gray-600 dark:group-hover:text-gray-300"
                        )}
                    />

                    {!collapsed && (
                        <span className="flex-1 text-sm nav-menu-text relative z-10 pointer-events-none whitespace-nowrap overflow-hidden text-ellipsis flex items-center justify-between">
                            {item.name}
                        </span>
                    )}

                    {hasSubItems && !collapsed && (
                        <ChevronDown
                            size={16}
                            className={cn(
                                "transition-transform duration-200 text-gray-400 relative z-10 pointer-events-none",
                                isExpanded
                                    ? "transform rotate-0"
                                    : "transform -rotate-90"
                            )}
                        />
                    )}

                    {collapsed && (
                        <div className="absolute left-full ml-4 px-3 py-2 bg-gray-900 text-white text-xs font-medium rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 pointer-events-none shadow-xl border border-white/10 flex items-center gap-2">
                            {item.name}
                        </div>
                    )}
                </div>
            </div>

            {hasSubItems && item.items && isExpanded && !collapsed && (
                <div className="relative pl-6 pr-3 py-1 flex flex-col gap-1">
                    {/* Vertical connector line */}
                    <div className="absolute left-[35px] top-0 bottom-4 w-px bg-gray-200 dark:bg-white/10" />

                    {item.items.map((subItem: any) => {
                        const isSubActive = subItem.href === activeHref;
                        const resolvedSubHref = buildScopedHref(
                            subItem.href,
                            searchParams
                        );
                        return (
                            <Link
                                key={subItem.name}
                                href={resolvedSubHref}
                                prefetch={false}
                                className={cn(
                                    "flex items-center gap-2 py-1.5 pl-2 pr-3 rounded-lg text-[13px] font-semibold transition-colors relative",
                                    isSubActive
                                        ? "text-amber-600 dark:text-amber-400 bg-amber-500/10 dark:bg-amber-500/15"
                                        : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-white"
                                )}
                            >
                                {/* Bullet point dot */}
                                <span
                                    className={cn(
                                        "w-1.5 h-1.5 rounded-full shrink-0 transition-colors",
                                        isSubActive
                                            ? "bg-amber-500 dark:bg-amber-400"
                                            : "bg-gray-300 dark:bg-gray-700"
                                    )}
                                />
                                <span className="truncate">{subItem.name}</span>
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

const ADMIN_SECTION_NAMES: Record<string, string> = {
    Monitoring: "MONITORING",
    Content: "CONTENT",
    Academy: "EDUCATION",
    "IB & VIP": "IB & VIP",
    System: "SYSTEM",
};

export function Sidebar({
    items = dashboardMenuItems,
    className,
    collapsed,
    setCollapsed,
}: SidebarProps) {
    const pathname = usePathname();
    const isCollapsed = collapsed ?? false;
    // const [collapsed, setCollapsed] = useState(false); // Removed local state
    const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
    const { disabledFlags, loaded } = useFeatureFlags();
    const { feedbackEnabled } = useSystemConfig();

    // Filter out items with disabled feature flags (and wait until loaded if unseeded)
    const visibleItems = useMemo(
        () =>
            items.filter((item: any) => {
                if (!item.featureFlag) return true;
                if (!loaded) return false;
                return !disabledFlags.has(item.featureFlag);
            }),
        [items, disabledFlags, loaded]
    );

    // Map child tab routes to their parent menu item routes
    // (These routes are accessed via TabBar but not shown in sidebar)
    const childRouteMap: Record<string, string> = {
        "/dashboard/sessions": "/dashboard/analytics",
        "/dashboard/intelligence": "/dashboard/analytics",
        "/dashboard/reports": "/dashboard/analytics",
        "/dashboard/reports/weekly": "/dashboard/analytics",
        "/dashboard/reports/monthly": "/dashboard/analytics",
        "/admin/comments": "/admin/articles",
        "/admin/taxonomy": "/admin/articles",
        "/admin/quotes": "/admin/articles",
    };

    // Calculate the most specific active route using longest prefix match
    const activeHref = useMemo(() => {
        if (!pathname) return null;

        // Resolve child routes to their parent menu item
        const effectivePath = childRouteMap[pathname] || pathname;

        let bestMatch = "";

        const checkMatch = (href: string) => {
            if (
                href &&
                href !== "#" &&
                (effectivePath === href || effectivePath.startsWith(`${href}/`))
            ) {
                if (href.length > bestMatch.length) {
                    bestMatch = href;
                }
            }
        };

        visibleItems.forEach((item: any) => {
            checkMatch(item.href);
            if (item.items) {
                item.items.forEach((sub: any) => checkMatch(sub.href));
            }
        });

        return bestMatch || null;
    }, [pathname, visibleItems]);

    const lastExpandedPathRef = useRef<string | null>(null);

    useEffect(() => {
        if (!pathname || lastExpandedPathRef.current === pathname) return;
        const activeGroup = visibleItems.find((item: any) => {
            if (item.href !== "#" && pathname === item.href) return true;
            if (item.items) {
                return item.items.some(
                    (sub: any) =>
                        pathname === sub.href ||
                        pathname.startsWith(`${sub.href}/`)
                );
            }
            return false;
        });

        if (activeGroup) {
            setExpandedGroup(activeGroup.name);
            lastExpandedPathRef.current = pathname;
        }
    }, [pathname, visibleItems]);

    // Detect if we're in Admin sidebar by checking first item href
    const isAdmin = visibleItems[0]?.href === "/admin";

    const groupedItems = useMemo(() => {
        const groups: Array<{
            key: string;
            tourSlug: string | null;
            items: Array<{
                item: SidebarItem;
                globalIndex: number;
                sectionLabel?: string;
            }>;
        }> = [];
        let prevUserSection: DashboardSidebarSection | undefined;

        visibleItems.forEach((item: SidebarItem, index: number) => {
            const sectionLabel = isAdmin
                ? ADMIN_SECTION_NAMES[item.name]
                : item.section && item.section !== prevUserSection
                  ? item.section
                  : undefined;

            if (!isAdmin && item.section) {
                prevUserSection = item.section;
            }

            if (sectionLabel || groups.length === 0) {
                const slug =
                    !isAdmin && item.section
                        ? USER_SIDEBAR_SECTION_SLUGS[item.section]
                        : null;
                groups.push({
                    key: sectionLabel || item.name,
                    tourSlug: slug,
                    items: [{ item, globalIndex: index, sectionLabel }],
                });
            } else {
                groups[groups.length - 1].items.push({
                    item,
                    globalIndex: index,
                    sectionLabel: undefined,
                });
            }
        });

        return groups;
    }, [visibleItems, isAdmin]);

    return (
        <aside
            id="onborda-sidebar"
            className={cn(
                "hidden lg:flex flex-col bg-white dark:bg-[#1E2028] border border-dashboard h-[calc(100%-1.5rem)] ml-4 mb-6 rounded-lg shadow-sm transition-all duration-300 ease-in-out z-30 shrink-0",
                isCollapsed ? "w-20" : "w-[230px]",
                className
            )}
        >
            {/* Navigation Items */}
            <div
                data-tour={!isAdmin ? "sidebar-menu" : undefined}
                className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col gap-1 py-4 custom-scrollbar"
            >
                {groupedItems.map((group) => (
                    <div
                        key={group.key}
                        data-tour={
                            group.tourSlug
                                ? `sidebar-group-${group.tourSlug}`
                                : undefined
                        }
                        className="flex flex-col gap-1"
                    >
                        {group.items.map(
                            ({ item, globalIndex, sectionLabel }) => (
                                <div key={item.name}>
                                    {/* Section Label */}
                                    {sectionLabel && !isCollapsed && (
                                        <div className="px-5 py-2 mt-2">
                                            <span className="text-[10px] font-black text-gray-600 dark:text-gray-300 tracking-widest uppercase">
                                                {sectionLabel}
                                            </span>
                                        </div>
                                    )}

                                    {/* Divider for Collapsed State */}
                                    {sectionLabel &&
                                        globalIndex > 0 &&
                                        isCollapsed && (
                                            <div className="mx-4 my-2 h-px bg-gray-200 dark:bg-white/10" />
                                        )}

                                    <SidebarItemComponent
                                        item={item}
                                        pathname={pathname}
                                        collapsed={isCollapsed}
                                        setCollapsed={
                                            setCollapsed || (() => {})
                                        }
                                        isExpanded={expandedGroup === item.name}
                                        onToggle={() => {
                                            setExpandedGroup((prev) =>
                                                prev === item.name
                                                    ? null
                                                    : item.name
                                            );
                                        }}
                                        activeHref={activeHref}
                                    />
                                </div>
                            )
                        )}
                    </div>
                ))}
            </div>

            {/* VIP Pro Status Widget - only show in user dashboard, not admin */}
            {!isCollapsed && !isAdmin && (
                <div className="pt-3 px-4 pb-1 border-t border-dashboard dark:border-white/[0.08]">
                    <VipStatusWidget />
                </div>
            )}

            {/* Bottom Actions */}
            <div
                className={cn(
                    "py-3 border-t border-dashboard mt-auto space-y-1",
                    isCollapsed ? "mx-2" : "mx-3"
                )}
            >
                {!isAdmin && feedbackEnabled && (
                    <Button
                        variant="ghost"
                        type="button"
                        aria-label="Report Bug / Feedback"
                        onClick={() =>
                            window.dispatchEvent(
                                new CustomEvent("open-feedback")
                            )
                        }
                        className={cn(
                            "flex items-center gap-3 w-full px-3 py-2.5 h-auto rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 hover:text-gray-700 dark:hover:text-white transition-colors text-left group relative select-none justify-start font-normal",
                            isCollapsed && "justify-center px-0"
                        )}
                    >
                        <MessageSquarePlus
                            size={20}
                            className="shrink-0 transition-colors text-gray-600 dark:text-gray-300 group-hover:text-gray-700 dark:group-hover:text-white"
                        />
                        {!isCollapsed && (
                            <span className="nav-menu-text text-sm whitespace-nowrap">
                                Report Bug / Feedback
                            </span>
                        )}
                        {isCollapsed && (
                            <div className="absolute left-full ml-4 px-3 py-2 bg-gray-900 text-white text-xs font-medium rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 pointer-events-none shadow-xl border border-white/10 flex items-center gap-2">
                                Report Bug / Feedback
                            </div>
                        )}
                    </Button>
                )}

                {!isAdmin && (
                    <Link
                        href="/dashboard/guide"
                        aria-label="User Guide"
                        prefetch={false}
                        className={cn(
                            "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg transition-colors text-left group relative select-none",
                            isCollapsed && "justify-center px-0",
                            pathname === "/dashboard/guide"
                                ? "text-amber-600 dark:text-amber-400 font-bold bg-amber-500/10 dark:bg-amber-500/15"
                                : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 hover:text-gray-700 dark:hover:text-white"
                        )}
                    >
                        <BookOpen
                            size={20}
                            className={cn(
                                "shrink-0 transition-colors",
                                pathname === "/dashboard/guide"
                                    ? "text-amber-500 dark:text-amber-400"
                                    : "text-gray-600 dark:text-gray-300 group-hover:text-gray-700 dark:group-hover:text-white"
                            )}
                        />
                        {!isCollapsed && (
                            <span className="nav-menu-text text-sm">
                                User Guide
                            </span>
                        )}
                        {isCollapsed && (
                            <div className="absolute left-full ml-4 px-3 py-2 bg-gray-900 text-white text-xs font-medium rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 pointer-events-none shadow-xl border border-white/10 flex items-center gap-2">
                                User Guide
                            </div>
                        )}
                    </Link>
                )}

                <Button
                    variant="ghost"
                    aria-label="Logout"
                    onClick={() => signout()}
                    className={cn(
                        "flex items-center gap-3 w-full px-3 py-2.5 h-auto rounded-lg text-gray-600 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors text-left group justify-start font-normal",
                        isCollapsed && "justify-center px-0"
                    )}
                >
                    <LogOut
                        size={20}
                        className="group-hover:translate-x-1 transition-transform"
                    />
                    {!isCollapsed && (
                        <span className="nav-menu-text text-sm">Logout</span>
                    )}
                </Button>
            </div>
        </aside>
    );
}
