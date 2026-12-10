"use client";

import { CalendarPlus, BellRing } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface TradersBulkBarProps {
    selectedCount: number;
    isBulkGraceOpen: boolean;
    bulkGraceDays: number;
    isBulkReminderOpen: boolean;
    isBulkProcessing: boolean;
    onOpenBulkGrace: (days: number) => void;
    onCloseBulkGrace: () => void;
    onConfirmBulkGrace: () => void;
    onOpenBulkReminder: () => void;
    onCloseBulkReminder: () => void;
    onConfirmBulkReminder: () => void;
    onClearSelection: () => void;
}

export function TradersBulkBar({
    selectedCount,
    isBulkGraceOpen,
    bulkGraceDays,
    isBulkReminderOpen,
    isBulkProcessing,
    onOpenBulkGrace,
    onCloseBulkGrace,
    onConfirmBulkGrace,
    onOpenBulkReminder,
    onCloseBulkReminder,
    onConfirmBulkReminder,
    onClearSelection,
}: TradersBulkBarProps) {
    return (
        <>
            {selectedCount > 0 && (
                <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:inset-x-auto lg:bottom-6 lg:left-1/2 lg:-translate-x-1/2 z-40 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 bg-gray-950/95 dark:bg-[#0D111C]/95 backdrop-blur-md border border-gray-800 dark:border-white/10 px-5 py-3 rounded-xl shadow-2xl text-white animate-in fade-in slide-in-from-bottom-4 duration-200">
                    <div className="flex items-center gap-2 pb-2 border-b sm:pb-0 sm:border-b-0 sm:pr-3 sm:border-r border-gray-800 dark:border-white/10 text-xs font-bold tabular-nums">
                        <span className="h-2 w-2 rounded-full bg-primary animate-pulse shrink-0" />
                        <span>
                            {selectedCount} {selectedCount === 1 ? "trader" : "traders"} selected
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs font-bold gap-1.5 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 rounded-lg"
                            onClick={() => onOpenBulkGrace(7)}
                        >
                            <CalendarPlus size={13} />
                            Extend Grace (+7d)
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs font-bold gap-1.5 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 rounded-lg"
                            onClick={() => onOpenBulkGrace(14)}
                        >
                            <CalendarPlus size={13} />
                            Extend Grace (+14d)
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs font-bold gap-1.5 border-gold/30 text-amber-400 hover:bg-gold/10 rounded-lg"
                            onClick={onOpenBulkReminder}
                        >
                            <BellRing size={13} />
                            Send Setup Reminder
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs text-gray-400 hover:text-white rounded-lg"
                            onClick={onClearSelection}
                        >
                            Clear
                        </Button>
                    </div>
                </div>
            )}

            <ConfirmDialog
                isOpen={isBulkGraceOpen}
                title="Bulk Extend Grace Period"
                description={`Are you sure you want to extend the temporary VIP Grace Period by ${bulkGraceDays} days for all ${selectedCount} selected trader(s)?`}
                confirmText={`Extend +${bulkGraceDays} Days`}
                cancelText="Cancel"
                isLoading={isBulkProcessing}
                onConfirm={onConfirmBulkGrace}
                onCancel={onCloseBulkGrace}
            />

            <ConfirmDialog
                isOpen={isBulkReminderOpen}
                title="Bulk Send Setup Reminder"
                description={`Send a sync setup reminder notification to ${selectedCount} selected trader(s) with instructions to sync MetaTrader 5 via Cloud Sync or Trade Manager?`}
                confirmText="Send Reminders"
                cancelText="Cancel"
                isLoading={isBulkProcessing}
                onConfirm={onConfirmBulkReminder}
                onCancel={onCloseBulkReminder}
            />
        </>
    );
}
