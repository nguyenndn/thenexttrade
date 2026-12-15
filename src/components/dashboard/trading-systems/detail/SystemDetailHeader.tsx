"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ArrowLeft,
    ArrowRight,
    Bot,
    Download,
    Lock,
    Shield,
    SlidersHorizontal,
} from "lucide-react";
import type { EAProduct } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { getSystemBySlug } from "@/config/trading-systems-data";

interface SystemDetailHeaderProps {
    product: EAProduct;
    isLocked: boolean;
    downloading: boolean;
    onDownload: () => Promise<void>;
}

export function SystemDetailHeader({
    product,
    isLocked,
    downloading,
    onDownload,
}: SystemDetailHeaderProps) {
    const router = useRouter();
    const matchedSystem = getSystemBySlug(product.slug);
    const cleanVersion = (matchedSystem?.version || product.version).replace(
        /^v/i,
        ""
    );

    return (
        <div className="space-y-2 md:space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <Link
                    href="/dashboard/trading-systems"
                    className="group inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 dark:text-gray-400 hover:text-amber-600 dark:hover:text-gold transition-colors w-fit"
                >
                    <ArrowLeft
                        size={15}
                        className="transition-transform group-hover:-translate-x-0.5"
                    />
                    <span>Back to Trading Systems</span>
                </Link>
                <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 tabular-nums">
                    MT5 SYSTEMS &amp; EAS &bull;{" "}
                    {product.platform === "BOTH"
                        ? "MT4 / MT5"
                        : product.platform}{" "}
                    &bull; {product.name}
                </span>
            </div>

            <div className="rounded-xl border border-dashboard dark:border-white/[0.08] bg-white dark:bg-[#1E2028] p-3.5 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center shrink-0 text-amber-600 dark:text-gold">
                        {product.type === "MANUAL_ASSIST" ? (
                            <SlidersHorizontal size={22} />
                        ) : (
                            <Bot size={22} />
                        )}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-gray-900 dark:text-white">
                                {product.name}
                            </h1>
                            <span className="px-2 py-0.5 bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 text-[10px] font-semibold rounded-lg tabular-nums border border-gray-200/70 dark:border-white/10">
                                v{cleanVersion}
                            </span>
                            {product.isFree ? (
                                <span className="px-2 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg text-[10px] font-semibold border border-amber-500/20">
                                    FREE
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg text-[10px] font-semibold border border-emerald-500/20">
                                    <Shield size={10} />
                                    MT5 VERIFIED
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {isLocked ? (
                    <Button
                        variant="gold"
                        size="smd"
                        onClick={() =>
                            router.push(
                                "/dashboard/accounts?action=add&intent=unlock-pro"
                            )
                        }
                        className="w-full sm:w-auto shrink-0 font-bold flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 rounded-lg text-xs"
                    >
                        <Lock size={14} />
                        <span>Unlock Partner Pro</span>
                        <ArrowRight size={14} />
                    </Button>
                ) : (
                    <Button
                        variant="gold"
                        size="smd"
                        disabled={downloading}
                        onClick={onDownload}
                        className="w-full sm:w-auto shrink-0 font-bold flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 rounded-lg text-xs"
                    >
                        <Download
                            size={14}
                            className={downloading ? "animate-bounce" : ""}
                        />
                        <span>
                            {downloading ? "Downloading..." : "Download (.ex5)"}
                        </span>
                    </Button>
                )}
            </div>
        </div>
    );
}
