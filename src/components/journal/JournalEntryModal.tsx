"use client";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import JournalForm from "./JournalForm";

interface JournalEntryModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    entry: any; // Using any for now to match JournalForm's loose typing
}

export function JournalEntryModal({
    open,
    onOpenChange,
    entry,
}: JournalEntryModalProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl max-h-[90dvh] flex flex-col gap-0 overflow-hidden bg-gray-50 dark:bg-[#1E2028] border-none p-0">
                <DialogHeader className="sticky top-0 z-10 shrink-0 text-left px-4 py-3.5 pr-10 sm:px-6 sm:py-4 border-b border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#1E2028]">
                    <DialogTitle className="text-base sm:text-lg font-bold text-gray-800 dark:text-white truncate">
                        {entry ? "Edit Trade" : "Log New Trade"}
                    </DialogTitle>
                </DialogHeader>
                <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6">
                    <JournalForm
                        initialData={entry}
                        isEditMode={!!entry}
                        onCancel={() => onOpenChange(false)}
                        onSuccess={() => onOpenChange(false)}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}
