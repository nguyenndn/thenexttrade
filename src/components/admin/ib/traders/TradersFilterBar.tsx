"use client";

import { useState, useEffect } from "react";
import {
    Search,
    ChevronDown,
    ChevronUp,
    Filter,
    DollarSign,
    AlertTriangle,
    Clock,
    RotateCcw,
    SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PremiumInput } from "@/components/ui/PremiumInput";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { CANONICAL_PRODUCTS } from "@/lib/admin/ib/ib-monitor.constants";
import type { IbTraderFilters } from "@/lib/admin/ib/ib-monitor.types";

interface FilterOption {
    value: string;
    label: string;
}

function FilterDropdown({
    label,
    value,
    options,
    align = "start",
    onChange,
}: {
    label: string;
    value?: string;
    options: FilterOption[];
    align?: "start" | "end";
    onChange: (value: string) => void;
}) {
    const selected = options.find((option) => option.value === value) || options[0];
    const isActive = Boolean(value && value !== "ALL" && value !== options[0]?.value);

    return (
        <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400 whitespace-nowrap">
                {label}:
            </span>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        className={`text-xs font-bold h-9 gap-1.5 px-3 rounded-lg whitespace-nowrap ${
                            isActive
                                ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                : ""
                        }`}
                    >
                        <span>{selected.label}</span>
                        <ChevronDown size={14} className="opacity-60" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={align} className="w-52">
                    {options.map((option) => (
                        <DropdownMenuItem
                            key={option.value}
                            onClick={() => onChange(option.value)}
                            className={
                                selected.value === option.value
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold"
                                    : ""
                            }
                        >
                            {option.label}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

export const RESET_TRADER_FILTERS: Record<string, string | null> = {
    q: null,
    vip: "ALL",
    product: "ALL",
    toolState: "ALL",
    broker: "ALL",
    accountHealth: "ALL",
    accountType: "ALL",
    syncSource: "ALL",
    capitalBand: "ALL",
    minAccounts: null,
    maxAccounts: null,
    lastTrade: "ALL",
    sort: "NEWEST",
};

interface TradersFilterBarProps {
    currentFilters: IbTraderFilters;
    searchInputValue: string;
    onSearchInputChange: (value: string) => void;
    onSearchSubmit: (e: React.FormEvent) => void;
    onUpdateFilters: (updates: Record<string, string | null>) => void;
}

type PresetKey =
    | "ALL"
    | "HIGHEST_CAPITAL"
    | "VIP_WITHOUT_SYNC"
    | "STALE_VIP"
    | "EXPIRING_SOON";

function resolveActivePreset(filters: IbTraderFilters): PresetKey | null {
    const hasSecondary =
        Boolean(filters.q) ||
        (filters.product && filters.product !== "ALL") ||
        (filters.toolState && filters.toolState !== "ALL") ||
        (filters.broker && filters.broker !== "ALL") ||
        (filters.accountType && filters.accountType !== "ALL") ||
        (filters.syncSource && filters.syncSource !== "ALL") ||
        (filters.capitalBand && filters.capitalBand !== "ALL") ||
        (filters.lastTrade && filters.lastTrade !== "ALL") ||
        filters.minAccounts !== undefined ||
        filters.maxAccounts !== undefined;

    if (hasSecondary) return null;

    const vip = filters.vip || "ALL";
    const health = filters.accountHealth || "ALL";
    const sort = filters.sort || "NEWEST";

    if (vip === "ALL" && health === "ALL" && sort === "NEWEST") return "ALL";
    if (vip === "ALL" && health === "ALL" && sort === "CAPITAL_DESC") return "HIGHEST_CAPITAL";
    if (vip === "ACTIVE" && health === "NEVER_SYNCED" && sort === "NEWEST") {
        return "VIP_WITHOUT_SYNC";
    }
    if (vip === "ACTIVE" && health === "STALE" && sort === "NEWEST") return "STALE_VIP";
    if (vip === "EXPIRING" && health === "ALL" && sort === "NEWEST") return "EXPIRING_SOON";

    return null;
}

function countSecondaryFilters(filters: IbTraderFilters): number {
    let count = 0;
    if (filters.product && filters.product !== "ALL") count++;
    if (filters.accountType && filters.accountType !== "ALL") count++;
    if (filters.capitalBand && filters.capitalBand !== "ALL") count++;
    if (filters.lastTrade && filters.lastTrade !== "ALL") count++;
    if (filters.minAccounts !== undefined) count++;
    if (filters.maxAccounts !== undefined) count++;
    if (filters.toolState && filters.toolState !== "ALL") count++;
    if (filters.broker && filters.broker !== "ALL") count++;
    return count;
}

export function TradersFilterBar({
    currentFilters,
    searchInputValue,
    onSearchInputChange,
    onSearchSubmit,
    onUpdateFilters,
}: TradersFilterBarProps) {
    const secondaryCount = countSecondaryFilters(currentFilters);
    const [showMoreFilters, setShowMoreFilters] = useState(secondaryCount > 0);

    useEffect(() => {
        if (secondaryCount > 0) {
            setShowMoreFilters(true);
        }
    }, [secondaryCount]);

    const activePreset = resolveActivePreset(currentFilters);

    const hasAnyActiveFilter =
        Boolean(currentFilters.q) ||
        (currentFilters.vip && currentFilters.vip !== "ALL") ||
        (currentFilters.accountHealth && currentFilters.accountHealth !== "ALL") ||
        (currentFilters.syncSource && currentFilters.syncSource !== "ALL") ||
        (currentFilters.sort && currentFilters.sort !== "NEWEST") ||
        secondaryCount > 0;

    const applyPreset = (preset: PresetKey) => {
        switch (preset) {
            case "HIGHEST_CAPITAL":
                onUpdateFilters({ ...RESET_TRADER_FILTERS, sort: "CAPITAL_DESC" });
                break;
            case "VIP_WITHOUT_SYNC":
                onUpdateFilters({
                    ...RESET_TRADER_FILTERS,
                    vip: "ACTIVE",
                    accountHealth: "NEVER_SYNCED",
                });
                break;
            case "STALE_VIP":
                onUpdateFilters({
                    ...RESET_TRADER_FILTERS,
                    vip: "ACTIVE",
                    accountHealth: "STALE",
                });
                break;
            case "EXPIRING_SOON":
                onUpdateFilters({ ...RESET_TRADER_FILTERS, vip: "EXPIRING" });
                break;
            default:
                onUpdateFilters({ ...RESET_TRADER_FILTERS, sort: "NEWEST" });
                break;
        }
    };

    const presets: Array<{ key: PresetKey; label: string; icon: React.ReactNode }> = [
        { key: "ALL", label: "All Traders", icon: null },
        { key: "HIGHEST_CAPITAL", label: "Highest Capital", icon: <DollarSign size={13} /> },
        {
            key: "VIP_WITHOUT_SYNC",
            label: "VIP Without Sync",
            icon: <AlertTriangle size={13} className="text-amber-500" />,
        },
        {
            key: "STALE_VIP",
            label: "Sync Overdue",
            icon: <AlertTriangle size={13} className="text-rose-500" />,
        },
        { key: "EXPIRING_SOON", label: "Expiring Soon", icon: <Clock size={13} /> },
    ];

    const productOptions: FilterOption[] = [
        { value: "ALL", label: "All Products" },
        ...CANONICAL_PRODUCTS.map((product) => ({
            value: product.slug,
            label: product.name,
        })),
    ];

    return (
        <div className="space-y-4">
            {/* Quick Presets */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
                <span className="text-xs font-black uppercase text-gray-400 flex items-center gap-1 shrink-0 mr-1 whitespace-nowrap">
                    <Filter size={12} /> Quick Presets:
                </span>
                {presets.map((preset) => {
                    const isSelected = activePreset === preset.key;
                    return (
                        <Button
                            key={preset.key}
                            type="button"
                            variant="outline"
                            onClick={() => applyPreset(preset.key)}
                            className={`px-3 py-1.5 h-auto rounded-lg text-xs font-bold whitespace-nowrap transition-colors shadow-sm flex items-center gap-1.5 ${
                                isSelected
                                    ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 dark:border-amber-500/50"
                                    : "border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] text-gray-700 dark:text-gray-300 hover:border-amber-500/40"
                            }`}
                        >
                            {preset.icon}
                            <span className="whitespace-nowrap">{preset.label}</span>
                        </Button>
                    );
                })}
            </div>

            {/* Primary & Secondary Filters Card */}
            <div className="bg-white dark:bg-[#1E2028] p-4 rounded-xl border border-gray-200 dark:border-white/10 shadow-sm space-y-3">
                {/* Primary Filter Row */}
                <div className="flex flex-wrap items-center gap-3">
                    <form onSubmit={onSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto sm:min-w-[280px] flex-1 max-w-md">
                        <div className="flex-1 min-w-0">
                            <PremiumInput
                                aria-label="Search traders by name, email, or account number"
                                value={searchInputValue}
                                onChange={(e) => onSearchInputChange(e.target.value)}
                                icon={Search}
                                className="h-9 py-1.5"
                            />
                        </div>
                        <Button type="submit" variant="outline" className="h-9 px-3.5 font-bold text-xs rounded-lg">
                            Search
                        </Button>
                    </form>

                    <FilterDropdown
                        label="VIP"
                        value={currentFilters.vip}
                        options={[
                            { value: "ALL", label: "All VIP States" },
                            { value: "ACTIVE", label: "Active VIP" },
                            { value: "GRACE", label: "Temporary VIP" },
                            { value: "EXPIRING", label: "Expiring Soon (<=7d)" },
                            { value: "FREE", label: "Free User" },
                            { value: "REVOKED", label: "Revoked" },
                        ]}
                        onChange={(value) => onUpdateFilters({ vip: value })}
                    />

                    <FilterDropdown
                        label="Health"
                        value={currentFilters.accountHealth}
                        options={[
                            { value: "ALL", label: "All Health" },
                            { value: "CONNECTED", label: "Connected (<24h)" },
                            { value: "NO_TRADES", label: "No Trades" },
                            { value: "NEVER_SYNCED", label: "Never Synced" },
                            { value: "STALE", label: "Sync Overdue (1-7d)" },
                            { value: "DISCONNECTED", label: "Disconnected (>7d)" },
                        ]}
                        onChange={(value) => onUpdateFilters({ accountHealth: value })}
                    />

                    <FilterDropdown
                        label="Sync Source"
                        value={currentFilters.syncSource}
                        options={[
                            { value: "ALL", label: "All Sync Sources" },
                            { value: "CLOUD_SYNC", label: "Cloud Sync" },
                            { value: "EA_SYNC", label: "Trade Manager" },
                            { value: "WAITING_SYNC", label: "Waiting Sync" },
                            { value: "MANUAL", label: "Manual Entry" },
                            { value: "UNKNOWN", label: "Unknown Source" },
                        ]}
                        onChange={(value) => onUpdateFilters({ syncSource: value })}
                    />

                    <FilterDropdown
                        label="Sort By"
                        value={currentFilters.sort}
                        align="end"
                        options={[
                            { value: "NEWEST", label: "Newest Joined" },
                            { value: "CAPITAL_DESC", label: "Highest Capital" },
                            { value: "CAPITAL_ASC", label: "Lowest Capital" },
                            { value: "EQUITY_DESC", label: "Highest Equity" },
                            { value: "ACCOUNTS_DESC", label: "Most Accounts" },
                            { value: "ACCOUNTS_ASC", label: "Fewest Accounts" },
                            { value: "TRADES_DESC", label: "Most Trades (30d)" },
                            { value: "TRADES_ASC", label: "Fewest Trades (30d)" },
                            { value: "LOTS_DESC", label: "Most Lots (30d)" },
                            { value: "LOTS_ASC", label: "Fewest Lots (30d)" },
                            { value: "NET_PROFIT_DESC", label: "Highest Net P&L (30d)" },
                            { value: "NET_PROFIT_ASC", label: "Lowest Net P&L (30d)" },
                            { value: "LAST_ACTIVITY_DESC", label: "Last Activity" },
                        ]}
                        onChange={(value) => onUpdateFilters({ sort: value })}
                    />

                    <div className="flex items-center gap-2 ml-auto">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowMoreFilters((prev) => !prev)}
                            className={`h-9 px-3 text-xs font-bold gap-1.5 rounded-lg whitespace-nowrap ${
                                secondaryCount > 0
                                    ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                    : ""
                            }`}
                        >
                            <SlidersHorizontal size={13} />
                            <span>More Filters</span>
                            {secondaryCount > 0 && (
                                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-sm bg-amber-500 text-white text-[10px] font-black tabular-nums">
                                    {secondaryCount}
                                </span>
                            )}
                            {showMoreFilters ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </Button>

                        {hasAnyActiveFilter && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    onSearchInputChange("");
                                    onUpdateFilters(RESET_TRADER_FILTERS);
                                }}
                                className="h-9 px-3 text-xs font-bold gap-1.5 rounded-lg whitespace-nowrap text-gray-600 dark:text-gray-300"
                            >
                                <RotateCcw size={13} />
                                <span>Reset</span>
                            </Button>
                        )}
                    </div>
                </div>

                {/* Collapsible Secondary Filters Panel */}
                {showMoreFilters && (
                    <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-gray-100 dark:border-white/5">
                        <FilterDropdown
                            label="Product"
                            value={currentFilters.product}
                            options={productOptions}
                            onChange={(value) => onUpdateFilters({ product: value })}
                        />
                        <FilterDropdown
                            label="Account Type"
                            value={currentFilters.accountType}
                            options={[
                                { value: "ALL", label: "All Account Types" },
                                { value: "REAL", label: "Real / Funded" },
                                { value: "DEMO", label: "Demo" },
                                { value: "UNKNOWN", label: "Unknown" },
                            ]}
                            onChange={(value) => onUpdateFilters({ accountType: value })}
                        />
                        <FilterDropdown
                            label="Capital"
                            value={currentFilters.capitalBand}
                            options={[
                                { value: "ALL", label: "All Capital" },
                                { value: "0_1K", label: "Under $1K" },
                                { value: "1K_10K", label: "$1K-$10K" },
                                { value: "10K_50K", label: "$10K-$50K" },
                                { value: "50K_PLUS", label: "$50K+" },
                            ]}
                            onChange={(value) => onUpdateFilters({ capitalBand: value })}
                        />
                        <FilterDropdown
                            label="Last Trade"
                            value={currentFilters.lastTrade}
                            options={[
                                { value: "ALL", label: "Any Last Trade" },
                                { value: "TODAY", label: "Today" },
                                { value: "7D", label: "Last 7 Days" },
                                { value: "30D", label: "Last 30 Days" },
                                { value: "NEVER", label: "Never Traded" },
                            ]}
                            onChange={(value) => onUpdateFilters({ lastTrade: value })}
                        />
                        <FilterDropdown
                            label="Min Accounts"
                            value={currentFilters.minAccounts?.toString() || "ALL"}
                            options={[
                                { value: "ALL", label: "Any Minimum" },
                                { value: "1", label: "1+ Account" },
                                { value: "2", label: "2+ Accounts" },
                                { value: "3", label: "3+ Accounts" },
                                { value: "5", label: "5+ Accounts" },
                            ]}
                            onChange={(value) => onUpdateFilters({ minAccounts: value })}
                        />
                        <FilterDropdown
                            label="Max Accounts"
                            value={currentFilters.maxAccounts?.toString() || "ALL"}
                            options={[
                                { value: "ALL", label: "Any Maximum" },
                                { value: "1", label: "Up to 1" },
                                { value: "2", label: "Up to 2" },
                                { value: "3", label: "Up to 3" },
                                { value: "5", label: "Up to 5" },
                            ]}
                            onChange={(value) => onUpdateFilters({ maxAccounts: value })}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
