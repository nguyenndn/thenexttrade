"use client";

import { useState, useTransition, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    ArrowRight,
    Check,
    CheckCircle2,
    Clock,
    Crown,
    ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { enUS } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { approveVipRequest, rejectVipRequest } from "@/actions/vip-request";
import { SPRING_SOFT, backdropVariants, panelVariants } from "@/lib/animations";
import type { IbPipelineItem } from "@/lib/admin/ib/ib-monitor.types";
import { convertToUsdEquivalent, isCentAccount } from "@/lib/utils/cent-account";

interface IbPendingRequestsCardProps {
    pendingRequests: IbPipelineItem[];
}

function formatLiveBalance(
    balance: number,
    currency: string | null | undefined
): string {
    if (!Number.isFinite(balance)) return "0";
    const formatted = balance.toLocaleString("en-US");
    const curr = currency?.trim().toUpperCase() || "";
    if (!curr || curr === "UNKNOWN") return formatted;
    if (curr === "USD") {
        const sign = balance < 0 ? "-" : "";
        return `${sign}$${Math.abs(balance).toLocaleString("en-US")}`;
    }
    if (isCentAccount(curr)) {
        const usd = convertToUsdEquivalent(balance, curr);
        const usdSign = usd < 0 ? "-" : "";
        const usdFormatted = Math.abs(usd).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
        return `${formatted} ${curr} (~${usdSign}$${usdFormatted})`;
    }
    return `${formatted} ${curr}`;
}

function formatSubmittedBalance(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return "N/A";
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
        return `$${parsed.toLocaleString("en-US")}`;
    }
    return trimmed;
}

export function IbPendingRequestsCard({
    pendingRequests,
}: IbPendingRequestsCardProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [rejectModalId, setRejectModalId] = useState<string | null>(null);
    const [rejectReason, setRejectReason] = useState("");

    useEffect(() => {
        document.body.style.overflow = rejectModalId ? "hidden" : "unset";
        return () => {
            document.body.style.overflow = "unset";
        };
    }, [rejectModalId]);

    const handleApprove = (requestId: string) => {
        startTransition(async () => {
            const result = await approveVipRequest(requestId);
            if (result.success) {
                toast.success("VIP request approved & Pro access granted");
                router.refresh();
            } else {
                toast.error(result.error || "Failed to approve request");
            }
        });
    };

    const handleReject = (requestId: string) => {
        if (!rejectReason.trim()) {
            toast.error("Please provide a rejection reason");
            return;
        }
        startTransition(async () => {
            const result = await rejectVipRequest(requestId, rejectReason);
            if (result.success) {
                toast.success("Request rejected");
                setRejectModalId(null);
                setRejectReason("");
                router.refresh();
            } else {
                toast.error(result.error || "Failed to reject request");
            }
        });
    };

    return (
        <>
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/20 shrink-0">
                            <Crown size={20} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base font-bold text-gray-900 dark:text-white flex flex-wrap items-center gap-2">
                                Pending VIP Requests
                                {pendingRequests.length > 0 && (
                                    <span className="px-2 py-0.5 rounded-sm text-xs font-bold tabular-nums bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20 shrink-0">
                                        {pendingRequests.length} Pending
                                    </span>
                                )}
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                Review and approve trader Partner Pro eligibility
                                directly
                            </p>
                        </div>
                    </div>
                    <Link
                        href="/admin/ib/pipeline?status=PENDING"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline shrink-0 self-start sm:self-auto"
                    >
                        Open Full Pipeline
                        <ArrowRight size={14} />
                    </Link>
                </div>

                {pendingRequests.length === 0 ? (
                    <div className="py-10 flex flex-col items-center justify-center text-center text-gray-500 dark:text-gray-400 border border-dashed border-gray-200 dark:border-white/10 rounded-xl">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2 opacity-60" />
                        <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                            All caught up!
                        </p>
                        <p className="text-xs mt-0.5">
                            No pending VIP verification requests at the moment.
                        </p>
                    </div>
                ) : (
                    <div className="rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-gray-50/80 dark:bg-white/[0.03] text-[11px] uppercase text-gray-500 dark:text-gray-400 font-bold tracking-wider border-b border-gray-100 dark:border-white/5">
                                    <tr>
                                        <th className="px-4 py-3.5">Trader</th>
                                        <th className="px-4 py-3.5">
                                            Broker & Account
                                        </th>
                                        <th className="px-4 py-3.5">Balance</th>
                                        <th className="px-4 py-3.5">
                                            Submitted
                                        </th>
                                        <th className="px-4 py-3.5 text-right">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                                    {pendingRequests.map((req) => (
                                        <tr
                                            key={req.requestId}
                                            className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02] transition-colors"
                                        >
                                            <td className="px-4 py-3.5">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black text-xs flex items-center justify-center shrink-0">
                                                        {(
                                                            req.userName ||
                                                            req.userEmail ||
                                                            "U"
                                                        )[0].toUpperCase()}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-gray-900 dark:text-white text-xs truncate max-w-[150px]">
                                                            {req.userName}
                                                        </div>
                                                        <div className="text-[11px] text-gray-400 truncate max-w-[180px]">
                                                            {req.userEmail}
                                                        </div>
                                                        {req.telegramId && (
                                                            <div className="text-[10px] text-primary font-bold">
                                                                @{req.telegramId.replace(/^@+/, "")}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span className="text-xs font-bold px-2 py-0.5 rounded-sm bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white">
                                                    {req.broker}
                                                </span>
                                                <div className="text-xs font-bold tabular-nums text-gray-600 dark:text-gray-300 mt-1">
                                                    #
                                                    {req.rawAccountNumber ||
                                                        req.accountNumber}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span className="tabular-nums font-bold text-xs text-gray-900 dark:text-white">
                                                    {formatSubmittedBalance(
                                                        req.submittedBalance
                                                    )}
                                                </span>
                                                {req.liveBalance !== null && (
                                                    <div className="text-[10px] tabular-nums text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                                                        Live:{" "}
                                                        {formatLiveBalance(
                                                            req.liveBalance,
                                                            req.liveCurrency
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-xs text-gray-400 whitespace-nowrap tabular-nums">
                                                <div className="flex items-center gap-1">
                                                    <Clock
                                                        size={12}
                                                        className="opacity-60"
                                                    />
                                                    {formatDistanceToNow(
                                                        new Date(req.createdAt),
                                                        {
                                                            addSuffix: true,
                                                            locale: enUS,
                                                        }
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={isPending}
                                                        onClick={() =>
                                                            handleApprove(
                                                                req.requestId
                                                            )
                                                        }
                                                        className="h-8 px-3 rounded-lg text-xs font-bold text-emerald-600 border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                                                    >
                                                        <Check size={13} />
                                                        Approve
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={isPending}
                                                        onClick={() =>
                                                            setRejectModalId(
                                                                req.requestId
                                                            )
                                                        }
                                                        className="h-8 px-3 rounded-lg text-xs font-bold text-rose-600 border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                                                    >
                                                        Reject
                                                    </Button>
                                                    <Link
                                                        href={`/admin/ib/pipeline?q=${req.rawAccountNumber || req.accountNumber}`}
                                                        aria-label="View in Pipeline"
                                                        title="View in Pipeline"
                                                        className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                                                    >
                                                        <ExternalLink
                                                            size={14}
                                                        />
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Reject Modal */}
            <AnimatePresence>
                {rejectModalId && (
                    <motion.div
                        variants={backdropVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={{ type: "tween", duration: 0.2 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
                        onClick={() => {
                            setRejectModalId(null);
                            setRejectReason("");
                        }}
                    >
                        <motion.div
                            variants={panelVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            transition={SPRING_SOFT}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-md rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0D111C] p-6 shadow-2xl space-y-4"
                        >
                            <h3 className="text-base font-bold text-gray-900 dark:text-white">
                                Reject VIP Request
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                Please specify why this request is being
                                rejected. The user will be notified.
                            </p>
                            <div className="space-y-1.5">
                                <label
                                    htmlFor="ib-reject-reason"
                                    className="block text-xs font-bold text-gray-700 dark:text-gray-300"
                                >
                                    Rejection reason
                                </label>
                                <textarea
                                    id="ib-reject-reason"
                                    value={rejectReason}
                                    onChange={(e) =>
                                        setRejectReason(e.target.value)
                                    }
                                    className="w-full h-24 p-3 text-xs rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                                />
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-2">
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setRejectModalId(null);
                                        setRejectReason("");
                                    }}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    variant="primary"
                                    disabled={isPending || !rejectReason.trim()}
                                    onClick={() => handleReject(rejectModalId)}
                                    className="bg-red-600 hover:bg-red-500 text-white font-bold"
                                >
                                    Confirm Rejection
                                </Button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
