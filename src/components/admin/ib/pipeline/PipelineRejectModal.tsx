"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    SPRING_SOFT,
    backdropVariants,
    panelVariants,
} from "@/lib/animations";

interface PipelineRejectModalProps {
    requestId: string | null;
    reason: string;
    isPending: boolean;
    onReasonChange: (value: string) => void;
    onClose: () => void;
    onConfirm: (requestId: string) => void;
}

export function PipelineRejectModal({
    requestId,
    reason,
    isPending,
    onReasonChange,
    onClose,
    onConfirm,
}: PipelineRejectModalProps) {
    useEffect(() => {
        if (requestId) {
            document.body.style.overflow = "hidden";
        }
    }, [requestId]);

    useEffect(() => {
        return () => {
            document.body.style.overflow = "unset";
        };
    }, []);

    useEffect(() => {
        if (!requestId) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !isPending) {
                onClose();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [requestId, isPending, onClose]);

    const releaseLock = () => {
        document.body.style.overflow = "unset";
    };

    return (
        <AnimatePresence onExitComplete={releaseLock}>
            {requestId && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="vip-reject-modal-title"
                >
                    <motion.div
                        variants={backdropVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={{ type: "tween", duration: 0.2 }}
                        onClick={!isPending ? onClose : undefined}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
                    />
                    <motion.div
                        variants={panelVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={SPRING_SOFT}
                        className="relative bg-white dark:bg-[#1E2028] rounded-xl border border-gray-200 dark:border-white/10 p-6 max-w-md w-full space-y-4 shadow-xl"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <h3
                                id="vip-reject-modal-title"
                                className="text-lg font-black text-gray-900 dark:text-white"
                            >
                                Reject VIP Request
                            </h3>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                disabled={isPending}
                                onClick={onClose}
                                aria-label="Close modal"
                                className="h-8 w-8 shrink-0 rounded-lg"
                            >
                                <X size={16} />
                            </Button>
                        </div>

                        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                            Specify a reason for rejecting this request. The
                            trader will receive a notification with this
                            explanation.
                        </p>

                        <div>
                            <label
                                htmlFor="vip-reject-reason"
                                className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5"
                            >
                                Rejection Reason
                            </label>
                            <textarea
                                id="vip-reject-reason"
                                value={reason}
                                onChange={(e) => onReasonChange(e.target.value)}
                                aria-label="Reason for rejection"
                                className="w-full h-24 p-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isPending}
                                onClick={onClose}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() => onConfirm(requestId)}
                            >
                                Confirm Rejection
                            </Button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
