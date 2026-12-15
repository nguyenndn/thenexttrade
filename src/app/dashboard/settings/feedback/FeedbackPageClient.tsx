"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
    Bug,
    Lightbulb,
    Clock,
    CheckCircle2,
    Loader2,
    AlertCircle,
    Trash2,
    CheckSquare,
    Square,
    MessageSquarePlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toast } from "sonner";
import {
    deleteUserFeedbackAction,
    deleteUserBulkFeedbackAction,
} from "@/actions/feedback";
import { motion, AnimatePresence } from "framer-motion";
import { SPRING_SOFT } from "@/lib/animations";

interface FeedbackItem {
    id: string;
    type: string;
    message: string;
    status: string;
    createdAt: string | Date;
}

interface FeedbackPageClientProps {
    feedbacks: FeedbackItem[];
}

const statusConfig: Record<
    string,
    { label: string; color: string; icon: typeof Clock }
> = {
    OPEN: {
        label: "Open",
        color: "text-amber-600 dark:text-gold bg-gold/10 border border-gold/20",
        icon: Clock,
    },
    IN_PROGRESS: {
        label: "In Progress",
        color: "text-amber-600 dark:text-gold bg-gold/10 border border-gold/20",
        icon: Loader2,
    },
    RESOLVED: {
        label: "Resolved",
        color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20",
        icon: CheckCircle2,
    },
    CLOSED: {
        label: "Closed",
        color: "text-gray-600 dark:text-gray-400 bg-gray-500/10 border border-gray-500/20",
        icon: AlertCircle,
    },
};

export default function FeedbackPageClient({
    feedbacks: initialFeedbacks,
}: FeedbackPageClientProps) {
    const router = useRouter();
    const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>(initialFeedbacks);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);
    const [isAllConfirmOpen, setIsAllConfirmOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    useEffect(() => {
        setFeedbacks(initialFeedbacks);
    }, [initialFeedbacks]);

    useEffect(() => {
        const handleFeedbackSubmitted = () => {
            router.refresh();
        };
        window.addEventListener("feedback-submitted", handleFeedbackSubmitted);
        return () =>
            window.removeEventListener(
                "feedback-submitted",
                handleFeedbackSubmitted
            );
    }, [router]);

    const openFeedbackPanel = () => {
        window.dispatchEvent(new CustomEvent("open-feedback"));
    };

    const isAllSelected =
        feedbacks.length > 0 && selectedIds.size === feedbacks.length;

    const toggleSelectAll = () => {
        if (isAllSelected) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(feedbacks.map((f) => f.id)));
        }
    };

    const toggleSelectItem = (id: string) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const handleDeleteSingle = async (id: string) => {
        startTransition(async () => {
            const res = await deleteUserFeedbackAction(id);
            if (res.success) {
                setFeedbacks((prev) => prev.filter((f) => f.id !== id));
                setSelectedIds((prev) => {
                    const next = new Set(prev);
                    next.delete(id);
                    return next;
                });
                toast.success("Feedback deleted successfully");
            } else {
                toast.error(res.error || "Failed to delete feedback");
            }
            setDeletingId(null);
        });
    };

    const handleDeleteSelected = async () => {
        if (selectedIds.size === 0) return;
        const idsToDelete = Array.from(selectedIds);
        startTransition(async () => {
            const res = await deleteUserBulkFeedbackAction({ ids: idsToDelete });
            if (res.success) {
                setFeedbacks((prev) =>
                    prev.filter((f) => !selectedIds.has(f.id))
                );
                setSelectedIds(new Set());
                toast.success(
                    `Deleted ${res.count || idsToDelete.length} feedback items`
                );
            } else {
                toast.error(res.error || "Failed to delete selected items");
            }
            setIsBulkConfirmOpen(false);
        });
    };

    const handleDeleteAll = async () => {
        startTransition(async () => {
            const res = await deleteUserBulkFeedbackAction({ all: true });
            if (res.success) {
                setFeedbacks([]);
                setSelectedIds(new Set());
                toast.success("All feedback requests deleted");
            } else {
                toast.error(res.error || "Failed to delete all feedback");
            }
            setIsAllConfirmOpen(false);
        });
    };

    if (feedbacks.length === 0) {
        return (
            <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard shadow-sm">
                <div className="text-center py-20 px-4 text-gray-500">
                    <div className="w-12 h-12 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center mx-auto mb-4">
                        <Bug size={24} className="text-amber-600 dark:text-gold" />
                    </div>
                    <h3 className="text-base font-bold text-gray-700 dark:text-white">
                        No feedback yet
                    </h3>
                    <p className="text-sm mt-1">
                        Found a bug or have an idea? Submit a report anytime and
                        track its progress here.
                    </p>
                    <div className="mt-5 flex justify-center">
                        <Button
                            variant="primary"
                            size="sm"
                            type="button"
                            onClick={openFeedbackPanel}
                            className="gap-1.5"
                        >
                            <MessageSquarePlus size={15} />
                            Report Bug / Feedback
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-2 md:space-y-4">
            {/* Top Toolbar / Bulk Selection Bar */}
            <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard p-2.5 sm:p-3 px-3 sm:px-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        size="sm"
                        type="button"
                        onClick={toggleSelectAll}
                        className="flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:text-amber-600 dark:hover:text-gold transition-colors cursor-pointer h-auto p-1"
                    >
                        {isAllSelected ? (
                            <CheckSquare size={18} className="text-amber-600 dark:text-gold" />
                        ) : (
                            <Square
                                size={18}
                                className="text-gray-400 dark:text-gray-500"
                            />
                        )}
                        <span className="tabular-nums">
                            {selectedIds.size > 0
                                ? `${selectedIds.size} of ${feedbacks.length} selected`
                                : `Select All (${feedbacks.length})`}
                        </span>
                    </Button>
                    {selectedIds.size > 0 && (
                        <Button
                            variant="ghost"
                            size="sm"
                            type="button"
                            onClick={() => setSelectedIds(new Set())}
                            className="text-[11px] font-medium text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 underline cursor-pointer h-auto p-0 hover:bg-transparent"
                        >
                            Deselect all
                        </Button>
                    )}
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto justify-end flex-wrap">
                    <AnimatePresence>
                        {selectedIds.size > 0 && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={SPRING_SOFT}
                            >
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setIsBulkConfirmOpen(true)}
                                    disabled={isPending}
                                    className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 border-red-200 dark:border-red-500/20 text-xs font-bold tabular-nums gap-1.5 h-8"
                                >
                                    {isPending ? (
                                        <Loader2
                                            size={14}
                                            className="animate-spin"
                                        />
                                    ) : (
                                        <Trash2 size={14} />
                                    )}
                                    Delete Selected ({selectedIds.size})
                                </Button>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsAllConfirmOpen(true)}
                        disabled={isPending}
                        className="text-gray-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 border-gray-200 dark:border-white/10 text-xs font-semibold gap-1.5 h-8"
                    >
                        <Trash2 size={14} />
                        Delete All
                    </Button>

                    <Button
                        variant="primary"
                        size="sm"
                        type="button"
                        onClick={openFeedbackPanel}
                        className="text-xs font-bold gap-1.5 h-8"
                    >
                        <MessageSquarePlus size={14} />
                        Report Bug / Feedback
                    </Button>
                </div>
            </div>

            {/* Feedback Cards */}
            <div className="space-y-2 md:space-y-3">
                {feedbacks.map((fb) => {
                    const isBug = fb.type === "BUG";
                    const status = statusConfig[fb.status] || statusConfig.OPEN;
                    const StatusIcon = status.icon;
                    const isSelected = selectedIds.has(fb.id);

                    return (
                        <div
                            key={fb.id}
                            className={cn(
                                "bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard p-3.5 sm:p-5 shadow-sm transition-all",
                                "border-l-4",
                                isBug
                                    ? "border-l-red-500"
                                    : "border-l-amber-500",
                                isSelected &&
                                    "ring-1 ring-gold/40 bg-gold/[0.02]"
                            )}
                        >
                            {/* Top Header Row: [Checkbox + Type Badge] (left) and [Status Badge + Delete Button] (right) */}
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        type="button"
                                        onClick={() => toggleSelectItem(fb.id)}
                                        className="h-6 w-6 shrink-0 text-gray-400 hover:text-amber-600 dark:hover:text-gold transition-colors cursor-pointer hover:bg-transparent p-0"
                                        aria-label={
                                            isSelected
                                                ? "Deselect item"
                                                : "Select item"
                                        }
                                    >
                                        {isSelected ? (
                                            <CheckSquare
                                                size={18}
                                                className="text-amber-600 dark:text-gold"
                                            />
                                        ) : (
                                            <Square size={18} />
                                        )}
                                    </Button>

                                    <div
                                        className={cn(
                                            "p-1.5 rounded-lg shrink-0",
                                            isBug
                                                ? "bg-red-500/10 text-red-500"
                                                : "bg-gold/10 text-amber-600 dark:text-gold"
                                        )}
                                    >
                                        {isBug ? (
                                            <Bug size={15} />
                                        ) : (
                                            <Lightbulb size={15} />
                                        )}
                                    </div>
                                    <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 truncate">
                                        {isBug
                                            ? "Bug Report"
                                            : "Feature Request"}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                    <div
                                        className={cn(
                                            "flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold whitespace-nowrap",
                                            status.color
                                        )}
                                    >
                                        <StatusIcon size={12} />
                                        {status.label}
                                    </div>

                                    <Button
                                        variant="outline"
                                        size="icon"
                                        onClick={() => setDeletingId(fb.id)}
                                        disabled={isPending}
                                        className="w-7 h-7 shrink-0 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 border-gray-200 dark:border-white/10 rounded-lg transition-colors"
                                        aria-label="Delete feedback"
                                    >
                                        <Trash2 size={13} />
                                    </Button>
                                </div>
                            </div>

                            {/* Full-width Message + Timestamp */}
                            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed mt-3 break-words">
                                {fb.message}
                            </p>

                            <p className="text-[11px] text-gray-500 mt-2 tabular-nums">
                                {formatDistanceToNow(new Date(fb.createdAt))} ago
                            </p>
                        </div>
                    );
                })}
            </div>

            {/* Confirm Dialog: Single Delete */}
            <ConfirmDialog
                isOpen={!!deletingId}
                title="Delete Feedback"
                description="Are you sure you want to delete this feedback item? This action cannot be undone."
                confirmText="Delete"
                cancelText="Cancel"
                variant="danger"
                isLoading={isPending}
                onConfirm={() => {
                    if (deletingId) handleDeleteSingle(deletingId);
                }}
                onCancel={() => setDeletingId(null)}
            />

            {/* Confirm Dialog: Selected Bulk Delete */}
            <ConfirmDialog
                isOpen={isBulkConfirmOpen}
                title="Delete Selected Feedback"
                description={`Are you sure you want to delete ${selectedIds.size} selected feedback item${selectedIds.size > 1 ? "s" : ""}? This action cannot be undone.`}
                confirmText={`Delete (${selectedIds.size})`}
                cancelText="Cancel"
                variant="danger"
                isLoading={isPending}
                onConfirm={handleDeleteSelected}
                onCancel={() => setIsBulkConfirmOpen(false)}
            />

            {/* Confirm Dialog: Delete All */}
            <ConfirmDialog
                isOpen={isAllConfirmOpen}
                title="Delete All Feedback"
                description="Are you sure you want to permanently delete all your submitted feedback requests? This action cannot be undone."
                confirmText="Delete All"
                cancelText="Cancel"
                variant="danger"
                isLoading={isPending}
                onConfirm={handleDeleteAll}
                onCancel={() => setIsAllConfirmOpen(false)}
            />
        </div>
    );
}
