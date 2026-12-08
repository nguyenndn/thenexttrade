"use client";

import type { KeyboardEvent } from "react";
import { Activity, Layers, Users, Wallet } from "lucide-react";
import type { ProductFarmStats } from "@/lib/admin/trading-systems/ea-farm-stats.server";

export interface ProductFarmKpiMatrixProps {
    farmStats: ProductFarmStats;
    allocationsCount: number;
    variant?: "full" | "compact";
    onClick?: () => void;
    title?: string;
    className?: string;
}

export function formatUsdMoney(amount: number): string {
    const safe = Number.isFinite(amount) ? amount : 0;
    const formatted = Math.abs(safe).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return `${safe < 0 ? "-" : ""}$${formatted}`;
}

const COMPACT_BORDERS = [
    "border-r border-b border-gray-200 dark:border-white/[0.08]",
    "border-b border-gray-200 dark:border-white/[0.08]",
    "border-r border-gray-200 dark:border-white/[0.08]",
    "",
] as const;

export function ProductFarmKpiMatrix({
    farmStats,
    allocationsCount,
    variant = "full",
    onClick,
    title,
    className = "",
}: ProductFarmKpiMatrixProps) {
    const isCompact = variant === "compact";
    const isOnline = farmStats.onlineAccountsCount > 0;
    const demoSuffix = farmStats.demoAccountsCount > 0 ? ` (${farmStats.demoAccountsCount} demo)` : "";
    const onlineMain = `${farmStats.onlineAccountsCount} / ${farmStats.totalAccountsCount}`;
    const onlineLive = `(${farmStats.liveAccountsCount} live)`;

    const cells = [
        {
            key: "farm",
            label: isCompact ? "Farm Capital" : "Confirmed EA Farm Capital",
            accent: "text-emerald-600 dark:text-emerald-400",
            Icon: Wallet,
            value: formatUsdMoney(farmStats.confirmedFarmBalanceUSD),
            sub: isCompact
                ? `Eq ${formatUsdMoney(farmStats.confirmedFarmEquityUSD)} · ${farmStats.confirmedAccountsCount} linked`
                : `Eq: ${formatUsdMoney(farmStats.confirmedFarmEquityUSD)} · ${farmStats.confirmedAccountsCount} linked accts`,
        },
        {
            key: "pool",
            label: isCompact ? "User Pool" : "User Pool Capital",
            accent: "text-amber-600 dark:text-gold",
            Icon: Layers,
            value: formatUsdMoney(farmStats.userPoolBalanceUSD),
            sub: isCompact
                ? `Eq ${formatUsdMoney(farmStats.userPoolEquityUSD)} · ${farmStats.totalAccountsCount} total${demoSuffix}`
                : `Eq: ${formatUsdMoney(farmStats.userPoolEquityUSD)} · ${farmStats.totalAccountsCount} total accts${demoSuffix}`,
        },
        {
            key: "online",
            label: isCompact ? "Online (24h)" : "Online Telemetry (24h)",
            accent: "text-amber-600 dark:text-gold",
            Icon: Activity,
            value: `${onlineMain} ${onlineLive}`,
            sub: isCompact
                ? `Fresh: ${formatUsdMoney(farmStats.confirmedFreshBalanceUSD)}`
                : `Fresh capital: ${formatUsdMoney(farmStats.confirmedFreshBalanceUSD)}`,
        },
        {
            key: "traders",
            label: "Licensed Traders",
            accent: "text-amber-600 dark:text-gold",
            Icon: Users,
            value: String(farmStats.uniqueTradersCount),
            sub: isCompact
                ? `${allocationsCount} ${allocationsCount === 1 ? "allocation" : "allocations"}`
                : `${allocationsCount} ${allocationsCount === 1 ? "account allocation" : "account allocations"}`,
        },
    ] as const;

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onClick();
        }
    };

    const containerClass = isCompact
        ? `grid grid-cols-2 rounded-lg border border-gray-200 dark:border-white/[0.1] bg-gray-50/80 dark:bg-white/[0.03] hover:border-emerald-500/40 transition-colors overflow-hidden ${onClick ? "cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500" : ""} ${className}`.trim()
        : `grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-gray-200 dark:divide-white/10 border-b border-gray-200 dark:border-white/10 bg-gray-50/40 dark:bg-white/[0.02] ${className}`.trim();
    const labelClass = isCompact
        ? "flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider leading-none"
        : "flex items-center justify-between gap-1.5 text-[11px] font-bold uppercase tracking-wider";
    const valueClass = isCompact
        ? "text-[13px] font-bold tabular-nums leading-tight text-gray-900 dark:text-white truncate"
        : "text-lg font-extrabold text-gray-900 dark:text-white tabular-nums";
    const subClass = isCompact
        ? "text-[10px] tabular-nums leading-tight text-gray-500 dark:text-gray-400 mt-0.5 truncate"
        : "text-[11px] tabular-nums text-gray-500 dark:text-gray-400 mt-0.5";
    const dotSize = isCompact ? "h-2 w-2" : "h-2.5 w-2.5";

    return (
        <div
            role={onClick ? "button" : undefined}
            tabIndex={onClick ? 0 : undefined}
            onClick={onClick}
            onKeyDown={onClick ? handleKeyDown : undefined}
            title={title}
            className={containerClass}
        >
            {cells.map(({ key, label, accent, Icon, value, sub }, idx) => (
                <div key={key} className={isCompact ? `px-2.5 py-2 min-w-0 ${COMPACT_BORDERS[idx]}` : "p-4 min-w-0"}>
                    <div className={`${labelClass} ${accent}`}>
                        <span className="truncate">{label}</span>
                        <Icon size={isCompact ? 12 : 14} className="shrink-0" aria-hidden="true" />
                    </div>
                    {key === "online" ? (
                        <div className={`flex items-center ${isCompact ? "gap-1.5" : "gap-2"} mt-1 min-w-0`} title={isCompact ? value : undefined}>
                            <span className={`relative flex shrink-0 ${dotSize}`}>
                                {isOnline && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
                                <span className={`relative inline-flex rounded-full ${dotSize} ${isOnline ? "bg-emerald-500" : "bg-gray-400"}`} />
                            </span>
                            <p className={valueClass}>
                                {onlineMain}
                                <span className={isCompact ? "text-[11px] font-semibold text-gray-500 dark:text-gray-400 ml-1" : "text-xs font-bold text-gray-400 dark:text-gray-500 ml-1"}>
                                    {onlineLive}
                                </span>
                            </p>
                        </div>
                    ) : (
                        <p className={`${valueClass} mt-1`} title={isCompact ? value : undefined}>{value}</p>
                    )}
                    <p className={subClass} title={isCompact ? sub : undefined}>{sub}</p>
                </div>
            ))}
        </div>
    );
}
