"use client";

import Link from "next/link";
import { format } from "date-fns";
import {
    Bot,
    Download,
    Edit,
    ShieldCheck,
    Trash2,
    Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/switch";
import { EAProduct } from "@/types/ea-license";
import type { ProductFarmStats } from "@/lib/admin/trading-systems/ea-farm-stats.server";
import type { ProductActiveUser } from "./ProductUsersModal";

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

function formatUsd(amount: number): string {
    return amount.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

export function AdminProductCard({
    product,
    onViewUsers,
    onDelete,
    onToggleStatus,
    isToggling = false,
}: AdminProductCardProps) {
    const farmStats = product.farmStats;
    const confirmedBalance = farmStats?.confirmedFarmBalanceUSD ?? 0;
    const poolBalance = farmStats?.userPoolBalanceUSD ?? 0;
    const onlineCount = farmStats?.onlineAccountsCount ?? 0;
    const tradersCount =
        farmStats?.uniqueTradersCount ??
        product.activeUsers?.length ??
        product.activeLicensesCount ??
        0;
    const accountsCount = product.activeUsers?.length ?? 0;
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
                    </div>

                    {/* 2x2 Admin Telemetry Matrix */}
                    <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onViewUsers(product)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onViewUsers(product);
                            }
                        }}
                        className="w-full text-left rounded-lg border border-gray-200 dark:border-white/[0.1] bg-gray-50/80 dark:bg-white/[0.03] hover:border-emerald-500/40 transition-colors grid grid-cols-2 divide-x divide-y divide-gray-200 dark:divide-white/[0.08] mb-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                        title="Click to inspect users & EA Farm telemetry"
                    >
                        <div className="px-3 py-2 min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider leading-none text-gray-500 dark:text-gray-400 block">
                                Downloads
                            </span>
                            <span className="text-[13px] font-bold tabular-nums leading-tight text-gray-900 dark:text-white flex items-center gap-1.5 mt-1 truncate">
                                <Download
                                    size={13}
                                    className="text-amber-500 shrink-0"
                                    aria-hidden="true"
                                />
                                <span className="truncate">{totalDownloads}</span>
                            </span>
                        </div>

                        <div className="px-3 py-2 !border-t-0 min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider leading-none text-gray-500 dark:text-gray-400 block">
                                Licensees
                            </span>
                            <span className="text-[13px] font-bold tabular-nums leading-tight text-gray-900 dark:text-white flex items-center gap-1.5 mt-1 truncate">
                                <ShieldCheck
                                    size={13}
                                    className="text-emerald-500 shrink-0"
                                    aria-hidden="true"
                                />
                                <span className="truncate">
                                    {tradersCount}{" "}
                                    {tradersCount === 1 ? "trader" : "traders"}{" "}
                                    · {accountsCount} acc
                                </span>
                            </span>
                        </div>

                        <div className="px-3 py-2 !border-l-0 min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider leading-none text-gray-500 dark:text-gray-400 block">
                                Farm Capital
                            </span>
                            <span className="text-[13px] font-bold tabular-nums leading-tight text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mt-1 truncate">
                                <span className="truncate">
                                    ${formatUsd(confirmedBalance)}
                                </span>
                                {onlineCount > 0 && (
                                    <span className="inline-flex items-center gap-1 text-[11px] shrink-0">
                                        <span className="relative flex h-1.5 w-1.5">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                                        </span>
                                        {onlineCount}
                                    </span>
                                )}
                            </span>
                        </div>

                        <div className="px-3 py-2 min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wider leading-none text-gray-500 dark:text-gray-400 block">
                                User Pool
                            </span>
                            <span className="text-[13px] font-bold tabular-nums leading-tight text-gray-900 dark:text-white block mt-1 truncate">
                                ${formatUsd(poolBalance)}
                            </span>
                        </div>
                    </div>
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
