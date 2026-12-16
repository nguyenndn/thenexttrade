"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
    Plus,
    Clock,
    CheckCircle2,
    XCircle,
    ShieldCheck,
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
    AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { cn } from "@/lib/utils";
import {
    submitMultipleAccountRequests,
    cancelAccountRequest,
    removeAccount,
    updateTradingAccountLoginNumber,
} from "@/app/dashboard/trading-systems/actions";
import {
    getGsnEaWebRequestServers,
    getMt5WebRequestServers,
} from "@/lib/sync/sync-urls";
import { Mt5WebRequestUrlList } from "@/components/trading-accounts/Mt5WebRequestUrlList";
import { normalizeBrokerKey } from "@/lib/trading-account-identity";

export interface AccountLicenseItem {
    id: string;
    licenseId: string | null;
    tradingAccountId?: string | null;
    accountNumber: string;
    broker: string;
    status: "APPROVED" | "PENDING" | "REJECTED" | "EXPIRED" | "SUSPENDED";
    isDemo?: boolean;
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

function getStatusMeta(status: AccountLicenseItem["status"]) {
    switch (status) {
        case "APPROVED":
            return {
                label: "Approved — Active on MT5",
                shortLabel: "Approved",
                badgeClass:
                    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
                helper: "",
            };
        case "PENDING":
            return {
                label: "Pending Admin Review",
                shortLabel: "Pending Review",
                badgeClass:
                    "bg-gold/10 text-amber-600 dark:text-gold border-gold/20",
                helper: "Awaiting Admin verification. All EAs unlock automatically once approved.",
            };
        case "REJECTED":
            return {
                label: "Rejected",
                shortLabel: "Rejected",
                badgeClass:
                    "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
                helper: "Authorization request was rejected. Re-submit an eligible account.",
            };
        case "SUSPENDED":
            return {
                label: "Suspended",
                shortLabel: "Suspended",
                badgeClass:
                    "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
                helper: "Account authorization is currently suspended.",
            };
        case "EXPIRED":
            return {
                label: "Expired",
                shortLabel: "Expired",
                badgeClass:
                    "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
                helper: "Account authorization has expired. Re-submit to renew.",
            };
    }
}

function getEligibilityMeta(acc: SelectableTradingAccount) {
    if (acc.isDemo || (acc.accountType || "").toUpperCase().includes("DEMO")) {
        return {
            label: "Demo · Instant Approval",
            className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
        };
    }
    const brokerKey = normalizeBrokerKey(acc.broker);
    if (brokerKey === "EXNESS") {
        return {
            label: "Exness · Auto API Check",
            className: "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20",
        };
    }
    if (
        brokerKey === "VANTAGE" ||
        brokerKey === "VTMARKETS" ||
        brokerKey === "ULTIMAMARKETS"
    ) {
        return {
            label: "Partner Broker · Live EA",
            className: "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20",
        };
    }
    return {
        label: "External Broker · Admin Review",
        className: "bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-white/10",
    };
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
    const [editingAccountId, setEditingAccountId] = useState<string | null>(
        null
    );
    const [accountNumberInput, setAccountNumberInput] = useState("");
    const [savingAccountNumId, setSavingAccountNumId] = useState<string | null>(
        null
    );
    const [exnessNotFoundNotice, setExnessNotFoundNotice] = useState(false);
    const [confirmRemoveItem, setConfirmRemoveItem] =
        useState<AccountLicenseItem | null>(null);

    // Accounts that can be selected to request EA authorization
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

    const handleSubmitSelected = async (e: React.FormEvent) => {
        e.preventDefault();
        if (selectedAccountIds.length === 0) {
            toast.error(
                "Please select at least one trading account to submit for EA authorization."
            );
            return;
        }
        setSubmitting(true);
        try {
            const res = await submitMultipleAccountRequests(selectedAccountIds);
            if (res.error) {
                toast.error(res.error);
            } else {
                const autoApproved = res.autoApprovedCount ?? 0;
                const submitted = res.submittedCount ?? 0;
                if (res.exnessStatus === "NOT_FOUND") {
                    setExnessNotFoundNotice(true);
                    toast.warning(
                        "Auto-verify failed (email did not match Exness). Connect your MT5 Investor Password in Accounts for instant Exness auto-approval, or wait for Admin review."
                    );
                } else {
                    setExnessNotFoundNotice(false);
                    if (autoApproved > 0 && autoApproved === submitted) {
                        toast.success(
                            `${autoApproved} verified account(s) approved instantly for EA access!`
                        );
                    } else if (autoApproved > 0) {
                        toast.success(
                            `${autoApproved} account(s) approved instantly; ${submitted - autoApproved} account(s) submitted for Admin review.`
                        );
                    } else {
                        toast.success(
                            `Submitted ${submitted} trading account(s) for Admin approval.`
                        );
                    }
                }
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
                    item.status === "PENDING"
                        ? `Cancelled authorization request for Account #${item.accountNumber}.`
                        : `Account #${item.accountNumber} removed from authorized MT5 accounts.`
                );
            }
        } catch {
            toast.error("Failed to remove account authorization.");
        } finally {
            setBusyId(null);
        }
    };

    const requestRemoveOrCancel = (item: AccountLicenseItem) => {
        if (item.status === "PENDING") {
            void handleRemoveOrCancel(item);
            return;
        }
        setConfirmRemoveItem(item);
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
                    `Saved MT5 Account #${res.accountNumber}. You can now submit it for EA authorization.`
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
                        <ShieldCheck
                            size={16}
                            className="sm:w-[18px] sm:h-[18px]"
                        />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white truncate">
                                Authorized MT5 Accounts
                            </h3>
                            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-gold/10 text-amber-600 dark:text-gold border border-gold/20 tabular-nums">
                                {productCount > 0
                                    ? `1 Approved Account = All ${productCount} MT5 Systems`
                                    : "1 Approved Account = All MT5 Systems"}
                            </span>
                        </div>
                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Submit your MT5 account for Admin approval to unlock all MT5 systems.
                        </p>
                    </div>
                </div>
                <div className="w-full sm:w-auto flex items-center gap-2 shrink-0">
                    {!hasApprovedLicense ? (
                        <Link
                            href="/dashboard/accounts?action=add&intent=unlock-pro"
                            className={cn(
                                buttonVariants({
                                    variant: "outline",
                                    size: "sm",
                                }),
                                "flex-1 sm:flex-none justify-center rounded-lg h-8 px-2.5 sm:px-3 text-xs font-bold text-amber-600 dark:text-gold border-gold/30 hover:bg-gold/10 inline-flex items-center gap-1"
                            )}
                        >
                            <Crown
                                size={13}
                                className="text-amber-500 shrink-0"
                            />
                            <span className="sm:hidden">Unlock Pro</span>
                            <span className="hidden sm:inline">
                                Unlock Partner Pro Free
                            </span>
                            <ArrowRight
                                size={12}
                                className="hidden sm:inline"
                            />
                        </Link>
                    ) : vipLink ? (
                        <a
                            href={vipLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="VIP Telegram"
                            className={cn(
                                buttonVariants({
                                    variant: "outline",
                                    size: "sm",
                                }),
                                "rounded-lg h-8 w-8 px-0 sm:w-auto sm:px-3 text-xs font-bold text-amber-600 dark:text-gold border-gold/30 hover:bg-gold/10 inline-flex items-center justify-center gap-1.5"
                            )}
                        >
                            <Send size={13} />
                            <span className="hidden sm:inline">
                                VIP Telegram
                            </span>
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
                            <span className="hidden sm:inline">
                                Register Trading Account
                            </span>
                        </Button>
                    )}
                </div>
            </div>

            {exnessNotFoundNotice && (
                <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-300/60 dark:border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                    <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle
                            size={16}
                            className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                        />
                        <p className="text-xs font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
                            Auto-verify failed (email did not match Exness). Connect your MT5 Investor Password in Accounts for instant Exness auto-approval, or wait for Admin review.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href="/dashboard/accounts?action=add"
                            className={cn(
                                buttonVariants({
                                    variant: "gold",
                                    size: "sm",
                                }),
                                "rounded-lg h-8 px-3 text-xs font-bold inline-flex items-center gap-1.5"
                            )}
                        >
                            <span>Connect MT5 Investor Password</span>
                            <ArrowRight size={13} />
                        </Link>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setExnessNotFoundNotice(false)}
                            className="rounded-lg h-8 text-xs"
                        >
                            Dismiss
                        </Button>
                    </div>
                </div>
            )}

            {showWebRequestGuide && (
                <div className="p-3.5 rounded-lg bg-gold/5 dark:bg-gold/[0.06] border border-gold/20 space-y-2.5">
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
                    <ol className="text-xs text-gray-700 dark:text-gray-300 space-y-1 list-decimal list-inside">
                        <li>
                            In MetaTrader 5, open{" "}
                            <span className="font-bold">Tools → Options</span>{" "}
                            (or press{" "}
                            <kbd className="px-1.5 py-0.5 rounded-sm bg-white dark:bg-[#151925] border border-gray-200 dark:border-white/10 text-[11px] font-semibold">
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
                            below so account authorization, live telemetry, and
                            high-availability failover work without
                            interruption:
                        </li>
                    </ol>
                    <Mt5WebRequestUrlList
                        compact
                        servers={[
                            ...getMt5WebRequestServers(),
                            ...getGsnEaWebRequestServers().map(
                                (entry, idx) => ({
                                    ...entry,
                                    role: "BACKUP" as const,
                                    label: `Backup Server ${idx + 3}`,
                                })
                            ),
                        ]}
                    />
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
                                    You have not added any MT5 trading accounts
                                    yet. Please add your trading account in{" "}
                                    <span className="font-semibold text-gray-700 dark:text-gray-200">
                                        Trading Accounts
                                    </span>{" "}
                                    first, then return here to submit your MT5
                                    account number for EA approval.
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
                                        buttonVariants({
                                            variant: "gold",
                                            size: "sm",
                                        }),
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
                                        Select MT5 Accounts to Submit for
                                        Approval
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        Demo accounts get instant approval; Partner IB Real accounts unlock Live EAs, and Trade Manager EA is free for all accounts.
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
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
                                        className="rounded-lg h-8 text-xs font-bold tabular-nums shrink-0"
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
                                    All listed trading accounts already have an
                                    active or pending authorization request.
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
                                    const eligibilityMeta = getEligibilityMeta(acc);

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
                                                        <span className="tabular-nums text-xs font-bold text-amber-600 dark:text-gold">
                                                            {acc.accountNumber
                                                                ? `#${acc.accountNumber}`
                                                                : "No Login ID"}
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                "px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider border tabular-nums",
                                                                acc.isDemo
                                                                    ? "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20"
                                                                    : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                                            )}
                                                        >
                                                            {acc.isDemo
                                                                ? "DEMO"
                                                                : "REAL"}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] tabular-nums text-gray-500 dark:text-gray-400 truncate">
                                                        {acc.broker || "Broker"}{" "}
                                                        • {acc.platform} •{" "}
                                                        {acc.currency}{" "}
                                                        {acc.balance.toLocaleString()}
                                                    </p>
                                                    <span
                                                        className={cn(
                                                            "mt-1 inline-block px-1.5 py-0.5 rounded-sm text-[10px] font-bold border",
                                                            eligibilityMeta.className
                                                        )}
                                                    >
                                                        {eligibilityMeta.label}
                                                    </span>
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
                                                                className="w-28 h-7 px-2 rounded-lg text-xs tabular-nums bg-white dark:bg-[#151925] border border-gold/40 text-gray-900 dark:text-white focus:outline-none"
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
                                                            title="Click to enter your MT5 Account Login ID so you can submit for approval"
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
                                                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                        Approved
                                                    </span>
                                                ) : acc.licenseStatus ===
                                                  "PENDING" ? (
                                                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-gold/10 text-amber-600 dark:text-gold border border-gold/20">
                                                        Pending
                                                    </span>
                                                ) : (
                                                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300">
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
                                        buttonVariants({
                                            variant: "outline",
                                            size: "sm",
                                        }),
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
                                        onClick={() => setShowAddForm(false)}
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
                                              ? `Submit for Approval (${selectedAccountIds.length})`
                                              : "Submit for Approval"}
                                    </Button>
                                </div>
                            </div>
                        </form>
                    )}
                </div>
            )}

            {items.length > 0 && (
                <>
                    {/* Mobile Compact Account Authorization Cards (< md) */}
                    <div className="md:hidden space-y-2">
                        {items.map((item) => {
                            const meta = getStatusMeta(item.status);
                            return (
                                <div
                                    key={`mobile-${item.id}`}
                                    className="p-2.5 rounded-xl bg-gray-50/70 dark:bg-[#151925]/80 border border-dashboard dark:border-white/[0.08] space-y-1.5"
                                >
                                    {/* Row 1: #Account + Type + Broker + Action */}
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="tabular-nums text-xs font-extrabold text-gray-900 dark:text-white shrink-0">
                                                #{item.accountNumber}
                                            </span>
                                            <span
                                                className={cn(
                                                    "px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider border shrink-0 tabular-nums",
                                                    item.isDemo
                                                        ? "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20"
                                                        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                                )}
                                            >
                                                {item.isDemo ? "DEMO" : "REAL"}
                                            </span>
                                            <span className="px-1.5 py-0.5 rounded-sm bg-white dark:bg-white/[0.06] border border-dashboard dark:border-white/10 text-[10px] font-bold text-gray-600 dark:text-gray-300 truncate">
                                                {item.broker}
                                            </span>
                                        </div>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            aria-label={
                                                item.status === "PENDING"
                                                    ? `Cancel request for account #${item.accountNumber}`
                                                    : `Remove account #${item.accountNumber}`
                                            }
                                            disabled={busyId === item.id}
                                            onClick={() =>
                                                requestRemoveOrCancel(item)
                                            }
                                            className="h-6 px-2 rounded-lg text-[10px] text-gray-500 hover:text-rose-600 dark:text-gray-300 dark:hover:text-rose-400 hover:bg-rose-500/10 border-dashboard dark:border-white/10 shrink-0"
                                        >
                                            <Trash2 size={11} />
                                            <span>
                                                {item.status === "PENDING"
                                                    ? "Cancel"
                                                    : "Remove"}
                                            </span>
                                        </Button>
                                    </div>

                                    {/* Row 2: Status Badge + Helper */}
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span
                                            className={cn(
                                                "inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold border",
                                                meta.badgeClass
                                            )}
                                        >
                                            {item.status === "APPROVED" ? (
                                                <CheckCircle2 size={10} />
                                            ) : item.status === "PENDING" ? (
                                                <Clock size={10} />
                                            ) : (
                                                <XCircle size={10} />
                                            )}
                                            {meta.label}
                                        </span>
                                        {item.status === "APPROVED" && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold bg-gold/10 text-amber-600 dark:text-gold border border-gold/20 tabular-nums">
                                                <Bot size={10} />
                                                {productCount > 0
                                                    ? `All ${productCount} Systems`
                                                    : "All MT5 Systems"}
                                            </span>
                                        )}
                                    </div>

                                    {(item.rejectReason || meta.helper) && (
                                        <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">
                                            {item.rejectReason
                                                ? `Reason: ${item.rejectReason}`
                                                : meta.helper}
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Desktop Account Authorization List (>= md) */}
                    <div className="hidden md:block divide-y divide-gray-100 dark:divide-white/[0.06] border border-dashboard dark:border-white/[0.08] rounded-xl overflow-hidden">
                        {items.map((item) => {
                            const meta = getStatusMeta(item.status);
                            return (
                                <div
                                    key={item.id}
                                    className="p-3.5 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-[#1E2028]"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="px-2.5 py-1 rounded-sm bg-gray-100 dark:bg-white/5 border border-dashboard dark:border-white/10 text-xs font-bold text-gray-700 dark:text-gray-300 shrink-0">
                                            {item.broker}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="tabular-nums text-sm font-bold text-gray-900 dark:text-white">
                                                    #{item.accountNumber}
                                                </span>
                                                <span
                                                    className={cn(
                                                        "px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider border tabular-nums",
                                                        item.isDemo
                                                            ? "bg-amber-500/10 text-amber-700 dark:text-gold border-amber-500/20"
                                                            : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                                    )}
                                                >
                                                    {item.isDemo
                                                        ? "DEMO"
                                                        : "REAL"}
                                                </span>
                                                <span
                                                    className={cn(
                                                        "inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold border",
                                                        meta.badgeClass
                                                    )}
                                                >
                                                    {item.status ===
                                                    "APPROVED" ? (
                                                        <CheckCircle2
                                                            size={11}
                                                        />
                                                    ) : item.status ===
                                                      "PENDING" ? (
                                                        <Clock size={11} />
                                                    ) : (
                                                        <XCircle size={11} />
                                                    )}
                                                    {meta.label}
                                                </span>
                                                {item.status === "APPROVED" && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold bg-gold/10 text-amber-600 dark:text-gold border border-gold/20 tabular-nums">
                                                        <Bot size={11} />
                                                        {productCount > 0
                                                            ? `All ${productCount} Systems Unlocked`
                                                            : "All MT5 Systems Unlocked"}
                                                    </span>
                                                )}
                                            </div>
                                            {item.rejectReason ? (
                                                <p className="text-xs text-rose-500 mt-0.5">
                                                    Reason: {item.rejectReason}
                                                </p>
                                            ) : meta.helper ? (
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                    {meta.helper}
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            aria-label={
                                                item.status === "PENDING"
                                                    ? `Cancel request for account #${item.accountNumber}`
                                                    : `Remove account #${item.accountNumber}`
                                            }
                                            disabled={busyId === item.id}
                                            onClick={() =>
                                                requestRemoveOrCancel(item)
                                            }
                                            className={cn(
                                                "rounded-lg h-8 px-3 text-xs",
                                                item.status !== "PENDING" &&
                                                    "text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border-rose-500/20"
                                            )}
                                        >
                                            <Trash2 size={13} />
                                            <span>
                                                {item.status === "PENDING"
                                                    ? "Cancel"
                                                    : "Remove"}
                                            </span>
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            <ConfirmDialog
                isOpen={Boolean(confirmRemoveItem)}
                title={`Remove Account #${confirmRemoveItem?.accountNumber ?? ""}?`}
                description={`Removing #${confirmRemoveItem?.accountNumber ?? ""} (${confirmRemoveItem?.broker ?? ""}) will immediately revoke MT5 EA access and any linked Partner Pro or Trial entitlement for this account.`}
                confirmText="Remove Account"
                cancelText="Cancel"
                variant="danger"
                isLoading={Boolean(
                    confirmRemoveItem && busyId === confirmRemoveItem.id
                )}
                onCancel={() => {
                    if (!busyId) setConfirmRemoveItem(null);
                }}
                onConfirm={async () => {
                    if (!confirmRemoveItem) return;
                    const target = confirmRemoveItem;
                    await handleRemoveOrCancel(target);
                    setConfirmRemoveItem(null);
                }}
            />
        </div>
    );
}
