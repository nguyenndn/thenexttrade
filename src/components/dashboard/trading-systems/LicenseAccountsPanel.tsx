"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
    Key,
    Plus,
    Copy,
    Check,
    Eye,
    EyeOff,
    Clock,
    CheckCircle2,
    XCircle,
    Shield,
    Trash2,
    Wallet,
    ArrowRight,
    Bot,
    CheckSquare,
    Square,
    HelpCircle,
    ChevronDown,
    ChevronUp,
    Edit3,
    Crown,
    Send,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import {
    submitMultipleAccountRequests,
    cancelAccountRequest,
    removeAccount,
    updateTradingAccountLoginNumber,
} from "@/app/dashboard/trading-systems/actions";
import { maskSyncApiKey } from "@/lib/utils/api-key";
import { getGsnEaWebRequestServers } from "@/lib/sync/sync-urls";
import { Mt5WebRequestUrlList } from "@/components/trading-accounts/Mt5WebRequestUrlList";

export interface AccountLicenseItem {
    id: string;
    licenseId: string | null;
    tradingAccountId?: string | null;
    accountNumber: string;
    broker: string;
    status: "APPROVED" | "PENDING" | "REJECTED" | "EXPIRED" | "SUSPENDED";
    isDemo?: boolean;
    licenseKey: string | null;
    maskedLicenseKey?: string | null;
    rejectReason?: string | null;
}

export interface SelectableTradingAccount {
    id: string;
    name: string;
    broker: string;
    accountNumber: string | null;
    platform: string;
    accountType: string | null;
    isDemo?: boolean;
    balance: number;
    currency: string;
    licenseStatus:
        | "APPROVED"
        | "PENDING"
        | "REJECTED"
        | "EXPIRED"
        | "SUSPENDED"
        | "UNREGISTERED";
}

interface LicenseAccountsPanelProps {
    items: AccountLicenseItem[];
    userTradingAccounts?: SelectableTradingAccount[];
    hasApprovedLicense?: boolean;
    vipLink?: string | null;
    productNames?: string[];
}

export function LicenseAccountsPanel({
    items,
    userTradingAccounts = [],
    hasApprovedLicense = false,
    vipLink = null,
    productNames = [],
}: LicenseAccountsPanelProps) {
    const productCount = productNames.length;
    const [showAddForm, setShowAddForm] = useState(false);

    useEffect(() => {
        if (items.length === 0 && window.innerWidth >= 768) {
            setShowAddForm(true);
        }
    }, [items.length]);
    const [showWebRequestGuide, setShowWebRequestGuide] = useState(false);
    const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
    const [revealedKeys, setRevealedKeys] = useState<Record<string, string>>(
        {}
    );
    const [loadingKeyId, setLoadingKeyId] = useState<string | null>(null);
    const [editingAccountId, setEditingAccountId] = useState<string | null>(
        null
    );
    const [accountNumberInput, setAccountNumberInput] = useState("");
    const [savingAccountNumId, setSavingAccountNumId] = useState<string | null>(
        null
    );

    // Accounts that can be selected to request a license
    const eligibleAccounts = userTradingAccounts.filter(
        (acc) =>
            Boolean(acc.accountNumber && acc.accountNumber.trim()) &&
            (acc.licenseStatus === "UNREGISTERED" ||
                acc.licenseStatus === "REJECTED" ||
                acc.licenseStatus === "EXPIRED")
    );

    const toggleSelectAccount = (accountId: string) => {
        setSelectedAccountIds((prev) =>
            prev.includes(accountId)
                ? prev.filter((id) => id !== accountId)
                : [...prev, accountId]
        );
    };

    const handleSelectAllEligible = () => {
        if (selectedAccountIds.length === eligibleAccounts.length) {
            setSelectedAccountIds([]);
        } else {
            setSelectedAccountIds(eligibleAccounts.map((a) => a.id));
        }
    };

    const resolveFullLicenseKey = async (
        item: AccountLicenseItem
    ): Promise<string | null> => {
        if (revealedKeys[item.id]) {
            return revealedKeys[item.id];
        }
        if (item.licenseKey) {
            setRevealedKeys((prev) => ({ ...prev, [item.id]: item.licenseKey! }));
            return item.licenseKey;
        }
        if (!item.tradingAccountId) {
            return null;
        }
        setLoadingKeyId(item.id);
        try {
            const res = await fetch(
                `/api/trading-accounts/${encodeURIComponent(item.tradingAccountId)}/reveal-key`,
                { cache: "no-store" }
            );
            if (!res.ok) {
                return null;
            }
            const data = (await res.json()) as { apiKey?: string };
            if (!data.apiKey) {
                return null;
            }
            setRevealedKeys((prev) => ({ ...prev, [item.id]: data.apiKey! }));
            return data.apiKey;
        } catch {
            return null;
        } finally {
            setLoadingKeyId(null);
        }
    };

    const handleCopy = async (id: string, key: string) => {
        try {
            await navigator.clipboard.writeText(key);
            setCopiedId(id);
            toast.success("License Key copied to clipboard");
            setTimeout(() => setCopiedId(null), 2000);
        } catch {
            toast.error("Failed to copy License Key");
        }
    };

    const handleToggleRevealLicenseKey = async (item: AccountLicenseItem) => {
        if (revealedIds[item.id]) {
            setRevealedIds((prev) => ({ ...prev, [item.id]: false }));
            return;
        }
        const fullKey = await resolveFullLicenseKey(item);
        if (!fullKey) {
            toast.error("Failed to reveal License Key");
            return;
        }
        setRevealedIds((prev) => ({ ...prev, [item.id]: true }));
    };

    const handleCopyLicenseItem = async (item: AccountLicenseItem) => {
        const fullKey = await resolveFullLicenseKey(item);
        if (!fullKey) {
            toast.error("Failed to fetch License Key");
            return;
        }
        await handleCopy(item.id, fullKey);
    };

    const handleSubmitSelected = async (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedAccountIds.length === 0) {
            toast.error(
                "Please select at least one trading account to request a license."
            );
            return;
        }
        setSubmitting(true);
        try {
            const res = await submitMultipleAccountRequests(selectedAccountIds);
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success(
                    `Submitted ${res.submittedCount} trading account(s) for IB license verification.`
                );
                setSelectedAccountIds([]);
                setShowAddForm(false);
            }
        } catch {
            toast.error("Failed to submit trading account request.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleRemoveOrCancel = async (item: AccountLicenseItem) => {
        setBusyId(item.id);
        try {
            const res =
                item.status === "PENDING" && item.licenseId
                    ? await cancelAccountRequest(item.licenseId)
                    : await removeAccount({
                          licenseId: item.licenseId,
                          tradingAccountId: item.tradingAccountId,
                          accountNumber: item.accountNumber,
                          broker: item.broker,
                      });
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success(
                    `Account #${item.accountNumber} removed from EA Licenses.`
                );
            }
        } catch {
            toast.error("Failed to remove account license.");
        } finally {
            setBusyId(null);
        }
    };

    const handleSaveAccountNumber = async (tradingAccountId: string) => {
        if (!accountNumberInput.trim()) {
            toast.error("Please enter your MT5 Account Login ID.");
            return;
        }
        setSavingAccountNumId(tradingAccountId);
        try {
            const res = await updateTradingAccountLoginNumber(
                tradingAccountId,
                accountNumberInput
            );
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success(
                    `Saved MT5 Account #${res.accountNumber}. You can now request a license.`
                );
                setEditingAccountId(null);
                setAccountNumberInput("");
                setSelectedAccountIds((prev) =>
                    prev.includes(tradingAccountId)
                        ? prev
                        : [...prev, tradingAccountId]
                );
            }
        } catch {
            toast.error("Failed to update MT5 account number.");
        } finally {
            setSavingAccountNumId(null);
        }
    };

    return (
        <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-dashboard dark:border-white/[0.08] p-3 sm:p-5 shadow-sm space-y-2.5 sm:space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center sm:items-start gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center text-amber-600 dark:text-gold shrink-0">
                        <Key size={16} className="sm:w-[18px] sm:h-[18px]" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white truncate">
                                EA License Keys
                            </h3>
                            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-gold/10 text-amber-600 dark:text-gold border border-gold/20 tabular-nums">
                                {productCount > 0
                                    ? `1 Account License = Unlocks All ${productCount} MT5 Systems`
                                    : "1 Account License = Unlocks All MT5 Systems"}
                            </span>
                        </div>
                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Submit your MT5 account for Admin approval to unlock your unified EA License Key.
                        </p>
                    </div>
                </div>
                <div className="w-full sm:w-auto flex items-center gap-2 shrink-0">
                    {!hasApprovedLicense ? (
                        <Link
                            href="/dashboard/accounts?action=add&intent=unlock-pro"
                            className={cn(
                                buttonVariants({ variant: "outline", size: "sm" }),
                                "flex-1 sm:flex-none justify-center rounded-lg h-8 px-2.5 sm:px-3 text-xs font-bold text-amber-600 dark:text-gold border-gold/30 hover:bg-gold/10 inline-flex items-center gap-1"
                            )}
                        >
                            <Crown size={13} className="text-amber-500 shrink-0" />
                            <span className="sm:hidden">Unlock Pro</span>
                            <span className="hidden sm:inline">Unlock Partner Pro Free</span>
                            <ArrowRight size={12} className="hidden sm:inline" />
                        </Link>
                    ) : vipLink ? (
                        <a
                            href={vipLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="VIP Telegram"
                            className={cn(
                                buttonVariants({ variant: "outline", size: "sm" }),
                                "rounded-lg h-8 w-8 px-0 sm:w-auto sm:px-3 text-xs font-bold text-amber-600 dark:text-gold border-gold/30 hover:bg-gold/10 inline-flex items-center justify-center gap-1.5"
                            )}
                        >
                            <Send size={13} />
                            <span className="hidden sm:inline">VIP Telegram</span>
                        </a>
                    ) : null}
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                            setShowWebRequestGuide((prev) => !prev)
                        }
                        className="hidden md:inline-flex rounded-lg text-xs font-bold"
                    >
                        <HelpCircle size={14} />
                        <span>MT5 WebRequest Setup (30s)</span>
                        {showWebRequestGuide ? (
                            <ChevronUp size={13} />
                        ) : (
                            <ChevronDown size={13} />
                        )}
                    </Button>
                    {!showAddForm && (
                        <Button
                            variant="gold"
                            size="sm"
                            onClick={() => setShowAddForm(true)}
                            className="flex-1 sm:flex-none justify-center rounded-lg h-8 px-2.5 sm:px-3 text-xs font-bold shrink-0 gap-1 sm:gap-1.5"
                        >
                            <Plus size={14} />
                            <span className="sm:hidden">Register</span>
                            <span className="hidden sm:inline">Register Trading Account</span>
                        </Button>
                    )}
                </div>
            </div>

            {showWebRequestGuide && (
                <div className="p-4 rounded-lg bg-gold/5 dark:bg-gold/[0.06] border border-gold/20 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-gold">
                            30-Second MetaTrader 5 WebRequest Configuration
                            (Prevents Error 4014 / 4060)
                        </h4>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowWebRequestGuide(false)}
                            className="rounded-lg h-7 text-xs"
                        >
                            Close
                        </Button>
                    </div>
                    <ol className="text-xs text-gray-700 dark:text-gray-300 space-y-1.5 list-decimal list-inside">
                        <li>
                            In MetaTrader 5, open{" "}
                            <span className="font-bold">Tools → Options</span>{" "}
                            (or press{" "}
                            <kbd className="px-1.5 py-0.5 rounded-lg bg-white dark:bg-[#151925] border border-gray-200 dark:border-white/10 font-mono text-[11px]">
                                Ctrl + O
                            </kbd>
                            ).
                        </li>
                        <li>
                            Select the{" "}
                            <span className="font-bold">Expert Advisors</span>{" "}
                            tab and check{" "}
                            <span className="font-bold">
                                &ldquo;Allow WebRequest for listed URL&rdquo;
                            </span>
                            .
                        </li>
                        <li>
                            Add both the{" "}
                            <span className="font-bold">Main Server</span>{" "}
                            (official domain) and{" "}
                            <span className="font-bold">Backup Servers</span>{" "}
                            below so primary licensing, live telemetry, and
                            high-availability failover work without
                            interruption:
                        </li>
                    </ol>
                    <Mt5WebRequestUrlList compact />

                    <div className="pt-2.5 border-t border-gold/20 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-gold border border-amber-500/25">
                                GoldScalperNinja EA Only
                            </span>
                            <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                Add these 2 URLs exclusively when running GoldScalperNinja EA (not required for other EAs):
                            </p>
                        </div>
                        <Mt5WebRequestUrlList
                            compact
                            servers={getGsnEaWebRequestServers()}
                        />
                    </div>
                </div>
            )}

            {showAddForm && (
                <div className="p-3 sm:p-4 rounded-lg bg-gray-50/80 dark:bg-[#151925] border border-dashboard dark:border-white/[0.08] space-y-2.5 sm:space-y-4">
                    {userTradingAccounts.length === 0 ? (
                        <div className="py-6 px-4 text-center space-y-3">
                            <div className="w-11 h-11 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center text-amber-600 dark:text-gold mx-auto">
                                <Wallet size={20} />
                            </div>
                            <div className="max-w-md mx-auto">
                                <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                                    No Trading Accounts Found
                                </h4>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                    You have not added any MT5 trading
                                    accounts yet. Please add your trading
                                    account in{" "}
                                    <span className="font-semibold text-gray-700 dark:text-gray-200">
                                        Trading Accounts
                                    </span>{" "}
                                    first, then return here to request your EA
                                    License Key.
                                </p>
                            </div>
                            <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setShowAddForm(false)}
                                    className="rounded-lg"
                                >
                                    Cancel
                                </Button>
                                <Link
                                    href="/dashboard/accounts"
                                    className={cn(
                                        buttonVariants({ variant: "gold", size: "sm" }),
                                        "rounded-lg font-bold !text-white inline-flex items-center gap-1.5"
                                    )}
                                >
                                    <span>Go to Trading Accounts</span>
                                    <ArrowRight size={14} />
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <form
                            onSubmit={handleSubmitSelected}
                            className="space-y-3"
                        >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                                        Select Trading Accounts to Request IB
                                        License
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        Select one or multiple accounts below.
                                        Need to add a new account?{" "}
                                        <Link
                                            href="/dashboard/accounts"
                                            className="font-bold text-amber-600 dark:text-gold hover:underline inline-flex items-center gap-1"
                                        >
                                            <span>Manage Trading Accounts</span>
                                            <ArrowRight size={11} />
                                        </Link>
                                    </p>
                                </div>

                                {eligibleAccounts.length > 1 && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleSelectAllEligible}
                                        className="rounded-lg h-8 text-xs font-bold font-mono tabular-nums shrink-0"
                                    >
                                        {selectedAccountIds.length ===
                                        eligibleAccounts.length
                                            ? "Deselect All"
                                            : `Select All Available (${eligibleAccounts.length})`}
                                    </Button>
                                )}
                            </div>

                            {eligibleAccounts.length === 0 && (
                                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-gold/10 border border-gold/25 rounded-lg px-3 py-2">
                                    All listed trading accounts already have an active or pending license request.
                                </p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 max-h-64 overflow-y-auto pr-1">
                                {userTradingAccounts.map((acc) => {
                                    const hasAccountNum = Boolean(
                                        acc.accountNumber &&
                                            acc.accountNumber.trim()
                                    );
                                    const isSelectable =
                                        hasAccountNum &&
                                        (acc.licenseStatus === "UNREGISTERED" ||
                                            acc.licenseStatus === "REJECTED" ||
                                            acc.licenseStatus === "EXPIRED");
                                    const isSelected =
                                        selectedAccountIds.includes(acc.id);

                                    return (
                                        <div
                                            key={acc.id}
                                            onClick={() => {
                                                if (isSelectable) {
                                                    toggleSelectAccount(acc.id);
                                                }
                                            }}
                                            className={`p-3 rounded-lg border transition-all flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                                                isSelectable
                                                    ? isSelected
                                                        ? "cursor-pointer bg-gold/10 border-gold/50 dark:bg-gold/10"
                                                        : "cursor-pointer bg-white dark:bg-[#1E2028] border-dashboard dark:border-white/10 hover:border-gold/30"
                                                    : "opacity-70 bg-gray-100/70 dark:bg-white/[0.02] border-gray-200 dark:border-white/5 cursor-not-allowed"
                                            }`}
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="shrink-0 text-amber-500">
                                                    {isSelectable ? (
                                                        isSelected ? (
                                                            <CheckSquare
                                                                size={18}
                                                            />
                                                        ) : (
                                                            <Square
                                                                size={18}
                                                                className="text-gray-400"
                                                            />
                                                        )
                                                    ) : acc.licenseStatus ===
                                                      "APPROVED" ? (
                                                        <CheckCircle2
                                                            size={18}
                                                            className="text-emerald-500"
                                                        />
                                                    ) : (
                                                        <Clock
                                                            size={18}
                                                            className="text-amber-500"
                                                        />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="text-xs font-bold text-gray-900 dark:text-white truncate">
                                                            {acc.name ||
                                                                acc.broker}
                                                        </span>
                                                        <span className="font-mono tabular-nums text-xs font-bold text-amber-600 dark:text-gold">
                                                            {acc.accountNumber
                                                                ? `#${acc.accountNumber}`
                                                                : "No Login ID"}
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                "px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border tabular-nums",
                                                                acc.isDemo
                                                                    ? "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20"
                                                                    : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                                            )}
                                                        >
                                                            {acc.isDemo ? "DEMO" : "REAL"}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] font-mono tabular-nums text-gray-500 dark:text-gray-400 truncate">
                                                        {acc.broker || "Broker"}{" "}
                                                        • {acc.platform} •{" "}
                                                        {acc.currency}{" "}
                                                        {acc.balance.toLocaleString()}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="shrink-0">
                                                {!hasAccountNum ? (
                                                    editingAccountId ===
                                                    acc.id ? (
                                                        <div
                                                            onClick={(e) =>
                                                                e.stopPropagation()
                                                            }
                                                            className="flex flex-wrap items-center gap-1.5"
                                                        >
                                                            <input
                                                                type="text"
                                                                inputMode="numeric"
                                                                value={
                                                                    accountNumberInput
                                                                }
                                                                onChange={(e) =>
                                                                    setAccountNumberInput(
                                                                        e.target.value.replace(
                                                                            /\D/g,
                                                                            ""
                                                                        )
                                                                    )
                                                                }
                                                                aria-label="MT5 Account Login Number"
                                                                className="w-28 h-7 px-2 rounded-lg text-xs font-mono tabular-nums bg-white dark:bg-[#151925] border border-gold/40 text-gray-900 dark:text-white focus:outline-none"
                                                            />
                                                            <Button
                                                                type="button"
                                                                variant="gold"
                                                                size="sm"
                                                                disabled={
                                                                    savingAccountNumId ===
                                                                    acc.id
                                                                }
                                                                onClick={() =>
                                                                    handleSaveAccountNumber(
                                                                        acc.id
                                                                    )
                                                                }
                                                                className="rounded-lg h-7 px-2 text-[10px] font-bold"
                                                            >
                                                                {savingAccountNumId ===
                                                                acc.id
                                                                    ? "..."
                                                                    : "Save"}
                                                            </Button>
                                                        </div>
                                                    ) : (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            title="Click to enter your MT5 Account Login ID so you can request a license"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setEditingAccountId(
                                                                    acc.id
                                                                );
                                                                setAccountNumberInput(
                                                                    ""
                                                                );
                                                            }}
                                                            className="rounded-lg h-7 px-2.5 text-[10px] font-bold text-amber-600 dark:text-gold border-gold/30"
                                                        >
                                                            <Edit3 size={11} />
                                                            <span>
                                                                Set MT5 #
                                                            </span>
                                                        </Button>
                                                    )
                                                ) : acc.licenseStatus ===
                                                  "APPROVED" ? (
                                                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                        Licensed
                                                    </span>
                                                ) : acc.licenseStatus ===
                                                  "PENDING" ? (
                                                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-gold/10 text-amber-600 dark:text-gold border border-gold/20">
                                                        Pending
                                                    </span>
                                                ) : (
                                                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300">
                                                        {acc.licenseStatus ===
                                                        "UNREGISTERED"
                                                            ? "Available"
                                                            : acc.licenseStatus}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
                                <Link
                                    href="/dashboard/accounts"
                                    className={cn(
                                        buttonVariants({ variant: "outline", size: "sm" }),
                                        "rounded-lg text-xs inline-flex items-center justify-center gap-1.5"
                                    )}
                                >
                                    <Plus size={13} />
                                    <span>Add New Account</span>
                                </Link>

                                <div className="flex items-center justify-end gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setShowAddForm(false)
                                        }
                                        className="rounded-lg"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant="gold"
                                        size="sm"
                                        disabled={
                                            submitting ||
                                            selectedAccountIds.length === 0
                                        }
                                        className="flex-1 sm:flex-none rounded-lg font-bold"
                                    >
                                        {submitting
                                            ? "Submitting..."
                                            : selectedAccountIds.length > 0
                                              ? `Request License (${selectedAccountIds.length} Selected)`
                                              : "Request Account License"}
                                    </Button>
                                </div>
                            </div>
                        </form>
                    )}
                </div>
            )}

            {items.length > 0 && (
                <>
                    {/* Mobile Compact 2-Row Account License Cards (< md) */}
                    <div className="md:hidden space-y-2">
                        {items.map((item) => {
                            const isRevealed = Boolean(revealedIds[item.id]);
                            const hasKeyAvailable =
                                item.status === "APPROVED" &&
                                Boolean(
                                    item.maskedLicenseKey ||
                                        item.licenseKey ||
                                        item.tradingAccountId
                                );
                            const displayedKey =
                                isRevealed &&
                                (revealedKeys[item.id] || item.licenseKey)
                                    ? revealedKeys[item.id] || item.licenseKey
                                    : item.maskedLicenseKey ||
                                      (item.licenseKey
                                          ? maskSyncApiKey(item.licenseKey)
                                          : "TNT-••••-••••-••••");

                            return (
                                <div
                                    key={`mobile-${item.id}`}
                                    className="p-2.5 rounded-xl bg-gray-50/70 dark:bg-[#151925]/80 border border-dashboard dark:border-white/[0.08] space-y-2"
                                >
                                    {/* Row 1: #Account + Broker + Status + Delete */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="font-mono tabular-nums text-xs font-extrabold text-gray-900 dark:text-white shrink-0">
                                                #{item.accountNumber}
                                            </span>
                                            <span
                                                className={cn(
                                                    "px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border shrink-0 tabular-nums",
                                                    item.isDemo
                                                        ? "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20"
                                                        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                                )}
                                            >
                                                {item.isDemo ? "DEMO" : "REAL"}
                                            </span>
                                            <span className="px-1.5 py-0.5 rounded-md bg-white dark:bg-white/[0.06] border border-dashboard dark:border-white/10 text-[10px] font-bold text-gray-600 dark:text-gray-300 truncate">
                                                {item.broker}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {item.status === "APPROVED" ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                    <CheckCircle2 size={10} />
                                                    IB Verified
                                                </span>
                                            ) : item.status === "PENDING" ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gold/10 text-amber-600 dark:text-gold border border-gold/20">
                                                    <Clock size={10} />
                                                    Pending
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                                    <XCircle size={10} />
                                                    {item.status}
                                                </span>
                                            )}

                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                aria-label={`Remove account #${item.accountNumber}`}
                                                disabled={busyId === item.id}
                                                onClick={() =>
                                                    handleRemoveOrCancel(item)
                                                }
                                                className="h-6 w-6 p-0 rounded-md text-gray-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10"
                                            >
                                                <Trash2 size={13} />
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Row 2: Integrated Single-Line Key Bar or Status Info */}
                                    {hasKeyAvailable ? (
                                        <div className="flex items-center justify-between gap-1.5 pl-2.5 pr-1 py-1 rounded-lg bg-white dark:bg-[#1E2028] border border-dashboard dark:border-white/10">
                                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                                <Shield
                                                    size={12}
                                                    className="text-amber-500 shrink-0"
                                                />
                                                <span
                                                    className={cn(
                                                        "font-mono tabular-nums text-xs font-bold text-amber-600 dark:text-gold",
                                                        isRevealed
                                                            ? "break-all"
                                                            : "truncate"
                                                    )}
                                                >
                                                    {displayedKey}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    disabled={
                                                        loadingKeyId === item.id
                                                    }
                                                    aria-label={
                                                        isRevealed
                                                            ? "Hide license key"
                                                            : "Show license key"
                                                    }
                                                    onClick={() =>
                                                        handleToggleRevealLicenseKey(
                                                            item
                                                        )
                                                    }
                                                    className="h-7 w-7 p-0 rounded-lg text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10"
                                                >
                                                    {isRevealed ? (
                                                        <EyeOff size={13} />
                                                    ) : (
                                                        <Eye size={13} />
                                                    )}
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="gold"
                                                    size="sm"
                                                    disabled={
                                                        loadingKeyId === item.id
                                                    }
                                                    onClick={() =>
                                                        handleCopyLicenseItem(
                                                            item
                                                        )
                                                    }
                                                    className="h-7 px-2.5 rounded-lg text-[11px] font-bold gap-1"
                                                >
                                                    {copiedId === item.id ? (
                                                        <>
                                                            <Check size={12} />
                                                            <span>Copied</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Copy size={12} />
                                                            <span>Copy</span>
                                                        </>
                                                    )}
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">
                                            {item.rejectReason
                                                ? `Reason: ${item.rejectReason}`
                                                : item.status === "PENDING"
                                                  ? "License Key unlocks once IB attribution is verified."
                                                  : "License Key unavailable."}
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Desktop Account License List (>= md) */}
                    <div className="hidden md:block divide-y divide-gray-100 dark:divide-white/[0.06] border border-dashboard dark:border-white/[0.08] rounded-xl overflow-hidden">
                    {items.map((item) => {
                        const isRevealed = Boolean(revealedIds[item.id]);
                        return (
                            <div
                                key={item.id}
                                className="p-3.5 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-[#1E2028]"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-white/5 border border-dashboard dark:border-white/10 text-xs font-bold text-gray-700 dark:text-gray-300">
                                        {item.broker}
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-mono tabular-nums text-sm font-bold text-gray-900 dark:text-white">
                                                #{item.accountNumber}
                                            </span>
                                            <span
                                                className={cn(
                                                    "px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border tabular-nums",
                                                    item.isDemo
                                                        ? "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20"
                                                        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                                )}
                                            >
                                                {item.isDemo ? "DEMO" : "REAL"}
                                            </span>
                                            {item.status === "APPROVED" ? (
                                                <>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                        <CheckCircle2
                                                            size={11}
                                                        />
                                                        IB Verified • Lifetime
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-gold/10 text-amber-600 dark:text-gold border border-gold/20 tabular-nums">
                                                        <Bot size={11} />
                                                        {productCount > 0
                                                            ? `All ${productCount} Systems Unlocked`
                                                            : "All MT5 Systems Unlocked"}
                                                    </span>
                                                </>
                                            ) : item.status === "PENDING" ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-gold/10 text-amber-600 dark:text-gold border border-gold/20">
                                                    <Clock size={11} />
                                                    Pending IB Verification
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                                    <XCircle size={11} />
                                                    {item.status}
                                                </span>
                                            )}
                                        </div>
                                        {item.rejectReason && (
                                            <p className="text-xs text-rose-500 mt-0.5">
                                                Reason: {item.rejectReason}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap min-w-0">
                                    {item.status === "APPROVED" &&
                                    Boolean(
                                        item.maskedLicenseKey ||
                                            item.licenseKey ||
                                            item.tradingAccountId
                                    ) ? (
                                        <>
                                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50/80 dark:bg-[#151925] border border-dashboard dark:border-white/10 font-mono tabular-nums text-xs font-bold text-amber-600 dark:text-gold min-w-0">
                                                <Shield
                                                    size={12}
                                                    className="shrink-0"
                                                />
                                                <span className="break-all">
                                                    {isRevealed &&
                                                    (revealedKeys[item.id] ||
                                                        item.licenseKey)
                                                        ? revealedKeys[
                                                              item.id
                                                          ] || item.licenseKey
                                                        : item.maskedLicenseKey ||
                                                          (item.licenseKey
                                                              ? maskSyncApiKey(
                                                                    item.licenseKey
                                                                )
                                                              : "TNT-••••-••••-••••")}
                                                </span>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={
                                                    loadingKeyId === item.id
                                                }
                                                aria-label={
                                                    isRevealed
                                                        ? "Hide license key"
                                                        : "Show license key"
                                                }
                                                onClick={() =>
                                                    handleToggleRevealLicenseKey(
                                                        item
                                                    )
                                                }
                                                className="rounded-lg h-8 w-8 p-0"
                                            >
                                                {isRevealed ? (
                                                    <EyeOff size={14} />
                                                ) : (
                                                    <Eye size={14} />
                                                )}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="gold"
                                                size="sm"
                                                disabled={
                                                    loadingKeyId === item.id
                                                }
                                                onClick={() =>
                                                    handleCopyLicenseItem(item)
                                                }
                                                className="rounded-lg h-8 text-xs font-bold"
                                            >
                                                {copiedId === item.id ? (
                                                    <>
                                                        <Check size={13} />
                                                        <span>Copied</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy size={13} />
                                                        <span>
                                                            Copy License Key
                                                        </span>
                                                    </>
                                                )}
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                aria-label={`Remove account #${item.accountNumber}`}
                                                disabled={busyId === item.id}
                                                onClick={() =>
                                                    handleRemoveOrCancel(item)
                                                }
                                                className="rounded-lg h-8 px-2 sm:px-3 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border-rose-500/20"
                                            >
                                                <Trash2 size={13} />
                                                <span className="hidden sm:inline">Remove</span>
                                            </Button>
                                        </>
                                    ) : (
                                        <>
                                            <span className="text-xs text-gray-500 dark:text-gray-400">
                                                {item.status === "PENDING"
                                                    ? "License Key unlocks once IB attribution is verified"
                                                    : "License Key unavailable"}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                aria-label={`Remove account #${item.accountNumber}`}
                                                disabled={busyId === item.id}
                                                onClick={() =>
                                                    handleRemoveOrCancel(item)
                                                }
                                                className="rounded-lg h-8 text-xs"
                                            >
                                                <Trash2 size={13} />
                                                <span>
                                                    {item.status === "PENDING"
                                                        ? "Cancel"
                                                        : "Remove"}
                                                </span>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                    </div>
                </>
            )}
        </div>
    );
}
