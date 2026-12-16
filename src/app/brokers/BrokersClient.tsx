"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Building2, Bitcoin, Crown } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { trackBrokerClick } from "@/actions/ib-lead";
import partnersData from "@/config/partners.json";
import { PartnerCard, type PartnerItem } from "./PartnerCard";

const CATEGORIES = [
    {
        key: "brokers",
        label: "CFD Brokers",
        icon: Building2,
        data: partnersData.brokers as { items: PartnerItem[] },
        cta: "Open Account",
        gridCols: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
    },
    {
        key: "cryptoExchanges",
        label: "Crypto",
        icon: Bitcoin,
        data: partnersData.cryptoExchanges as { items: PartnerItem[] },
        cta: "Start Trading",
        gridCols: "grid-cols-1 md:grid-cols-3 lg:grid-cols-3",
    },
];

const PARTNER_PRO_BROKER_KEYS = new Set([
    "exness",
    "vantagemarkets",
    "vantage",
    "vtmarkets",
    "ultimamarkets",
]);

function isPartnerProEligible(name: string): boolean {
    return PARTNER_PRO_BROKER_KEYS.has(
        name.toLowerCase().replace(/[^a-z0-9]/g, "")
    );
}

export default function BrokersClient() {
    const searchParams = useSearchParams();
    const validTabs = CATEGORIES.map((c) => c.key);
    const tabFromUrl = searchParams.get("tab");
    const [activeTab, setActiveTab] = useState(
        tabFromUrl && validTabs.includes(tabFromUrl) ? tabFromUrl : "brokers"
    );
    const sessionIdRef = useRef<string>("");

    useEffect(() => {
        try {
            const existing = sessionStorage.getItem("tnt_broker_sid");
            if (existing) {
                sessionIdRef.current = existing;
                return;
            }
            const generated =
                typeof crypto !== "undefined" && "randomUUID" in crypto
                    ? crypto.randomUUID()
                    : `sid_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
            sessionStorage.setItem("tnt_broker_sid", generated);
            sessionIdRef.current = generated;
        } catch {
            sessionIdRef.current = `sid_${Date.now()}`;
        }
    }, []);

    const utmSource = searchParams.get("utm_source") || undefined;
    const utmMedium = searchParams.get("utm_medium") || undefined;
    const utmCampaign = searchParams.get("utm_campaign") || undefined;

    const handleTrackBrokerClick = useCallback(
        (item: PartnerItem) => {
            if (!item.url || item.url === "#") return;
            const sessionId =
                sessionIdRef.current || `sid_${Date.now()}`;
            void trackBrokerClick({
                broker: item.name,
                affiliateUrl: item.url,
                source: "BROKER_PAGE",
                sessionId,
                utmSource,
                utmMedium,
                utmCampaign,
            }).catch(() => {});
        },
        [utmSource, utmMedium, utmCampaign]
    );

    return (
        <>
            {/* Hero */}
            <div className="text-center mb-6 sm:mb-8">
                <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-gray-800 dark:text-white mb-3 leading-[1.08] tracking-tight">
                    Verified{" "}
                    <span className="text-gold">Broker Partners</span>
                </h1>
                <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed">
                    MT5 brokers and crypto exchanges we trade with. Direct partner links, zero extra spread markup.
                </p>
            </div>

            {/* Tabs */}
            <Tabs
                value={activeTab}
                onValueChange={setActiveTab}
                tabsId="brokers-page"
            >
                <div className="mb-8 overflow-x-auto scrollbar-hide flex justify-center">
                    <TabsList className="bg-gray-100 dark:bg-[#151925] border border-gray-200 dark:border-white/10 rounded-xl p-1.5 gap-1 shrink-0">
                        {CATEGORIES.map((cat) => {
                            const Icon = cat.icon;
                            return (
                                <TabsTrigger
                                    key={cat.key}
                                    value={cat.key}
                                    className="px-4 py-2.5 rounded-lg text-sm font-bold whitespace-nowrap border border-transparent hover:border-gray-200 dark:hover:border-white/10"
                                    activeIndicatorClassName="!bg-gold shadow-md border-0"
                                    activeTextClassName="!text-white"
                                >
                                    <Icon size={15} />
                                    <span className="whitespace-nowrap">{cat.label}</span>
                                </TabsTrigger>
                            );
                        })}
                    </TabsList>
                </div>

                {/* Tab content panels */}
                {CATEGORIES.map((cat) => (
                    <TabsContent key={cat.key} value={cat.key}>
                        <div className={`grid ${cat.gridCols} gap-6`}>
                            {cat.data.items
                                .filter((item) => item.active !== false)
                                .map((item) => {
                                    const isPartnerPro =
                                        cat.key === "brokers" &&
                                        isPartnerProEligible(item.name);
                                    return (
                                        <div
                                            key={item.name}
                                            className="flex flex-col h-full gap-2"
                                        >
                                            {isPartnerPro && (
                                                <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 dark:bg-gold/10 border border-amber-500/25 dark:border-gold/25">
                                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-wider bg-amber-500/15 dark:bg-gold/20 text-amber-700 dark:text-gold border border-amber-500/25 shrink-0">
                                                        <Crown
                                                            size={11}
                                                            className="shrink-0"
                                                        />
                                                        Partner Pro Eligible
                                                    </span>
                                                    <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 tabular-nums">
                                                        $200+ unlocks $0 Pro &amp; Live EAs
                                                    </span>
                                                </div>
                                            )}
                                            <div className="flex-1 min-h-0">
                                                <PartnerCard
                                                    item={item}
                                                    ctaLabel={cat.cta}
                                                    categoryKey={cat.key}
                                                    onTrackClick={
                                                        handleTrackBrokerClick
                                                    }
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    </TabsContent>
                ))}
            </Tabs>
        </>
    );
}
