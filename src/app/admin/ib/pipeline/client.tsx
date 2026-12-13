"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
    approveVipRequest,
    deleteVipRequest,
    rejectVipRequest,
    verifyExnessVipRequestAdmin,
} from "@/actions/vip-request";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PaginationControl } from "@/components/ui/PaginationControl";
import {
    PipelineKpiCards,
    type PipelineStats,
} from "@/components/admin/ib/pipeline/PipelineKpiCards";
import { PipelineFiltersBar } from "@/components/admin/ib/pipeline/PipelineFiltersBar";
import { PipelineTable } from "@/components/admin/ib/pipeline/PipelineTable";
import { PipelineRejectModal } from "@/components/admin/ib/pipeline/PipelineRejectModal";
import { ALLOWED_PAGE_SIZES } from "@/lib/admin/ib/ib-monitor.constants";
import type { IbPipelineItem } from "@/lib/admin/ib/ib-monitor.types";

interface Props {
    items: IbPipelineItem[];
    total: number;
    page: number;
    pageSize: number;
    stats: PipelineStats | null;
    currentParams: Record<string, string | undefined>;
}

const FILTER_PARAM_KEYS = [
    "q",
    "status",
    "broker",
    "registrationType",
    "stage",
    "product",
    "accountHealth",
    "capitalBand",
    "minAgeHours",
    "maxAgeHours",
] as const;

export function VipPipelineClient({
    items,
    total,
    page,
    pageSize,
    stats,
    currentParams,
}: Props) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();

    const [searchInputValue, setSearchInputValue] = useState(
        currentParams.q || ""
    );
    const [rejectModalId, setRejectModalId] = useState<string | null>(null);
    const [rejectReason, setRejectReason] = useState("");
    const [deleteModalId, setDeleteModalId] = useState<string | null>(null);
    const [verifyingExnessId, setVerifyingExnessId] = useState<string | null>(
        null
    );

    useEffect(() => {
        setSearchInputValue(currentParams.q || "");
    }, [currentParams.q]);

    const updateFilterParams = (updates: Record<string, string | null>) => {
        const params = new URLSearchParams(searchParams.toString());
        Object.entries(updates).forEach(([key, val]) => {
            if (val === null || val === "" || val === "ALL") {
                params.delete(key);
            } else {
                params.set(key, val);
            }
        });
        if (!("page" in updates)) {
            params.set("page", "1");
        }
        startTransition(() => {
            const query = params.toString();
            router.push(query ? `${pathname}?${query}` : pathname);
        });
    };

    const handleResetFilters = () => {
        setSearchInputValue("");
        const resets: Record<string, string | null> = { page: null };
        for (const key of FILTER_PARAM_KEYS) {
            resets[key] = null;
        }
        updateFilterParams(resets);
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        updateFilterParams({ q: searchInputValue.trim() });
    };

    const handleClearSearch = () => {
        setSearchInputValue("");
        updateFilterParams({ q: null });
    };

    const handleApprove = (requestId: string) => {
        startTransition(async () => {
            const result = await approveVipRequest(requestId);
            if (result.success) {
                toast.success("VIP request approved & Pro access granted");
                router.refresh();
            } else {
                toast.error(result.error || "Failed to approve request.");
            }
        });
    };

    const handleVerifyExness = async (requestId: string) => {
        setVerifyingExnessId(requestId);
        try {
            const result = await verifyExnessVipRequestAdmin(requestId);
            if (result.outcome === "APPROVED") {
                toast.success(
                    result.message ||
                        "Exness IB verified — VIP request approved & Pro access granted"
                );
            } else if (result.outcome === "NOT_FOUND") {
                toast.warning("Exness API: NOT FOUND — status kept as PENDING");
            } else if (result.outcome === "SKIPPED") {
                toast.warning(result.message || "Exness verification skipped.");
            } else {
                toast.error(
                    result.message || "Failed to verify Exness account"
                );
            }
            router.refresh();
        } catch {
            toast.error("Failed to verify Exness account");
        } finally {
            setVerifyingExnessId(null);
        }
    };

    const handleCloseRejectModal = () => {
        setRejectModalId(null);
        setRejectReason("");
    };

    const handleReject = (requestId: string) => {
        startTransition(async () => {
            const result = await rejectVipRequest(
                requestId,
                rejectReason.trim() || undefined
            );
            if (result.success) {
                toast.success("Request rejected");
                handleCloseRejectModal();
                router.refresh();
            } else {
                toast.error(result.error || "Failed to reject request");
            }
        });
    };

    const handleDelete = () => {
        if (!deleteModalId) return;
        startTransition(async () => {
            const result = await deleteVipRequest(deleteModalId);
            if (result.success) {
                toast.success("Request deleted");
                setDeleteModalId(null);
                router.refresh();
            } else {
                toast.error(result.error || "Failed to delete");
            }
        });
    };

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return (
        <div className="space-y-6">
            {stats && (
                <PipelineKpiCards
                    stats={stats}
                    activeStatus={currentParams.status}
                    onSelectStatus={(status) =>
                        updateFilterParams({ status })
                    }
                />
            )}

            <PipelineFiltersBar
                currentParams={currentParams}
                searchInputValue={searchInputValue}
                onSearchInputChange={setSearchInputValue}
                onSearchSubmit={handleSearchSubmit}
                onClearSearch={handleClearSearch}
                onUpdateFilters={updateFilterParams}
                onResetAll={handleResetFilters}
            />

            <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-gray-200 dark:border-white/10 shadow-sm overflow-hidden">
                <PipelineTable
                    items={items}
                    isPending={isPending}
                    verifyingExnessId={verifyingExnessId}
                    onApprove={handleApprove}
                    onVerifyExness={handleVerifyExness}
                    onOpenReject={(id) => {
                        setRejectReason("");
                        setRejectModalId(id);
                    }}
                    onOpenDelete={(id) => setDeleteModalId(id)}
                />

                {total > 0 && (
                    <div className="border-t border-gray-100 dark:border-white/10 px-4 bg-gray-50/40 dark:bg-white/[0.01]">
                        <PaginationControl
                            currentPage={page}
                            totalPages={totalPages}
                            pageSize={pageSize}
                            totalItems={total}
                            pageSizeOptions={[...ALLOWED_PAGE_SIZES]}
                            itemName="requests"
                            onPageChange={(nextPage) =>
                                updateFilterParams({ page: String(nextPage) })
                            }
                            onPageSizeChange={(nextSize) =>
                                updateFilterParams({
                                    pageSize:
                                        nextSize === 25
                                            ? null
                                            : String(nextSize),
                                    page: "1",
                                })
                            }
                        />
                    </div>
                )}
            </div>

            <PipelineRejectModal
                requestId={rejectModalId}
                reason={rejectReason}
                isPending={isPending}
                onReasonChange={setRejectReason}
                onClose={handleCloseRejectModal}
                onConfirm={handleReject}
            />

            <ConfirmDialog
                isOpen={!!deleteModalId}
                title="Delete Request"
                description="Are you sure you want to delete this VIP request? Associated entitlements will be removed."
                confirmText="Delete"
                isLoading={isPending}
                onConfirm={handleDelete}
                onCancel={() => setDeleteModalId(null)}
            />
        </div>
    );
}
