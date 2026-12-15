import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";

import { TradingSystemsPageShell } from "@/components/trading-systems/TradingSystemsPageShell";
import { HowUnlockWorks } from "@/components/trading-systems/HowUnlockWorks";
import {
    TradingSystemCard,
    type TradingSystemCardData,
} from "@/components/trading-systems/TradingSystemCard";
import { FAQAccordion } from "@/components/tools/FAQAccordion";
import { JsonLd } from "@/components/seo/JsonLd";
import { getAuthUser } from "@/lib/auth-cache";
import type { SystemData } from "@/config/trading-systems-data";
import { getActivePublicTradingSystems } from "@/lib/ea/public-systems.server";
import { buttonVariants } from "@/components/ui/button-variants";

export const metadata: Metadata = {
    title: "MT5 Trading Systems & Expert Advisors",
    description:
        "Practical MetaTrader 5 Expert Advisors and chart tools built for XAUUSD and major pairs. Download GSN Trade Manager free or unlock GoldScalperNinja EA and GSN SNR System through a Partner Broker.",
    alternates: {
        canonical: "/trading-systems",
    },
    openGraph: {
        title: "MT5 Trading Systems & Expert Advisors | TheNextTrade",
        description:
            "MT5 Trading Systems and Expert Advisors: GoldScalperNinja EA, GSN Trade Manager, and GSN SNR System.",
        url: "/trading-systems",
        siteName: "TheNextTrade",
        type: "website",
    },
    twitter: {
        card: "summary_large_image",
        title: "MT5 Trading Systems & Expert Advisors | TheNextTrade",
        description:
            "MT5 Trading Systems and Expert Advisors: GoldScalperNinja EA, GSN Trade Manager, and GSN SNR System.",
    },
};

export const dynamic = "force-dynamic";

export function getSystemsGridClass(count: number): string {
    if (count === 1) return "grid gap-6 grid-cols-1 max-w-xl mx-auto";
    if (count === 3) {
        return "grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-stretch";
    }
    return "grid gap-6 grid-cols-1 md:grid-cols-2 items-stretch";
}

const TYPE_LABELS: Record<SystemData["type"], string> = {
    AUTO_TRADE: "Expert Advisor",
    SEMI_AUTO: "Semi-Auto EA",
    MANUAL_ASSIST: "Manual Assist",
    INDICATOR: "Indicator",
};

const PLATFORM_LABELS: Record<SystemData["platform"], string> = {
    MT5: "MT5",
    BOTH: "MT4 / MT5",
};

const MAX_CARD_BULLETS = 4;

function mapPublicTradingSystems(
    systems: SystemData[]
): TradingSystemCardData[] {
    return systems.map((system) => ({
        id: system.slug,
        name: system.title,
        typeLabel: TYPE_LABELS[system.type],
        version: (system.version || "1.0").replace(/^v/i, ""),
        platform: PLATFORM_LABELS[system.platform],
        description: system.description,
        bullets: system.bullets.slice(0, MAX_CARD_BULLETS),
        thumbnail: system.thumbnail ?? null,
        href: `/trading-systems/${system.slug}`,
        ctaLabel: "View System Details",
    }));
}

const SETUP_OPERATION_FAQS = [
    {
        question: "Do I need coding skills to set up these EAs?",
        answer: "No coding is needed. Submit your MT5 account number in your dashboard, copy the .ex5 file into your MT5 MQL5/Experts folder, allow the listed WebRequest URLs, and drag the EA onto an XAUUSD chart. You can change risk, lot sizes, and trading hours in F7 Inputs or directly on the on-chart panel in a few minutes.",
    },
    {
        question: "What is the recommended minimum account balance?",
        answer: "A starting balance of at least $200 USD (on a Standard or Cent account) is required to unlock Live EA access and keep position risk around 1% to 2% per trade. This gives your account enough free margin to handle open orders and grid spacing comfortably.",
    },
    {
        question: "Can I run these Expert Advisors on MT5 Mobile (iOS or Android)?",
        answer: "Expert Advisors must run on the MetaTrader 5 Desktop terminal on a Windows PC or Windows VPS. Once the EA is running on Desktop, you can watch live trades, check floating P&L, and close positions anytime from your MT5 phone app.",
    },
    {
        question: "What happens if my PC turns off or my internet disconnects?",
        answer: "Each system handles open trades differently. GSN SNR System places hard Stop Loss and Take Profit orders directly on your broker's server, and Trade Manager places the SL and TP levels you set on manual trades. GoldScalperNinja EA and Trade Manager Smart DCA manage basket exits and trailing stops from the chart, so keeping MT5 online 24/5 on a Windows VPS is strongly recommended.",
    },
    {
        question: "Does GSN Trade Manager conflict with other EAs on the same account?",
        answer: "No. GSN Trade Manager uses its own Magic Number and only manages the trades you open or assign to it. It will not touch positions from other Expert Advisors unless you choose to pick them up.",
    },
    {
        question: "How do I get EA updates and new versions?",
        answer: "When a new version or bug fix is released, you will see an update notice in your TheNextTrade dashboard. Simply download the new .ex5 file and replace the old one in your MT5 Experts folder without losing your saved presets.",
    },
];

const LICENSING_RISK_FAQS = [
    {
        question: "How does the free ($0 monthly) Partner unlock work?",
        answer: "You can unlock Live EA .ex5 downloads, unlimited MT5 accounts, VIP Telegram, and USDT rebates by trading on a Real account under our Partner link with one of our 4 Partner Brokers (Exness, Vantage, VT Markets, or Ultima Markets). Exness Real accounts under our link are approved automatically in seconds, while other Partner accounts are verified in one step. Keep a $200+ balance and trade 2.0 lots per 30 days after the 30-day starter grace period with zero monthly fees. Only Trade Manager uses your Sync Key if you want to sync trades to the Web Journal.",
    },
    {
        question: "Is my money safe? Does TheNextTrade hold my funds?",
        answer: "Your money stays 100% in your own regulated broker account. TheNextTrade builds trading tools and education only. We never hold deposits, manage your funds, or have access to withdrawals.",
    },
    {
        question: "Can I connect more than one MT5 account?",
        answer: "Yes. A Free account lets you connect up to 3 MT5 accounts plus get up to 3 Demo accounts approved automatically for testing. Verified Partner accounts remove the cap so you can run Live EAs across unlimited MT5 accounts.",
    },
    {
        question: "Can I test the Expert Advisors on a Demo account first?",
        answer: "Yes, and we always recommend starting on Demo. Up to 3 Demo accounts are approved automatically right after sign-up so you can test lot sizing, how often each EA trades, and your chart settings for 1 to 2 weeks before risking real money.",
    },
    {
        question: "Do these EAs avoid high-impact economic news?",
        answer: "GoldScalperNinja EA v3.1 includes a built-in MT5 Economic Calendar filter that pauses new trade cycles around high-impact USD news while still managing open trades. GSN SNR System v1.0 does not use an automatic news filter, so use its daily loss limit or clear pending limit orders from the on-chart panel before major USD news.",
    },
    {
        question: "What kind of returns and risk should I expect?",
        answer: "Results depend on your lot size, account balance, and market conditions (for example, 0.5% to 1% conservative risk vs. 1% to 2% moderate risk). No EA can guarantee profits, so always focus on steady risk control and protecting your balance first.",
    },
];

export default async function TradingSystemsIndexPage() {
    const [user, activeSystems] = await Promise.all([
        getAuthUser(),
        getActivePublicTradingSystems(),
    ]);
    const isLoggedIn = !!user;

    const primaryCtaUrl = isLoggedIn
        ? "/dashboard/trading-systems"
        : "/auth/signup?next=/dashboard/trading-systems&source=trading_systems";

    const allTradingFaqs = [...SETUP_OPERATION_FAQS, ...LICENSING_RISK_FAQS];
    const tradingSystems = mapPublicTradingSystems(activeSystems);

    return (
        <TradingSystemsPageShell maxWidth="max-w-7xl" user={user}>
            <JsonLd
                type="FAQPage"
                data={{
                    mainEntity: allTradingFaqs.map((faq) => ({
                        "@type": "Question",
                        name: faq.question,
                        acceptedAnswer: {
                            "@type": "Answer",
                            text: faq.answer,
                        },
                    })),
                }}
            />

            {/* Block 1: Hero Section (Centered) */}
            <section className="mb-10 sm:mb-12 text-center max-w-3xl mx-auto space-y-4">
                <div className="space-y-4">
                    <h1 className="font-heading text-2xl sm:text-4xl md:text-[44px] font-bold leading-[1.12] tracking-tight text-gray-900 dark:text-white">
                        MT5 Trading Systems &{" "}
                        <span className="text-gold">Expert Advisors</span>
                    </h1>
                    <p className="max-w-2xl mx-auto text-sm sm:text-base leading-relaxed text-gray-600 dark:text-gray-400">
                        Practical MT5 Expert Advisors and chart tools built for
                        XAUUSD and major pairs. Test free on Demo, or unlock
                        Live accounts through our Partner Brokers with zero
                        monthly fees.
                    </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
                    <span>Free Demo testing</span>
                    <span
                        aria-hidden="true"
                        className="text-gray-300 dark:text-gray-600"
                    >
                        ·
                    </span>
                    <span>Funds stay at your broker</span>
                    <span
                        aria-hidden="true"
                        className="text-gray-300 dark:text-gray-600"
                    >
                        ·
                    </span>
                    <span>Zero monthly subscription</span>
                </div>
            </section>

            {/* Block 2: Available Systems Matrix */}
            <section id="available-tools" className="mb-14 scroll-mt-24">
                <h2 className="sr-only">Available MT5 Systems</h2>

                {tradingSystems.length > 0 ? (
                    <div className={getSystemsGridClass(tradingSystems.length)}>
                        {tradingSystems.map((system) => (
                            <TradingSystemCard key={system.id} system={system} />
                        ))}
                    </div>
                ) : (
                    <div className="rounded-xl border border-dashed border-gray-200 dark:border-white/10 bg-white/70 dark:bg-[#1E2028]/40 p-10 text-center text-sm font-medium text-gray-500 dark:text-gray-400">
                        No trading systems are published right now. Check back soon.
                    </div>
                )}
            </section>

            {/* Block 3: How Unlock Works */}
            <HowUnlockWorks />

            {/* Block 4: Frequently Asked Questions - 2 Column Architecture */}
            <section className="mb-14 scroll-mt-24">
                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#11141D] p-6 sm:p-8 shadow-sm">
                    <div className="mb-8 text-center max-w-2xl mx-auto space-y-2">
                        <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                            Frequently Asked Questions
                        </h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400 max-w-xl mx-auto">
                            Clear answers on MT5 setup, VPS use, Partner Broker
                            approval, and account risk.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="space-y-4">
                            <h3 className="border-b border-gray-200/80 pb-2.5 text-sm font-bold tracking-tight text-gray-900 dark:border-white/10 dark:text-white">
                                Setup, VPS & Daily Trading
                            </h3>
                            <FAQAccordion items={SETUP_OPERATION_FAQS} />
                        </div>

                        <div className="space-y-4">
                            <h3 className="border-b border-gray-200/80 pb-2.5 text-sm font-bold tracking-tight text-gray-900 dark:border-white/10 dark:text-white">
                                Account Approval, Brokers & Risk
                            </h3>
                            <FAQAccordion items={LICENSING_RISK_FAQS} />
                        </div>
                    </div>
                </div>
            </section>

            {/* Block 5: Final CTA + Risk Note */}
            <section className="mb-4 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#11141D] p-7 sm:p-10 text-center shadow-sm">
                <div className="max-w-2xl mx-auto space-y-5">
                    <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                        Ready to test on MT5?
                    </h2>
                    <h3 className="sr-only">
                        Verify partner eligibility to unlock expert advisors
                    </h3>
                    <p className="text-sm sm:text-base leading-relaxed text-gray-600 dark:text-gray-400">
                        Create a free account to download Trade Manager right
                        away, test our EAs on Demo, or connect a Partner Broker
                        account for full Live access.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                        <Link
                            href={primaryCtaUrl}
                            className={buttonVariants({
                                variant: "gold",
                                className:
                                    "w-full sm:w-auto h-11 px-6 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap group",
                            })}
                        >
                            <span>
                                {isLoggedIn
                                    ? "Open Trading Systems"
                                    : "Create Free Account"}
                            </span>
                            <ArrowRight
                                size={15}
                                className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                            />
                        </Link>
                        <Link
                            href="/brokers"
                            className={buttonVariants({
                                variant: "outline",
                                className:
                                    "w-full sm:w-auto h-11 px-6 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap group",
                            })}
                        >
                            <span>View Partner Brokers</span>
                            <ArrowRight
                                size={15}
                                className="shrink-0 text-gold transition-transform duration-200 group-hover:translate-x-0.5"
                            />
                        </Link>
                    </div>

                    <div className="border-t border-gray-200/80 dark:border-white/[0.08] pt-4 max-w-xl mx-auto">
                        <p className="text-xs leading-relaxed text-gray-500 dark:text-gray-400">
                            Trading Gold and Forex on margin carries real risk.
                            Always test new settings on a Demo account first.
                            Your money stays in your own broker account at all
                            times.
                        </p>
                    </div>
                </div>
            </section>
        </TradingSystemsPageShell>
    );
}
