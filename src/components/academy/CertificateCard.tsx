"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Lock, Share2, Award, Crown, Eye, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { CertificateTemplate } from "./CertificateTemplate";
import { CertificateShareScale } from "./CertificateShareScale";
import { CertificateShareModal } from "./CertificateShareModal";
import { cn } from "@/lib/utils";
import { SPRING_SOFT, backdropVariants, panelVariants } from "@/lib/animations";

interface CertificateCardProps {
    levelTitle: string;
    levelOrder: number;
    levelDescription: string | null;
    isEarned: boolean;
    score: number | null;
    earnedAt: string | null;
    passedQuizzes: number;
    totalQuizzes: number;
    userName: string;
    variant?: "level" | "master";
    shareUrl?: string;
}

const LEVEL_GRADIENT = { from: "#00C888", to: "#0d9488" };
const MASTER_GRADIENT = { from: "#FBBF24", to: "#D97706" };

export function CertificateCard({
    levelTitle,
    levelOrder,
    levelDescription,
    isEarned,
    score,
    earnedAt,
    passedQuizzes,
    totalQuizzes,
    userName,
    variant = "level",
    shareUrl,
}: CertificateCardProps) {
    const isMaster = variant === "master";
    const gradient = isMaster ? MASTER_GRADIENT : LEVEL_GRADIENT;
    const [showPreview, setShowPreview] = useState(false);
    const [showShare, setShowShare] = useState(false);
    const templateRef = useRef<HTMLDivElement>(null);
    const [downloading, setDownloading] = useState(false);

    // Body scroll lock while the certificate preview overlay is open.
    useEffect(() => {
        if (showPreview) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
    }, [showPreview]);

    const handleDownload = async () => {
        // Open preview if not already open so template is rendered
        if (!showPreview) {
            setShowPreview(true);
            setDownloading(true);
            return; // useEffect will trigger download after render
        }
        await captureAndDownload();
    };

    const captureAndDownload = async () => {
        // Wait for images to load
        await new Promise((r) => setTimeout(r, 500));

        if (!templateRef.current) {
            toast.error("Template not ready");
            return;
        }
        const el = templateRef.current.querySelector(
            "#certificate-template"
        ) as HTMLElement;
        if (!el) {
            toast.error("Template not found");
            return;
        }

        try {
            const htmlToImage = await import("html-to-image");
            const dataUrl = await htmlToImage.toPng(el, {
                quality: 1,
                pixelRatio: 2,
                backgroundColor: isMaster ? "#1a1408" : "#0c1220",
            });
            const link = document.createElement("a");
            link.download = isMaster
                ? `TheNextTrade-Master-Certificate.png`
                : `TheNextTrade-Certificate-Level${levelOrder}.png`;
            link.href = dataUrl;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            toast.success("Certificate downloaded!");
        } catch {
            toast.error("Failed to download certificate");
        }
        setDownloading(false);
    };

    // Auto-download when modal opens for download
    useEffect(() => {
        if (downloading && showPreview) {
            captureAndDownload();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [downloading, showPreview]);

    const handleShare = () => {
        // When a public share URL exists, open the share modal (copy-link + QR).
        if (shareUrl) {
            setShowShare(true);
            return;
        }
        // Fallback: no share URL — copy the legacy share text.
        const text = isMaster
            ? `I just completed the entire TheNextTrade Academy program with a ${score}% average score! Master Trader Certified! #ForexTrading #TheNextTrade`
            : `I just earned my Level ${levelOrder}: ${levelTitle} certificate on TheNextTrade Academy with a ${score}% score! #ForexTrading #TheNextTrade`;
        if (navigator.share) {
            navigator.share({ text }).catch(() => {});
        } else {
            navigator.clipboard.writeText(text);
            toast.success("Share text copied to clipboard!");
        }
    };

    // Earned state
    const [tilt, setTilt] = useState({ x: 50, y: 50, isHovered: false });

    if (!isEarned) {
        const progress =
            totalQuizzes > 0 ? (passedQuizzes / totalQuizzes) * 100 : 0;
        return (
            <div className="relative bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard shadow-sm p-6 opacity-70">
                <div className="absolute top-4 right-4">
                    <Lock size={18} className="text-gray-400" />
                </div>
                <div className="mb-4">
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                        Level {levelOrder}
                    </span>
                    <h3 className="text-lg font-bold text-gray-600 dark:text-gray-400 mt-1">
                        {levelTitle}
                    </h3>
                    {levelDescription && (
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                            {levelDescription}
                        </p>
                    )}
                </div>
                <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>
                            {passedQuizzes}/{totalQuizzes} quizzes passed
                        </span>
                        <span>{Math.round(progress)}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gray-300 dark:bg-white/20 rounded-full transition-all duration-500"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </div>
            </div>
        );
    }

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const card = e.currentTarget;
        const box = card.getBoundingClientRect();
        const mouseX = e.clientX - box.left;
        const mouseY = e.clientY - box.top;

        setTilt({
            x: Math.round((mouseX / box.width) * 100),
            y: Math.round((mouseY / box.height) * 100),
            isHovered: true,
        });
    };

    const handleMouseLeave = () => {
        setTilt({ x: 50, y: 50, isHovered: false });
    };

    return (
        <>
            <div
                className="relative rounded-xl overflow-hidden shadow-lg group select-none cursor-pointer"
                style={{
                    background: `linear-gradient(to bottom right, ${gradient.from}, ${gradient.to})`,
                    transform: tilt.isHovered ? "scale(1.02)" : "scale(1)",
                    transition:
                        "transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), shadow 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
            >
                {/* Shiny Holographic Overlay */}
                <div
                    className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-30 transition-opacity duration-300 z-20"
                    style={{
                        background: `radial-gradient(circle at ${tilt.x}% ${tilt.y}%, rgba(255,255,255,0.4) 0%, transparent 60%)`,
                        mixBlendMode: "overlay",
                    }}
                />

                {/* Decorative glow */}
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-[60px] pointer-events-none" />
                <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-white/5 rounded-full blur-[40px] pointer-events-none" />

                <div className="relative z-10 p-6 text-white">
                    {/* Award icon — gold, top-right */}
                    <div
                        className={cn(
                            "absolute top-4 right-4 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:scale-110",
                            isMaster
                                ? "w-12 h-12 bg-white/20 shadow-lg shadow-white/10"
                                : "w-10 h-10 bg-yellow-400/90 shadow-md shadow-yellow-500/30"
                        )}
                    >
                        {isMaster ? (
                            <Crown size={24} className="text-white" />
                        ) : (
                            <Award size={20} className="text-white" />
                        )}
                    </div>

                    {/* Title — centered, bold */}
                    <div className="text-center mb-4 px-10 sm:px-12">
                        <span className="text-[10px] font-bold uppercase tracking-widest opacity-80 block">
                            {isMaster
                                ? "ALL LEVELS COMPLETED"
                                : `Level ${levelOrder}`}
                        </span>
                        <h3
                            className={cn(
                                "font-black mt-1 leading-tight",
                                isMaster ? "text-2xl text-amber-200" : "text-xl"
                            )}
                        >
                            {isMaster ? "Master Trader" : levelTitle}
                        </h3>
                    </div>

                    <div className="flex items-center justify-center gap-6 text-sm mb-4">
                        <div>
                            <span className="text-white/60 text-xs">Score</span>
                            <p className="font-black text-xl">{score}%</p>
                        </div>
                        <div className="h-8 w-px bg-white/20" />
                        <div>
                            <span className="text-white/60 text-xs">
                                Earned
                            </span>
                            <p className="font-bold text-sm">
                                {earnedAt
                                    ? new Date(earnedAt).toLocaleDateString(
                                          "en-US",
                                          {
                                              month: "short",
                                              day: "numeric",
                                              year: "numeric",
                                          }
                                      )
                                    : ""}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 mt-1">
                        <Button
                            variant="ghost"
                            onClick={() => setShowPreview(true)}
                            className="flex-1 py-2.5 px-2.5 text-xs sm:px-4 sm:text-sm rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-sm"
                        >
                            <Eye size={14} /> Preview
                        </Button>
                        <Button
                            variant="ghost"
                            onClick={handleDownload}
                            className="flex-1 py-2.5 px-2.5 text-xs sm:px-4 sm:text-sm rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur-sm"
                        >
                            <Download size={14} /> Download
                        </Button>
                        <Button
                            variant="ghost"
                            onClick={handleShare}
                            aria-label="Share certificate"
                            className="py-2.5 px-2.5 text-xs sm:px-4 sm:text-sm rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-sm self-stretch"
                        >
                            <Share2 size={14} />
                        </Button>
                    </div>
                </div>
            </div>

            {/* Preview Modal */}
            <AnimatePresence>
                {showPreview && (
                <motion.div
                    variants={backdropVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={{ type: "tween", duration: 0.2 }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4"
                    onClick={() => setShowPreview(false)}
                >
                    <motion.div
                        variants={panelVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={SPRING_SOFT}
                        className="relative w-full max-w-[95vw] xl:max-w-[1200px] max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-2xl shadow-2xl bg-white dark:bg-[#1E2028]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal header */}
                        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-3 sm:px-6 py-3 bg-gray-100 dark:bg-[#151925] backdrop-blur-sm border-b border-dashboard">
                            <h3 className="text-gray-800 dark:text-white font-bold text-xs sm:text-sm truncate min-w-0">
                                {isMaster
                                    ? "Master Trader Certificate Preview"
                                    : `Certificate Preview — Level ${levelOrder}`}
                            </h3>
                            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                <Button
                                    type="button"
                                    variant="primary"
                                    size="sm"
                                    onClick={handleDownload}
                                    className={cn(
                                        "flex items-center gap-1.5 sm:gap-2 text-white font-bold h-8 px-2.5 sm:px-3 text-xs",
                                        isMaster
                                            ? "bg-amber-600 hover:bg-amber-700"
                                            : "bg-[#00C888] hover:bg-[#00B077]"
                                    )}
                                >
                                    <Download size={14} />
                                    <span>
                                        Download
                                        <span className="hidden sm:inline">
                                            {" "}
                                            PNG
                                        </span>
                                    </span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={() => setShowPreview(false)}
                                    aria-label="Close preview"
                                    className="h-8 w-8 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white"
                                >
                                    <X size={16} />
                                </Button>
                            </div>
                        </div>

                        {/* Responsive scaled preview */}
                        <div
                            className={cn(
                                "p-2 sm:p-4",
                                isMaster ? "bg-[#1a1408]" : "bg-[#0F1119]"
                            )}
                        >
                            <CertificateShareScale
                                userName={userName}
                                levelTitle={levelTitle}
                                levelOrder={levelOrder}
                                score={score ?? 0}
                                earnedAt={earnedAt ?? new Date().toISOString()}
                                variant={variant}
                            />
                        </div>

                        {/* Unscaled offscreen template for crisp 1200x850 PNG export */}
                        <div
                            ref={templateRef}
                            aria-hidden="true"
                            className="fixed -left-[9999px] top-0 pointer-events-none overflow-hidden"
                            style={{ width: 1200, height: 850 }}
                        >
                            <CertificateTemplate
                                userName={userName}
                                levelTitle={levelTitle}
                                levelOrder={levelOrder}
                                score={score ?? 0}
                                earnedAt={earnedAt ?? new Date().toISOString()}
                                variant={variant}
                            />
                        </div>
                    </motion.div>
                </motion.div>
                )}
            </AnimatePresence>

            {/* Share Modal */}
            {shareUrl && (
                <CertificateShareModal
                    open={showShare}
                    onClose={() => setShowShare(false)}
                    shareUrl={shareUrl}
                    title={
                        isMaster
                            ? "Master Trader Certificate"
                            : `Level ${levelOrder}: ${levelTitle} Certificate`
                    }
                    subtitle={
                        isMaster
                            ? `I just completed all ${totalQuizzes} levels of the TheNextTrade Academy with a ${score}% average score!`
                            : `I just earned my Level ${levelOrder}: ${levelTitle} certificate on TheNextTrade Academy with a ${score}% score!`
                    }
                />
            )}
        </>
    );
}
