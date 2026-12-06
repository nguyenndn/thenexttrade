"use client";

import { Search, ChevronDown, Settings2, Plus, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/Button";
import { getDrilldownFilterPills, parseDrilldownFilters, type DrilldownFilterPill } from "@/lib/journal/drilldown-filters";

interface JournalTableFiltersProps {
    searchTerm: string;
    setSearchTerm: (value: string) => void;
    handleSearch: (value: string) => void;
    filterType: string;
    filterTag: string;
    filterResult: string;
    filterStrategy: string;
    userTags: string[];
    strategies: string[];
    updateParams: (updates: Record<string, string | null | undefined>) => void;
    isColumnMenuOpen: boolean;
    setIsColumnMenuOpen: (open: boolean) => void;
    visibleColumns: Set<string>;
    toggleColumn: (id: string) => void;
    columnsConfig: { id: string; label: string }[];
    onLogTrade?: () => void;
    drilldownPills?: DrilldownFilterPill[];
}

function FilterDropdown({ label, displayValue, valueColor = "text-gold dark:text-amber-400", options, onSelect, isMobilePopover, scrollable, truncateValue }: {
    label: string; displayValue: string; valueColor?: string; options: { value: string; label: string }[];
    onSelect: (val: string) => void; isMobilePopover: boolean; scrollable?: boolean; truncateValue?: boolean;
}) {
    return (
        <DropdownMenu className={isMobilePopover ? "w-full" : undefined}>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className={`flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-300 ${isMobilePopover ? "w-full justify-between h-9" : ""}`}>
                    <span className="inline-flex items-center gap-1 min-w-0 whitespace-nowrap">
                        <span>{label}:</span>
                        <span className={`${valueColor} font-semibold ${truncateValue ? `truncate ${isMobilePopover ? "max-w-[140px]" : "max-w-[80px]"}` : ""}`}>{displayValue}</span>
                    </span>
                    <ChevronDown size={14} className="shrink-0" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className={scrollable ? "max-h-[250px] overflow-y-auto" : undefined} data-journal-filter-dropdown="true">
                {options.map((opt) => <DropdownMenuItem key={opt.value} onClick={() => onSelect(opt.value)}>{opt.label}</DropdownMenuItem>)}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function JournalTableFilters({
    searchTerm, setSearchTerm, handleSearch, filterType, filterTag, filterResult, filterStrategy,
    userTags, strategies, updateParams, isColumnMenuOpen, setIsColumnMenuOpen, visibleColumns,
    toggleColumn, columnsConfig, onLogTrade, drilldownPills: propPills,
}: JournalTableFiltersProps) {
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const pills = propPills ?? getDrilldownFilterPills(parseDrilldownFilters(searchParams));

    const clearDrilldownKey = (key: "day" | "session" | "hour" | "all") => {
        if (updateParams) {
            return updateParams(key === "all" ? { day: null, session: null, hour: null } : { [key]: null });
        }
        const next = new URLSearchParams(searchParams?.toString() ?? "");
        if (key === "all") { next.delete("day"); next.delete("session"); next.delete("hour"); } else { next.delete(key); }
        router.push(next.toString() ? `${pathname}?${next.toString()}` : pathname);
    };

    const activeFilterCount =
        (filterType && filterType !== "ALL" ? 1 : 0) +
        (userTags.length > 0 && filterTag && filterTag !== "ALL" ? 1 : 0) +
        (filterResult && filterResult !== "ALL" ? 1 : 0) +
        (strategies.length > 0 && filterStrategy ? 1 : 0);

    const preventOutsideClose = (e: Event) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-journal-filter-dropdown="true"]')) e.preventDefault();
    };

    const renderSecondaryFilters = (isMobilePopover: boolean) => (
        <>
            <FilterDropdown label="Type" displayValue={filterType === "ALL" ? "All" : filterType} options={[{ value: "ALL", label: "All Types" }, { value: "BUY", label: "BUY" }, { value: "SELL", label: "SELL" }]} onSelect={(v) => updateParams({ type: v })} isMobilePopover={isMobilePopover} />
            {userTags.length > 0 && <FilterDropdown label="Tag" displayValue={filterTag === "ALL" ? "All" : filterTag} options={[{ value: "ALL", label: "All Tags" }, ...userTags.map((t) => ({ value: t, label: t }))]} onSelect={(v) => updateParams({ tag: v })} isMobilePopover={isMobilePopover} scrollable truncateValue />}
            <FilterDropdown label="Result" displayValue={filterResult === "ALL" ? "All" : filterResult === "BREAK_EVEN" ? "BE" : filterResult} valueColor={filterResult === "WIN" ? "text-emerald-500" : filterResult === "LOSS" ? "text-red-500" : "text-gold dark:text-amber-400"} options={[{ value: "ALL", label: "All Results" }, { value: "WIN", label: "WIN" }, { value: "LOSS", label: "LOSS" }, { value: "BREAK_EVEN", label: "Break Even" }]} onSelect={(v) => updateParams({ status: v === "ALL" ? null : v })} isMobilePopover={isMobilePopover} />
            {strategies.length > 0 && <FilterDropdown label="Strategy" displayValue={filterStrategy || "All"} options={[{ value: "", label: "All Strategies" }, ...strategies.map((s) => ({ value: s, label: s }))]} onSelect={(v) => updateParams({ strategy: v || null })} isMobilePopover={isMobilePopover} scrollable truncateValue />}
        </>
    );

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 md:gap-4 bg-white dark:bg-[#1E2028] p-2 sm:p-4 rounded-xl shadow-sm border border-dashboard">
                <div className="flex items-center gap-2 md:gap-4 flex-1 min-w-0">
                    <div className="flex items-center gap-2 px-3 md:px-4 h-9 md:h-auto md:py-2 bg-gray-50/80 dark:bg-[#151925] rounded-lg border border-dashboard focus-within:border-gold focus-within:ring-2 focus-within:ring-amber-500/20 transition-all flex-1 md:flex-none md:w-56 min-w-0">
                        <Search size={16} className="text-gray-500 shrink-0" />
                        <input type="text" aria-label="Filter by Pair or Symbol" className="bg-transparent text-sm focus:outline-none w-full min-w-0 text-gray-700 dark:text-white" value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); handleSearch(e.target.value); }} />
                    </div>
                    <div className="md:hidden shrink-0">
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button type="button" variant="outline" size="smd" className="px-2.5 sm:px-3 gap-1.5 font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                                    <SlidersHorizontal size={14} /><span>Filters</span>
                                    {activeFilterCount > 0 && <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-white text-[10px] font-black tabular-nums">{activeFilterCount}</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent align="end" className="w-64 p-3 rounded-xl bg-white dark:bg-[#1E2028] border border-dashboard shadow-xl space-y-2 md:hidden" onPointerDownOutside={preventOutsideClose} onInteractOutside={preventOutsideClose}>
                                <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 pb-1">Filter Trades</div>
                                <div className="flex flex-col gap-2">{renderSecondaryFilters(true)}</div>
                            </PopoverContent>
                        </Popover>
                    </div>
                    <div className="hidden md:flex items-center gap-2 flex-wrap">{renderSecondaryFilters(false)}</div>
                </div>
                <div className="flex items-center gap-2 md:gap-3 shrink-0">
                    <div className="hidden md:block">
                        <DropdownMenu open={isColumnMenuOpen} onOpenChange={setIsColumnMenuOpen}>
                            <DropdownMenuTrigger asChild><Button variant="outline" size="smd" className="flex items-center gap-2 font-medium text-gray-700 dark:text-gray-300"><Settings2 size={16} />Columns</Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56 bg-white dark:bg-[#1E2028] border border-dashboard max-h-[300px] overflow-y-auto">
                                <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel><DropdownMenuSeparator />
                                {columnsConfig.map((col) => <DropdownMenuCheckboxItem key={col.id} checked={visibleColumns.has(col.id)} onCheckedChange={() => toggleColumn(col.id)}>{col.label}</DropdownMenuCheckboxItem>)}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    {onLogTrade && <Button variant="primary" onClick={onLogTrade} className="shrink-0 whitespace-nowrap shadow-sm px-3 md:px-4" size="smd"><Plus size={16} strokeWidth={2.5} />Log Trade</Button>}
                </div>
            </div>
            {pills.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 px-1" role="region" aria-label="Active drilldown filters">
                    {pills.map((pill) => (
                        <Button key={pill.key} type="button" variant="outline" size="sm" onClick={() => clearDrilldownKey(pill.key)} aria-label={`Remove ${pill.label} filter`} className="h-7 px-2.5 gap-1.5 rounded-lg text-xs font-semibold bg-primary/10 border-primary/25 text-primary hover:bg-primary/15">
                            <span>{pill.label}</span><X size={12} className="shrink-0" />
                        </Button>
                    ))}
                    {pills.length > 1 && <Button type="button" variant="outline" size="sm" onClick={() => clearDrilldownKey("all")} className="h-7 px-2.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-800 dark:hover:text-white">Clear all</Button>}
                </div>
            )}
        </div>
    );
}
