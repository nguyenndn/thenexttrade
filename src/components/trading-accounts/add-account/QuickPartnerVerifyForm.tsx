"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, ArrowRight, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { PremiumInput } from "@/components/ui/PremiumInput";
import { CountrySelect } from "@/components/ui/CountrySelect";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { upgradeToPartnerPro } from "@/actions/account-pro";
import { normalizeBrokerKey } from "@/lib/trading-account-identity";
import { BROKER_INFO, SUPPORTED_BROKERS, SupportedBroker } from "@/lib/validations/vip-request";

export interface QuickVerifyAccountInfo {
    id: string;
    name?: string | null;
    broker: string | null;
    accountNumber: string | null;
    server?: string | null;
    balance?: number | null;
    currency?: string | null;
}

interface QuickPartnerVerifyFormProps {
    account: QuickVerifyAccountInfo;
    userEmail?: string;
    userName?: string;
    userTelegramId?: string;
    userCountry?: string;
    onSuccess: (payload: { accountId?: string; apiKey?: string; autoApproved?: boolean; exnessStatus?: "APPROVED" | "NOT_FOUND" | "PENDING" }) => void;
    onCancel?: () => void;
    cancelLabel?: string;
}

export function QuickPartnerVerifyForm({
    account, userEmail = "", userName = "", userTelegramId = "", userCountry = "", onSuccess, onCancel, cancelLabel = "Cancel",
}: QuickPartnerVerifyFormProps) {
    const [isPending, startTransition] = useTransition();
    const [telegramId, setTelegramId] = useState(userTelegramId);
    const [fullName, setFullName] = useState(userName);
    const [country, setCountry] = useState(userCountry);
    const [turnstileToken, setTurnstileToken] = useState("");
    const [turnstileResetKey, setTurnstileResetKey] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [exnessNotFoundResult, setExnessNotFoundResult] = useState<{
        accountId?: string;
        apiKey?: string;
    } | null>(null);

    const normalized = normalizeBrokerKey(account.broker);
    const brokerKey = (SUPPORTED_BROKERS as readonly string[]).includes(normalized) ? (normalized as SupportedBroker) : null;
    const brokerInfo = brokerKey ? BROKER_INFO[brokerKey] : null;
    const requiresFullName = brokerInfo?.requiresFullName ?? true;
    const requiresCountry = brokerInfo?.requiresCountry ?? true;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (!telegramId.trim()) return setError("Telegram ID is required.");
        if (requiresFullName && !fullName.trim()) return setError("Full Name is required for this broker.");
        if (requiresCountry && !country.trim()) return setError("Country is required for this broker.");

        const formData = new FormData();
        formData.set("broker", brokerKey || account.broker || "");
        formData.set("accountNumber", account.accountNumber || "");
        formData.set("balance", account.balance != null ? String(account.balance) : "0");
        formData.set("email", userEmail);
        formData.set("telegramId", telegramId.trim());
        if (fullName.trim()) formData.set("fullName", fullName.trim());
        if (country.trim()) formData.set("country", country.trim());
        if (account.server) formData.set("server", account.server);
        formData.set("registrationType", "IB_TRANSFER");
        formData.set("cf-turnstile-response", turnstileToken);

        startTransition(async () => {
            const result = await upgradeToPartnerPro(account.id, formData);
            if (result.error) { setError(result.error); setTurnstileResetKey((k) => k + 1); return; }
            if (result.exnessStatus === "NOT_FOUND") {
                toast.warning(
                    "Auto-verify failed (email did not match Exness). Connect your MT5 Investor Password in Accounts for instant Exness auto-approval, or wait for Admin review."
                );
                setExnessNotFoundResult({
                    accountId: result.accountId,
                    apiKey: result.apiKey,
                });
                return;
            }
            toast.success("Partner verification submitted!");
            onSuccess({ accountId: result.accountId, apiKey: result.apiKey, autoApproved: result.autoApproved, exnessStatus: result.exnessStatus });
        });
    };

    const specs = [
        { label: "Broker", value: brokerInfo?.name || account.broker || "Partner", cls: "font-bold text-gray-800 dark:text-gray-100" },
        { label: "Account #", value: account.accountNumber ? `#${account.accountNumber}` : "N/A", cls: "font-bold text-gray-800 dark:text-gray-100 tabular-nums" },
        { label: "Server", value: account.server || "Live", cls: "font-semibold text-gray-800 dark:text-gray-100" },
        { label: "Verified Balance", value: account.balance != null ? `${account.currency || "USD"} ${account.balance.toLocaleString()}` : "Verified", cls: "font-bold text-emerald-600 dark:text-emerald-400 tabular-nums" },
    ];

    if (exnessNotFoundResult) {
        return (
            <div className="space-y-4">
                <div
                    role="alert"
                    className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-300/60 dark:border-amber-500/25 space-y-2.5"
                >
                    <div className="flex items-start gap-2.5">
                        <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                                Request Submitted — Pending Review
                            </p>
                            <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                                Auto-verify failed (email did not match Exness). Connect your MT5 Investor Password in Accounts for instant Exness auto-approval, or wait for Admin review.
                            </p>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                    <Link
                        href="/dashboard/accounts?action=add"
                        onClick={() =>
                            onSuccess({
                                accountId: exnessNotFoundResult.accountId,
                                apiKey: exnessNotFoundResult.apiKey,
                                autoApproved: false,
                                exnessStatus: "NOT_FOUND",
                            })
                        }
                        className={cn(
                            buttonVariants({ variant: "gold", size: "smd" }),
                            "font-bold inline-flex items-center justify-center gap-1.5"
                        )}
                    >
                        <span>Connect MT5 Investor Password</span>
                        <ArrowRight size={14} />
                    </Link>
                    <Button
                        type="button"
                        variant="outline"
                        size="smd"
                        onClick={() =>
                            onSuccess({
                                accountId: exnessNotFoundResult.accountId,
                                apiKey: exnessNotFoundResult.apiKey,
                                autoApproved: false,
                                exnessStatus: "NOT_FOUND",
                            })
                        }
                        className="font-bold"
                    >
                        Done
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-xs text-red-700 dark:text-red-400 flex items-center gap-2">
                    <AlertCircle size={15} className="shrink-0" /><span>{error}</span>
                </div>
            )}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <PremiumInput id="tnt-quick-telegram" label="Telegram ID *" value={telegramId} onChange={(e) => { setTelegramId(e.target.value); if (error) setError(null); }} helperText="Used to send VIP channel access once approved." />
                {requiresFullName && (
                    <PremiumInput id="tnt-quick-fullname" label="Full Name *" value={fullName} onChange={(e) => { setFullName(e.target.value); if (error) setError(null); }} helperText="Must match your broker profile name." />
                )}
            </div>
            {requiresCountry && (
                <div className="w-full space-y-1.5">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider">Country *</label>
                    <CountrySelect value={country} onChange={setCountry} className="h-[42px] px-3.5 py-2.5 rounded-lg bg-gray-50 dark:bg-[#151925] border border-dashboard text-sm font-medium text-gray-700 dark:text-white" />
                </div>
            )}
            <TurnstileWidget onVerify={setTurnstileToken} resetKey={turnstileResetKey} className="flex justify-center" />
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                {onCancel && <Button type="button" variant="outline" size="smd" onClick={onCancel} className="font-bold">{cancelLabel}</Button>}
                <Button type="submit" variant="gold" size="smd" disabled={isPending || !telegramId.trim() || !turnstileToken} className="font-bold">
                    {isPending ? <><Loader2 size={15} className="animate-spin" /><span>Submitting...</span></> : <><Check size={15} /><span>Submit Partner Verification</span></>}
                </Button>
            </div>
        </form>
    );
}
