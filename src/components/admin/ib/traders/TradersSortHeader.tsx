"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { TraderSortOption } from "@/lib/admin/ib/ib-monitor.types";

export interface TraderSortMenuOption {
    value: TraderSortOption;
    label: string;
}

interface TradersSortHeaderProps {
    label: string;
    options: TraderSortMenuOption[];
    currentSort: TraderSortOption;
    onSortChange: (sort: TraderSortOption) => void;
}

export function getTraderSortDirection(
    currentSort: TraderSortOption,
    options: TraderSortMenuOption[]
): "ascending" | "descending" | undefined {
    if (!options.some((option) => option.value === currentSort)) {
        return undefined;
    }
    return currentSort.endsWith("_ASC") ? "ascending" : "descending";
}

export function TradersSortHeader({
    label,
    options,
    currentSort,
    onSortChange,
}: TradersSortHeaderProps) {
    const isActive = options.some((option) => option.value === currentSort);
    const isAscending = currentSort.endsWith("_ASC");
    const SortIcon = isActive ? (isAscending ? ArrowUp : ArrowDown) : ArrowUpDown;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    className={cn(
                        "h-auto p-0 gap-1 rounded-sm text-[11px] font-black uppercase tracking-wider hover:bg-transparent",
                        isActive
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-gray-500 hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-200"
                    )}
                    aria-label={`Sort by ${label}`}
                >
                    <span>{label}</span>
                    <SortIcon size={12} aria-hidden="true" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
                {options.map((option) => {
                    const isSelected = option.value === currentSort;
                    return (
                        <DropdownMenuItem
                            key={option.value}
                            onClick={() => onSortChange(option.value)}
                            className={cn(
                                "cursor-pointer",
                                isSelected &&
                                    "bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold"
                            )}
                        >
                            {option.label}
                        </DropdownMenuItem>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
