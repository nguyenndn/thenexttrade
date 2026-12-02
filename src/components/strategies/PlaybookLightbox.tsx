"use client";

import { useState, useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface PlaybookLightboxProps {
    isOpen: boolean;
    images: string[];
    initialIndex?: number;
    title?: string;
    onClose: () => void;
}

function isSafeLightboxUrl(url: unknown): url is string {
    return (
        typeof url === "string" &&
        (url.startsWith("https://") ||
            url.startsWith("http://localhost") ||
            url.startsWith("http://127.0.0.1") ||
            (url.startsWith("/") && !url.startsWith("//")))
    );
}

export function PlaybookLightbox({
    isOpen,
    images,
    initialIndex = 0,
    title,
    onClose,
}: PlaybookLightboxProps) {
    const safeImages = images.filter(isSafeLightboxUrl);
    const [currentIndex, setCurrentIndex] = useState(initialIndex);
    const [scale, setScale] = useState(1);

    useEffect(() => {
        setCurrentIndex(Math.min(initialIndex, Math.max(0, safeImages.length - 1)));
        setScale(1);
    }, [initialIndex, isOpen, safeImages.length]);

    useEffect(() => {
        if (!isOpen || safeImages.length <= 1) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "ArrowLeft") {
                setCurrentIndex((prev) => (prev > 0 ? prev - 1 : safeImages.length - 1));
                setScale(1);
            } else if (e.key === "ArrowRight") {
                setCurrentIndex((prev) => (prev < safeImages.length - 1 ? prev + 1 : 0));
                setScale(1);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, safeImages.length]);

    const open = isOpen && safeImages.length > 0;
    if (!open) return null;

    const activeSrc = safeImages[currentIndex] || safeImages[0];
    const adjustScale = (delta: number) =>
        setScale((s) => Math.min(3, Math.max(0.5, Number((s + delta).toFixed(2)))));
    const handlePrev = () => {
        setCurrentIndex((prev) => (prev > 0 ? prev - 1 : safeImages.length - 1));
        setScale(1);
    };
    const handleNext = () => {
        setCurrentIndex((prev) => (prev < safeImages.length - 1 ? prev + 1 : 0));
        setScale(1);
    };

    return (
        <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
                <DialogPrimitive.Content
                    onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
                    className="fixed inset-0 z-[101] flex flex-col items-center justify-center p-3 sm:p-6 outline-none"
                >
                    <VisuallyHidden>
                        <DialogPrimitive.Title>{title || "Image Preview"}</DialogPrimitive.Title>
                        <DialogPrimitive.Description>
                            Full-screen zoomable chart preview ({currentIndex + 1} of {safeImages.length})
                        </DialogPrimitive.Description>
                    </VisuallyHidden>

                    <div className="w-full max-w-6xl max-h-[92dvh] flex flex-col items-center">
                        <div className="w-full flex items-center justify-between gap-2 text-white mb-3 px-1">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs sm:text-sm font-bold tracking-wide truncate">{title || "Chart Preview"}</span>
                                <span className="text-xs tabular-nums text-gray-300 bg-white/10 px-2 py-0.5 rounded-lg shrink-0">
                                    {currentIndex + 1} / {safeImages.length}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <Button type="button" variant="outline" size="icon" onClick={() => adjustScale(-0.25)} className="h-8 w-8 rounded-lg bg-white/10 border-white/20 text-white hover:bg-white/20" aria-label="Zoom out">
                                    <ZoomOut size={16} />
                                </Button>
                                <Button type="button" variant="outline" size="sm" onClick={() => setScale(1)} className="h-8 px-2.5 rounded-lg bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs font-bold tabular-nums" aria-label="Reset zoom">
                                    {`${Math.round(scale * 100)}%`}
                                </Button>
                                <Button type="button" variant="outline" size="icon" onClick={() => adjustScale(0.25)} className="h-8 w-8 rounded-lg bg-white/10 border-white/20 text-white hover:bg-white/20" aria-label="Zoom in">
                                    <ZoomIn size={16} />
                                </Button>
                                <Button type="button" variant="outline" size="icon" onClick={onClose} className="h-8 w-8 rounded-lg bg-white/10 border-white/20 text-white hover:bg-white/20" aria-label="Close preview">
                                    <X size={18} />
                                </Button>
                            </div>
                        </div>

                        <div
                            onWheel={(e) => { e.preventDefault(); adjustScale(e.deltaY < 0 ? 0.25 : -0.25); }}
                            className="relative w-full h-[78dvh] flex items-center justify-center overflow-auto rounded-xl bg-black/60 border border-white/15"
                        >
                            <img
                                src={activeSrc}
                                alt={`${title || "Chart"} ${currentIndex + 1}`}
                                onClick={() => setScale((s) => (s === 1 ? 1.75 : 1))}
                                style={{ transform: `scale(${scale})`, transformOrigin: "center center" }}
                                className={cn("max-h-full max-w-full object-contain transition-transform duration-200 select-none", scale > 1 ? "cursor-zoom-out" : "cursor-zoom-in")}
                            />

                            {safeImages.length > 1 && (
                                <>
                                    <Button type="button" variant="outline" size="icon" onClick={handlePrev} className="fixed left-4 sm:left-8 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-black/70 border border-white/25 text-white hover:bg-black/90 shadow-lg" aria-label="Previous image">
                                        <ChevronLeft size={22} />
                                    </Button>
                                    <Button type="button" variant="outline" size="icon" onClick={handleNext} className="fixed right-4 sm:right-8 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-black/70 border border-white/25 text-white hover:bg-black/90 shadow-lg" aria-label="Next image">
                                        <ChevronRight size={22} />
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
