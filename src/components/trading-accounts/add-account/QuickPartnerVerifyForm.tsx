"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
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
    onSuccess: (payload: { accountId?: string; apiKey?: string; autoApproved?: boolean }) => void;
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
            toast.success("Partner verification submitted!");
            onSuccess({ accountId: result.accountId, apiKey: result.apiKey, autoApproved: result.autoApproved });
        });
    };

    const specs = [
        { label: "Broker", value: brokerInfo?.name || account.broker || "Partner", cls: "font-bold text-gray-800 dark:text-gray-100" },
        { label: "Account #", value: account.accountNumber ? `#${account.accountNumber}` : "N/A", cls: "font-bold text-gray-800 dark:text-gray-100 tabular-nums" },
        { label: "Server", value: account.server || "Live", cls: "font-semibold text-gray-800 dark:text-gray-100" },
        { label: "Verified Balance", value: account.balance != null ? `${account.currency || "USD"} ${account.balance.toLocaleString()}` : "Verified", cls: "font-bold text-emerald-600 dark:text-emerald-400 tabular-nums" },
    ];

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
