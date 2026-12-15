"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Crown, Lock, Send, ShieldCheck, Timer } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { ProEligibilityProgressCard, type PartnerBrokerStatus } from "./ProEligibilityProgressCard";

export interface ProHubAccountItem {
    id: string; name: string; broker: string | null; brokerKey: string; accountNumber: string | null;
    isDemo: boolean; isPartnerBroker: boolean; usdBalance: number; isVerifiedPartner: boolean;
}

export interface ProHubClientProps {
    tier: "FREE" | "TRIAL" | "VERIFIED_PRO"; trialDaysRemaining: number | null;
    vipRequestStatus: string | null; vipLink: string | null; rolling30dLots: number;
    minLotsRequired: number; inStarterGrace: boolean; accounts: ProHubAccountItem[];
}

const COMPARISON_PLANS: {
    id: "FREE" | "TRIAL" | "VERIFIED_PRO";
    name: string;
    priceLabel: string;
    summary: string;
    features: [string, boolean][];
}[] = [
    {
        id: "FREE", name: "Free Plan", priceLabel: "$0/mo",
        summary: "Core MT5 journaling and analytics for everyday tracking.",
        features: [
            ["Up to 3 MT5 accounts", true], ["3 Demo accounts auto-approved", true], ["Free Trade Manager EA download", true],
            ["Pro Intelligence & AI tools", false], ["Live EA .ex5 systems", false], ["VIP Telegram & Loyalty USDT", false],
        ],
    },
    {
        id: "TRIAL", name: "7-Day Pro Trial", priceLabel: "7 days",
        summary: "Full Pro Intelligence and AI preview for new traders.",
        features: [
            ["Up to 3 MT5 accounts", true], ["3 Demo accounts auto-approved", true], ["Free Trade Manager EA download", true],
            ["Pro Intelligence & AI tools", true], ["Live EA .ex5 systems (Demo only)", false], ["VIP Telegram & Loyalty USDT", false],
        ],
    },
    {
        id: "VERIFIED_PRO", name: "Partner IB Pro — $0/mo", priceLabel: "$0/mo",
        summary: "Unlocked when trading on a verified Partner IB Real account.",
        features: [
            ["Unlimited Live MT5 accounts", true], ["3 Demo accounts auto-approved", true], ["Free Trade Manager EA download", true],
            ["Pro Intelligence & AI tools", true], ["Live EA .ex5 systems", true], ["VIP Telegram & Loyalty USDT", true],
        ],
    },
];

export function ProHubClient({
    tier, trialDaysRemaining, vipRequestStatus, vipLink,
    rolling30dLots, minLotsRequired, inStarterGrace, accounts,
}: ProHubClientProps) {
    const isVerifiedPro = tier === "VERIFIED_PRO";
    const isTrial = tier === "TRIAL";
    const days = trialDaysRemaining ?? 7;

    const partnerRealAccounts = accounts.filter((acc) => !acc.isDemo && acc.isPartnerBroker);
    const verifiedPartnerBrokers = partnerRealAccounts.filter((acc) => acc.isVerifiedPartner).map((acc) => acc.brokerKey);
    const connectedPartnerBrokers = partnerRealAccounts.map((acc) => acc.brokerKey);
    const unverifiedPartnerRealAccount = partnerRealAccounts.find((acc) => !acc.isVerifiedPartner) ?? null;

    const highestPartnerUsdBalance = partnerRealAccounts.length > 0 ? Math.max(...partnerRealAccounts.map((a) => a.usdBalance)) : 0;
    const partnerBrokerStatus: PartnerBrokerStatus =
        isVerifiedPro || verifiedPartnerBrokers.length > 0 ? "VERIFIED" : vipRequestStatus === "PENDING" ? "PENDING" : "NOT_CONNECTED";

    const badgeText = isVerifiedPro ? "Verified Partner IB Pro" : isTrial ? `7-Day Pro Trial — ${days} ${days === 1 ? "day" : "days"} left` : "Free Plan";
    const badgeClass = isVerifiedPro
        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
        : isTrial ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" : "bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10";

    return (
        <div className="space-y-6">
            <PageHeader title="Partner Pro & Eligibility" description="Track your Partner IB verification, balance target, and 30-day volume." showOnMobile />
            <section className="rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-6 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                    <div className="space-y-2.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className={cn("inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-bold tabular-nums", badgeClass)}>
                                {isVerifiedPro ? <ShieldCheck className="h-3.5 w-3.5" /> : isTrial ? <Timer className="h-3.5 w-3.5" /> : <Crown className="h-3.5 w-3.5" />}
                                {badgeText}
                            </span>
                            {vipRequestStatus === "PENDING" && !isVerifiedPro && (
                                <span className="rounded-sm border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                    Verification Pending Review
                                </span>
                            )}
                        </div>
                        <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                            $0/mo subscription — funded by partner broker rebates on your normal trades
                        </h2>
                        <p className="text-sm text-gray-600 dark:text-gray-300">
                            {isVerifiedPro
                                ? "Your Partner IB Real account is verified. All Pro Intelligence tools, Live EA systems, and Loyalty USDT rewards are unlocked."
                                : "Keep 100% of your capital in your own regulated MT5 account. Meet the partner broker and balance steps below to unlock Partner IB Pro for free."}
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 shrink-0">
                        {isVerifiedPro ? (
                            <>
                                <Link href="/dashboard/trading-systems" className={buttonVariants({ variant: "gold", size: "md" })}>
                                    <Crown className="h-4 w-4" /> Open MT5 Systems & EAs <ArrowRight className="h-4 w-4" />
                                </Link>
                                {vipLink && (
                                    <a href={vipLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2AABEE] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#2298d4] transition-colors">
                                        <Send className="h-4 w-4" /> Join VIP Telegram
                                    </a>
                                )}
                            </>
                        ) : unverifiedPartnerRealAccount ? (
                            <Link href={`/dashboard/accounts?action=add&intent=unlock-pro&sourceAccountId=${unverifiedPartnerRealAccount.id}`} className={buttonVariants({ variant: "gold", size: "md" })}>
                                <Crown className="h-4 w-4" /> Verify #{unverifiedPartnerRealAccount.accountNumber || unverifiedPartnerRealAccount.name} for Partner Pro <ArrowRight className="h-4 w-4" />
                            </Link>
                        ) : (
                            <>
                                <Link href="/dashboard/accounts?action=add&mode=pro" className={buttonVariants({ variant: "gold", size: "md" })}>
                                    <Crown className="h-4 w-4" /> Open or Connect Partner Account <ArrowRight className="h-4 w-4" />
                                </Link>
                                <Link href="/dashboard/accounts?action=add" className={buttonVariants({ variant: "outline", size: "md" })}>
                                    Connect Any MT5 Account (Free)
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </section>
            <ProEligibilityProgressCard
                partnerBrokerStatus={partnerBrokerStatus} connectedPartnerBrokers={connectedPartnerBrokers}
                verifiedPartnerBrokers={verifiedPartnerBrokers} highestPartnerUsdBalance={highestPartnerUsdBalance}
                rolling30dLots={rolling30dLots} minLotsRequired={minLotsRequired} inStarterGrace={inStarterGrace}
            />
            <section aria-label="Plan Comparison" className="space-y-3">
                <h2 className="text-base font-bold text-gray-800 dark:text-white">Plan Comparison</h2>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {COMPARISON_PLANS.map((plan) => {
                        const isCurrent = plan.id === tier;
                        return (
                            <div key={plan.id} className={cn("rounded-xl border p-5 shadow-sm flex flex-col justify-between gap-4 bg-white dark:bg-[#1E2028]", plan.id === "VERIFIED_PRO" ? "border-amber-500/40 dark:border-amber-500/35" : "border-gray-200 dark:border-white/10", isCurrent && "ring-2 ring-amber-500/30")}>
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <h3 className="text-base font-bold text-gray-900 dark:text-white">{plan.name}</h3>
                                        {isCurrent ? (
                                            <span className="rounded-sm bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">Current Plan</span>
                                        ) : (
                                            <span className="text-xs font-bold text-gray-500 dark:text-gray-400 tabular-nums">{plan.priceLabel}</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">{plan.summary}</p>
                                    <ul className="space-y-2 pt-1">
                                        {plan.features.map(([label, included]) => (
                                            <li key={label} className="flex items-start gap-2 text-xs text-gray-700 dark:text-gray-300">
                                                {included ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> : <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-400 dark:text-gray-500" />}
                                                <span className={cn(!included && "text-gray-400 dark:text-gray-500")}>{label}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
}
