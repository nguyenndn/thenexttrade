"use client";

import Link from "next/link";
import { format } from "date-fns";
import {
    Bot,
    Download,
    Edit,
    Trash2,
    Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/switch";
import { EAProduct } from "@/types/ea-license";
import type { ProductFarmStats } from "@/lib/admin/trading-systems/ea-farm-stats.server";
import type { ProductActiveUser } from "./ProductUsersModal";
import { ProductFarmKpiMatrix } from "./ProductFarmKpiMatrix";

export interface AdminProductItem extends EAProduct {
    _count?: {
        downloads?: number;
        accessRecords?: number;
    };
    activeUsers?: ProductActiveUser[];
    activeLicensesCount?: number;
    farmStats?: ProductFarmStats;
}

interface AdminProductCardProps {
    product: AdminProductItem;
    onViewUsers: (product: AdminProductItem) => void;
    onDelete: (productId: string) => void;
    onToggleStatus: (product: AdminProductItem, nextActive: boolean) => void;
    isToggling?: boolean;
}

function getTypeBadgeLabel(type: EAProduct["type"]): string {
    switch (type) {
        case "INDICATOR":
            return "INDICATOR";
        case "MANUAL_ASSIST":
            return "MANUAL ASSIST";
        case "SEMI_AUTO":
            return "SEMI AUTO";
        default:
            return "EXPERT ADVISOR";
    }
}

export function AdminProductCard({
    product,
    onViewUsers,
    onDelete,
    onToggleStatus,
    isToggling = false,
}: AdminProductCardProps) {
    const accountsCount = product.activeUsers?.length ?? 0;
    const fallbackTradersCount = product.activeUsers?.length
        ? new Set(product.activeUsers.map((u) => u.userId)).size
        : (product.activeLicensesCount ?? 0);
    const resolvedFarmStats: ProductFarmStats = product.farmStats ?? {
        confirmedFarmBalanceUSD: 0,
        confirmedFarmEquityUSD: 0,
        confirmedFreshBalanceUSD: 0,
        userPoolBalanceUSD: 0,
        userPoolEquityUSD: 0,
        confirmedAccountsCount: 0,
        onlineAccountsCount: 0,
        totalAccountsCount: accountsCount,
        liveAccountsCount: 0,
        demoAccountsCount: 0,
        uniqueTradersCount: fallbackTradersCount,
    };
    const totalDownloads =
        product.totalDownloads || product._count?.downloads || 0;
    const detailHref = `/admin/trading-systems/${product.slug || product.id}`;

    return (
        <div
            className={`group relative bg-white dark:bg-[#14161E] rounded-xl overflow-hidden border hover:border-amber-500/40 hover:shadow-xl transition-all duration-300 shadow-sm flex flex-col justify-between ${
                product.isActive
                    ? "border-gray-200 dark:border-white/[0.08]"
                    : "opacity-85 border-gray-200/80 dark:border-white/[0.05]"
            }`}
        >
            {/* Top Media Preview */}
            <Link
                href={detailHref}
                className="relative w-full aspect-video bg-[#0E1118] overflow-hidden block border-b border-gray-200 dark:border-white/[0.08]"
            >
                {/* Top-left Type Badge */}
                <div className="absolute top-3.5 left-3.5 px-3 py-1.5 rounded-lg text-[10px] font-extrabold tracking-wider uppercase bg-black/80 backdrop-blur-md text-white/95 border border-white/10 shadow-md z-10 pointer-events-none">
                    {getTypeBadgeLabel(product.type)}
                </div>

                {/* Top-right Active Status Pill */}
                <div className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-black/80 backdrop-blur-md border border-white/10 shadow-md z-10 flex items-center gap-1.5 pointer-events-none">
                    <span
                        className={`w-1.5 h-1.5 rounded-full ${
                            product.isActive
                                ? "bg-emerald-400 shadow-[0_0_6px_#34d399]"
                                : "bg-gray-400"
                        }`}
                    />
                    <span
                        className={
                            product.isActive ? "text-emerald-400" : "text-gray-300"
                        }
                    >
                        {product.isActive ? "Active" : "Off"}
                    </span>
                </div>

                {product.thumbnail ? (
                    <img
                        src={product.thumbnail}
                        alt={product.name}
                        className={`w-full h-full object-contain bg-[#0E1118] group-hover:scale-[1.02] transition-all duration-500 ${
                            product.isActive ? "" : "opacity-60 grayscale-[35%]"
                        }`}
                    />
                ) : (
                    <div
                        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0c0f17] via-[#10131c] to-[#151922] p-6 gap-2 transition-opacity ${
                            product.isActive ? "" : "opacity-60 grayscale-[35%]"
                        }`}
                    >
                        <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                            <Bot
                                size={24}
                                className="text-amber-400"
                                aria-hidden="true"
                            />
                        </div>
                        <span className="text-xs uppercase tracking-wider text-gray-400">
                            MT5 System
                        </span>
                    </div>
                )}
            </Link>

            {/* Card Body */}
            <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between bg-white dark:bg-[#151925]">
                <div>
                    <div className="flex items-center justify-between gap-3">
                        <Link
                            href={detailHref}
                            className="block min-w-0 flex-1"
                        >
                            <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white hover:text-amber-500 dark:hover:text-amber-400 transition-colors line-clamp-1">
                                {product.name}
                            </h3>
                        </Link>
                        <div className="shrink-0 flex items-center gap-2">
                            <span
                                className={`text-[11px] font-semibold ${
                                    product.isActive
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : "text-gray-500 dark:text-gray-400"
                                }`}
                            >
                                {product.isActive ? "On" : "Off"}
                            </span>
                            <Switch
                                checked={product.isActive}
                                disabled={isToggling}
                                onCheckedChange={(checked) =>
                                    onToggleStatus(product, checked)
                                }
                                aria-label={`Toggle ${product.name} visibility`}
                                className="data-[state=checked]:bg-emerald-500"
                            />
                        </div>
                    </div>

                    {/* Metadata Row */}
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums tracking-wide mt-0.5 mb-3 flex items-center gap-1.5 flex-wrap">
                        <span>v{product.version}</span>
                        <span>•</span>
                        <span>{product.platform}</span>
                        <span>•</span>
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                            /{product.slug}
                        </span>
                        <span>•</span>
                        <span>
                            {format(new Date(product.createdAt), "dd MMM yyyy")}
                        </span>
                        <span>•</span>
                        <span
                            className="inline-flex items-center gap-1"
                            title="Total downloads"
                        >
                            <Download
                                size={11}
                                className="text-amber-500 shrink-0"
                                aria-hidden="true"
                            />
                            {totalDownloads}
                        </span>
                    </div>

                    {/* 2x2 Admin Telemetry Matrix */}
                    <ProductFarmKpiMatrix
                        variant="compact"
                        farmStats={resolvedFarmStats}
                        allocationsCount={accountsCount}
                        onClick={() => onViewUsers(product)}
                        title="Click to inspect users & EA Farm telemetry"
                        className="mb-3"
                    />
                </div>

                {/* Footer Actions */}
                <div className="pt-2.5 border-t border-gray-200 dark:border-white/[0.08] flex items-center justify-between gap-2">
                    <Link href={detailHref}>
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
                        >
                            <Edit size={13} aria-hidden="true" />
                            Edit
                        </Button>
                    </Link>

                    <div className="flex items-center gap-1">
                        <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2.5 text-xs text-gray-600 dark:text-gray-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg gap-1"
                            onClick={() => onViewUsers(product)}
                            aria-label={`View active users for ${product.name}`}
                        >
                            <Users size={14} aria-hidden="true" />
                            <span>Users</span>
                        </Button>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-gray-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                            onClick={() => onDelete(product.id)}
                            aria-label={`Delete ${product.name}`}
                            title="Delete Product"
                        >
                            <Trash2 size={15} aria-hidden="true" />
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
