"use client";

import Link from "next/link";
import {
    LineChart,
    WalletCards,
    Bot,
    Hash,
    Server,
    CheckCircle2,
    Clock,
    ShieldAlert,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { AccountIbAttributionBadge } from "@/components/admin/users/AccountIbAttributionBadge";
import { VipRegistrationTypeBadge } from "@/components/admin/ib/VipRegistrationTypeBadge";
import { SavedPasswordReveal } from "@/components/trading-accounts/SavedPasswordReveal";
import { CredentialCopyChip } from "@/components/trading-accounts/CredentialCopyChip";
import { normalizeSyncSource } from "@/lib/sync/sync-source";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { normalizeBrokerKey } from "@/lib/trading-account-identity";
import {
    convertToUsdEquivalent,
    formatAccountBalance,
    getCurrencyInfo,
} from "@/lib/utils/cent-account";

export interface TradingAccountItem {
    id: string;
    name: string | null;
    broker: string | null;
    balance: number;
    equity?: number | null;
    currency?: string | null;
    status: string;
    platform: string;
    accountNumber: string | null;
    accountType: string | null;
    server: string | null;
    eaVersion?: string | null;
    lastHeartbeat?: Date | string | null;
    lastSync?: Date | string | null;
    totalTrades?: number | null;
    syncSource?: string | null;
    ibAttribution?: string | null;
    ibAttributionSource?: string | null;
    ibAttributionAt?: Date | string | null;
    ibAttributionBy?: string | null;
    hasSavedPassword?: boolean;
    createdAt: Date | string;
}

export interface UserEaProductAccessItem {
    id: string;
    productId: string;
    tradingAccountId: string | null;
    status: string;
    lastUsedAt?: Date | string | null;
    lastHeartbeatAt?: Date | string | null;
    product: {
        id: string;
        name: string;
        slug: string;
        version: string;
        type: string;
    } | null;
}

export interface UserEaUsageEventItem {
    id: string;
    productId: string;
    tradingAccountId: string | null;
    eventType: string;
    occurredAt: Date | string;
    productVersion?: string | null;
    product: {
        id: string;
        name: string;
        slug: string;
        version: string;
    } | null;
}

export interface UserProEntitlementItem {
    id: string;
    tradingAccountId?: string | null;
    status: string;
    source?: string | null;
    accountNumber?: string | null;
}

export interface UserVipRequestItem {
    id: string;
    tradingAccountId?: string | null;
    accountNumber?: string | null;
    status: string;
    registrationType?: string | null;
}

export interface UserEaLicenseItem {
    id: string;
    broker: string;
    accountNumber: string;
    status: string;
    approvedBy?: string | null;
    expiryDate?: Date | string | null;
    note?: string | null;
}

interface UserAccountsListProps {
    accounts: TradingAccountItem[];
    userId: string;
    eaProductAccesses?: UserEaProductAccessItem[];
    eaProductUsageEvents?: UserEaUsageEventItem[];
    proEntitlements?: UserProEntitlementItem[];
    vipRequests?: UserVipRequestItem[];
    eaLicenses?: UserEaLicenseItem[];
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function UserAccountsList({
    accounts,
    userId,
    eaProductAccesses = [],
    eaProductUsageEvents = [],
    proEntitlements = [],
    vipRequests = [],
    eaLicenses = [],
}: UserAccountsListProps) {
    const hasGlobalPro = proEntitlements.some(
        (e) =>
            !e.tradingAccountId &&
            !e.accountNumber &&
            (e.status === "ACTIVE" || e.status === "GRACE")
    );
    const liveAccounts = accounts.filter((a) => !isDemoTradingAccount(a));
    const totalBalance = liveAccounts.reduce(
        (sum, a) =>
            sum + convertToUsdEquivalent(a.balance || 0, a.currency, a.server),
        0
    );
    const totalEquity = liveAccounts.reduce(
        (sum, a) =>
            sum +
            convertToUsdEquivalent(
                a.equity ?? a.balance ?? 0,
                a.currency,
                a.server
            ),
        0
    );

    const getAccountActiveEas = (accountId: string) => {
        const eaMap = new Map<
            string,
            {
                id: string;
                name: string;
                version: string;
                lastSignal: string | null;
            }
        >();

        for (const ar of eaProductAccesses) {
            if (ar.tradingAccountId === accountId && ar.product) {
                const sig =
                    ar.lastHeartbeatAt || ar.lastUsedAt
                        ? new Date(
                              (ar.lastHeartbeatAt || ar.lastUsedAt) as string
                          ).toISOString()
                        : null;
                eaMap.set(ar.product.id, {
                    id: ar.product.id,
                    name: ar.product.name,
                    version: ar.product.version,
                    lastSignal: sig,
                });
            }
        }

        for (const ev of eaProductUsageEvents) {
            if (ev.tradingAccountId === accountId && ev.product) {
                const existing = eaMap.get(ev.product.id);
                const evTime = new Date(ev.occurredAt).toISOString();
                if (
                    !existing ||
                    !existing.lastSignal ||
                    new Date(evTime) > new Date(existing.lastSignal)
                ) {
                    eaMap.set(ev.product.id, {
                        id: ev.product.id,
                        name: ev.product.name,
                        version: ev.productVersion || ev.product.version,
                        lastSignal: evTime,
                    });
                }
            }
        }

        return Array.from(eaMap.values());
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h3 className="text-base font-bold text-gray-800 dark:text-white flex items-center gap-2">
                        <WalletCards size={18} className="text-amber-600 dark:text-gold" />
                        Trading Accounts & Sync Status
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Overview of all live and demo MT5 accounts, capital allocations, sync status, and active EAs.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono tabular-nums text-xs font-bold text-gray-700 dark:text-gray-300 bg-gray-50/80 dark:bg-[#151925] border border-gray-200 dark:border-white/10 px-3 py-1 rounded-lg">
                        {accounts.length} Total ({liveAccounts.length} Real)
                    </span>
                    {liveAccounts.length > 0 && (
                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-3 py-1 rounded-lg font-mono tabular-nums">
                            ${totalBalance.toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                            })}{" "}
                            Bal · $
                            {totalEquity.toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                            })}{" "}
                            Eq
                        </span>
                    )}
                </div>
            </div>

            {accounts.length > 0 ? (
                <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white shadow-sm dark:divide-white/10 dark:border-white/10 dark:bg-[#1E2028]">
                    {accounts.map((acc) => {
                        const isDemo = isDemoTradingAccount(acc);
                        const lastActiveDate =
                            acc.lastHeartbeat || acc.lastSync;
                        const normSource = normalizeSyncSource(acc.syncSource);
                        const syncChannelLabel =
                            normSource === "CLOUD_SYNC" ||
                            (!acc.lastHeartbeat && acc.lastSync && !acc.eaVersion)
                                ? "Cloud Sync"
                                : normSource === "MANUAL"
                                  ? "Manual"
                                  : "EA";
                        const isOnline =
                            lastActiveDate &&
                            Date.now() - new Date(lastActiveDate).getTime() <=
                                TWENTY_FOUR_HOURS_MS;
                        const accountEas = getAccountActiveEas(acc.id);
                        const isAccountPro =
                            !isDemo &&
                            (hasGlobalPro ||
                                proEntitlements.some(
                                    (e) =>
                                        (e.tradingAccountId === acc.id ||
                                            (!e.tradingAccountId &&
                                                acc.accountNumber &&
                                                e.accountNumber ===
                                                    acc.accountNumber)) &&
                                        (e.status === "ACTIVE" ||
                                            e.status === "GRACE")
                                ));
                        const trimmedAccountNumber = acc.accountNumber?.trim();
                        const accBrokerKey = normalizeBrokerKey(acc.broker);
                        const licenseCandidates = trimmedAccountNumber
                            ? eaLicenses.filter(
                                  (lic) =>
                                      lic.accountNumber.trim() ===
                                      trimmedAccountNumber
                              )
                            : [];
                        const matchedLicense =
                            licenseCandidates.find(
                                (lic) =>
                                    accBrokerKey &&
                                    normalizeBrokerKey(lic.broker) ===
                                        accBrokerKey
                            ) ||
                            (licenseCandidates.length === 1
                                ? licenseCandidates[0]
                                : undefined);
                        const isMatchedLicenseExpired = Boolean(
                            matchedLicense &&
                                matchedLicense.status === "APPROVED" &&
                                matchedLicense.expiryDate &&
                                new Date(matchedLicense.expiryDate).getTime() <
                                    Date.now()
                        );
                        const demoLicenseStatus = matchedLicense
                            ? isMatchedLicenseExpired
                                ? "EXPIRED"
                                : matchedLicense.status
                            : null;
                        const isDemoMt5Verified = Boolean(
                            acc.lastSync &&
                                (acc.accountType || "").trim().toUpperCase() ===
                                    "DEMO"
                        );
                        const currencyInfo = getCurrencyInfo(
                            acc.currency,
                            acc.server
                        );
                        const showUsdEquivalent =
                            currencyInfo.isCent ||
                            (currencyInfo.code !== "USD" &&
                                currencyInfo.code !== "USDT" &&
                                currencyInfo.code !== "USDC");
                        const usdBalance = convertToUsdEquivalent(
                            acc.balance || 0,
                            acc.currency,
                            acc.server
                        );
                        const pendingPartnerRequest = vipRequests.find(
                            (r) =>
                                r.status === "PENDING" &&
                                (r.tradingAccountId === acc.id ||
                                    (!r.tradingAccountId &&
                                        Boolean(trimmedAccountNumber) &&
                                        r.accountNumber?.trim() ===
                                            trimmedAccountNumber))
                        );
                        const hasPendingPartnerRequest = Boolean(
                            pendingPartnerRequest
                        );

                        return (
                            <div
                                key={acc.id}
                                className="flex flex-col gap-4 p-4 transition-colors hover:bg-gray-50/50 dark:hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between sm:p-5"
                            >
                                <div className="flex min-w-0 items-start gap-3.5">
                                    <div className="p-2.5 bg-gray-100 dark:bg-white/5 rounded-lg text-gray-600 dark:text-gray-300 shrink-0 mt-0.5">
                                        <LineChart size={18} />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-bold text-gray-800 dark:text-white truncate">
                                                {acc.name || "Unnamed Account"}
                                            </p>
                                            {isDemo ? (
                                                <span className="shrink-0 text-[10px] font-bold bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 px-2 py-0.5 rounded-lg uppercase tracking-wider">
                                                    Demo
                                                </span>
                                            ) : (
                                                <span className="shrink-0 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-lg uppercase tracking-wider">
                                                    Real
                                                </span>
                                            )}
                                            {isAccountPro ? (
                                                <span className="shrink-0 text-[10px] font-black bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-lg uppercase tracking-wider">
                                                    PRO
                                                </span>
                                            ) : (
                                                <span className="shrink-0 text-[10px] font-bold bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-lg uppercase tracking-wider">
                                                    Free
                                                </span>
                                            )}
                                            {hasPendingPartnerRequest &&
                                                !isAccountPro && (
                                                    <>
                                                        <span className="shrink-0 text-[10px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-lg uppercase tracking-wider">
                                                            Partner Request: Pending
                                                        </span>
                                                        <VipRegistrationTypeBadge
                                                            registrationType={
                                                                pendingPartnerRequest?.registrationType
                                                            }
                                                        />
                                                    </>
                                                )}
                                        </div>

                                        <p className="mt-1 text-xs text-gray-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                            <span className="font-semibold text-gray-700 dark:text-gray-300">
                                                {acc.broker || "Unknown Broker"}
                                            </span>
                                            <span>·</span>
                                            <span>{acc.platform || "MT5"}</span>
                                            {syncChannelLabel === "EA" &&
                                                acc.eaVersion && (
                                                    <>
                                                        <span>·</span>
                                                        <span className="tabular-nums text-[11px] text-amber-600 dark:text-amber-400">
                                                            EA v{acc.eaVersion}
                                                        </span>
                                                    </>
                                                )}
                                        </p>

                                        {/* Dedicated MT5 Login Credentials Strip */}
                                        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-gray-200/80 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] p-2">
                                            {acc.accountNumber ? (
                                                <CredentialCopyChip
                                                    label="Login"
                                                    value={acc.accountNumber}
                                                    displayValue={`#${acc.accountNumber}`}
                                                    icon={Hash}
                                                    toastLabel="MT5 Account Number"
                                                />
                                            ) : (
                                                <span className="inline-flex h-8 items-center rounded-lg border border-dashed border-gray-200 dark:border-white/10 px-2.5 text-xs font-mono text-gray-400">
                                                    Login: N/A
                                                </span>
                                            )}
                                            {acc.server && (
                                                <CredentialCopyChip
                                                    label="Server"
                                                    value={acc.server}
                                                    icon={Server}
                                                    toastLabel="MT5 Server"
                                                />
                                            )}
                                            <SavedPasswordReveal
                                                accountId={acc.id}
                                                hasSavedPassword={Boolean(
                                                    acc.hasSavedPassword
                                                )}
                                                variant="bar"
                                                showEmptyBadge
                                            />
                                        </div>

                                        {/* Active EA Badges on this account */}
                                        {accountEas.length > 0 && (
                                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                                {accountEas.map((ea) => (
                                                    <Link
                                                        key={ea.id}
                                                        href={`/admin/trading-systems/${ea.id}`}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-colors"
                                                    >
                                                        <Bot size={12} />
                                                        <span>{ea.name}</span>
                                                        <span className="font-mono text-[10px] opacity-80">
                                                            v{ea.version}
                                                        </span>
                                                    </Link>
                                                ))}
                                            </div>
                                        )}

                                        {/* Pulsing dot + relative time per UI rules */}
                                        <div
                                            className="mt-2 flex items-center gap-2 text-[11px] text-gray-600 dark:text-gray-400"
                                            title={
                                                lastActiveDate
                                                    ? `Last synced (${syncChannelLabel}): ${format(new Date(lastActiveDate), "dd MMM yyyy HH:mm:ss")}`
                                                    : "Waiting for first sync via Cloud Sync or Trade Manager"
                                            }
                                        >
                                            <span className="relative flex h-2 w-2 shrink-0">
                                                {isOnline && (
                                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                                )}
                                                <span
                                                    className={`relative inline-flex rounded-full h-2 w-2 ${
                                                        isOnline
                                                            ? "bg-emerald-500"
                                                            : lastActiveDate
                                                              ? "bg-amber-500"
                                                              : "bg-gray-400"
                                                    }`}
                                                />
                                            </span>
                                            <span className="tabular-nums">
                                                {lastActiveDate
                                                    ? `Synced ${formatDistanceToNow(
                                                          new Date(
                                                              lastActiveDate
                                                          ),
                                                          {
                                                              addSuffix: true,
                                                          }
                                                      )} · ${syncChannelLabel}`
                                                    : normSource === "MANUAL"
                                                      ? "Manual entry"
                                                      : "Waiting first sync"}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 shrink-0 border-t border-gray-100 pt-3 dark:border-white/5 sm:border-0 sm:pt-0">
                                    <div className="flex items-center gap-2">
                                        {isDemo ? (
                                            demoLicenseStatus === "SUSPENDED" ||
                                            demoLicenseStatus === "REJECTED" ? (
                                                <span className="inline-flex items-center gap-1.5 rounded-sm border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                                                    <ShieldAlert
                                                        size={12}
                                                        className="text-rose-500 shrink-0"
                                                    />
                                                    <span>
                                                        {demoLicenseStatus ===
                                                        "SUSPENDED"
                                                            ? "Demo: Suspended"
                                                            : "Demo: Rejected"}
                                                    </span>
                                                </span>
                                            ) : demoLicenseStatus ===
                                                  "APPROVED" ||
                                              isDemoMt5Verified ? (
                                                <span
                                                    title={
                                                        demoLicenseStatus ===
                                                        "APPROVED"
                                                            ? matchedLicense?.approvedBy ===
                                                              "SYSTEM_DEMO_AUTO"
                                                                ? "Auto-verified Demo — EA access approved"
                                                                : "Verified Demo — EA access approved"
                                                            : "Verified MT5 Demo (no active EA license)"
                                                    }
                                                    className="inline-flex items-center gap-1.5 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
                                                >
                                                    <CheckCircle2
                                                        size={12}
                                                        className="text-emerald-500 shrink-0"
                                                    />
                                                    <span>Demo: Verified</span>
                                                </span>
                                            ) : (
                                                <span
                                                    title="Demo account has not been verified yet"
                                                    className="inline-flex items-center gap-1.5 rounded-sm border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 px-2.5 py-1 text-[11px] font-bold text-gray-600 dark:text-gray-400"
                                                >
                                                    <Clock
                                                        size={12}
                                                        className="text-gray-400 shrink-0"
                                                    />
                                                    <span>
                                                        Demo: Unverified
                                                    </span>
                                                </span>
                                            )
                                        ) : (
                                            <AccountIbAttributionBadge
                                                accountId={acc.id}
                                                initialAttribution={
                                                    acc.ibAttribution
                                                }
                                                userId={userId}
                                                accountNumber={
                                                    acc.accountNumber
                                                }
                                                showApproveButton={
                                                    isAccountPro ||
                                                    hasPendingPartnerRequest
                                                }
                                            />
                                        )}
                                        <div className="text-right">
                                            <p className="text-base font-black text-gray-800 dark:text-white font-mono tabular-nums">
                                                {formatAccountBalance(
                                                    acc.balance || 0,
                                                    acc.currency,
                                                    acc.server
                                                )}
                                            </p>
                                            {typeof acc.equity === "number" && (
                                                <p className="text-[11px] text-gray-500 font-mono tabular-nums">
                                                    Eq:{" "}
                                                    {formatAccountBalance(
                                                        acc.equity,
                                                        acc.currency,
                                                        acc.server
                                                    )}
                                                </p>
                                            )}
                                            {showUsdEquivalent && (
                                                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                    {`≈ $${usdBalance.toLocaleString(
                                                        "en-US",
                                                        {
                                                            minimumFractionDigits: 2,
                                                            maximumFractionDigits: 2,
                                                        }
                                                    )} USD`}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="rounded-xl border border-gray-200 bg-white p-12 text-center shadow-sm dark:border-white/10 dark:bg-[#1E2028]">
                    <WalletCards
                        size={32}
                        className="mx-auto text-gray-400 mb-3"
                    />
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                        No trading accounts linked yet.
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                        When the user connects an MT5 account via Cloud Sync or Trade Manager, it will appear here.
                    </p>
                </div>
            )}
        </div>
    );
}
