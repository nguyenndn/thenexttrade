"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Eye, EyeOff, Loader2, RectangleVertical, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import {
    PeriodReceiptCard,
    type PeriodReceiptAspect,
    type PeriodReceiptData,
    type ReceiptPeriodKind,
} from "./PeriodReceiptCard";

export interface SharePeriodModalProps {
    open: boolean;
    onClose: () => void;
    weekData?: PeriodReceiptData | null;
    monthData?: PeriodReceiptData | null;
    initialPeriod?: ReceiptPeriodKind;
    initialShowMoney?: boolean;
}

export function SharePeriodModal({
    open,
    onClose,
    weekData = null,
    monthData = null,
    initialPeriod,
    initialShowMoney = true,
}: SharePeriodModalProps) {
    const [selectedPeriod, setSelectedPeriod] = useState<ReceiptPeriodKind>(initialPeriod ?? (weekData ? "week" : "month"));
    const [aspectRatio, setAspectRatio] = useState<PeriodReceiptAspect>("4:5");
    const [showMoney, setShowMoney] = useState<boolean>(initialShowMoney);
    const [isCapturing, setIsCapturing] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (open) setSelectedPeriod(initialPeriod ?? (weekData ? "week" : "month"));
    }, [open, initialPeriod, weekData]);

    const hasBoth = Boolean(weekData && monthData);
    const baseData = selectedPeriod === "week" ? (weekData ?? monthData) : (monthData ?? weekData);
    if (!baseData) return null;

    const activeData: PeriodReceiptData = hasBoth ? baseData : { ...baseData, periodType: selectedPeriod };

    const handleDownload = async () => {
        if (!cardRef.current) return;
        try {
            setIsCapturing(true);
            const htmlToImage = await import("html-to-image");
            const dataUrl = await htmlToImage.toPng(cardRef.current, {
                quality: 1,
                pixelRatio: 3,
                backgroundColor: "#0B0E14",
                style: { margin: "0" },
            });
            const link = document.createElement("a");
            link.href = dataUrl;
            link.download = `TheNextTrade-${activeData.periodType}-${aspectRatio.replace(":", "x")}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            toast.success("Receipt image downloaded!");
        } catch (error: unknown) {
            toast.error(error instanceof Error ? error.message : "Failed to export PNG");
        } finally {
            setIsCapturing(false);
        }
    };

    const toggleClass = (active: boolean) =>
        active
            ? "bg-gold !text-white shadow-sm border-transparent hover:bg-amber-600 hover:!text-white"
            : "text-gray-600 dark:text-gray-300 border-transparent hover:bg-gray-100 dark:hover:bg-white/5";

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="max-w-2xl rounded-xl bg-white dark:bg-[#0D111C] border border-dashboard p-0 overflow-hidden">
                <VisuallyHidden>
                    <DialogTitle>Share Period Discipline Receipt</DialogTitle>
                    <DialogDescription>Customize period, layout ratio, and P&amp;L visibility before downloading PNG.</DialogDescription>
                </VisuallyHidden>

                <div className="px-4 sm:px-6 py-3.5 border-b border-dashboard flex items-center justify-between">
                    <h2 className="text-base sm:text-lg font-bold text-gray-800 dark:text-white">Share Discipline Receipt</h2>
                </div>

                <div className="p-4 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1 rounded-lg border border-dashboard bg-gray-50/80 dark:bg-[#151925] p-1">
                            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedPeriod("week")} className={`h-8 px-3 text-xs rounded-lg ${toggleClass(selectedPeriod === "week")}`}>
                                Week
                            </Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => setSelectedPeriod("month")} className={`h-8 px-3 text-xs rounded-lg ${toggleClass(selectedPeriod === "month")}`}>
                                Month
                            </Button>
                        </div>

                        <div className="flex items-center gap-1 rounded-lg border border-dashboard bg-gray-50/80 dark:bg-[#151925] p-1">
                            <Button type="button" variant="outline" size="sm" onClick={() => setAspectRatio("4:5")} className={`h-8 px-2.5 text-xs rounded-lg ${toggleClass(aspectRatio === "4:5")}`}>
                                <RectangleVertical size={13} />
                                Post 4:5
                            </Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => setAspectRatio("9:16")} className={`h-8 px-2.5 text-xs rounded-lg ${toggleClass(aspectRatio === "9:16")}`}>
                                <Smartphone size={13} />
                                Story 9:16
                            </Button>
                        </div>

                        <Button type="button" variant="outline" size="smd" onClick={() => setShowMoney((prev) => !prev)} aria-pressed={!showMoney} className="h-9 px-3 text-xs rounded-lg">
                            {showMoney ? <EyeOff size={14} /> : <Eye size={14} />}
                            {showMoney ? "Hide $ P&L" : "Show $ P&L"}
                        </Button>
                    </div>

                    <div className="flex justify-center rounded-xl bg-gray-100/80 dark:bg-[#151925] p-4 sm:p-6">
                        <div ref={cardRef} className="inline-block">
                            <PeriodReceiptCard data={activeData} aspectRatio={aspectRatio} showMoney={showMoney} />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-dashboard">
                        <Button type="button" variant="outline" size="smd" onClick={onClose} className="rounded-lg">Close</Button>
                        <Button type="button" variant="primary" size="smd" onClick={handleDownload} disabled={isCapturing} className="rounded-lg">
                            {isCapturing ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                            Download PNG
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
