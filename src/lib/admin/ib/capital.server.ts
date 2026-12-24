import { prisma } from "@/lib/prisma";
import {
    isDemoTradingAccount,
    isLiveTradingAccount,
} from "@/lib/trading-account-classification";
import {
    buildOperationalAccountCounts,
    type OperationalAccountCounts,
} from "@/lib/operational-account-counts";
import {
    getCurrencyInfo,
    isCentAccount,
    isInferredBrokerCentAccount,
    resolveEffectiveCurrencyCode,
} from "@/lib/utils/cent-account";

export interface CapitalBreakdown {
    byCurrency: Record<string, number>;
    freshByCurrency: Record<string, number>;
    equityByCurrency: Record<string, number>;
    isMixedCurrency: boolean;
    usdBalanceTotal: number | null;
    usdFreshBalanceTotal: number | null;
    usdEquityTotal: number | null;
    standardCapitalUSD: number;
    standardEquityUSD: number;
    standardAccountsCount: number;
    centCapitalUSD: number;
    centEquityUSD: number;
    centAccountsCount: number;
    centByCurrency: Record<string, number>;
}

export { isDemoTradingAccount };

export function isLiveCapitalAccount(account: {
    accountType?: string | null;
    server?: string | null;
    status?: string | null;
}): boolean {
    return isLiveTradingAccount(account);
}

export function dedupeCapitalAccounts<
    T extends {
        userId?: string | null;
        broker?: string | null;
        accountNumber?: string | null;
    },
>(accounts: readonly T[]): { uniqueAccounts: T[]; duplicateCount: number } {
    const seenKeys = new Set<string>();
    const uniqueAccounts: T[] = [];
    let duplicateCount = 0;

    for (const account of accounts) {
        const brokerKey = (account.broker || "").trim();
        const numberKey = (account.accountNumber || "").trim();
        const key = `${account.userId}:${brokerKey}:${numberKey}`.toLowerCase();
        const hasIdentity = Boolean(account.userId && (brokerKey || numberKey));
        if (hasIdentity && seenKeys.has(key)) {
            duplicateCount += 1;
            continue;
        }
        if (hasIdentity) {
            seenKeys.add(key);
        }
        uniqueAccounts.push(account);
    }

    return { uniqueAccounts, duplicateCount };
}

export interface SystemCapitalOverview {
    reportedCapitalUSD: number | null;
    freshCapitalUSD: number | null;
    reportedEquityUSD: number | null;
    standardCapitalUSD: number;
    standardEquityUSD: number;
    standardAccountsCount: number;
    centCapitalUSD: number;
    centEquityUSD: number;
    centAccountsCount: number;
    centByCurrency: Record<string, number>;
    currencyBreakdown: Record<string, number>;
    accountCounts: OperationalAccountCounts;
}

interface SystemCapitalAccount {
    userId: string;
    broker: string | null;
    accountNumber: string | null;
    balance: number;
    equity: number | null;
    currency: string | null;
    leverage: string | number | null;
    accountType: string | null;
    server: string | null;
    status: string;
    lastHeartbeat: Date | string | null;
    lastSync: Date | string | null;
}

export const SYSTEM_CAPITAL_ACCOUNT_STATUS_EXCLUDED = [
    "PENDING",
    "REJECTED",
    "SUSPENDED",
] as const;

/**
 * Whole-system real capital: every live (non-demo) trading account across all
 * users, deduplicated so the same account is never summed twice.
 */
export function summarizeSystemCapital(
    accounts: readonly SystemCapitalAccount[],
    nowMs: number = Date.now()
): SystemCapitalOverview {
    const { uniqueAccounts } = dedupeCapitalAccounts(accounts);
    const capital = computeCapitalBreakdown(uniqueAccounts);
    const accountCounts = buildOperationalAccountCounts(uniqueAccounts, nowMs);

    return {
        reportedCapitalUSD: capital.usdBalanceTotal,
        freshCapitalUSD: capital.usdFreshBalanceTotal,
        reportedEquityUSD: capital.usdEquityTotal,
        standardCapitalUSD: capital.standardCapitalUSD,
        standardEquityUSD: capital.standardEquityUSD,
        standardAccountsCount: capital.standardAccountsCount,
        centCapitalUSD: capital.centCapitalUSD,
        centEquityUSD: capital.centEquityUSD,
        centAccountsCount: capital.centAccountsCount,
        centByCurrency: capital.centByCurrency,
        currencyBreakdown: capital.byCurrency,
        accountCounts,
    };
}

export async function getSystemCapitalOverview(): Promise<SystemCapitalOverview> {
    const accounts = await prisma.tradingAccount.findMany({
        where: {
            status: { notIn: [...SYSTEM_CAPITAL_ACCOUNT_STATUS_EXCLUDED] },
        },
        select: {
            userId: true,
            broker: true,
            accountNumber: true,
            balance: true,
            equity: true,
            currency: true,
            leverage: true,
            accountType: true,
            server: true,
            status: true,
            lastHeartbeat: true,
            lastSync: true,
        },
    });

    return summarizeSystemCapital(accounts);
}

export function computeCapitalBreakdown(
    accounts: Array<{
        balance: number;
        equity: number | null;
        currency?: string | null;
        accountType?: string | null;
        server?: string | null;
        broker?: string | null;
        leverage?: string | number | null;
        lastHeartbeat: Date | string | null;
        lastSync: Date | string | null;
        status: string;
    }>
): CapitalBreakdown {
    const byCurrency: Record<string, number> = {};
    const freshByCurrency: Record<string, number> = {};
    const equityByCurrency: Record<string, number> = {};
    const centByCurrency: Record<string, number> = {};

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    let balSum = 0;
    let freshSum = 0;
    let eqSum = 0;
    let standardCapitalSum = 0;
    let standardEquitySum = 0;
    let standardAccountsCount = 0;
    let centCapitalSum = 0;
    let centEquitySum = 0;
    let centAccountsCount = 0;

    for (const acc of accounts) {
        if (!isLiveCapitalAccount(acc)) continue;

        // Never silently convert an unknown currency to USD. Keep it visible in
        // the breakdown while preventing a false USD aggregate.
        const trimmedCurrency = acc.currency?.trim() || "";
        const hasCurrency = Boolean(
            trimmedCurrency && trimmedCurrency.toUpperCase() !== "UNKNOWN"
        );
        const normalizedInputCurrency = hasCurrency ? acc.currency : null;
        const inferredCent = isInferredBrokerCentAccount({
            currency: normalizedInputCurrency,
            server: acc.server,
            broker: acc.broker,
            leverage: acc.leverage,
            balance: acc.balance,
            equity: acc.equity,
            accountType: acc.accountType,
        });
        const curr =
            !hasCurrency && !isCentAccount(acc) && !inferredCent
                ? "UNKNOWN"
                : resolveEffectiveCurrencyCode({
                      currency: normalizedInputCurrency,
                      server: acc.server,
                      broker: acc.broker,
                      leverage: acc.leverage,
                      balance: acc.balance,
                      equity: acc.equity,
                      accountType: acc.accountType,
                  });
        const info = curr === "UNKNOWN" ? null : getCurrencyInfo(curr, acc.server);
        const rate = info ? info.usdRate : 0;

        const bal = acc.balance || 0;
        const eq = acc.equity || 0;

        byCurrency[curr] = (byCurrency[curr] || 0) + bal;
        equityByCurrency[curr] = (equityByCurrency[curr] || 0) + eq;
        balSum += bal * rate;
        eqSum += eq * rate;

        if (info?.isCent) {
            centCapitalSum += bal * rate;
            centEquitySum += eq * rate;
            centAccountsCount += 1;
            centByCurrency[curr] = (centByCurrency[curr] || 0) + bal;
        } else {
            standardCapitalSum += bal * rate;
            standardEquitySum += eq * rate;
            standardAccountsCount += 1;
        }

        // Fresh check (sync or heartbeat within 24 hours)
        const hbDate = acc.lastHeartbeat ? new Date(acc.lastHeartbeat) : null;
        const syncDate = acc.lastSync ? new Date(acc.lastSync) : null;
        const newestSignal = [hbDate, syncDate]
            .filter((value): value is Date => value !== null)
            .sort((a, b) => b.getTime() - a.getTime())[0] || null;

        if (newestSignal && newestSignal >= twentyFourHoursAgo) {
            freshByCurrency[curr] = (freshByCurrency[curr] || 0) + bal;
            freshSum += bal * rate;
        }
    }

    const currencyKeys = Object.keys(byCurrency);
    const isMixedCurrency = currencyKeys.length > 1;

    const usdBalanceTotal = Math.round(balSum * 100) / 100;
    const usdFreshBalanceTotal = Math.round(freshSum * 100) / 100;
    const usdEquityTotal = Math.round(eqSum * 100) / 100;
    const standardCapitalUSD = Math.round(standardCapitalSum * 100) / 100;
    const standardEquityUSD = Math.round(standardEquitySum * 100) / 100;
    const centCapitalUSD = Math.round(centCapitalSum * 100) / 100;
    const centEquityUSD = Math.round(centEquitySum * 100) / 100;

    return {
        byCurrency,
        freshByCurrency,
        equityByCurrency,
        isMixedCurrency,
        usdBalanceTotal,
        usdFreshBalanceTotal,
        usdEquityTotal,
        standardCapitalUSD,
        standardEquityUSD,
        standardAccountsCount,
        centCapitalUSD,
        centEquityUSD,
        centAccountsCount,
        centByCurrency,
    };
}

export async function captureCapitalSnapshot(params: {
    tradingAccountId: string;
    balance: number;
    equity?: number | null;
    currency?: string;
    source: string;
}): Promise<void> {
    try {
        await prisma.tradingAccountCapitalSnapshot.create({
            data: {
                tradingAccountId: params.tradingAccountId,
                balance: params.balance,
                equity: params.equity ?? null,
                currency: (params.currency || "UNKNOWN").toUpperCase(),
                source: params.source,
            },
        });
    } catch (err) {
        console.error("Failed to capture capital snapshot:", err);
    }
}
