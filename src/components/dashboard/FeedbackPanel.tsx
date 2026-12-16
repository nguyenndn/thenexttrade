"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { X, Bug, Lightbulb, Send, CheckCircle } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type FeedbackType = "BUG" | "FEATURE";

const feedbackSchema = z.object({
    type: z.enum(["BUG", "FEATURE"]),
    message: z
        .string()
        .trim()
        .min(5, "Please enter at least 5 characters.")
        .max(1000, "Feedback must be 1000 characters or fewer."),
});

interface FeedbackPanelProps {
    isOpen: boolean;
    defaultType?: FeedbackType;
    onClose: () => void;
}

export function FeedbackPanel({
    isOpen,
    defaultType = "BUG",
    onClose,
}: FeedbackPanelProps) {
    const pathname = usePathname();
    const router = useRouter();
    const [activeType, setActiveType] = useState<FeedbackType>(defaultType);
    const [message, setMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setActiveType(defaultType);
        }
    }, [isOpen, defaultType]);

    const handleSubmit = async () => {
        if (isSubmitting) return;

        const parsed = feedbackSchema.safeParse({
            type: activeType,
            message,
        });
        if (!parsed.success) {
            toast.error(
                parsed.error.issues[0]?.message ||
                    "Please enter valid feedback details."
            );
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await fetch("/api/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...parsed.data,
                    ...(pathname ? { pagePath: pathname } : {}),
                }),
            });

            if (res.ok) {
                window.dispatchEvent(new CustomEvent("feedback-submitted"));
                router.refresh();
                setSubmitted(true);
                setTimeout(() => {
                    setSubmitted(false);
                    setMessage("");
                    onClose();
                }, 2000);
            } else {
                const errPayload = await res.json().catch(() => null);
                const errMsg =
                    typeof errPayload?.error === "string"
                        ? errPayload.error
                        : "Failed to submit feedback. Please try again.";
                toast.error(errMsg);
            }
        } catch {
            toast.error("Failed to submit feedback. Please check your network connection.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const types = [
        {
            key: "BUG" as FeedbackType,
            label: "Bug Report",
            icon: Bug,
            color: "text-red-500",
            activeBg: "bg-red-500/10 border-red-500/30",
            description: "Something isn't working as expected",
        },
        {
            key: "FEATURE" as FeedbackType,
            label: "Feature Request",
            icon: Lightbulb,
            color: "text-amber-500",
            activeBg: "bg-amber-500/10 border-amber-500/30",
            description: "Suggest an improvement or new feature",
        },
    ];

    return (
        <motion.div
            initial={{ opacity: 0, x: 20, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.95 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-24 right-4 sm:right-6 z-[9998] w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)] sm:w-[380px] sm:max-w-[380px] max-h-[calc(100vh-140px)] bg-white dark:bg-[#1E2028] rounded-xl shadow-2xl shadow-black/20 border border-dashboard flex flex-col overflow-hidden"
        >
            {/* Header */}
            <div className="px-5 py-4 border-b border-dashboard flex items-center justify-between bg-gradient-to-r from-amber-500/10 to-transparent">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center">
                        <Send size={16} className="text-amber-600 dark:text-gold" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-gray-700 dark:text-white">
                            Feedback & Support
                        </h3>
                        <p className="text-[11px] text-gray-600 dark:text-gray-400">
                            Help us improve your experience
                        </p>
                    </div>
                </div>
                <Button
                    onClick={onClose}
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 p-0 text-gray-500 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10"
                    aria-label="Close panel"
                >
                    <X size={18} />
                </Button>
            </div>

            {/* Success State */}
            {submitted ? (
                <div className="flex-1 flex flex-col items-center justify-center py-16 px-6">
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{
                            type: "spring",
                            stiffness: 300,
                            damping: 20,
                        }}
                        className="w-16 h-16 rounded-xl bg-gold/10 border border-gold/20 flex items-center justify-center mb-4 shadow-sm shadow-amber-500/10"
                    >
                        <CheckCircle size={32} className="text-amber-600 dark:text-gold" />
                    </motion.div>
                    <h4 className="text-base font-bold text-gray-700 dark:text-white">
                        Thank you!
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 text-center">
                        Your feedback has been submitted successfully.
                    </p>
                </div>
            ) : (
                <>
                    {/* Type Selector */}
                    <div className="px-5 pt-4 pb-3">
                        <div className="grid grid-cols-2 gap-2.5">
                            {types.map((t) => {
                                const Icon = t.icon;
                                const isActive = activeType === t.key;
                                return (
                                    <Button
                                        variant="ghost"
                                        key={t.key}
                                        type="button"
                                        onClick={() => setActiveType(t.key)}
                                        className={cn(
                                            "flex flex-col items-start gap-1.5 p-3.5 h-auto rounded-lg border-2 transition-all text-left font-normal",
                                            isActive
                                                ? t.activeBg
                                                : "border-dashboard hover:border-dashboard dark:hover:border-white/20 bg-gray-50/80 dark:bg-[#151925]"
                                        )}
                                    >
                                        <Icon
                                            size={20}
                                            className={
                                                isActive
                                                    ? t.color
                                                    : "text-gray-500"
                                            }
                                        />
                                        <span
                                            className={cn(
                                                "text-xs font-bold",
                                                isActive
                                                    ? "text-gray-700 dark:text-white"
                                                    : "text-gray-600 dark:text-gray-400"
                                            )}
                                        >
                                            {t.label}
                                        </span>
                                    </Button>
                                );
                            })}
                        </div>
                        <p className="text-[11px] text-gray-500 mt-2.5 pl-0.5">
                            {
                                types.find((t) => t.key === activeType)
                                    ?.description
                            }
                        </p>
                    </div>

                    {/* Message Input */}
                    <div className="px-5 pb-4 flex-1">
                        <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide mb-1.5">
                            {activeType === "BUG"
                                ? "Bug Report Details"
                                : "Feature Request Details"}
                        </label>
                        <textarea
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            aria-label={
                                activeType === "BUG"
                                    ? "Bug report details"
                                    : "Feature request details"
                            }
                            rows={5}
                            maxLength={1000}
                            className="w-full px-4 py-3 bg-gray-50/80 dark:bg-[#151925] border border-dashboard rounded-lg text-sm text-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/25 focus:border-gold resize-none transition-all"
                        />
                        <p className="text-[11px] text-gray-500 mt-1.5 pl-0.5 tabular-nums">
                            {message.length}/1000 characters
                        </p>
                    </div>

                    {/* Submit Button */}
                    <div className="px-5 py-4 border-t border-dashboard">
                        <Button
                            variant="primary"
                            onClick={handleSubmit}
                            disabled={message.trim().length < 5 || isSubmitting}
                            isLoading={isSubmitting}
                            className="w-full"
                        >
                            <Send size={16} />
                            Submit{" "}
                            {activeType === "BUG"
                                ? "Bug Report"
                                : "Feature Request"}
                        </Button>
                    </div>
                </>
            )}
        </motion.div>
    );
}
