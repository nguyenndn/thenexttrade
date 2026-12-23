"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import type {
    IbTraderPaginatedResult,
    IbTraderFilters,
} from "@/lib/admin/ib/ib-monitor.types";
import {
    adminSendSetupReminderAction,
    adminBulkExtendGracePeriodAction,
    adminBulkSendSetupReminderAction,
} from "@/actions/admin-ib";
import { impersonateUserAction } from "@/actions/admin-impersonate";
import { revokeProAccess } from "@/actions/vip-request";
import { TradersKpiGrid } from "@/components/admin/ib/traders/TradersKpiGrid";
import { TradersFilterBar } from "@/components/admin/ib/traders/TradersFilterBar";
import { TradersTable } from "@/components/admin/ib/traders/TradersTable";
import { TradersBulkBar } from "@/components/admin/ib/traders/TradersBulkBar";

interface Props {
    initialData: IbTraderPaginatedResult;
    currentFilters: IbTraderFilters;
}

export function TraderMonitorClient({ initialData, currentFilters }: Props) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();

    const [expandedUserIds, setExpandedUserIds] = useState<Set<string>>(new Set());
    const [searchInputValue, setSearchInputValue] = useState(currentFilters.q || "");
    const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
    const [isBulkGraceOpen, setIsBulkGraceOpen] = useState(false);
    const [bulkGraceDays, setBulkGraceDays] = useState<number>(7);
    const [isBulkReminderOpen, setIsBulkReminderOpen] = useState(false);
    const [isBulkProcessing, setIsBulkProcessing] = useState(false);

    useEffect(() => {
        setSearchInputValue(currentFilters.q || "");
    }, [currentFilters.q]);

    const toggleSelectAll = () => {
        if (selectedUserIds.size === initialData.rows.length && initialData.rows.length > 0) {
            setSelectedUserIds(new Set());
        } else {
            setSelectedUserIds(new Set(initialData.rows.map((r) => r.userId)));
        }
    };

    const toggleSelectUser = (userId: string) => {
        setSelectedUserIds((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    };

    const toggleExpand = (userId: string) => {
        setExpandedUserIds((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    };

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
        setSelectedUserIds(new Set());
        startTransition(() => {
            router.push(`${pathname}?${params.toString()}`);
        });
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        updateFilterParams({ q: searchInputValue.trim() });
    };

    const handleImpersonate = async (userId: string, userName: string) => {
        toast.loading(`Starting impersonation session for ${userName}...`);
        const res = await impersonateUserAction(userId);
        toast.dismiss();
        if (res.success) {
            toast.success(`Switched view to ${res.targetName || userName}`);
            router.push("/dashboard");
            router.refresh();
        } else {
            toast.error(res.error || "Failed to impersonate user");
        }
    };

    const handleRevokePro = (userId: string) => {
        startTransition(async () => {
            const res = await revokeProAccess(userId);
            if (res.success) {
                toast.success("VIP Access revoked");
                router.refresh();
            } else {
                toast.error(res.error || "Failed to revoke VIP");
            }
        });
    };

    const handleSendReminder = (userId: string, productSlug: string) => {
        startTransition(async () => {
            const res = await adminSendSetupReminderAction({
                targetUserId: userId,
                productSlug,
            });
            if (res.success) {
                toast.success("Setup reminder sent");
            } else {
                toast.error(res.error || "Failed to send reminder");
            }
        });
    };

    const handleBulkExtendGrace = async () => {
        if (selectedUserIds.size === 0) return;
        setIsBulkProcessing(true);
        const res = await adminBulkExtendGracePeriodAction({
            userIds: Array.from(selectedUserIds),
            days: bulkGraceDays,
        });
        setIsBulkProcessing(false);
        setIsBulkGraceOpen(false);
        if (res.success) {
            toast.success(`Grace period extended by ${bulkGraceDays} days for ${res.count} traders`);
            setSelectedUserIds(new Set());
            router.refresh();
        } else {
            toast.error(res.error || "Failed to extend grace period");
        }
    };

    const handleBulkSendReminder = async () => {
        if (selectedUserIds.size === 0) return;
        setIsBulkProcessing(true);
        const res = await adminBulkSendSetupReminderAction({
            userIds: Array.from(selectedUserIds),
            productSlug: "goldscalperninja",
        });
        setIsBulkProcessing(false);
        setIsBulkReminderOpen(false);
        if (res.success) {
            toast.success(`Setup reminders sent to ${res.count} traders`);
            setSelectedUserIds(new Set());
        } else {
            toast.error(res.error || "Failed to send setup reminders");
        }
    };

    const { summary, rows, page, pageSize, totalPages, total } = initialData;

    return (
        <div className="space-y-6">
            <TradersKpiGrid summary={summary} />

            <TradersFilterBar
                currentFilters={currentFilters}
                searchInputValue={searchInputValue}
                onSearchInputChange={setSearchInputValue}
                onSearchSubmit={handleSearchSubmit}
                onUpdateFilters={updateFilterParams}
            />

            <TradersTable
                rows={rows}
                page={page}
                pageSize={pageSize}
                totalPages={totalPages}
                total={total}
                isPending={isPending}
                sort={currentFilters.sort || "NEWEST"}
                onSortChange={(sort) => updateFilterParams({ sort })}
                selectedUserIds={selectedUserIds}
                expandedUserIds={expandedUserIds}
                onToggleSelectAll={toggleSelectAll}
                onToggleSelectUser={toggleSelectUser}
                onToggleExpand={toggleExpand}
                onImpersonate={handleImpersonate}
                onRevokePro={handleRevokePro}
                onSendReminder={handleSendReminder}
                onPageChange={(nextPage) => updateFilterParams({ page: String(nextPage) })}
                onPageSizeChange={(nextSize) =>
                    updateFilterParams({ pageSize: String(nextSize), page: "1" })
                }
            />

            <TradersBulkBar
                selectedCount={selectedUserIds.size}
                isBulkGraceOpen={isBulkGraceOpen}
                bulkGraceDays={bulkGraceDays}
                isBulkReminderOpen={isBulkReminderOpen}
                isBulkProcessing={isBulkProcessing}
                onOpenBulkGrace={(days) => {
                    setBulkGraceDays(days);
                    setIsBulkGraceOpen(true);
                }}
                onCloseBulkGrace={() => setIsBulkGraceOpen(false)}
                onConfirmBulkGrace={handleBulkExtendGrace}
                onOpenBulkReminder={() => setIsBulkReminderOpen(true)}
                onCloseBulkReminder={() => setIsBulkReminderOpen(false)}
                onConfirmBulkReminder={handleBulkSendReminder}
                onClearSelection={() => setSelectedUserIds(new Set())}
            />
        </div>
    );
}
