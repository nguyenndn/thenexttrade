"use client";

import Link from "next/link";
import {
    AlertOctagon,
    Ban,
    Check,
    Clock,
    ExternalLink,
    Link as LinkIcon,
    MoreHorizontal,
    RefreshCw,
    ShieldCheck,
    Trash2,
    TrendingUp,
    Unlock,
    Zap,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { VipRegistrationTypeBadge } from "@/components/admin/ib/VipRegistrationTypeBadge";
import { IbPipelineItem, LifecycleStage } from "@/lib/admin/ib/ib-monitor.types";
import { convertToUsdEquivalent, isCentAccount } from "@/lib/utils/cent-account";
import { normalizeBrokerKey } from "@/lib/trading-account-identity";

const EXNESS_NOT_FOUND_MARKER = "Exness API: NOT FOUND";

function isExnessBrokerClient(broker: string | null | undefined): boolean {
    return normalizeBrokerKey(broker) === "EXNESS";
}

function hasExnessNotFoundNoteClient(note: string | null | undefined): boolean {
    return typeof note === "string" && note.includes(EXNESS_NOT_FOUND_MARKER);
}

interface PipelineTableProps {
    items: IbPipelineItem[];
    isPending: boolean;
    verifyingExnessId?: string | null;
    onApprove: (requestId: string) => void;
    onVerifyExness: (requestId: string) => void;
    onOpenReject: (requestId: string) => void;
    onOpenDelete: (requestId: string) => void;
}

function formatSubmittedBalance(raw: string | null | undefined): string {
    if (!raw) return "—";
    const trimmed = raw.trim();
    if (
        !trimmed ||
        trimmed.toLowerCase() === "null" ||
        trimmed.toLowerCase() === "undefined"
    ) {
        return "—";
    }
    const numericCandidate = trimmed.replace(/,/g, "");
    if (/^\d+(\.\d+)?$/.test(numericCandidate)) {
        const parsed = Number(numericCandidate);
        return Number.isFinite(parsed)
            ? `$${parsed.toLocaleString("en-US")}`
            : `$${trimmed}`;
    }
    return trimmed;
}

function formatLiveBalance(
    balance: number | null,
    currency: string | null
): string | null {
    if (balance === null || balance === undefined || !Number.isFinite(balance)) {
        return null;
    }
    const formatted = balance.toLocaleString("en-US");
    const cur = currency?.trim().toUpperCase() || "";
    if (!cur || cur === "UNKNOWN") {
        return formatted;
    }
    if (cur === "USD") {
        const sign = balance < 0 ? "-" : "";
        return `${sign}$${Math.abs(balance).toLocaleString("en-US")}`;
    }
    if (isCentAccount(cur)) {
        const usd = convertToUsdEquivalent(balance, cur);
        const usdSign = usd < 0 ? "-" : "";
        const usdFormatted = Math.abs(usd).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
        return `${formatted} ${cur} (~${usdSign}$${usdFormatted})`;
    }
    return `${formatted} ${cur}`;
}

function LifecycleBadge({ stage }: { stage: LifecycleStage }) {
    switch (stage) {
        case "TOOL_ACTIVE":
            return (
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20 inline-flex items-center gap-1">
                    <Zap size={10} />
                    Tool Active
                </span>
            );
        case "TOOL_UNLOCKED":
            return (
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-gold/10 text-amber-700 border border-gold/20 dark:text-gold inline-flex items-center gap-1">
                    <Unlock size={10} />
                    Tool Unlocked
                </span>
            );
        case "VIP_APPROVED":
            return (
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20 inline-flex items-center gap-1">
                    <Check size={10} />
                    VIP Approved
                </span>
            );
        case "VIP_REQUESTED":
            return (
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20 inline-flex items-center gap-1">
                    <Clock size={10} />
                    VIP Requested
                </span>
            );
        case "FIRST_TRADE":
            return (
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-gold/10 text-amber-700 border border-gold/20 dark:text-gold inline-flex items-center gap-1">
                    <TrendingUp size={10} />
                    First Trade
                </span>
            );
        case "ACCOUNT_CONNECTED":
            return (
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20 inline-flex items-center gap-1">
                    <LinkIcon size={10} />
                    Account Connected
                </span>
            );
        case "AT_RISK":
            return (
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-200 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/20 inline-flex items-center gap-1">
                    <AlertOctagon size={10} />
                    At Risk
                </span>
            );
        default:
            return (
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-gray-50 text-gray-600 border border-gray-200 dark:bg-white/5 dark:text-gray-400 dark:border-white/10">
                    {stage.replaceAll("_", " ")}
                </span>
            );
    }
}

export function PipelineTable({
    items,
    isPending,
    verifyingExnessId,
    onApprove,
    onVerifyExness,
    onOpenReject,
    onOpenDelete,
}: PipelineTableProps) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="border-b border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] text-[11px] font-black uppercase text-gray-500 tracking-wider">
                        <th className="py-3 px-4">Trader / Request</th>
                        <th className="py-3 px-4">Lifecycle Stage</th>
                        <th className="py-3 px-4">Broker &amp; Account</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Submitted vs Live Capital</th>
                        <th className="py-3 px-4">Age / Time</th>
                        <th className="py-3 text-right px-4">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-sm">
                    {items.length === 0 ? (
                        <tr>
                            <td
                                colSpan={7}
                                className="text-center py-12 text-gray-400"
                            >
                                No pipeline requests found.
                            </td>
                        </tr>
                    ) : (
                        items.map((req) => {
                            const submittedDisplay = formatSubmittedBalance(
                                req.submittedBalance
                            );
                            const liveDisplay = formatLiveBalance(
                                req.liveBalance,
                                req.liveCurrency
                            );

                            return (
                                <tr
                                    key={req.requestId}
                                    className="hover:bg-gray-50/50 dark:hover:bg-white/[0.02] transition-colors"
                                >
                                    {/* Trader Info */}
                                    <td className="py-3.5 px-4">
                                        <div>
                                            <Link
                                                href={`/admin/users/${req.userId}`}
                                                className="font-bold text-gray-900 dark:text-white hover:text-primary transition-colors inline-flex items-center gap-1.5"
                                            >
                                                {req.userName}
                                                <ExternalLink
                                                    size={12}
                                                    className="opacity-50"
                                                />
                                            </Link>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                                {req.userEmail} | TG:{" "}
                                                {req.telegramId || "—"}
                                            </p>
                                        </div>
                                    </td>

                                    {/* Lifecycle Stage */}
                                    <td className="py-3.5 px-4">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <LifecycleBadge
                                                stage={req.lifecycleStage}
                                            />
                                            {req.vipStatus === "PENDING" &&
                                                hasExnessNotFoundNoteClient(
                                                    req.adminNote
                                                ) && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20">
                                                        NOT FOUND
                                                    </span>
                                                )}
                                        </div>
                                    </td>

                                    {/* Broker & Account */}
                                    <td className="py-3.5 px-4">
                                        <div>
                                            <p className="font-bold text-gray-900 dark:text-white text-xs">
                                                {req.broker}
                                            </p>
                                            <p className="tabular-nums text-xs text-gray-500 dark:text-gray-400">
                                                #{req.accountNumber}
                                            </p>
                                        </div>
                                    </td>

                                    {/* Registration Type */}
                                    <td className="py-3.5 px-4">
                                        {req.registrationType === "NEW_ACCOUNT" ||
                                        req.registrationType ===
                                            "IB_TRANSFER" ? (
                                            <VipRegistrationTypeBadge
                                                registrationType={
                                                    req.registrationType
                                                }
                                            />
                                        ) : (
                                            <span className="text-xs text-gray-400">
                                                —
                                            </span>
                                        )}
                                    </td>

                                    {/* Capital Comparison */}
                                    <td className="py-3.5 px-4">
                                        <div>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                                                Sub:{" "}
                                                <span className="tabular-nums font-bold text-gray-800 dark:text-white">
                                                    {submittedDisplay}
                                                </span>
                                            </p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                                                Live:{" "}
                                                {liveDisplay !== null ? (
                                                    <span className="tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                                                        {liveDisplay}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400 italic">
                                                        Not Linked
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                    </td>

                                    {/* Age */}
                                    <td className="py-3.5 px-4">
                                        <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400 font-medium">
                                            {req.requestAgeHours}h ago
                                        </span>
                                    </td>

                                    {/* Actions */}
                                    <td className="py-3.5 px-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            {req.vipStatus === "CANCELLED" && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-bold bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300 border border-gray-200 dark:border-white/10">
                                                    <Ban size={11} />
                                                    Cancelled
                                                </span>
                                            )}
                                            {req.vipStatus === "PENDING" && (
                                                <>
                                                    {isExnessBrokerClient(
                                                        req.broker
                                                    ) && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={
                                                                isPending ||
                                                                verifyingExnessId ===
                                                                    req.requestId
                                                            }
                                                            onClick={() =>
                                                                onVerifyExness(
                                                                    req.requestId
                                                                )
                                                            }
                                                            className="gap-1.5 rounded-md whitespace-nowrap"
                                                        >
                                                            {verifyingExnessId ===
                                                            req.requestId ? (
                                                                <RefreshCw
                                                                    size={13}
                                                                    className="animate-spin"
                                                                    aria-hidden="true"
                                                                />
                                                            ) : (
                                                                <ShieldCheck
                                                                    size={13}
                                                                    aria-hidden="true"
                                                                />
                                                            )}
                                                            <span>
                                                                Check Exness
                                                            </span>
                                                        </Button>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="primary"
                                                        disabled={isPending}
                                                        onClick={() =>
                                                            onApprove(
                                                                req.requestId
                                                            )
                                                        }
                                                    >
                                                        Approve
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="destructive"
                                                        disabled={isPending}
                                                        onClick={() =>
                                                            onOpenReject(
                                                                req.requestId
                                                            )
                                                        }
                                                    >
                                                        Reject
                                                    </Button>
                                                </>
                                            )}
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="h-8 w-8 p-0"
                                                        aria-label="More actions"
                                                    >
                                                        <MoreHorizontal
                                                            size={16}
                                                        />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    align="end"
                                                    className="w-40"
                                                >
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            onOpenDelete(
                                                                req.requestId
                                                            )
                                                        }
                                                        className="text-red-600 dark:text-red-400 gap-2 cursor-pointer"
                                                    >
                                                        <Trash2 size={14} />{" "}
                                                        Delete Request
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
        </div>
    );
}
