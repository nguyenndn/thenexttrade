"use client";

import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/Dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { useState, useRef, useEffect } from "react";
import { TradeShareCard, type ShareCardEntry } from "./TradeShareCard";
import {
    Copy,
    Check,
    ChevronDown,
    CheckCircle2,
    Download,
    Loader2,
    ExternalLink,
    Lock,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "sonner";
import {
    updateShareSettings,
    type ShareMode,
} from "@/actions/journal-share-actions";
import { useDebounce } from "use-debounce";

interface ProfilePrivacySettings {
    showMoney?: boolean;
    showPercentMetrics?: boolean;
}

interface ShareTradeModalProps {
    open: boolean;
    onClose: () => void;
    entry: ShareCardEntry | null;
    onUpdated?: (updates: {
        shareMode: ShareMode;
        shareDescription: string;
    }) => void;
}

function normalizeShareMode(raw?: string | null): ShareMode {
    const lower = raw?.toLowerCase();
    if (lower === "basic" || lower === "full") {
        return lower;
    }
    return "private";
}

export function ShareTradeModal({
    open,
    onClose,
    entry,
    onUpdated,
}: ShareTradeModalProps) {
    const [profileSettings, setProfileSettings] =
        useState<ProfilePrivacySettings | null>(null);

    useEffect(() => {
        if (open) {
            fetch("/api/profile/settings")
                .then((res) => (res.ok ? res.json() : null))
                .then((data: ProfilePrivacySettings | null) => {
                    if (data) setProfileSettings(data);
                })
                .catch(() => {
                    // Fallback to safe defaults if profile settings request fails
                });
        }
    }, [open]);

    const initialMode = normalizeShareMode(entry?.shareMode);

    const [mode, setMode] = useState<ShareMode>(initialMode);
    const [description, setDescription] = useState(
        entry?.shareDescription || ""
    );
    const [descriptionOpen, setDescriptionOpen] = useState(
        !!entry?.shareDescription
    );
    const [copied, setCopied] = useState(false);

    // Debounce description to avoid too many DB calls
    const [debouncedDescription] = useDebounce(description, 1000);

    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);

    // Track what was last saved to detect real changes
    const savedModeRef = useRef<ShareMode>(initialMode);
    const savedDescRef = useRef<string>(entry?.shareDescription || "");
    const activeEntryIdRef = useRef<string | null>(entry?.id || null);

    // Reset local state and saved refs when switching to a different trade entry
    useEffect(() => {
        if (!entry?.id) return;
        if (activeEntryIdRef.current !== entry.id) {
            const nextMode = normalizeShareMode(entry.shareMode);
            const nextDesc = entry.shareDescription || "";
            activeEntryIdRef.current = entry.id;
            savedModeRef.current = nextMode;
            savedDescRef.current = nextDesc;
            setMode(nextMode);
            setDescription(nextDesc);
            setDescriptionOpen(!!nextDesc);
            setLastSaved(null);
        }
    }, [entry?.id, entry?.shareMode, entry?.shareDescription]);

    // Screenshot state
    const [isCapturing, setIsCapturing] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);

    const handleDownload = async () => {
        if (!cardRef.current || !entry) return;

        try {
            setIsCapturing(true);
            const htmlToImage = await import("html-to-image");
            const dataUrl = await htmlToImage.toPng(cardRef.current, {
                quality: 1,
                pixelRatio: 3,
                backgroundColor: document.documentElement.classList.contains(
                    "dark"
                )
                    ? "#1E2028"
                    : "#ffffff",
                style: {
                    margin: "0",
                },
            });

            const link = document.createElement("a");
            link.href = dataUrl;
            link.download = `Trade-${entry.symbol}-${entry.externalTicket || entry.id}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            toast.success("Trade image saved successfully!");
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Failed to capture image"
            );
        } finally {
            setIsCapturing(false);
        }
    };

    // Save on changes — compare against local refs instead of stale props
    useEffect(() => {
        if (
            open &&
            entry?.id &&
            activeEntryIdRef.current === entry.id &&
            (debouncedDescription !== savedDescRef.current ||
                mode !== savedModeRef.current)
        ) {
            setIsSaving(true);
            updateShareSettings(entry.id, {
                mode,
                description: debouncedDescription,
            }).then((res) => {
                setIsSaving(false);
                if (res.success) {
                    savedModeRef.current = mode;
                    savedDescRef.current = debouncedDescription;
                    setLastSaved(new Date());
                    onUpdated?.({
                        shareMode: mode,
                        shareDescription: debouncedDescription,
                    });
                } else {
                    toast.error(res.error || "Failed to update share settings");
                }
            });
        }
    }, [mode, debouncedDescription, entry?.id, open, onUpdated]);

    if (!entry) return null;

    const isPrivate = mode === "private";
    const previewVariant: "basic" | "full" = mode === "basic" ? "basic" : "full";

    const shareUrl =
        typeof window !== "undefined" && entry.id
            ? `${window.location.origin}/share/${entry.id}`
            : "";

    const handleCopy = () => {
        if (isPrivate) {
            toast.error("Select Basic or Full mode to enable share link.");
            return;
        }
        navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        toast.success("Link copied to clipboard!");
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl rounded-xl bg-white dark:bg-[#0D111C] border border-dashboard p-0 overflow-hidden">
                <VisuallyHidden>
                    <DialogTitle>Share Trade</DialogTitle>
                    <DialogDescription>
                        Share your trade details securely.
                    </DialogDescription>
                </VisuallyHidden>

                {/* Header */}
                <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-dashboard flex items-center justify-between bg-white dark:bg-[#0D111C]">
                    <h2 className="text-lg font-bold text-gray-700 dark:text-white">
                        Share Your Trade
                    </h2>
                </div>

                <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-h-[85vh] overflow-y-auto">
                    {/* Controls Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <span className="text-sm font-bold text-gray-600 uppercase tracking-wider">
                            Visibility &amp; Preview
                        </span>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            <Button
                                variant="outline"
                                size="smd"
                                onClick={handleDownload}
                                disabled={isCapturing}
                                className="font-bold text-gray-700 dark:text-gray-300 border-dashboard hover:bg-gray-100 dark:hover:bg-white/5 transition-all flex items-center gap-2 rounded-lg"
                            >
                                {isCapturing ? (
                                    <Loader2
                                        size={16}
                                        className="animate-spin"
                                    />
                                ) : (
                                    <Download size={16} />
                                )}
                                Download
                            </Button>
                            <div className="flex items-center justify-center gap-1 bg-gray-50/80 dark:bg-[#151925] border border-dashboard p-1 rounded-lg">
                                <Button
                                    variant="outline"
                                    onClick={() => setMode("private")}
                                    className={`rounded-lg font-bold transition-all h-8 px-2.5 sm:px-3 text-xs flex items-center gap-1.5 ${mode === "private" ? "bg-slate-800 dark:bg-slate-700 !text-white shadow-sm border-transparent hover:bg-slate-900 hover:!text-white" : "text-gray-600 dark:text-gray-300 hover:text-gray-800 border-transparent dark:hover:text-white hover:bg-transparent"}`}
                                >
                                    <Lock size={12} />
                                    <span>
                                        Private
                                        <span className="hidden sm:inline">
                                            {" "}
                                            (Link Disabled)
                                        </span>
                                    </span>
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setMode("basic")}
                                    className={`rounded-lg font-bold transition-all h-8 px-3 text-xs ${mode === "basic" ? "bg-gold !text-white shadow-sm border-transparent hover:bg-amber-600 hover:!text-white" : "text-gray-600 dark:text-gray-300 hover:text-gray-800 border-transparent dark:hover:text-white hover:bg-transparent"}`}
                                >
                                    Basic
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setMode("full")}
                                    className={`rounded-lg font-bold transition-all h-8 px-3 text-xs ${mode === "full" ? "bg-gold !text-white shadow-sm border-transparent hover:bg-amber-600 hover:!text-white" : "text-gray-600 dark:text-gray-300 hover:text-gray-800 border-transparent dark:hover:text-white hover:bg-transparent"}`}
                                >
                                    Full
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Card Preview Area */}
                    <div
                        className="flex justify-center p-4 sm:p-5 w-full rounded-xl bg-gray-50/80 dark:bg-[#151925]"
                        ref={cardRef}
                    >
                        <TradeShareCard
                            entry={{
                                ...entry,
                                showMoney: profileSettings
                                    ? Boolean(profileSettings.showMoney)
                                    : false,
                                showPercentMetrics: profileSettings
                                    ? profileSettings.showPercentMetrics !== false
                                    : true,
                            }}
                            variant={previewVariant}
                            className="max-w-none shadow-xl"
                        />
                    </div>

                    {/* Add Description Accordion */}
                    <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard overflow-hidden transition-all duration-300 shadow-sm">
                        <Button
                            variant="outline"
                            aria-expanded={descriptionOpen}
                            onClick={() => setDescriptionOpen(!descriptionOpen)}
                            className="w-full flex items-center justify-between p-4 h-auto border-none bg-gray-50/80 dark:bg-[#151925] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors rounded-none"
                        >
                            <span className="text-sm font-bold text-gray-700 dark:text-gray-300">
                                Add Description (Optional)
                            </span>
                            <div
                                className={`transition-transform duration-300 ${descriptionOpen ? "rotate-180" : ""}`}
                            >
                                <ChevronDown
                                    size={16}
                                    className="text-gray-500"
                                />
                            </div>
                        </Button>

                        <div
                            className={`grid transition-all duration-300 ease-in-out ${descriptionOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                        >
                            <div className="overflow-hidden">
                                <div className="p-4 relative bg-white dark:bg-[#1E2028] border-t border-dashboard">
                                    <textarea
                                        aria-label="Trade description"
                                        className="w-full p-3.5 rounded-lg bg-gray-50/80 dark:bg-[#151925] border border-dashboard dark:border-white/10 text-gray-900 dark:text-white focus:border-primary focus:ring-2 focus:ring-primary/30 focus:outline-none resize-none transition-all shadow-sm text-sm font-medium"
                                        rows={3}
                                        value={description}
                                        onChange={(e) =>
                                            setDescription(e.target.value)
                                        }
                                    ></textarea>
                                    <div className="absolute bottom-6 right-6 pointer-events-none">
                                        {isSaving ? (
                                            <span className="text-xs text-gray-600 font-medium px-2 py-1 rounded-lg bg-white/80 dark:bg-[#1E2028]/90 backdrop-blur-sm shadow-sm flex items-center gap-1 border border-dashboard">
                                                Saving...
                                            </span>
                                        ) : lastSaved ? (
                                            <div className="bg-white/90 dark:bg-[#1E2028]/90 backdrop-blur-sm rounded-full p-0.5 shadow-sm border border-green-100 dark:border-green-500/20">
                                                <CheckCircle2
                                                    size={16}
                                                    className="text-green-500"
                                                />
                                            </div>
                                        ) : null}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Share Link Section */}
                    <div className="space-y-3">
                        <label className="text-sm font-bold text-gray-700 dark:text-gray-300">
                            Share Link
                        </label>
                        {isPrivate ? (
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-dashboard bg-gray-50/80 dark:bg-[#151925] px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                                <div className="flex items-center gap-2">
                                    <Lock
                                        size={16}
                                        className="text-gray-500 shrink-0"
                                    />
                                    <span>
                                        This trade is currently{" "}
                                        <strong className="font-semibold text-gray-800 dark:text-white">
                                            Private
                                        </strong>
                                        . Select{" "}
                                        <strong className="font-semibold text-gray-800 dark:text-white">
                                            Basic
                                        </strong>{" "}
                                        or{" "}
                                        <strong className="font-semibold text-gray-800 dark:text-white">
                                            Full
                                        </strong>{" "}
                                        above to enable a public share link.
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="relative group">
                                <input
                                    readOnly
                                    aria-label="Share link URL"
                                    value={shareUrl}
                                    className="w-full bg-gray-50/80 dark:bg-[#151925] border border-dashboard rounded-lg pl-4 pr-24 py-3 text-sm text-gray-600 dark:text-gray-300 font-mono tabular-nums focus:outline-none focus:border-gold transition-colors"
                                />
                                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                                    <Button
                                        onClick={handleCopy}
                                        variant="outline"
                                        aria-label="Copy link"
                                        className="h-9 w-9 p-0 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-gray-300"
                                        title="Copy link"
                                    >
                                        {copied ? (
                                            <Check
                                                size={16}
                                                className="text-green-500"
                                            />
                                        ) : (
                                            <Copy size={16} />
                                        )}
                                    </Button>
                                    <Button
                                        onClick={() =>
                                            window.open(shareUrl, "_blank")
                                        }
                                        variant="outline"
                                        aria-label="Preview share link"
                                        className="h-9 w-9 p-0 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-gray-300"
                                        title="Preview"
                                    >
                                        <ExternalLink size={16} />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-between pt-4 border-t border-dashboard">
                        <div className="text-sm text-gray-600 dark:text-gray-400 italic">
                            {isSaving
                                ? "Saving changes..."
                                : lastSaved
                                  ? "Changes saved"
                                  : ""}
                        </div>
                        <Button
                            onClick={onClose}
                            size="smd"
                            className="font-bold rounded-lg"
                        >
                            Done
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
