"use client";

import Image from "next/image";
import { Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { buttonVariants } from "@/components/ui/button-variants";
import { BrokerSpecsMatrix } from "@/components/home/broker-rankings/BrokerSpecsMatrix";

export interface PartnerItem {
    name: string;
    desc?: string;
    badge?: string | null;
    badgeType?: string | null;
    logo: string | null;
    initials: string;
    color: string;
    url: string | null;
    minDeposit?: string;
    maxLeverage?: string;
    regulation?: string;
    features: string[];
    active?: boolean;
}

interface PartnerCardProps {
    item: PartnerItem;
    ctaLabel: string;
    categoryKey: string;
    onTrackClick: (item: PartnerItem) => void;
}

function getCryptoMeta(name: string) {
    const key = name.toLowerCase();
    if (key.includes("binance")) return { marketType: "Spot & Futures", assets: "600+ Assets" };
    if (key.includes("bybit")) return { marketType: "Derivatives & Spot", assets: "600+ Assets" };
    if (key.includes("okx")) return { marketType: "Spot, Futures & Options", assets: "300+ Assets" };
    return { marketType: "Spot & Derivatives", assets: "300+ Assets" };
}

export function PartnerCard({ item, ctaLabel, categoryKey, onTrackClick }: PartnerCardProps) {
    const hasUrl = Boolean(item.url && item.url !== "#");
    const isCrypto = categoryKey === "cryptoExchanges";
    const { marketType, assets } = getCryptoMeta(item.name);

    return (
        <div className="group bg-white dark:bg-[#1E2028] rounded-xl border border-gray-200 dark:border-white/10 hover:border-amber-500/40 dark:hover:border-gold/40 hover:shadow-md transition-shadow duration-200 overflow-hidden flex flex-col h-full">
            <div className="p-5 pb-4 flex items-center gap-3.5 border-b border-gray-200 dark:border-white/10">
                <div
                    className={`w-12 h-12 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden p-1 ${
                        item.logo
                            ? "bg-white border border-gray-200 dark:border-white/10 shadow-sm"
                            : "bg-gold/10 text-gold border border-gold/20 text-sm font-black shadow-sm"
                    }`}
                >
                    {item.logo ? (
                        <Image src={item.logo} alt={item.name} width={48} height={48} className="object-contain w-full h-full p-0.5" />
                    ) : (
                        item.initials
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-gray-800 dark:text-white group-hover:text-gold transition-colors truncate tracking-tight">
                            {item.name}
                        </h3>
                        {item.badge && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold tracking-wide uppercase bg-amber-500/10 dark:bg-gold/15 text-amber-600 dark:text-gold border border-amber-500/20 dark:border-gold/30 shrink-0">
                                {item.badge}
                            </span>
                        )}
                    </div>
                    {item.desc && (
                        <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 truncate">{item.desc}</p>
                    )}
                </div>
            </div>

            <div className="p-5 pt-4 flex-1 flex flex-col">
                {item.regulation && (
                    <BrokerSpecsMatrix
                        activeTab={isCrypto ? "crypto" : "brokers"}
                        minDeposit={item.minDeposit}
                        maxLeverage={item.maxLeverage}
                        marketType={marketType}
                        assets={assets}
                        regulation={item.regulation}
                        fourthCell={
                            isCrypto
                                ? { label: "Max Leverage", value: item.maxLeverage || "N/A" }
                                : { label: "Platform", value: "MT5" }
                        }
                    />
                )}

                {item.features.length > 0 && (
                    <ul className="space-y-1.5">
                        {item.features.map((feature, i) => (
                            <li key={i} className="flex items-start gap-2 text-xs text-gray-600 dark:text-gray-300">
                                <Check size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                                <span className="leading-snug font-medium">{feature}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className="px-5 pb-5 mt-auto">
                {hasUrl ? (
                    <a
                        href={item.url!}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() => onTrackClick(item)}
                        className={buttonVariants({
                            variant: "gold",
                            size: "smd",
                            className: "w-full font-bold shadow-sm flex items-center justify-center gap-1.5",
                        })}
                    >
                        <span>{ctaLabel}</span>
                        <ExternalLink size={13} />
                    </a>
                ) : (
                    <Button
                        disabled
                        variant="outline"
                        size="smd"
                        className="w-full bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 font-bold cursor-not-allowed"
                    >
                        Coming Soon
                    </Button>
                )}
            </div>
        </div>
    );
}
