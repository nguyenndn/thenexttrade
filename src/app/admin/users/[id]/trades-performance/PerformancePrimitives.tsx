"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SideBadge({ type }: { type: "BUY" | "SELL" }) {
    return (
        <span
            className={cn(
                "px-1.5 py-0.5 rounded-sm text-[10px] font-black uppercase whitespace-nowrap",
                type === "BUY"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
            )}
        >
            {type}
        </span>
    );
}

export function AccountTags({ isDemo, isCent }: { isDemo: boolean; isCent: boolean }) {
    return (
        <span className="inline-flex items-center gap-1 shrink-0">
            <span
                className={cn(
                    "px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase whitespace-nowrap",
                    isDemo
                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                )}
            >
                {isDemo ? "Demo" : "Real"}
            </span>
            {isCent && (
                <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase whitespace-nowrap bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
                    Cent
                </span>
            )}
        </span>
    );
}

export function PulsingDot({ title }: { title?: string }) {
    return (
        <span className="relative flex h-2 w-2 shrink-0" title={title} aria-hidden={!title}>
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
    );
}

export interface MatrixCell {
    label: string;
    value: ReactNode;
    sub?: string;
}

export function MatrixCard({
    title,
    cells,
}: {
    title?: string;
    cells: [MatrixCell, MatrixCell, MatrixCell, MatrixCell];
}) {
    return (
        <div className="space-y-1.5">
            {title && (
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    {title}
                </h4>
            )}
            <div className="rounded-xl bg-gray-50 dark:bg-[#151925] border border-gray-200 dark:border-white/10 divide-y divide-gray-200/70 dark:divide-white/5 text-xs overflow-hidden">
                {[0, 2].map((start) => (
                    <div
                        key={start}
                        className="grid grid-cols-2 divide-x divide-gray-200/70 dark:divide-white/5"
                    >
                        {cells.slice(start, start + 2).map((cell) => (
                            <div key={cell.label} className="px-3.5 py-2.5 min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-0.5">
                                    {cell.label}
                                </span>
                                <div className="font-bold text-gray-900 dark:text-white tabular-nums truncate">
                                    {cell.value}
                                </div>
                                {cell.sub && (
                                    <p className="text-[11px] text-gray-500 tabular-nums truncate mt-0.5">
                                        {cell.sub}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}
