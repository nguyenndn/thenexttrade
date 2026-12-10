import { prisma } from "@/lib/prisma";
import {
    isDemoTradingAccount,
    isLiveTradingAccount,
} from "@/lib/trading-account-classification";
import {
    getCurrencyInfo,
    isCentAccount,
    normalizeCurrencyCode,
} from "@/lib/utils/cent-account";

export interface CapitalBreakdown {
    byCurrency: Record<string, number>;
    freshByCurrency: Record<string, number>;
    equityByCurrency: Record<string, number>;
    isMixedCurrency: boolean;
    usdBalanceTotal: number | null;
    usdFreshBalanceTotal: number | null;
    usdEquityTotal: number | null;
}

export { isDemoTradingAccount };

export function isLiveCapitalAccount(account: {
    accountType?: string | null;
    server?: string | null;
    status?: string | null;
}): boolean {
    return isLiveTradingAccount(account);
}

export function computeCapitalBreakdown(
    accounts: Array<{
        balance: number;
        equity: number | null;
        currency?: string | null;
        accountType?: string | null;
        server?: string | null;
        lastHeartbeat: Date | string | null;
        lastSync: Date | string | null;
        status: string;
    }>
): CapitalBreakdown {
    const byCurrency: Record<string, number> = {};
    const freshByCurrency: Record<string, number> = {};
    const equityByCurrency: Record<string, number> = {};

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    let balSum = 0;
    let freshSum = 0;
    let eqSum = 0;

    for (const acc of accounts) {
        if (!isLiveCapitalAccount(acc)) continue;

        // Never silently convert an unknown currency to USD. Keep it visible in
        // the breakdown while preventing a false USD aggregate.
        const hasCurrency = Boolean(acc.currency && acc.currency.trim());
        const curr =
            !hasCurrency && !isCentAccount(acc)
                ? "UNKNOWN"
                : normalizeCurrencyCode(acc.currency, acc.server);
        const rate =
            curr === "UNKNOWN"
                ? 0
                : getCurrencyInfo(curr, acc.server).usdRate;

        const bal = acc.balance || 0;
        const eq = acc.equity || 0;

        byCurrency[curr] = (byCurrency[curr] || 0) + bal;
        equityByCurrency[curr] = (equityByCurrency[curr] || 0) + eq;
        balSum += bal * rate;
        eqSum += eq * rate;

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

    return {
        byCurrency,
        freshByCurrency,
        equityByCurrency,
        isMixedCurrency,
        usdBalanceTotal,
        usdFreshBalanceTotal,
        usdEquityTotal,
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
