"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Crown, ExternalLink, Loader2, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/Button";
import { PremiumInput } from "@/components/ui/PremiumInput";
import { saveOptionalVipTelegramId } from "@/actions/account-pro";
import { QuickPartnerVerifyForm } from "./QuickPartnerVerifyForm";

export type SmartConnectProOutcome = "DEMO_AUTO_APPROVED" | "EXNESS_AUTO_APPROVED" | "EXNESS_NOT_UNDER_IB" | "PARTNER_MANUAL_VERIFY_AVAILABLE" | "EXTERNAL_FREE";

export interface SmartConnectResultData {
    account: { id: string; name: string; accountNumber: string | null; server: string | null; broker: string | null; accountType: string | null };
    verifiedAccountType: "DEMO" | "REAL";
    demoAutoApproved: boolean;
    demoApprovalNote?: string;
    syncedTradesCount?: number;
    balance?: number;
    equity?: number;
    currency?: string;
    partnerBroker?: "EXNESS" | "VANTAGE" | "VTMARKETS" | "ULTIMAMARKETS" | null;
    proAutoApproved?: boolean;
    proOutcome?: SmartConnectProOutcome;
}

interface SmartConnectResultViewProps {
    result: SmartConnectResultData;
    userEmail?: string;
    userName?: string;
    userTelegramId?: string;
    userCountry?: string;
    onDone: () => void;
    onOpenExnessIbGuide: () => void;
}

const OUTCOME_STATUS: Record<SmartConnectProOutcome, string> = {
    EXNESS_AUTO_APPROVED: "Partner Pro Active",
    DEMO_AUTO_APPROVED: "Demo · EA Unlocked",
    PARTNER_MANUAL_VERIFY_AVAILABLE: "Real · Partner Eligible",
    EXNESS_NOT_UNDER_IB: "Free Plan (Not under IB)",
    EXTERNAL_FREE: "Connected (Free Plan)",
};

export function SmartConnectResultView({ result, userEmail, userName, userTelegramId = "", userCountry, onDone, onOpenExnessIbGuide }: SmartConnectResultViewProps) {
    const [telegramId, setTelegramId] = useState(userTelegramId);
    const [vipLink, setVipLink] = useState<string | null>(null);
    const [tgError, setTgError] = useState<string | null>(null);
    const [isSavingTg, startTgTransition] = useTransition();

    const outcome: SmartConnectProOutcome = result.proOutcome ?? (result.verifiedAccountType === "DEMO" ? "DEMO_AUTO_APPROVED" : "EXTERNAL_FREE");
    const isDemoPending =
        outcome === "DEMO_AUTO_APPROVED" && result.demoAutoApproved === false;
    const statusLabel = isDemoPending
        ? "Demo · EA Pending"
        : OUTCOME_STATUS[outcome];
    const statusCls = isDemoPending
        ? "font-bold text-amber-600 dark:text-amber-400"
        : "font-bold text-emerald-600 dark:text-emerald-400";
    const specs = [
        { label: "Broker", value: result.account.broker || result.partnerBroker || "Auto-detected", cls: "font-bold text-gray-800 dark:text-gray-100" },
        { label: "Account #", value: result.account.accountNumber ? `#${result.account.accountNumber}` : "N/A", cls: "font-bold text-gray-800 dark:text-gray-100 tabular-nums" },
        { label: "Balance", value: result.balance != null ? `${result.currency || "USD"} ${result.balance.toLocaleString()}` : "Synced", cls: "font-bold text-gray-800 dark:text-gray-100 tabular-nums" },
        { label: "Status", value: statusLabel, cls: statusCls },
    ];

    const handleSaveTelegram = (e: React.FormEvent) => {
        e.preventDefault();
        setTgError(null);
        if (!telegramId.trim()) return setTgError("Please enter your Telegram ID.");
        startTgTransition(async () => {
            const res = await saveOptionalVipTelegramId(telegramId.trim());
            if (res.error) return setTgError(res.error);
            if (res.vipLink) setVipLink(res.vipLink);
            toast.success("Telegram ID saved!");
        });
    };

    return (
        <div className="space-y-4">
            {outcome !== "PARTNER_MANUAL_VERIFY_AVAILABLE" && (
                <div className="rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-dashboard divide-y divide-gray-200/70 dark:divide-white/10 text-xs overflow-hidden">
                    {[0, 2].map((start) => (
                        <div key={start} className="grid grid-cols-2 divide-x divide-gray-200/70 dark:divide-white/10">
                            {specs.slice(start, start + 2).map((item) => (
                                <div key={item.label} className="px-3.5 py-2.5 min-w-0">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">{item.label}</span>
                                    <span className={`${item.cls} truncate block`}>{item.value}</span>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            )}

            {outcome === "EXNESS_AUTO_APPROVED" && (
                <div className="p-4 rounded-xl bg-gradient-to-br from-amber-500/10 to-emerald-500/10 border border-amber-400/30 space-y-3">
                    <div className="flex items-center gap-2 text-amber-700 dark:text-gold font-bold text-sm"><Crown size={18} className="shrink-0" /><span>Partner Pro &amp; Live EAs Unlocked Automatically!</span></div>
                    <p className="text-xs text-gray-600 dark:text-gray-300">Your Exness Real account is verified under our Partner IB. All Live EAs, Pro tools, and Unlimited Live accounts are now active.</p>
                    <form onSubmit={handleSaveTelegram} className="space-y-2 pt-2 border-t border-amber-400/20">
                        <PremiumInput id="tnt-vip-telegram-id" label="Telegram ID (Optional)" value={telegramId} onChange={(e) => setTelegramId(e.target.value)} error={tgError || undefined} helperText="Enter your Telegram handle to reveal the VIP channel invite link." />
                        <div className="flex items-center gap-2 flex-wrap">
                            <Button type="submit" variant="gold" size="sm" disabled={isSavingTg || !telegramId.trim()} className="font-bold">
                                {isSavingTg ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}<span>Save Telegram ID</span>
                            </Button>
                            {vipLink && <a href={vipLink} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}><span>Join VIP Telegram</span><ExternalLink size={13} /></a>}
                        </div>
                    </form>
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <Link href="/dashboard/trading-systems" onClick={onDone} className={buttonVariants({ variant: "primary", size: "smd", className: "flex-1 font-bold" })}><span>Open MT5 Systems &amp; EAs</span><ArrowRight size={15} /></Link>
                        <Button type="button" variant="outline" size="smd" onClick={onDone} className="font-bold">Done</Button>
                    </div>
                </div>
            )}

            {outcome === "DEMO_AUTO_APPROVED" && (
                result.demoAutoApproved === false ? (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-3">
                        <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold text-sm">
                            <AlertTriangle size={18} className="shrink-0" />
                            <span>Demo Account Connected (EA Auto-Approval Pending)</span>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-300">
                            {result.demoApprovalNote || "Your MT5 Demo account is connected for trade tracking, while EA auto-approval is currently pending."}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <Link href="/dashboard/trading-systems" onClick={onDone} className={buttonVariants({ variant: "primary", size: "smd", className: "flex-1 font-bold" })}>
                                <span>Open MT5 Systems</span>
                                <ArrowRight size={15} />
                            </Link>
                            <Button type="button" variant="outline" size="smd" onClick={onDone} className="font-bold">Done</Button>
                        </div>
                    </div>
                ) : (
                    <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
                        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm"><ShieldCheck size={18} className="shrink-0" /><span>Demo Account Connected — EAs Unlocked on Demo!</span></div>
                        <p className="text-xs text-gray-600 dark:text-gray-300">{result.demoApprovalNote || "Your MT5 Demo account is verified for instant EA testing. Open MT5 Systems to download your .ex5 files."}</p>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <Link href="/dashboard/trading-systems" onClick={onDone} className={buttonVariants({ variant: "primary", size: "smd", className: "flex-1 font-bold" })}><span>Test EAs on Demo</span><ArrowRight size={15} /></Link>
                            <Button type="button" variant="outline" size="smd" onClick={onDone} className="font-bold">Done</Button>
                        </div>
                    </div>
                )
            )}

            {outcome === "PARTNER_MANUAL_VERIFY_AVAILABLE" && (
                <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-gold/10 border border-amber-300/40 space-y-1">
                        <p className="text-sm font-bold text-amber-700 dark:text-gold flex items-center gap-1.5"><Crown size={16} /><span>Partner Broker Detected — Complete 1-Step Pro Verification</span></p>
                        <p className="text-xs text-gray-600 dark:text-gray-300">Confirm your Telegram &amp; profile details below to apply for Partner Pro &amp; Live EA access.</p>
                    </div>
                    <QuickPartnerVerifyForm
                        account={{ ...result.account, broker: result.partnerBroker || result.account.broker, balance: result.balance ?? null, currency: result.currency ?? "USD" }}
                        userEmail={userEmail} userName={userName} userTelegramId={userTelegramId} userCountry={userCountry}
                        onSuccess={onDone} onCancel={onDone} cancelLabel="Skip & Keep Free Plan"
                    />
                </div>
            )}

            {outcome === "EXNESS_NOT_UNDER_IB" && (
                <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 space-y-3">
                    <div className="flex items-center gap-2 font-bold text-sm text-gray-800 dark:text-white"><CheckCircle2 size={17} className="text-emerald-500 shrink-0" /><span>Connected as Free Account</span></div>
                    <div className="p-3 rounded-lg bg-white/80 dark:bg-[#1E2028] border border-amber-200/70 dark:border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                        <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                        <p>This Exness account is not linked to Partner IB <strong className="tabular-nums">1ewjh1ww32</strong>. Transfer your IB or open a new account under our Partner Link to unlock Pro &amp; Live EAs at $0/mo.</p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <Button type="button" variant="primary" size="smd" onClick={onOpenExnessIbGuide} className="flex-1 font-bold"><span>View IB Switch Guide</span><ArrowRight size={15} /></Button>
                        <Button type="button" variant="outline" size="smd" onClick={onDone} className="font-bold">Done</Button>
                    </div>
                </div>
            )}

            {outcome === "EXTERNAL_FREE" && (
                <div className="p-4 rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-dashboard space-y-3">
                    <div className="flex items-center gap-2 font-bold text-sm text-gray-800 dark:text-white"><CheckCircle2 size={17} className="text-emerald-500 shrink-0" /><span>Connected as Free Account</span></div>
                    <p className="text-xs text-gray-600 dark:text-gray-300">Your account is synced on the Free Plan (up to 3 connected MT5 accounts, free Trade Manager EA, and 7-Day Pro Intelligence &amp; AI Trial).</p>
                    <Button type="button" variant="primary" size="smd" onClick={onDone} className="w-full font-bold">Done</Button>
                </div>
            )}
        </div>
    );
}
