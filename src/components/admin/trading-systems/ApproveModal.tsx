"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Calendar as CalendarIcon, ChevronDown } from "lucide-react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { PremiumInput } from "@/components/ui/PremiumInput";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { approveAccountSchema } from "@/lib/validations/ea-license";
import { approveAccount } from "@/app/admin/trading-systems/accounts/actions";
import { ApproveAccountInput, EALicenseWithUser } from "@/types/ea-license";

interface ApproveModalProps {
    license: EALicenseWithUser | null;
    isOpen: boolean;
    onClose: () => void;
}

function inferDefaultEnvironment(
    license: EALicenseWithUser | null
): "REAL" | "DEMO" {
    const rawType = license?.accountType?.trim().toUpperCase() || "";
    const rawBroker = license?.broker?.trim().toLowerCase() || "";
    if (
        rawType.includes("DEMO") ||
        rawType.includes("TRIAL") ||
        rawBroker.includes("demo") ||
        rawBroker.includes("trial")
    ) {
        return "DEMO";
    }
    return "REAL";
}

export function ApproveModal({ license, isOpen, onClose }: ApproveModalProps) {
    const [isSubmitting, setIsSubmitting] = useState(false);

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        reset,
        formState: { errors: _errors },
    } = useForm<ApproveAccountInput>({
        resolver: zodResolver(approveAccountSchema),
        defaultValues: {
            accountType: inferDefaultEnvironment(license),
        },
    });

    useEffect(() => {
        if (isOpen && license) {
            reset({
                accountType: inferDefaultEnvironment(license),
            });
        }
    }, [isOpen, license, reset]);

    const selectedAccountType = watch("accountType") || "REAL";

    const onSubmit = async (data: ApproveAccountInput) => {
        if (!license) return;
        setIsSubmitting(true);
        try {
            const result = await approveAccount(license.id, data);
            if (result.success) {
                const syncNotes: string[] = [];
                if (result.githubSynced) syncNotes.push("GitHub updated");
                if (result.sheetSynced) syncNotes.push("Google Sheet updated");
                else if (result.sheetError) syncNotes.push("Sheet retry queued");
                toast.success(
                    syncNotes.length > 0
                        ? `Account #${license.accountNumber} approved (${syncNotes.join(" • ")}).`
                        : `Account #${license.accountNumber} approved.`
                );
                onClose();
                reset({ accountType: "REAL" });
            } else {
                toast.error(result.error);
            }
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "An error occurred"
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!license) return null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="bg-white dark:bg-[#1E2028] rounded-xl border border-gray-200 dark:border-white/10 max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold text-gray-700 dark:text-white">
                        Approve Account
                    </DialogTitle>
                    <DialogDescription>
                        You are approving account{" "}
                        <span className="font-bold tabular-nums text-gray-700 dark:text-white">
                            #{license.accountNumber}
                        </span>{" "}
                        for {license.user.name || license.user.email}
                    </DialogDescription>
                </DialogHeader>

                <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="space-y-5 mt-4"
                >
                    <div className="space-y-4">
                        {/* Account Environment (REAL vs DEMO for Sheet section routing) */}
                        <div className="space-y-2">
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                                Account Environment (Google Sheet Section)
                            </label>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="w-full justify-between rounded-lg h-10 bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 text-sm font-medium text-gray-800 dark:text-white"
                                    >
                                        <span className="min-w-0 truncate text-left">
                                            {selectedAccountType === "DEMO"
                                                ? "DEMO — Trial / Demo Account (Top DEMO section)"
                                                : "REAL — Live IB Account (Bottom REAL section)"}
                                        </span>
                                        <ChevronDown
                                            size={14}
                                            className="text-gray-500 shrink-0"
                                        />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="w-80 max-w-[calc(100vw-3rem)]">
                                    <DropdownMenuItem
                                        onClick={() =>
                                            setValue("accountType", "REAL", {
                                                shouldValidate: true,
                                            })
                                        }
                                    >
                                        REAL — Live IB Account (Bottom REAL section)
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() =>
                                            setValue("accountType", "DEMO", {
                                                shouldValidate: true,
                                            })
                                        }
                                    >
                                        DEMO — Trial / Demo Account (Top DEMO section)
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>

                        {/* Expiry Date */}
                        <div className="space-y-2">
                            <PremiumInput
                                label="Expiry Date (Optional)"
                                type="date"
                                {...register("expiryDate", {
                                    setValueAs: (v) =>
                                        v ? new Date(v) : undefined,
                                })}
                                icon={CalendarIcon}
                            />
                            <p className="text-xs text-gray-500">
                                Leave blank for Lifetime IB (column EXPIRY DATE stays blank on Sheet)
                            </p>
                        </div>

                        {/* Note */}
                        <div className="space-y-2">
                            <PremiumInput
                                label="Internal Note"
                                {...register("note")}
                            />
                        </div>
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            variant="outline"
                            size="smd"
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="font-bold"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            size="smd"
                            className="bg-gold hover:bg-amber-600 text-white font-bold border-none shadow-md shadow-amber-500/20"
                            disabled={isSubmitting}
                        >
                            {isSubmitting && (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            )}
                            Confirm Approve
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
