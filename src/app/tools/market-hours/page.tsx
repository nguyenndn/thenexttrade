import Link from "next/link";
import type { Metadata } from "next";
import { Home, ChevronRight } from "lucide-react";
import { MarketHoursMonitor } from "@/components/tools/market-hours/MarketHoursMonitor";
import { MarketHoursSeoContent } from "@/components/tools/market-hours/MarketHoursSeoContent";
import { ToolsPageShell } from "@/components/tools/ToolsPageShell";
import { ToolViewTracker } from "@/components/tools/ToolViewTracker";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import { JsonLd } from "@/components/seo/JsonLd";
import {
    getToolBySlug,
    getToolMetadata,
    getSimilarTools,
} from "@/config/tools-data";
import { getBaseUrl } from "@/lib/url";

export const revalidate = 86400;
export const metadata: Metadata = getToolMetadata("market-hours");

export default function MarketHoursPage() {
    const tool = getToolBySlug("market-hours")!;
    const similarTools = getSimilarTools("market-hours", 6);
    const baseUrl = getBaseUrl();

    return (
        <ToolsPageShell maxWidth="max-w-7xl">
            <ToolViewTracker slug={tool.slug} />

            <BreadcrumbJsonLd
                items={[
                    { name: "Home", href: "/" },
                    { name: "Tools", href: "/tools" },
                    { name: tool.title, href: `/tools/${tool.slug}` },
                ]}
            />

            <JsonLd
                type="SoftwareApplication"
                data={{
                    name: tool.title,
                    description: tool.seoDescription,
                    url: `${baseUrl}/tools/${tool.slug}`,
                    applicationCategory: "FinanceApplication",
                    operatingSystem: "Web Browser",
                    offers: {
                        "@type": "Offer",
                        price: "0",
                        priceCurrency: "USD",
                    },
                }}
            />

            <JsonLd
                type="HowTo"
                data={{
                    name: `How to Use ${tool.title}`,
                    description: tool.seoDescription,
                    step: tool.howToUse.map((s, idx) => ({
                        "@type": "HowToStep",
                        position: idx + 1,
                        name: s.step,
                        text: s.detail,
                    })),
                }}
            />

            <JsonLd
                type="FAQPage"
                data={{
                    mainEntity: tool.faqs.map((faq) => ({
                        "@type": "Question",
                        name: faq.question,
                        acceptedAnswer: {
                            "@type": "Answer",
                            text: faq.answer,
                        },
                    })),
                }}
            />

            {/* Breadcrumb */}
            <div className="flex items-center gap-2.5 text-xs font-semibold bg-white/60 dark:bg-white/[0.02] border border-gold/15 rounded-lg px-4 py-2.5 mb-8 w-fit max-w-full shadow-sm relative z-10 backdrop-blur-sm">
                <Link
                    href="/"
                    className="text-gray-500 dark:text-gray-400 hover:text-gold dark:hover:text-gold transition-colors shrink-0 flex items-center gap-1.5"
                >
                    <Home size={13} />
                    <span>Home</span>
                </Link>
                <ChevronRight
                    size={12}
                    className="text-gray-400 dark:text-gray-600 shrink-0"
                />
                <Link
                    href="/tools"
                    className="text-gray-500 dark:text-gray-400 hover:text-gold dark:hover:text-gold transition-colors shrink-0"
                >
                    Tools
                </Link>
                <ChevronRight
                    size={12}
                    className="text-gray-400 dark:text-gray-600 shrink-0"
                />
                <span className="text-gray-900 dark:text-gray-200 font-bold truncate min-w-0 max-w-[130px]">
                    Forex Market Hours
                </span>
            </div>

            {/* Header Section - Split-Staggered HUD */}
            <div className="mb-12 relative group">
                <div className="absolute -top-12 -left-12 w-64 h-64 bg-gold/[0.04] dark:bg-gold/[0.02] rounded-full blur-3xl pointer-events-none" />

                <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center relative z-10">
                    <div className="md:col-span-7 lg:col-span-8 text-left space-y-4">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gold/10 border border-gold/20 text-amber-600 dark:text-gold text-xs font-black uppercase tracking-widest">
                            <span className="w-1.5 h-1.5 rounded-full bg-gold animate-pulse" />
                            <span>Market Info</span>
                        </div>

                        <h1 className="text-[22px] sm:text-3xl md:text-5xl font-black text-slate-850 dark:text-white tracking-tight leading-none font-heading">
                            Forex{" "}
                            <span className="text-amber-600 dark:text-gold">Market Hours</span>
                        </h1>

                        <p className="text-sm md:text-base text-slate-500 dark:text-gray-400 leading-relaxed max-w-2xl font-semibold">
                            Visualize the major global trading sessions—Sydney,
                            Tokyo, London, and New York—in your local time to
                            find high-liquidity overlaps.
                        </p>
                    </div>

                    <div className="md:col-span-5 lg:col-span-4">
                        <div className="bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 rounded-xl p-5 shadow-sm relative overflow-hidden group-hover:border-gold/35 transition-colors duration-300">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-gold/[0.04] dark:bg-gold/[0.02] rounded-full blur-2xl pointer-events-none" />

                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-3.5">
                                Terminal Status
                            </p>

                            <div className="space-y-3">
                                <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/10 pb-2">
                                    <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Live Sync
                                    </span>
                                    <span className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                                        Active
                                    </span>
                                </div>
                                <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/10 pb-2">
                                    <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                                        Timezone
                                    </span>
                                    <span className="text-xs font-black text-amber-600 dark:text-gold">
                                        Auto-Detect
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                                        Tracked Sessions
                                    </span>
                                    <span className="text-xs tabular-nums font-black text-slate-800 dark:text-white">
                                        4 Global Centers
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <MarketHoursMonitor />
            <MarketHoursSeoContent tool={tool} similarTools={similarTools} />
        </ToolsPageShell>
    );
}
