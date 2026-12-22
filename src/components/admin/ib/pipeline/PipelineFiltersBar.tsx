"use client";

import { useState } from "react";
import { ChevronDown, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PremiumInput } from "@/components/ui/PremiumInput";
import { CANONICAL_PRODUCTS } from "@/lib/admin/ib/ib-monitor.constants";
import { cn } from "@/lib/utils";

interface FilterOption {
    value: string;
    label: string;
}

interface FilterMenuProps {
    label: string;
    value?: string;
    options: FilterOption[];
    onChange: (value: string) => void;
    menuWidthClass?: string;
}

function FilterMenu({
    label,
    value,
    options,
    onChange,
    menuWidthClass = "w-48",
}: FilterMenuProps) {
    const selected =
        options.find((option) => option.value === value) || options[0];

    return (
        <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400">
                {label}:
            </span>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        className="h-[38px] gap-1.5 rounded-lg px-3 text-xs font-bold"
                    >
                        {selected.label}
                        <ChevronDown size={14} className="opacity-60" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className={menuWidthClass}>
                    {options.map((option) => (
                        <DropdownMenuItem
                            key={option.value}
                            onClick={() => onChange(option.value)}
                            className={cn(
                                option.value === selected.value &&
                                    "font-bold text-amber-600 dark:text-amber-400"
                            )}
                        >
                            {option.label}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

const STATUS_OPTIONS: FilterOption[] = [
    { value: "ALL", label: "All" },
    { value: "PENDING", label: "Pending" },
    { value: "APPROVED", label: "Approved" },
    { value: "REJECTED", label: "Rejected" },
    { value: "CANCELLED", label: "Cancelled" },
];

const BROKER_OPTIONS: FilterOption[] = [
    { value: "ALL", label: "All Brokers" },
    { value: "Exness", label: "Exness" },
    { value: "Vantage", label: "Vantage" },
    { value: "VTMarkets", label: "VTMarkets" },
    { value: "Ultimamarkets", label: "Ultimamarkets" },
];

const TYPE_OPTIONS: FilterOption[] = [
    { value: "ALL", label: "All Types" },
    { value: "NEW_ACCOUNT", label: "Direct Link" },
    { value: "IB_TRANSFER", label: "IB Transfer" },
];

const STAGE_OPTIONS: FilterOption[] = [
    { value: "ALL", label: "All Stages" },
    { value: "SIGNED_UP", label: "Signed Up" },
    { value: "VERIFIED", label: "Verified" },
    { value: "ACCOUNT_CONNECTED", label: "Account Connected" },
    { value: "FIRST_SYNC", label: "First Sync" },
    { value: "FIRST_TRADE", label: "First Trade" },
    { value: "VIP_REQUESTED", label: "VIP Requested" },
    { value: "VIP_APPROVED", label: "VIP Approved" },
    { value: "TOOL_UNLOCKED", label: "Tool Unlocked" },
    { value: "TOOL_ACTIVE", label: "Tool Active" },
    { value: "AT_RISK", label: "At Risk" },
];

const PRODUCT_OPTIONS: FilterOption[] = [
    { value: "ALL", label: "All Products" },
    ...CANONICAL_PRODUCTS.map((product) => ({
        value: product.slug,
        label: product.name,
    })),
];

const HEALTH_OPTIONS: FilterOption[] = [
    { value: "ALL", label: "All Health" },
    { value: "CONNECTED", label: "Connected (<24h)" },
    { value: "STALE", label: "Sync Overdue (1-7d)" },
    { value: "DISCONNECTED", label: "Disconnected (>7d)" },
];

const CAPITAL_OPTIONS: FilterOption[] = [
    { value: "ALL", label: "All Capital" },
    { value: "0_1K", label: "Under $1K" },
    { value: "1K_10K", label: "$1K-$10K" },
    { value: "10K_50K", label: "$10K-$50K" },
    { value: "50K_PLUS", label: "$50K+" },
];

const REQUEST_AGE_OPTIONS: FilterOption[] = [
    { value: "ALL", label: "Any Request Age" },
    { value: "FRESH", label: "Under 24h" },
    { value: "FOLLOW_UP", label: "24h+ Follow-up" },
    { value: "OVERDUE", label: "72h+ Overdue" },
];

interface PipelineFiltersBarProps {
    currentParams: Record<string, string | undefined>;
    searchInputValue: string;
    onSearchInputChange: (value: string) => void;
    onSearchSubmit: (e: React.FormEvent) => void;
    onClearSearch: () => void;
    onUpdateFilters: (updates: Record<string, string | null>) => void;
    onResetAll: () => void;
}

function getExtraFilterCount(params: Record<string, string | undefined>): number {
    let count = 0;
    if (params.stage && params.stage !== "ALL") count += 1;
    if (params.product && params.product !== "ALL") count += 1;
    if (params.accountHealth && params.accountHealth !== "ALL") count += 1;
    if (params.capitalBand && params.capitalBand !== "ALL") count += 1;
    if (params.minAgeHours || params.maxAgeHours) count += 1;
    return count;
}

function getRequestAgeValue(params: Record<string, string | undefined>): string {
    if (params.minAgeHours === "0" && params.maxAgeHours === "24") return "FRESH";
    if (params.minAgeHours === "24" && !params.maxAgeHours) return "FOLLOW_UP";
    if (params.minAgeHours === "72" && !params.maxAgeHours) return "OVERDUE";
    return "ALL";
}

export function PipelineFiltersBar({
    currentParams,
    searchInputValue,
    onSearchInputChange,
    onSearchSubmit,
    onClearSearch,
    onUpdateFilters,
    onResetAll,
}: PipelineFiltersBarProps) {
    const extraFilterCount = getExtraFilterCount(currentParams);
    const [showMoreFilters, setShowMoreFilters] = useState(extraFilterCount > 0);

    const hasPrimaryFilter = Boolean(
        currentParams.q?.trim() ||
            (currentParams.status && currentParams.status !== "ALL") ||
            (currentParams.broker && currentParams.broker !== "ALL") ||
            (currentParams.registrationType &&
                currentParams.registrationType !== "ALL")
    );
    const hasAnyFilter = hasPrimaryFilter || extraFilterCount > 0;

    return (
        <div className="bg-white dark:bg-[#1E2028] p-4 rounded-xl border border-gray-200 dark:border-white/10 shadow-sm space-y-3">
            {/* Row 1: Primary search & core filters */}
            <div className="flex flex-wrap items-center gap-3">
                <form
                    onSubmit={onSearchSubmit}
                    className="flex items-center gap-2 w-full lg:w-auto"
                >
                    <div className="w-full sm:w-72">
                        <PremiumInput
                            aria-label="Search pipeline requests by name, email, or account number"
                            value={searchInputValue}
                            onChange={(e) => onSearchInputChange(e.target.value)}
                            icon={Search}
                            className="h-[38px]"
                        />
                    </div>
                    <Button
                        type="submit"
                        variant="outline"
                        className="h-[38px] px-4 text-xs font-bold shrink-0"
                    >
                        Search
                    </Button>
                    {currentParams.q && (
                        <Button
                            type="button"
                            variant="outline"
                            className="h-[38px] px-3 text-xs font-bold shrink-0"
                            onClick={onClearSearch}
                        >
                            Clear
                        </Button>
                    )}
                </form>

                <FilterMenu
                    label="Status"
                    value={currentParams.status || "ALL"}
                    options={STATUS_OPTIONS}
                    onChange={(value) => onUpdateFilters({ status: value })}
                    menuWidthClass="w-44"
                />

                <FilterMenu
                    label="Broker"
                    value={currentParams.broker || "ALL"}
                    options={BROKER_OPTIONS}
                    onChange={(value) => onUpdateFilters({ broker: value })}
                    menuWidthClass="w-44"
                />

                <FilterMenu
                    label="Type"
                    value={currentParams.registrationType || "ALL"}
                    options={TYPE_OPTIONS}
                    onChange={(value) =>
                        onUpdateFilters({ registrationType: value })
                    }
                    menuWidthClass="w-44"
                />

                <div className="flex items-center gap-2 ml-auto">
                    <Button
                        type="button"
                        variant="outline"
                        aria-expanded={showMoreFilters}
                        onClick={() => setShowMoreFilters((prev) => !prev)}
                        className="h-[38px] gap-1.5 px-3 text-xs font-bold rounded-lg"
                    >
                        <SlidersHorizontal size={14} />
                        More Filters
                        {extraFilterCount > 0 && (
                            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-sm text-[10px] font-bold tabular-nums bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                {extraFilterCount}
                            </span>
                        )}
                        <ChevronDown
                            size={14}
                            className={cn(
                                "opacity-60 transition-transform duration-200",
                                showMoreFilters && "rotate-180"
                            )}
                        />
                    </Button>

                    {hasAnyFilter && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onResetAll}
                            className="h-[38px] gap-1.5 px-3 text-xs font-bold rounded-lg"
                        >
                            <RotateCcw size={13} />
                            Reset
                        </Button>
                    )}
                </div>
            </div>

            {/* Row 2: Collapsible extra filters */}
            {showMoreFilters && (
                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-gray-100 dark:border-white/5">
                    <FilterMenu
                        label="Stage"
                        value={currentParams.stage || "ALL"}
                        options={STAGE_OPTIONS}
                        onChange={(value) => onUpdateFilters({ stage: value })}
                        menuWidthClass="w-52"
                    />

                    <FilterMenu
                        label="Product"
                        value={currentParams.product || "ALL"}
                        options={PRODUCT_OPTIONS}
                        onChange={(value) => onUpdateFilters({ product: value })}
                        menuWidthClass="w-52"
                    />

                    <FilterMenu
                        label="Health"
                        value={currentParams.accountHealth || "ALL"}
                        options={HEALTH_OPTIONS}
                        onChange={(value) =>
                            onUpdateFilters({ accountHealth: value })
                        }
                        menuWidthClass="w-52"
                    />

                    <FilterMenu
                        label="Capital"
                        value={currentParams.capitalBand || "ALL"}
                        options={CAPITAL_OPTIONS}
                        onChange={(value) =>
                            onUpdateFilters({ capitalBand: value })
                        }
                        menuWidthClass="w-44"
                    />

                    <FilterMenu
                        label="Request Age"
                        value={getRequestAgeValue(currentParams)}
                        options={REQUEST_AGE_OPTIONS}
                        onChange={(value) => {
                            if (value === "FRESH") {
                                onUpdateFilters({
                                    minAgeHours: "0",
                                    maxAgeHours: "24",
                                });
                            } else if (value === "FOLLOW_UP") {
                                onUpdateFilters({
                                    minAgeHours: "24",
                                    maxAgeHours: "",
                                });
                            } else if (value === "OVERDUE") {
                                onUpdateFilters({
                                    minAgeHours: "72",
                                    maxAgeHours: "",
                                });
                            } else {
                                onUpdateFilters({
                                    minAgeHours: "",
                                    maxAgeHours: "",
                                });
                            }
                        }}
                        menuWidthClass="w-48"
                    />
                </div>
            )}
        </div>
    );
}
