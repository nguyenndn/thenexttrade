"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
    Activity,
    Users,
    Crown,
    Search,
    ChevronDown,
    ChevronUp,
    ExternalLink,
    DollarSign,
    Briefcase,
    MoreHorizontal,
    XCircle,
    CheckCircle2,
    ShieldAlert,
    Clock,
    RefreshCw,
    Send,
    Filter,
    TrendingUp,
    BarChart3,
    AlertTriangle,
    Check,
    X,
    LogIn,
    CheckSquare,
    Square,
    CalendarPlus,
    BellRing,
    Hash,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PremiumInput } from "@/components/ui/PremiumInput";
import { BrokerLogo } from "@/components/ui/BrokerLogo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { AccountIbAttributionBadge } from "@/components/admin/users/AccountIbAttributionBadge";
import { SavedPasswordReveal } from "@/components/trading-accounts/SavedPasswordReveal";
import { CredentialCopyChip } from "@/components/trading-accounts/CredentialCopyChip";
import {
    IbTraderPaginatedResult,
    IbTraderFilters,
    IbTraderRow,
    ExpandedTraderAccount,
} from "@/lib/admin/ib/ib-monitor.types";
import {
    adminGrantProductAccessAction,
    adminRevokeProductAccessAction,
    adminSendSetupReminderAction,
    adminBulkExtendGracePeriodAction,
    adminBulkSendSetupReminderAction,
} from "@/actions/admin-ib";
import { impersonateUserAction } from "@/actions/admin-impersonate";
import { revokeProAccess } from "@/actions/vip-request";

interface Props {
    initialData: IbTraderPaginatedResult;
    currentFilters: IbTraderFilters;
}

function FilterMenu({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value?: string;
    options: Array<{ value: string; label: string }>;
    onChange: (value: string) => void;
}) {
    const selected = options.find((option) => option.value === value) || options[0];
    return (
        <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-gray-400">{label}:</span>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="text-xs font-bold h-[38px] gap-1.5 px-3 rounded-lg">
                        {selected.label}
                        <ChevronDown size={14} className="opacity-60" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-52">
                    {options.map((option) => (
                        <DropdownMenuItem key={option.value} onClick={() => onChange(option.value)}>
                            {option.label}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

export function TraderMonitorClient({ initialData, currentFilters }: Props) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();

    const [expandedUserIds, setExpandedUserIds] = useState<Set<string>>(new Set());
    const [searchInputValue, setSearchInputValue] = useState(currentFilters.q || "");
    const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
    const [isBulkGraceOpen, setIsBulkGraceOpen] = useState(false);
    const [bulkGraceDays, setBulkGraceDays] = useState<number>(7);
    const [isBulkReminderOpen, setIsBulkReminderOpen] = useState(false);
    const [isBulkProcessing, setIsBulkProcessing] = useState(false);

    const toggleSelectAll = () => {
        if (selectedUserIds.size === initialData.rows.length && initialData.rows.length > 0) {
            setSelectedUserIds(new Set());
        } else {
            setSelectedUserIds(new Set(initialData.rows.map((r) => r.userId)));
        }
    };

    const toggleSelectUser = (userId: string) => {
        setSelectedUserIds((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    };

    const handleImpersonate = async (userId: string, userName: string) => {
        toast.loading(`Starting impersonation session for ${userName}...`);
        const res = await impersonateUserAction(userId);
        toast.dismiss();
        if (res.success) {
            toast.success(`Switched view to ${res.targetName || userName}`);
            router.push("/dashboard");
            router.refresh();
        } else {
            toast.error(res.error || "Failed to impersonate user");
        }
    };

    const handleBulkExtendGrace = async () => {
        if (selectedUserIds.size === 0) return;
        setIsBulkProcessing(true);
        const res = await adminBulkExtendGracePeriodAction({
            userIds: Array.from(selectedUserIds),
            days: bulkGraceDays,
        });
        setIsBulkProcessing(false);
        setIsBulkGraceOpen(false);
        if (res.success) {
            toast.success(`Grace period extended by ${bulkGraceDays} days for ${res.count} traders`);
            setSelectedUserIds(new Set());
            router.refresh();
        } else {
            toast.error(res.error || "Failed to extend grace period");
        }
    };

    const handleBulkSendReminder = async () => {
        if (selectedUserIds.size === 0) return;
        setIsBulkProcessing(true);
        const res = await adminBulkSendSetupReminderAction({
            userIds: Array.from(selectedUserIds),
            productSlug: "gold-scalper-ninja",
        });
        setIsBulkProcessing(false);
        setIsBulkReminderOpen(false);
        if (res.success) {
            toast.success(`Setup reminders sent to ${res.count} traders`);
            setSelectedUserIds(new Set());
        } else {
            toast.error(res.error || "Failed to send setup reminders");
        }
    };

    const updateFilterParams = (updates: Record<string, string | null>) => {
        const params = new URLSearchParams(searchParams.toString());
        Object.entries(updates).forEach(([key, val]) => {
            if (val === null || val === "" || val === "ALL") {
                params.delete(key);
            } else {
                params.set(key, val);
            }
        });
        params.set("page", "1");
        startTransition(() => {
            router.push(`${pathname}?${params.toString()}`);
        });
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        updateFilterParams({ q: searchInputValue.trim() });
    };

    const toggleExpand = (userId: string) => {
        setExpandedUserIds((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    };

    const handleRevokePro = (userId: string) => {
        startTransition(async () => {
            const res = await revokeProAccess(userId);
            if (res.success) {
                toast.success("VIP Access revoked");
                router.refresh();
            } else {
                toast.error(res.error || "Failed to revoke VIP");
            }
        });
    };


    const handleGrantProduct = (userId: string, productSlug: string) => {
        startTransition(async () => {
            const res = await adminGrantProductAccessAction({
                targetUserId: userId,
                productSlug,
            });
            if (res.success) {
                toast.success(`Access granted for ${productSlug}`);
                router.refresh();
            } else {
                toast.error(res.error || "Failed to grant access");
            }
        });
    };

    const handleRevokeProduct = (userId: string, productSlug: string) => {
        startTransition(async () => {
            const res = await adminRevokeProductAccessAction({
                targetUserId: userId,
                productSlug,
            });
            if (res.success) {
                toast.success(`Access revoked for ${productSlug}`);
                router.refresh();
            } else {
                toast.error(res.error || "Failed to revoke access");
            }
        });
    };

    const handleSendReminder = (userId: string, productSlug: string) => {
        startTransition(async () => {
            const res = await adminSendSetupReminderAction({
                targetUserId: userId,
                productSlug,
            });
            if (res.success) {
                toast.success("Setup reminder sent");
            } else {
                toast.error(res.error || "Failed to send reminder");
            }
        });
    };

    const resetFilters = {
        q: null,
        vip: "ALL",
        product: "ALL",
        toolState: "ALL",
        broker: "ALL",
        accountHealth: "ALL",
        accountType: "ALL",
        syncSource: "ALL",
        capitalBand: "ALL",
        minAccounts: null,
        maxAccounts: null,
        lastTrade: "ALL",
        sort: "NEWEST",
    };

    const applyQuickView = (view: string) => {
        switch (view) {
            case "HIGHEST_CAPITAL":
                updateFilterParams({ ...resetFilters, sort: "CAPITAL_DESC" });
                break;
            case "HIGHEST_EQUITY":
                updateFilterParams({ ...resetFilters, sort: "EQUITY_DESC" });
                break;
            case "MOST_ACCOUNTS":
                updateFilterParams({ ...resetFilters, sort: "ACCOUNTS_DESC" });
                break;
            case "LAST_ACTIVITY":
                updateFilterParams({ ...resetFilters, sort: "LAST_ACTIVITY_DESC" });
                break;
            case "VIP_WITHOUT_SYNC":
                updateFilterParams({ ...resetFilters, vip: "ACTIVE", accountHealth: "NEVER_SYNCED" });
                break;
            case "STALE_VIP":
                updateFilterParams({ ...resetFilters, vip: "ACTIVE", accountHealth: "STALE" });
                break;
            case "EXPIRING_SOON":
                updateFilterParams({ ...resetFilters, vip: "EXPIRING" });
                break;
            case "NEVER_TRADED":
                updateFilterParams({ ...resetFilters, lastTrade: "NEVER" });
                break;
            default:
                updateFilterParams({ ...resetFilters, sort: "NEWEST" });
                break;
        }
    };

    const { summary, rows, page, totalPages, total } = initialData;

    return (
        <div className="space-y-6">
            {/* Quick View Presets Bar */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
                <span className="text-xs font-black uppercase text-gray-400 flex items-center gap-1 shrink-0 mr-1">
                    <Filter size={12} /> Quick Presets:
                </span>
                {[
                    { key: "ALL", label: "All Traders", icon: null },
                    { key: "HIGHEST_CAPITAL", label: "Highest Capital", icon: <DollarSign size={12} /> },
                    { key: "HIGHEST_EQUITY", label: "Highest Equity", icon: <TrendingUp size={12} /> },
                    { key: "MOST_ACCOUNTS", label: "Most Accounts", icon: <BarChart3 size={12} /> },
                    { key: "LAST_ACTIVITY", label: "Last Activity", icon: <Clock size={12} /> },
                    { key: "VIP_WITHOUT_SYNC", label: "VIP Without Sync", icon: <AlertTriangle size={12} className="text-amber-500" /> },
                    { key: "STALE_VIP", label: "VIP Sync Overdue", icon: <AlertTriangle size={12} className="text-red-400" /> },
                    { key: "EXPIRING_SOON", label: "Temporary VIP Expiring Soon", icon: <Clock size={12} /> },
                ].map((preset) => (
                    <Button
                        key={preset.key}
                        type="button"
                        variant="ghost"
                        onClick={() => applyQuickView(preset.key)}
                        className="px-3 py-1.5 h-auto rounded-lg text-xs font-bold whitespace-nowrap border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] text-gray-700 dark:text-gray-300 hover:border-primary transition-colors shadow-sm flex items-center gap-1.5"
                    >
                        {preset.icon}
                        {preset.label}
                    </Button>
                ))}
            </div>

            {/* Overview KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-lg bg-gold/10 text-amber-600 dark:text-gold">
                            <Users size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                                Total Traders (In Filter)
                            </p>
                            <p className="text-xl font-black font-mono tabular-nums text-gray-900 dark:text-white mt-0.5">
                                {summary.totalTradersInFilter}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500">
                            <DollarSign size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                                Reported Capital (USD)
                            </p>
                            <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 font-mono tabular-nums">
                                {summary.totalReportedCapitalUSD !== null
                                    ? `$${summary.totalReportedCapitalUSD.toLocaleString("en-US", { minimumFractionDigits: 2 })}`
                                    : "Multiple Currencies"}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-500">
                            <Crown size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                                Active VIP Traders
                            </p>
                            <p className="text-xl font-black font-mono tabular-nums text-gray-900 dark:text-white mt-0.5">
                                {summary.activeVipTraders}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-lg bg-gold/10 text-amber-600 dark:text-gold">
                            <Briefcase size={20} />
                        </div>
                        <div>
                            <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">
                                Connected Accounts
                            </p>
                            <p className="text-xl font-black font-mono tabular-nums text-gray-900 dark:text-white mt-0.5">
                                {summary.connectedAccountsCount}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Filter & Controls Bar */}
            <div className="bg-white dark:bg-[#1E2028] p-4 rounded-xl border border-gray-200 dark:border-white/10 shadow-sm space-y-4">
                <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-3 items-center">
                    <div className="w-full md:w-96">
                        <PremiumInput
                            aria-label="Search traders by name, email, or account number"
                            value={searchInputValue}
                            onChange={(e) => setSearchInputValue(e.target.value)}
                            icon={Search}
                            className="w-full"
                        />
                    </div>
                    <Button type="submit" variant="outline" className="h-[42px] px-5 font-bold text-xs">
                        Search
                    </Button>
                    {currentFilters.q && (
                        <Button
                            type="button"
                            variant="outline"
                            className="h-[42px] px-4 font-bold text-xs"
                            onClick={() => {
                                setSearchInputValue("");
                                updateFilterParams({ q: null });
                            }}
                        >
                            Clear
                        </Button>
                    )}
                </form>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100 dark:border-white/5">
                    {/* VIP Filter */}
                    <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-gray-400">VIP:</span>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="text-xs font-bold h-[38px] gap-1.5 px-3 rounded-lg">
                                    {currentFilters.vip === "ACTIVE"
                                        ? "Active VIP"
                                        : currentFilters.vip === "GRACE"
                                            ? "Temporary VIP"
                                            : currentFilters.vip === "EXPIRING"
                                                ? "Expiring Soon (≤7d)"
                                                : currentFilters.vip === "FREE"
                                                    ? "Free User"
                                                    : currentFilters.vip === "REVOKED"
                                                        ? "Revoked"
                                                        : "All VIP States"}
                                    <ChevronDown size={14} className="opacity-60" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-48">
                                <DropdownMenuItem onClick={() => updateFilterParams({ vip: "ALL" })}>
                                    All VIP States
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ vip: "ACTIVE" })}>
                                    Active VIP
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ vip: "GRACE" })}>
                                    Temporary VIP
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ vip: "EXPIRING" })}>
                                    Expiring Soon (≤7d)
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ vip: "FREE" })}>
                                    Free User
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ vip: "REVOKED" })}>
                                    Revoked
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    {/* Product Filter */}
                    <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-gray-400">Product:</span>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="text-xs font-bold h-[38px] gap-1.5 px-3 rounded-lg">
                                    {currentFilters.product === "goldscalperninja"
                                        ? "GoldScalperNinja"
                                        : currentFilters.product === "trade-manager"
                                            ? "Trade Manager"
                                            : currentFilters.product === "gsn-phoenix-grid"
                                                ? "GSN - Apex Gold Sentinel"
                                                : "All Products"}
                                    <ChevronDown size={14} className="opacity-60" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-48">
                                <DropdownMenuItem onClick={() => updateFilterParams({ product: "ALL" })}>
                                    All Products
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ product: "goldscalperninja" })}>
                                    GoldScalperNinja
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ product: "trade-manager" })}>
                                    Trade Manager
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ product: "gsn-phoenix-grid" })}>
                                    GSN - Apex Gold Sentinel
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    {/* Sync Source Filter */}
                    <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-gray-400">Sync Source:</span>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="text-xs font-bold h-[38px] gap-1.5 px-3 rounded-lg">
                                    {currentFilters.syncSource === "CLOUD_SYNC"
                                        ? "Cloud Sync"
                                        : currentFilters.syncSource === "EA_SYNC"
                                            ? "Trade Manager"
                                            : currentFilters.syncSource === "WAITING_SYNC"
                                                ? "Waiting Sync"
                                                : currentFilters.syncSource === "MANUAL"
                                                    ? "Manual Entry"
                                                    : currentFilters.syncSource === "UNKNOWN"
                                                        ? "Unknown Source"
                                                        : "All Sync Sources"}
                                    <ChevronDown size={14} className="opacity-60" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-48">
                                <DropdownMenuItem onClick={() => updateFilterParams({ syncSource: "ALL" })}>
                                    All Sync Sources
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ syncSource: "CLOUD_SYNC" })}>
                                    Cloud Sync
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ syncSource: "EA_SYNC" })}>
                                    Trade Manager
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ syncSource: "WAITING_SYNC" })}>
                                    Waiting Sync
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ syncSource: "MANUAL" })}>
                                    Manual Entry
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ syncSource: "UNKNOWN" })}>
                                    Unknown Source
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    {/* Sort Filter */}
                    <div className="flex items-center gap-1.5 ml-auto">
                        <span className="text-xs font-bold text-gray-400">Sort By:</span>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="text-xs font-bold h-[38px] gap-1.5 px-3 rounded-lg">
                                    {currentFilters.sort === "CAPITAL_DESC"
                                        ? "Highest Capital"
                                        : currentFilters.sort === "EQUITY_DESC"
                                            ? "Highest Equity"
                                            : currentFilters.sort === "ACCOUNTS_DESC"
                                                ? "Most Accounts"
                                                : currentFilters.sort === "LAST_ACTIVITY_DESC"
                                                    ? "Last Activity"
                                                    : "Newest Joined"}
                                    <ChevronDown size={14} className="opacity-60" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem onClick={() => updateFilterParams({ sort: "NEWEST" })}>
                                    Newest Joined
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ sort: "CAPITAL_DESC" })}>
                                    Highest Capital
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ sort: "EQUITY_DESC" })}>
                                    Highest Equity
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ sort: "ACCOUNTS_DESC" })}>
                                    Most Accounts
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateFilterParams({ sort: "LAST_ACTIVITY_DESC" })}>
                                    Last Activity
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3 dark:border-white/5">
                    <FilterMenu
                        label="Tool"
                        value={currentFilters.toolState}
                        options={[
                            { value: "ALL", label: "All Tool States" },
                            { value: "NO_ACCESS", label: "No Access" },
                            { value: "GRANTED", label: "Granted" },
                            { value: "DOWNLOADED", label: "Downloaded" },
                            { value: "RECENTLY_USED", label: "Recently Used" },
                            { value: "ACTIVE", label: "Active" },
                            { value: "STALE", label: "No Recent Tool Activity" },
                            { value: "UNKNOWN_LEGACY", label: "Legacy / Unknown" },
                        ]}
                        onChange={(value) => updateFilterParams({ toolState: value })}
                    />
                    <FilterMenu
                        label="Health"
                        value={currentFilters.accountHealth}
                        options={[
                            { value: "ALL", label: "All Health" },
                            { value: "CONNECTED", label: "Connected (<24h)" },
                            { value: "NO_TRADES", label: "No Trades" },
                            { value: "NEVER_SYNCED", label: "Never Synced" },
                            { value: "STALE", label: "Sync Overdue (1-7d)" },
                            { value: "DISCONNECTED", label: "Disconnected (>7d)" },
                        ]}
                        onChange={(value) => updateFilterParams({ accountHealth: value })}
                    />
                    <FilterMenu
                        label="Type"
                        value={currentFilters.accountType}
                        options={[
                            { value: "ALL", label: "All Account Types" },
                            { value: "REAL", label: "Real / Funded" },
                            { value: "DEMO", label: "Demo" },
                            { value: "UNKNOWN", label: "Unknown" },
                        ]}
                        onChange={(value) => updateFilterParams({ accountType: value })}
                    />
                    <FilterMenu
                        label="Capital"
                        value={currentFilters.capitalBand}
                        options={[
                            { value: "ALL", label: "All Capital" },
                            { value: "0_1K", label: "Under $1K" },
                            { value: "1K_10K", label: "$1K-$10K" },
                            { value: "10K_50K", label: "$10K-$50K" },
                            { value: "50K_PLUS", label: "$50K+" },
                        ]}
                        onChange={(value) => updateFilterParams({ capitalBand: value })}
                    />
                    <FilterMenu
                        label="Last Trade"
                        value={currentFilters.lastTrade}
                        options={[
                            { value: "ALL", label: "Any Last Trade" },
                            { value: "TODAY", label: "Today" },
                            { value: "7D", label: "Last 7 Days" },
                            { value: "30D", label: "Last 30 Days" },
                            { value: "NEVER", label: "Never Traded" },
                        ]}
                        onChange={(value) => updateFilterParams({ lastTrade: value })}
                    />
                    <FilterMenu
                        label="Min Accounts"
                        value={currentFilters.minAccounts?.toString() || "ALL"}
                        options={[
                            { value: "ALL", label: "Any Minimum" },
                            { value: "1", label: "1+ Account" },
                            { value: "2", label: "2+ Accounts" },
                            { value: "3", label: "3+ Accounts" },
                            { value: "5", label: "5+ Accounts" },
                        ]}
                        onChange={(value) => updateFilterParams({ minAccounts: value })}
                    />
                    <FilterMenu
                        label="Max Accounts"
                        value={currentFilters.maxAccounts?.toString() || "ALL"}
                        options={[
                            { value: "ALL", label: "Any Maximum" },
                            { value: "1", label: "Up to 1" },
                            { value: "2", label: "Up to 2" },
                            { value: "3", label: "Up to 3" },
                            { value: "5", label: "Up to 5" },
                        ]}
                        onChange={(value) => updateFilterParams({ maxAccounts: value })}
                    />
                </div>
            </div>

            {/* Main Trader Table */}
            <div className="bg-white dark:bg-[#1E2028] rounded-xl border border-gray-200 dark:border-white/10 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] text-[11px] font-black uppercase text-gray-500 tracking-wider">
                                <th className="py-3 px-3 w-10 text-center">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={toggleSelectAll}
                                        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 h-auto w-auto p-0 inline-flex items-center justify-center transition-colors hover:bg-transparent"
                                        aria-label="Select all traders"
                                    >
                                        {selectedUserIds.size > 0 && selectedUserIds.size === rows.length ? (
                                            <CheckSquare size={16} className="text-primary" />
                                        ) : (
                                            <Square size={16} />
                                        )}
                                    </Button>
                                </th>
                                <th className="py-3 px-4">Trader Info</th>
                                <th className="py-3 px-4">VIP Plan</th>
                                <th className="py-3 px-4">Funding</th>
                                <th className="py-3 px-4">Policy</th>
                                <th className="py-3 px-4">Canonical Products</th>
                                <th className="py-3 px-4">Trading Style</th>
                                <th className="py-3 px-4">Accounts & Capital</th>
                                <th className="py-3 px-4">30d Activity</th>
                                <th className="py-3 text-right px-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-sm">
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="text-center py-12 text-gray-400">
                                        No traders found matching current filters.
                                    </td>
                                </tr>
                            ) : (
                                rows.map((trader) => {
                                    const isExpanded = expandedUserIds.has(trader.userId);

                                    return (
                                        <React.Fragment key={trader.userId}>
                                            <tr className="hover:bg-gray-50/50 dark:hover:bg-white/[0.02] transition-colors">
                                                {/* Select Checkbox */}
                                                <td className="py-3.5 px-3 text-center w-10">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => toggleSelectUser(trader.userId)}
                                                        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 h-auto w-auto p-0 inline-flex items-center justify-center transition-colors hover:bg-transparent"
                                                        aria-label={`Select trader ${trader.userName}`}
                                                    >
                                                        {selectedUserIds.has(trader.userId) ? (
                                                            <CheckSquare size={16} className="text-primary" />
                                                        ) : (
                                                            <Square size={16} />
                                                        )}
                                                    </Button>
                                                </td>

                                                {/* User Info */}
                                                <td className="py-3.5 px-4">
                                                    <div className="flex items-center gap-3">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => toggleExpand(trader.userId)}
                                                            aria-label={isExpanded ? "Collapse trader accounts" : "Expand trader accounts"}
                                                            className="p-1 h-auto w-auto rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white"
                                                        >
                                                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                        </Button>
                                                        <div>
                                                            <Link
                                                                href={`/admin/users/${trader.userId}`}
                                                                className="font-bold text-gray-900 dark:text-white hover:text-primary transition-colors flex items-center gap-1.5"
                                                            >
                                                                {trader.userName}
                                                                <ExternalLink size={12} className="opacity-50" />
                                                            </Link>
                                                            <p className="text-xs text-gray-500 font-mono">
                                                                {trader.userEmail}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* VIP Status */}
                                                <td className="py-3.5 px-4">
                                                    {trader.vipStatus === "ACTIVE" ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                                                            <Crown size={10} /> Active VIP
                                                        </span>
                                                    ) : trader.vipStatus === "GRACE" ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20">
                                                            <Clock size={10} /> Temporary VIP
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-white/10">
                                                            Free Plan
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Funding State */}
                                                <td className="py-3.5 px-4">
                                                    {trader.fundingState === "VERIFIED" ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                                                            <CheckCircle2 size={10} /> Verified
                                                        </span>
                                                    ) : trader.fundingState === "GRACE" ? (
                                                        <span
                                                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20"
                                                            title={trader.fundingGraceUntil ? `Grace until ${new Date(trader.fundingGraceUntil).toLocaleDateString()}` : undefined}
                                                        >
                                                            <Clock size={10} /> Grace
                                                        </span>
                                                    ) : trader.fundingState === "EXPIRED" ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20">
                                                            <ShieldAlert size={10} /> Expired
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-gray-400">None</span>
                                                    )}
                                                </td>

                                                {/* Activity Policy */}
                                                <td className="py-3.5 px-4">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold border ${
                                                            trader.policyState === "ACTIVE"
                                                                ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20"
                                                                : trader.policyState === "WARNED"
                                                                  ? "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/20"
                                                                  : "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/20"
                                                        }`}
                                                        title={trader.policyReason || undefined}
                                                    >
                                                        {trader.policyState === "ACTIVE" ? (
                                                            <Activity size={10} />
                                                        ) : trader.policyState === "WARNED" ? (
                                                            <AlertTriangle size={10} />
                                                        ) : (
                                                            <XCircle size={10} />
                                                        )}
                                                        {trader.policyState}
                                                    </span>
                                                </td>

                                                {/* Canonical Products Usage */}
                                                <td className="py-3.5 px-4">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {trader.products.map((p) => (
                                                            <span
                                                                key={p.productId}
                                                                className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${p.usageState === "ACTIVE"
                                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20"
                                                                        : p.usageState === "RECENTLY_USED"
                                                                            ? "bg-gold/10 text-amber-700 border-gold/20 dark:text-gold"
                                                                            : p.usageState === "DOWNLOADED"
                                                                                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20"
                                                                                : "bg-gray-50 text-gray-400 border-gray-200 dark:bg-white/5 dark:text-gray-500 dark:border-white/10"
                                                                    }`}
                                                            >
                                                                {p.productSlug.slice(0, 4)}: {p.usageState}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>

                                                {/* Trading Style */}
                                                <td className="py-3.5 px-4">
                                                    {trader.tradingStyle ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20">
                                                            {trader.tradingStyle}
                                                        </span>
                                                    ) : (
                                                        <span className="text-gray-400">—</span>
                                                    )}
                                                </td>

                                                {/* Accounts & Capital */}
                                                <td className="py-3.5 px-4">
                                                    <div>
                                                        <p className="font-mono tabular-nums font-bold text-gray-900 dark:text-white text-xs sm:text-sm">
                                                            {(() => {
                                                                const currencies = Object.entries(trader.reportedCapitalByCurrency || {});
                                                                if (currencies.length === 0) return "$0.00";
                                                                const usd = trader.reportedCapitalByCurrency["USD"];
                                                                const others = currencies.filter(([c]) => c !== "USD");
                                                                if (usd !== undefined && others.length > 0) {
                                                                    return `$${usd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (+${others.map(([c, v]) => `${v.toLocaleString("en-US", { maximumFractionDigits: 0 })} ${c}`).join(", ")})`;
                                                                }
                                                                return currencies.map(([c, v]) => `${c === "USD" ? "$" : ""}${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${c !== "USD" ? ` ${c}` : ""}`).join(" · ");
                                                            })()}
                                                        </p>
                                                        <p className="text-xs font-mono tabular-nums text-gray-500 font-medium">
                                                            {trader.registeredAccountCount} registered
                                                            {trader.demoAccountCount > 0
                                                                ? ` (${trader.demoAccountCount} demo)`
                                                                : ""}{" "}
                                                            · {trader.connectedAccountCount} live connected
                                                        </p>
                                                    </div>
                                                </td>

                                                {/* 30d Activity */}
                                                <td className="py-3.5 px-4">
                                                    <div className="font-mono tabular-nums">
                                                        <p className="font-bold text-gray-900 dark:text-white">
                                                            {trader.totalTrades30d} trades
                                                        </p>
                                                        <p className="text-xs text-gray-500">
                                                            {trader.totalLotVolume30d.toFixed(2)} lots (30d)
                                                        </p>
                                                    </div>
                                                </td>

                                                {/* Actions */}
                                                <td className="py-3.5 px-4 text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button size="sm" variant="ghost" className="h-8 w-8 p-0" aria-label="More actions">
                                                                <MoreHorizontal size={16} />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end" className="w-52">
                                                            <DropdownMenuItem
                                                                onClick={() => handleImpersonate(trader.userId, trader.userName)}
                                                                className="text-amber-600 dark:text-amber-400 font-medium cursor-pointer"
                                                            >
                                                                <LogIn size={14} className="mr-2" /> Impersonate Trader
                                                            </DropdownMenuItem>
                                                            {trader.vipStatus === "ACTIVE" && (
                                                                <DropdownMenuItem
                                                                    onClick={() => handleRevokePro(trader.userId)}
                                                                    className="text-red-600 dark:text-red-400"
                                                                >
                                                                    <XCircle size={14} className="mr-2" /> Revoke VIP Access
                                                                </DropdownMenuItem>
                                                            )}
                                                            <DropdownMenuItem onClick={() => handleSendReminder(trader.userId, "goldscalperninja")}>
                                                                <Send size={14} className="mr-2" /> Send Setup Reminder
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </td>
                                            </tr>

                                            {/* Expanded Account Details */}
                                            {isExpanded && (
                                                <tr className="bg-gray-50/80 dark:bg-white/[0.01]">
                                                    <td colSpan={10} className="p-4 border-t border-b border-gray-100 dark:border-white/5">
                                                        <div className="space-y-3">
                                                            <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 tabular-nums">
                                                                Linked Trading Accounts ({trader.accounts.length})
                                                            </h4>
                                                            {trader.accounts.length === 0 ? (
                                                                <p className="text-xs text-gray-400">No accounts connected yet.</p>
                                                            ) : (
                                                                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                                                    {trader.accounts.map((acc) => (
                                                                        <div
                                                                            key={acc.id}
                                                                            className="p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] space-y-2.5"
                                                                        >
                                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                                <CredentialCopyChip
                                                                                    value={acc.rawAccountNumber || acc.accountNumber}
                                                                                    displayValue={acc.accountNumber}
                                                                                    icon={Hash}
                                                                                    toastLabel="MT5 Account Number"
                                                                                />
                                                                                <div className="flex items-center gap-1.5 shrink-0">
                                                                                    <AccountIbAttributionBadge
                                                                                        accountId={acc.id}
                                                                                        initialAttribution={acc.ibAttribution}
                                                                                        userId={trader.userId}
                                                                                        accountNumber={acc.accountNumber}
                                                                                    />
                                                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-gold/10 text-amber-700 dark:text-gold border border-gold/20">
                                                                                        {acc.syncSourceLabel}
                                                                                    </span>
                                                                                </div>
                                                                            </div>
                                                                            <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                                                                                <div className="min-w-0 truncate">
                                                                                    <span className="font-semibold text-gray-700 dark:text-gray-300">
                                                                                        {acc.broker} ({acc.platform})
                                                                                    </span>
                                                                                    {acc.server && (
                                                                                        <span className="text-gray-400"> · {acc.server}</span>
                                                                                    )}
                                                                                </div>
                                                                                <span className="shrink-0 font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                                                                                    ${acc.balance.toLocaleString("en-US")} {acc.currency}
                                                                                </span>
                                                                            </div>
                                                                            <SavedPasswordReveal
                                                                                accountId={acc.id}
                                                                                hasSavedPassword={Boolean(acc.hasSavedPassword)}
                                                                                variant="field"
                                                                                showEmptyBadge
                                                                            />
                                                                            <div className="text-[11px] font-mono tabular-nums text-gray-400 flex items-center justify-between pt-1.5 border-t border-gray-200/60 dark:border-white/5">
                                                                                <span>Trades: {acc.totalTrades}</span>
                                                                                <span className="flex items-center gap-1 font-sans">
                                                                                    Fresh:{" "}
                                                                                    {acc.isFresh ? (
                                                                                        <Check size={12} className="text-emerald-500" />
                                                                                    ) : (
                                                                                        <X size={12} className="text-red-400" />
                                                                                    )}
                                                                                    {acc.isFresh ? "Yes" : "No"}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="p-4 border-t border-gray-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
                    <div className="font-mono tabular-nums">
                        Showing page <span className="font-bold text-gray-900 dark:text-white">{page}</span> of{" "}
                        <span className="font-bold text-gray-900 dark:text-white">{totalPages}</span> ({total} total traders)
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={page <= 1 || isPending}
                            onClick={() => updateFilterParams({ page: `${page - 1}` })}
                        >
                            Previous
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={page >= totalPages || isPending}
                            onClick={() => updateFilterParams({ page: `${page + 1}` })}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </div>

            {/* Floating Bulk Action Bar */}
            {selectedUserIds.size > 0 && (
                <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:inset-x-auto lg:bottom-6 lg:left-1/2 lg:-translate-x-1/2 z-40 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 bg-gray-950/95 dark:bg-[#0D111C]/95 backdrop-blur-md border border-gray-800 dark:border-white/10 px-5 py-3 rounded-lg shadow-2xl text-white animate-in fade-in slide-in-from-bottom-4 duration-200">
                    <div className="flex items-center gap-2 pb-2 border-b sm:pb-0 sm:border-b-0 sm:pr-3 sm:border-r border-gray-800 dark:border-white/10 text-xs font-bold tabular-nums">
                        <span className="h-2 w-2 rounded-full bg-primary animate-pulse shrink-0" />
                        <span>
                            {selectedUserIds.size} {selectedUserIds.size === 1 ? "trader" : "traders"} selected
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs font-bold gap-1.5 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 rounded-lg"
                            onClick={() => {
                                setBulkGraceDays(7);
                                setIsBulkGraceOpen(true);
                            }}
                        >
                            <CalendarPlus size={13} />
                            Extend Grace (+7d)
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs font-bold gap-1.5 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 rounded-lg"
                            onClick={() => {
                                setBulkGraceDays(14);
                                setIsBulkGraceOpen(true);
                            }}
                        >
                            <CalendarPlus size={13} />
                            Extend Grace (+14d)
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs font-bold gap-1.5 border-gold/30 text-amber-400 hover:bg-gold/10 rounded-lg"
                            onClick={() => setIsBulkReminderOpen(true)}
                        >
                            <BellRing size={13} />
                            Send Setup Reminder
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs text-gray-400 hover:text-white rounded-lg"
                            onClick={() => setSelectedUserIds(new Set())}
                        >
                            Clear
                        </Button>
                    </div>
                </div>
            )}

            {/* Bulk Extend Grace Dialog */}
            <ConfirmDialog
                isOpen={isBulkGraceOpen}
                title="Bulk Extend Grace Period"
                description={`Are you sure you want to extend the temporary VIP Grace Period by ${bulkGraceDays} days for all ${selectedUserIds.size} selected trader(s)?`}
                confirmText={`Extend +${bulkGraceDays} Days`}
                cancelText="Cancel"
                isLoading={isBulkProcessing}
                onConfirm={handleBulkExtendGrace}
                onCancel={() => setIsBulkGraceOpen(false)}
            />

            {/* Bulk Send Reminder Dialog */}
            <ConfirmDialog
                isOpen={isBulkReminderOpen}
                title="Bulk Send Setup Reminder"
                description={`Send a sync setup reminder notification to ${selectedUserIds.size} selected trader(s) with instructions to sync MetaTrader 5 via Cloud Sync or Trade Manager?`}
                confirmText="Send Reminders"
                cancelText="Cancel"
                isLoading={isBulkProcessing}
                onConfirm={handleBulkSendReminder}
                onCancel={() => setIsBulkReminderOpen(false)}
            />
        </div>
    );
}
