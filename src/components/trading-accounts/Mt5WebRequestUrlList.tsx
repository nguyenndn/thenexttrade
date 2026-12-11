"use client";

import { useState } from "react";
import { Bot, Check, Copy, Server, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { getMt5WebRequestServers } from "@/lib/sync/sync-urls";
import type { Mt5WebRequestServerEntry } from "@/lib/sync/sync-urls";

interface Mt5WebRequestUrlListProps {
    className?: string;
    compact?: boolean;
    columns?: 1 | 2;
    hideRoleLabel?: boolean;
    servers?: Mt5WebRequestServerEntry[];
}

export function Mt5WebRequestUrlList({
    className,
    compact = false,
    columns = 2,
    hideRoleLabel = false,
    servers = getMt5WebRequestServers(),
}: Mt5WebRequestUrlListProps) {
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const handleCopy = (id: string, url: string) => {
        navigator.clipboard.writeText(url);
        setCopiedId(id);
        toast.success(`Copied ${url} to clipboard`);
        setTimeout(() => {
            setCopiedId((current) => (current === id ? null : current));
        }, 2000);
    };

    const mainServers = servers.filter((entry) => entry.role === "MAIN");
    const backupServers = servers.filter((entry) => entry.role === "BACKUP");
    const gsnServers = servers.filter((entry) => entry.role === "GSN_EA");

    const renderCopyButton = (entry: Mt5WebRequestServerEntry) => {
        const isCopied = copiedId === entry.id;
        return (
            <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Copy ${entry.url}`}
                onClick={(e) => {
                    e.stopPropagation();
                    handleCopy(entry.id, entry.url);
                }}
                className="shrink-0 h-7 px-2.5 text-[11px] font-semibold gap-1 rounded-lg"
            >
                {isCopied ? (
                    <>
                        <Check size={12} className="text-emerald-500" />
                        <span>Copied</span>
                    </>
                ) : (
                    <>
                        <Copy size={12} />
                        <span>Copy</span>
                    </>
                )}
            </Button>
        );
    };

    const renderGroupedCard = (
        entries: Mt5WebRequestServerEntry[],
        variant: "BACKUP" | "GSN_EA"
    ) => {
        if (entries.length === 0) return null;
        const isGsn = variant === "GSN_EA";
        const heading = isGsn
            ? "GSN EA Only"
            : entries.length > 1
              ? "Backup Servers"
              : "Backup Server";

        return (
            <div
                className={cn(
                    "rounded-lg border transition-colors space-y-2",
                    compact ? "p-2.5" : "p-3",
                    isGsn
                        ? "bg-amber-500/[0.04] dark:bg-gold/[0.05] border-amber-500/25 dark:border-gold/25"
                        : "bg-white dark:bg-[#151925] border-dashboard dark:border-white/10"
                )}
            >
                {!hideRoleLabel && (
                    <div className="flex items-center gap-1.5 min-w-0">
                        {isGsn ? (
                            <Bot size={12} className="text-amber-600 dark:text-gold shrink-0" />
                        ) : (
                            <ShieldCheck size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        <span
                            className={cn(
                                "text-[10px] font-bold uppercase tracking-wider",
                                isGsn ? "text-amber-700 dark:text-gold" : "text-emerald-600 dark:text-emerald-400"
                            )}
                        >
                            {heading}
                        </span>
                    </div>
                )}

                <div className={cn("grid grid-cols-1 gap-1.5", columns === 2 && "md:grid-cols-2")}>
                    {entries.map((entry) => (
                        <div
                            key={entry.id}
                            className="flex items-center justify-between gap-2 rounded-md border border-gray-100 dark:border-white/[0.06] bg-gray-50/70 dark:bg-white/[0.02] px-2.5 py-1.5 min-w-0"
                        >
                            <code className="min-w-0 flex-1 font-mono text-xs font-semibold text-gray-800 dark:text-gray-200 break-all">
                                {entry.url}
                            </code>
                            {renderCopyButton(entry)}
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    return (
        <div className={cn("space-y-2", className)}>
            {mainServers.map((entry) => {
                const subtitle = entry.label
                    .replace(/^(Main Server|Backup Server \d+|GSN EA Only)\s*/i, "")
                    .trim();

                return (
                    <div
                        key={entry.id}
                        className={cn(
                            "flex items-center justify-between gap-2 rounded-lg border transition-colors bg-amber-500/[0.05] dark:bg-gold/[0.06] border-amber-500/25 dark:border-gold/25",
                            compact ? "px-2.5 py-2" : "px-3 py-2"
                        )}
                    >
                        <div className="min-w-0 flex-1">
                            {!hideRoleLabel && (
                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                    <Server size={12} className="text-amber-600 dark:text-gold shrink-0" />
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-gold">
                                        Main Server
                                    </span>
                                    {subtitle && (
                                        <span className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                                            · {subtitle}
                                        </span>
                                    )}
                                </div>
                            )}

                            <code
                                className={cn(
                                    "block font-mono text-xs font-semibold text-gray-800 dark:text-gray-200 break-all",
                                    !hideRoleLabel && "mt-0.5"
                                )}
                            >
                                {entry.url}
                            </code>
                        </div>

                        {renderCopyButton(entry)}
                    </div>
                );
            })}

            {renderGroupedCard(backupServers, "BACKUP")}
            {renderGroupedCard(gsnServers, "GSN_EA")}
        </div>
    );
}
