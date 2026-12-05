import { cache } from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { TradeShareCard } from "@/components/journal/TradeShareCard";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { normalizeCurrencyCode } from "@/lib/utils/cent-account";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Medal } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";

// Force dynamic rendering since we are fetching specific trade data
export const dynamic = "force-dynamic";

interface SharePageProps {
    params: Promise<{
        id: string;
    }>;
}

const getSharedTrade = cache(async (id: string) => {
    return prisma.journalEntry.findUnique({
        where: { id },
        select: {
            id: true,
            symbol: true,
            type: true,
            status: true,
            entryPrice: true,
            exitPrice: true,
            entryDate: true,
            exitDate: true,
            stopLoss: true,
            takeProfit: true,
            lotSize: true,
            pnl: true,
            commission: true,
            swap: true,
            shareMode: true,
            shareDescription: true,
            user: {
                select: {
                    name: true,
                    image: true,
                    profile: {
                        select: {
                            isPublicProfile: true,
                            username: true,
                            showRealName: true,
                            showMoney: true,
                            showBroker: true,
                            showAccountNumber: true,
                            showPercentMetrics: true,
                        },
                    },
                },
            },
            account: {
                select: {
                    accountType: true,
                    name: true,
                    accountNumber: true,
                    initialBalance: true,
                    balance: true,
                    currency: true,
                    server: true,
                },
            },
        },
    });
});

export async function generateMetadata({
    params,
}: SharePageProps): Promise<Metadata> {
    const { id } = await params;
    const trade = await getSharedTrade(id);

    const shareMode = trade?.shareMode?.toLowerCase();
    if (
        !trade ||
        !shareMode ||
        shareMode === "private" ||
        shareMode === "none" ||
        !["basic", "full"].includes(shareMode)
    ) {
        return {
            title: "Trade Not Found | TheNextTrade",
            robots: { index: false, follow: false },
        };
    }

    const profile = trade.user?.profile;
    const displayName = profile?.showRealName
        ? trade.user?.name || "Trader"
        : profile?.username
          ? `@${profile.username}`
          : "Trader";

    const title = `Trade Share: ${trade.symbol} ${trade.type} by ${displayName} | TheNextTrade`;
    const description = `View closed trade analysis on ${trade.symbol} (${trade.type}) shared by ${displayName} on TheNextTrade.`;

    return {
        title,
        description,
        robots: { index: false, follow: false },
        alternates: {
            canonical: `/share/${id}`,
        },
        openGraph: {
            title,
            description,
            url: `/share/${id}`,
            siteName: "TheNextTrade",
            type: "website",
        },
        twitter: {
            card: "summary_large_image",
            title,
            description,
        },
    };
}

export default async function SharePage({ params }: SharePageProps) {
    const { id } = await params;

    const trade = await getSharedTrade(id);

    if (!trade) {
        return notFound();
    }

    // Enforce privacy: check if the trade is marked as shared or public.
    // If trade.shareMode === "PRIVATE" or if it is not publicly shared, return notFound().
    const shareMode = trade.shareMode?.toLowerCase();
    if (
        !shareMode ||
        shareMode === "private" ||
        shareMode === "none" ||
        !["basic", "full"].includes(shareMode)
    ) {
        return notFound();
    }

    // Enforce profile privacy settings on the shared trade data
    const profile = trade.user?.profile;
    const showRealName = profile?.showRealName ?? false;
    const showMoney = profile?.showMoney ?? false;
    const showPercentMetrics = profile?.showPercentMetrics !== false;
    const showBroker = profile?.showBroker ?? false;
    const showAccountNumber = profile?.showAccountNumber ?? false;

    const rawNetPnl =
        (trade.pnl ?? 0) + (trade.commission ?? 0) + (trade.swap ?? 0);
    const baseBalance =
        trade.account?.initialBalance && trade.account.initialBalance > 0
            ? trade.account.initialBalance
            : trade.account?.balance && trade.account.balance > 0
              ? trade.account.balance
              : null;
    const rawPercentGain =
        baseBalance !== null
            ? Number(((rawNetPnl / baseBalance) * 100).toFixed(2))
            : null;
    const resolvedCurrency = normalizeCurrencyCode(
        trade.account?.currency,
        trade.account?.server
    );

    // Sanitize name
    const displayName = showRealName
        ? trade.user.name || "Trader"
        : profile?.username
          ? `@${profile.username}`
          : "Trader";

    // Sanitize account info according to privacy settings (never expose raw balance/initialBalance)
    const safeAccount = trade.account
        ? {
              accountType: trade.account.accountType,
              currency: resolvedCurrency,
              name: !showBroker
                  ? trade.account.accountType === "DEMO"
                      ? "Demo Account"
                      : "Trading Account"
                  : trade.account.name,
              accountNumber: showAccountNumber
                  ? trade.account.accountNumber
                  : null,
          }
        : null;

    const sharedUser = {
        name: displayName,
        image: trade.user?.image ?? null,
    };

    // Strict allowlist construction — never spread raw Prisma models into Client Components
    // (prevents RSC payload leakage of userId, accountId, externalTicket, images, notes, or raw profile flags).
    const sanitizedTrade = {
        id: trade.id,
        symbol: trade.symbol,
        type: trade.type,
        status: trade.status,
        entryPrice: trade.entryPrice,
        exitPrice: trade.exitPrice,
        entryDate: trade.entryDate,
        exitDate: trade.exitDate,
        stopLoss: trade.stopLoss,
        takeProfit: trade.takeProfit,
        lotSize: trade.lotSize,
        pnl: showMoney ? trade.pnl : null,
        commission: showMoney ? trade.commission : null,
        swap: showMoney ? trade.swap : null,
        netPnl: showMoney ? rawNetPnl : null,
        percentGain: showPercentMetrics ? rawPercentGain : null,
        isWin: rawNetPnl > 0,
        isLoss: rawNetPnl < 0,
        shareMode: trade.shareMode,
        shareDescription: trade.shareDescription,
        account: safeAccount,
        showMoney,
        showPercentMetrics,
        showRealName,
        showBroker,
        showAccountNumber,
    };

    return (
        <div className="min-h-screen bg-white dark:bg-transparent text-gray-900 dark:text-white flex flex-col font-sans selection:bg-gold/20 tabular-nums">
            {/* Ambient background decoration */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute -top-40 -right-40 w-96 h-96 bg-gold/5 rounded-full blur-3xl"></div>
                <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl"></div>
            </div>

            <main className="relative flex-1 container mx-auto px-4 py-6 md:py-10 flex flex-col items-center justify-center gap-6 md:gap-8">
                {/* User Profile Section */}
                <div className="w-full max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-700">
                    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-amber-500 via-amber-600 to-amber-700 p-5 md:p-6 shadow-2xl shadow-amber-500/15">
                        {/* Decorative elements */}
                        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/3 blur-2xl"></div>
                        <div className="absolute bottom-0 left-0 w-48 h-48 bg-black/5 rounded-full translate-y-1/2 -translate-x-1/4 blur-2xl"></div>

                        <div className="relative z-10 flex flex-col items-center text-center gap-5">
                            {/* Avatar */}
                            <div className="relative">
                                <div className="w-20 h-20 md:w-24 md:h-24 rounded-full border-[3px] border-white/50 overflow-hidden bg-white shadow-2xl ring-4 ring-white/10">
                                    {sharedUser.image ? (
                                        <Image
                                            src={sharedUser.image}
                                            alt={sharedUser.name || "User"}
                                            width={96}
                                            height={96}
                                            className="object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-2xl md:text-3xl font-bold text-amber-600 bg-amber-100">
                                            {(
                                                sharedUser.name?.[0] || "U"
                                            ).toUpperCase()}
                                        </div>
                                    )}
                                </div>
                                <div
                                    className="absolute -bottom-1 -right-1 bg-emerald-500 text-white p-1.5 rounded-full border-[3px] border-white shadow-lg"
                                    title="Verified Trader"
                                >
                                    <CheckCircle2
                                        size={14}
                                        strokeWidth={3}
                                        className="md:w-4 md:h-4"
                                    />
                                </div>
                            </div>

                            {/* Name + Badge */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl md:text-2xl font-black text-white drop-shadow-md font-heading">
                                        {sharedUser.name || "Unknown Trader"}
                                    </h1>
                                    <span className="px-2.5 py-1 rounded-lg bg-white/15 text-white/95 text-[10px] md:text-xs font-bold uppercase tracking-wider border border-white/25 flex items-center gap-1.5 backdrop-blur-md">
                                        <Medal size={11} />
                                        Verified
                                    </span>
                                </div>

                                {/* Quote - Premium styling */}
                                <div className="relative max-w-md mx-auto">
                                    <div className="absolute -top-2 -left-1 text-white/20 text-3xl font-serif leading-none">
                                        &ldquo;
                                    </div>
                                    <p className="text-white/85 text-sm leading-relaxed italic px-4">
                                        {sanitizedTrade.shareDescription ||
                                            "Every trade logged, every mistake reviewed."}
                                    </p>
                                    <div className="absolute -bottom-3 -right-1 text-white/20 text-3xl font-serif leading-none">
                                        &rdquo;
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Trade Card Section */}
                <div className="w-full max-w-5xl animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
                    <TradeShareCard
                        entry={sanitizedTrade}
                        variant={
                            (sanitizedTrade.shareMode as "basic" | "full") ||
                            "full"
                        }
                        className="max-w-none"
                    />
                </div>


                {/* CTA Block - Premium */}
                <div className="w-full max-w-5xl animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-200">
                    <div className="relative overflow-hidden rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 p-5 md:p-8 text-center group hover:border-gold/30 transition-all duration-500 shadow-sm">
                        {/* Top accent line */}
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-[2px] bg-gradient-to-r from-transparent via-gold/60 to-transparent"></div>
                        {/* Radial glow */}
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(245,158,11,0.04),transparent_50%)]"></div>

                        <div className="relative z-10 flex flex-col items-center gap-5 md:gap-7">
                            <div className="space-y-3 md:space-y-4">
                                <p className="text-amber-600 dark:text-gold text-xs font-bold uppercase tracking-[0.2em]">
                                    Free Forever
                                </p>
                                <h2 className="text-2xl md:text-4xl font-black text-gray-800 dark:text-white tracking-tight font-heading">
                                    Start Your Trading Journal
                                </h2>
                                <p className="text-gray-500 dark:text-gray-400 text-sm md:text-base max-w-lg mx-auto leading-relaxed">
                                    Journal your trades and track your psychology with TheNextTrade.
                                </p>
                            </div>

                            <Link
                                href="/auth/signup"
                                className={cn(
                                    buttonVariants({ variant: "gold", size: "smd" }),
                                    "rounded-lg font-bold bg-gold hover:bg-amber-600 !text-white shadow-md shadow-amber-500/20 hover:shadow-lg hover:shadow-amber-500/30 active:scale-[0.98] transition-all duration-200"
                                )}
                            >
                                Get Started Free
                                <ArrowRight
                                    size={14}
                                    className="ml-2"
                                />
                            </Link>

                            {/* Social proof */}
                            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-gray-400 pt-2">
                                <span className="flex items-center gap-1.5">
                                    <CheckCircle2
                                        size={13}
                                        className="text-emerald-500"
                                    />
                                    No credit card
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <CheckCircle2
                                        size={13}
                                        className="text-emerald-500"
                                    />
                                    MT5 Auto-Sync
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <CheckCircle2
                                        size={13}
                                        className="text-emerald-500"
                                    />
                                    AI Analytics
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="py-4 text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs text-gray-400">
                    <span className="font-black text-gray-500 tracking-tight">
                        <span>TheNext</span>
                        <span className="text-amber-600 dark:text-gold">Trade</span>
                    </span>
                    <span>&middot;</span>
                    <span className="font-mono tabular-nums">&copy; {new Date().getFullYear()}</span>
                </div>
            </footer>
        </div>
    );
}
