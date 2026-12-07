import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { buildRatesCteSql } from "@/lib/analytics-queries";
import {
    isDemoTradingAccount,
    isLiveTradingAccount,
} from "@/lib/trading-account-classification";
import {
    convertToUsdEquivalent,
    getCurrencyInfo,
    isCentAccount,
    normalizeLotSize,
} from "@/lib/utils/cent-account";
import {
    getSyncSourceLabel,
    normalizeSyncSource,
    type CanonicalSyncSource,
} from "@/lib/sync/sync-source";
import type { TrendDirection } from "@/lib/admin/behavior/types";
import { evaluateTraderVerdict } from "./trader-verdict";
import type {
    AdminAccountOption,
    AdminTradeRow,
    AdminUserTradesQueryParams,
    AdminUserTradesResponse,
    OpenPositionItem,
    PerformanceKpis,
    PerformancePeriod,
    PerformanceScope,
    SymbolBreakdownItem,
    SyncSourceBreakdownItem,
} from "./user-performance.types";

const PNLEPSILON_USD = 0.01;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const MAX_OPEN_POSITIONS = 50;

interface ScopedAccountRecord {
    id: string;
    name: string;
    broker: string | null;
    server: string | null;
    accountNumber: string | null;
    accountType: string;
    status: string;
    currency: string;
    balance: number;
    equity: number | null;
    lastSync: Date | null;
    lastHeartbeat: Date | null;
    appLastHeartbeat: Date | null;
}

interface KpiAggregateRow {
    closedTrades: number | bigint | null;
    wins: number | bigint | null;
    losses: number | bigint | null;
    breakevens: number | bigint | null;
    netPnlUsd: number | null;
    grossProfitUsd: number | null;
    grossLossUsd: number | null;
    maxSingleLossUsd: number | null;
    totalLotsStd: number | null;
    slCount: number | bigint | null;
    eaCount: number | bigint | null;
    buyCount: number | bigint | null;
    avgHoldMinutes: number | null;
}

interface SymbolAggregateRow {
    symbol: string;
    trades: number | bigint | null;
    wins: number | bigint | null;
    netPnlUsd: number | null;
    totalLotsStd: number | null;
}

interface SyncSourceAggregateRow {
    syncSource: string;
    trades: number | bigint | null;
}

interface ActivitySummaryRow {
    totalTrades: number | bigint | null;
    closedTrades30: number | bigint | null;
    activeDays30: number | bigint | null;
    activeDaysPrev30: number | bigint | null;
    lastTradeAt: Date | null;
    lastSyncAt: Date | null;
}

interface StreakSummaryRow {
    maxWinStreak: number | bigint | null;
    maxLossStreak: number | bigint | null;
}

export interface UserActivitySummaryForClassify {
    activeDays30: number;
    activeDaysPrev30: number;
    trend: TrendDirection;
    daysSinceLastTrade: number | null;
    lastTradeAt: Date | null;
    lastSyncAt: Date | null;
    stayedAfterLoss: boolean | null;
    closedTrades30: number;
    totalTrades: number;
    maxStreak: number;
    streakType: "WIN" | "LOSS" | "NONE";
}

function roundTo(value: number, digits = 2): number {
    if (!Number.isFinite(value)) return 0;
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
}

function resolvePeriodStartDate(
    period: PerformancePeriod,
    now: Date
): Date | null {
    switch (period) {
        case "7d":
            return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        case "30d":
            return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        case "90d":
            return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        case "all":
            return null;
    }
}

function resolveAccountScope(
    accounts: ScopedAccountRecord[],
    requestedScope: PerformanceScope,
    requestedAccountId?: string | null
): {
    effectiveScope: PerformanceScope;
    fallbackToDemo: boolean;
    accountId: string | null;
    scopedAccounts: ScopedAccountRecord[];
    includeUnlinkedManual: boolean;
} {
    const trimmedAccountId = requestedAccountId?.trim() || null;
    if (trimmedAccountId) {
        const matched = accounts.find((acc) => acc.id === trimmedAccountId);
        if (matched) {
            return {
                effectiveScope: isDemoTradingAccount(matched) ? "demo" : "real",
                fallbackToDemo: false,
                accountId: matched.id,
                scopedAccounts: [matched],
                includeUnlinkedManual: false,
            };
        }
    }

    const realAccounts = accounts.filter((acc) => isLiveTradingAccount(acc));
    const demoAccounts = accounts.filter((acc) => isDemoTradingAccount(acc));

    if (requestedScope === "real") {
        if (realAccounts.length > 0) {
            return {
                effectiveScope: "real",
                fallbackToDemo: false,
                accountId: null,
                scopedAccounts: realAccounts,
                includeUnlinkedManual: false,
            };
        }
        if (demoAccounts.length > 0) {
            return {
                effectiveScope: "demo",
                fallbackToDemo: true,
                accountId: null,
                scopedAccounts: demoAccounts,
                includeUnlinkedManual: false,
            };
        }
        return {
            effectiveScope: "real",
            fallbackToDemo: false,
            accountId: null,
            scopedAccounts: [],
            includeUnlinkedManual: false,
        };
    }

    if (requestedScope === "demo") {
        return {
            effectiveScope: "demo",
            fallbackToDemo: false,
            accountId: null,
            scopedAccounts: demoAccounts,
            includeUnlinkedManual: false,
        };
    }

    return {
        effectiveScope: "all",
        fallbackToDemo: false,
        accountId: null,
        scopedAccounts: accounts,
        includeUnlinkedManual: true,
    };
}

function buildAccountScopeSql(
    scopedAccountIds: string[],
    includeUnlinkedManual: boolean
): Prisma.Sql {
    if (scopedAccountIds.length > 0 && includeUnlinkedManual) {
        return Prisma.sql`AND (je."accountId" = ANY(${scopedAccountIds}::text[]) OR je."accountId" IS NULL)`;
    }
    if (scopedAccountIds.length > 0) {
        return Prisma.sql`AND je."accountId" = ANY(${scopedAccountIds}::text[])`;
    }
    if (includeUnlinkedManual) {
        return Prisma.sql`AND je."accountId" IS NULL`;
    }
    return Prisma.sql`AND FALSE`;
}

function buildAccountScopeWhere(
    scopedAccountIds: string[],
    includeUnlinkedManual: boolean
): Prisma.JournalEntryWhereInput {
    if (scopedAccountIds.length > 0 && includeUnlinkedManual) {
        return {
            OR: [{ accountId: { in: scopedAccountIds } }, { accountId: null }],
        };
    }
    if (scopedAccountIds.length > 0) {
        return { accountId: { in: scopedAccountIds } };
    }
    if (includeUnlinkedManual) {
        return { accountId: null };
    }
    return { accountId: { in: [] } };
}

function buildSyncSourcePrismaFilter(
    rawFilter: string
): Prisma.StringFilter | null {
    const canonical = normalizeSyncSource(rawFilter);
    switch (canonical) {
        case "CLOUD_SYNC":
            return { in: ["CLOUD_WORKER", "CLOUD_SYNC", "CLOUD"] };
        case "EA_SYNC":
            return { in: ["EA", "EA_SYNC", "EA_HISTORY"] };
        case "APP":
            return { in: ["APP", "TNT_CONNECT", "TNT", "CONNECT"] };
        case "MANUAL":
            return { in: ["MANUAL"] };
        case "WINDOWS_IMPORT":
            return { in: ["WINDOWS_IMPORT", "VPS_SYNC", "VPS"] };
        case "UNKNOWN":
            return {
                notIn: [
                    "CLOUD_WORKER",
                    "CLOUD_SYNC",
                    "CLOUD",
                    "EA",
                    "EA_SYNC",
                    "EA_HISTORY",
                    "APP",
                    "TNT_CONNECT",
                    "TNT",
                    "CONNECT",
                    "MANUAL",
                    "WINDOWS_IMPORT",
                    "VPS_SYNC",
                    "VPS",
                ],
            };
    }
}

function resolveAccountCurrencyInfo(acc?: ScopedAccountRecord) {
    if (!acc) {
        return getCurrencyInfo(undefined, undefined);
    }
    const accountTypeIndicatesCent = Boolean(
        acc.accountType && acc.accountType.toLowerCase().includes("cent")
    );
    const effectiveServer = accountTypeIndicatesCent
        ? `${acc.server ?? ""} cent`.trim()
        : acc.server;
    const info = getCurrencyInfo(acc.currency, effectiveServer);
    if (accountTypeIndicatesCent && !info.isCent) {
        return getCurrencyInfo("USC");
    }
    return info;
}

function convertAccountAmountToUsd(
    amount: number,
    acc?: ScopedAccountRecord
): number {
    const info = resolveAccountCurrencyInfo(acc);
    return convertToUsdEquivalent(amount, info.code);
}

function computeFloatingPnlUsd(accounts: ScopedAccountRecord[]): number {
    let total = 0;
    for (const acc of accounts) {
        if (acc.equity === null || !Number.isFinite(acc.equity)) continue;
        const hasLiveEquitySignal =
            acc.equity > 0 ||
            acc.lastSync !== null ||
            acc.lastHeartbeat !== null ||
            acc.appLastHeartbeat !== null;
        if (!hasLiveEquitySignal) continue;

        const floatingNative = acc.equity - (acc.balance || 0);
        total += convertAccountAmountToUsd(floatingNative, acc);
    }
    return roundTo(total, 2);
}

function toAccountOption(acc: ScopedAccountRecord): AdminAccountOption {
    const info = resolveAccountCurrencyInfo(acc);
    return {
        id: acc.id,
        name: acc.name,
        broker: acc.broker,
        accountNumber: acc.accountNumber,
        isDemo: isDemoTradingAccount(acc),
        isCent:
            info.isCent ||
            isCentAccount({
                currency: acc.currency,
                server: acc.server,
                accountType: acc.accountType,
                broker: acc.broker,
            }),
        currency: info.code,
        balance: acc.balance,
        equity: acc.equity,
    };
}

function buildEmptyKpis(
    floatingPnlUsd: number,
    hasCentAccounts: boolean,
    openTrades = 0
): PerformanceKpis {
    return {
        closedTrades: 0,
        openTrades,
        wins: 0,
        losses: 0,
        breakevens: 0,
        winRate: 0,
        profitFactor: null,
        isProfitFactorInfinite: false,
        netPnlUsd: 0,
        grossProfitUsd: 0,
        grossLossUsd: 0,
        expectancyUsd: 0,
        normalizedExpectancy: 0,
        avgWinUsd: 0,
        avgLossUsd: 0,
        payoffRatio: null,
        maxSingleLossUsd: 0,
        totalLotsStd: 0,
        floatingPnlUsd,
        slCoveragePct: 0,
        eaTradePct: 0,
        buyPct: 0,
        avgHoldMinutes: null,
        hasCentAccounts,
    };
}

function normalizeRowLotSize(
    lotSize: number,
    rawSyncSource: string | null | undefined,
    accIsCent: boolean
): number {
    const isManual = normalizeSyncSource(rawSyncSource) === "MANUAL";
    if (isManual && accIsCent) {
        return normalizeLotSize(lotSize, true);
    }
    return roundTo(lotSize || 0, 4);
}

function classifyClosedTradeResult(
    status: string,
    netPnlUsd: number
): "WIN" | "LOSS" | "BREAKEVEN" | "OPEN" {
    if (status !== "CLOSED") return "OPEN";
    if (netPnlUsd > PNLEPSILON_USD) return "WIN";
    if (netPnlUsd < -PNLEPSILON_USD) return "LOSS";
    return "BREAKEVEN";
}

function aggregateSyncSources(
    rows: SyncSourceAggregateRow[],
    totalClosed: number
): SyncSourceBreakdownItem[] {
    const counts = new Map<CanonicalSyncSource, number>();
    for (const row of rows) {
        const canonical = normalizeSyncSource(row.syncSource);
        const count = Number(row.trades || 0);
        if (count <= 0) continue;
        counts.set(canonical, (counts.get(canonical) ?? 0) + count);
    }

    return Array.from(counts.entries())
        .map(([source, trades]) => ({
            source,
            label: getSyncSourceLabel(source),
            trades,
            pct:
                totalClosed > 0
                    ? roundTo((trades / totalClosed) * 100, 1)
                    : 0,
        }))
        .sort((a, b) => b.trades - a.trades || a.source.localeCompare(b.source));
}

export async function getAdminUserTradesPerformance(
    userId: string,
    params: AdminUserTradesQueryParams = {}
): Promise<AdminUserTradesResponse> {
    const now = new Date();
    const requestedScope: PerformanceScope = params.scope ?? "real";
    const period: PerformancePeriod = params.period ?? "30d";
    const statusFilter = params.status ?? "CLOSED";
    const summaryOnly = Boolean(params.summaryOnly);
    const page = Math.max(DEFAULT_PAGE, Math.floor(params.page ?? DEFAULT_PAGE));
    const limit = Math.min(
        MAX_LIMIT,
        Math.max(1, Math.floor(params.limit ?? DEFAULT_LIMIT))
    );

    const accounts = await prisma.tradingAccount.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
            id: true,
            name: true,
            broker: true,
            server: true,
            accountNumber: true,
            accountType: true,
            status: true,
            currency: true,
            balance: true,
            equity: true,
            lastSync: true,
            lastHeartbeat: true,
            appLastHeartbeat: true,
        },
    });

    const accountOptions = accounts.map(toAccountOption);
    const accountById = new Map<string, ScopedAccountRecord>(
        accounts.map((acc) => [acc.id, acc])
    );

    const {
        effectiveScope,
        fallbackToDemo,
        accountId,
        scopedAccounts,
        includeUnlinkedManual,
    } = resolveAccountScope(accounts, requestedScope, params.accountId);

    const scopedAccountIds = scopedAccounts.map((acc) => acc.id);
    const hasCentAccounts = scopedAccounts.some((acc) =>
        isCentAccount({
            currency: acc.currency,
            server: acc.server,
            accountType: acc.accountType,
            broker: acc.broker,
        })
    );
    const floatingPnlUsd = computeFloatingPnlUsd(scopedAccounts);

    // Short-circuit when scope has zero matching accounts and excludes unlinked trades
    if (scopedAccountIds.length === 0 && !includeUnlinkedManual) {
        const emptyKpis = buildEmptyKpis(floatingPnlUsd, hasCentAccounts, 0);
        const verdict = evaluateTraderVerdict(emptyKpis, {
            fallbackToDemo,
            effectiveScope,
        });
        return {
            effectiveScope,
            fallbackToDemo,
            period,
            accountId,
            accounts: accountOptions,
            verdict,
            kpis: emptyKpis,
            topSymbols: [],
            syncSources: [],
            openPositions: [],
            trades: [],
            pagination: {
                page,
                limit,
                total: 0,
                totalPages: 0,
            },
        };
    }

    const startDate = resolvePeriodStartDate(period, now);
    const ratesCte = buildRatesCteSql(userId);
    const accountScopeSql = buildAccountScopeSql(
        scopedAccountIds,
        includeUnlinkedManual
    );
    const closedDateFilterSql = startDate
        ? Prisma.sql`AND je."exitDate" >= ${startDate}`
        : Prisma.empty;

    const accountScopeWhere = buildAccountScopeWhere(
        scopedAccountIds,
        includeUnlinkedManual
    );

    const openWhere: Prisma.JournalEntryWhereInput = {
        AND: [{ userId, status: "OPEN" }, accountScopeWhere],
    };

    // Build filtered trade history WHERE clause
    const tradeWhereConditions: Prisma.JournalEntryWhereInput[] = [
        { userId },
        accountScopeWhere,
    ];

    if (statusFilter === "CLOSED") {
        tradeWhereConditions.push({ status: "CLOSED" });
        if (startDate) {
            tradeWhereConditions.push({ exitDate: { gte: startDate } });
        }
    } else if (statusFilter === "OPEN") {
        tradeWhereConditions.push({ status: "OPEN" });
        if (startDate) {
            tradeWhereConditions.push({ entryDate: { gte: startDate } });
        }
    } else if (startDate) {
        tradeWhereConditions.push({
            OR: [
                { status: "CLOSED", exitDate: { gte: startDate } },
                { status: "OPEN", entryDate: { gte: startDate } },
            ],
        });
    }

    if (params.type === "BUY" || params.type === "SELL") {
        tradeWhereConditions.push({ type: params.type });
    }

    if (params.symbol && params.symbol.trim()) {
        tradeWhereConditions.push({
            symbol: { equals: params.symbol.trim(), mode: "insensitive" },
        });
    }

    if (params.syncSource && params.syncSource.trim()) {
        const syncFilter = buildSyncSourcePrismaFilter(params.syncSource);
        if (syncFilter) {
            tradeWhereConditions.push({ syncSource: syncFilter });
        }
    }

    if (params.sl === "missing") {
        tradeWhereConditions.push({
            OR: [{ stopLoss: null }, { stopLoss: { lte: 0 } }],
        });
    } else if (params.sl === "present") {
        tradeWhereConditions.push({ stopLoss: { gt: 0 } });
    }

    if (params.search && params.search.trim()) {
        const q = params.search.trim();
        tradeWhereConditions.push({
            OR: [
                { symbol: { contains: q, mode: "insensitive" } },
                { externalTicket: { contains: q, mode: "insensitive" } },
            ],
        });
    }

    if (params.result === "WIN") {
        tradeWhereConditions.push({
            status: "CLOSED",
            OR: [
                { result: "WIN" },
                { result: null, pnl: { gt: PNLEPSILON_USD } },
            ],
        });
    } else if (params.result === "LOSS") {
        tradeWhereConditions.push({
            status: "CLOSED",
            OR: [
                { result: "LOSS" },
                { result: null, pnl: { lt: -PNLEPSILON_USD } },
            ],
        });
    } else if (params.result === "BREAKEVEN") {
        tradeWhereConditions.push({
            status: "CLOSED",
            OR: [
                { result: { in: ["BREAK_EVEN", "BE_PLUS"] } },
                {
                    result: null,
                    pnl: { gte: -PNLEPSILON_USD, lte: PNLEPSILON_USD },
                },
            ],
        });
    }

    const tradesWhere: Prisma.JournalEntryWhereInput = {
        AND: tradeWhereConditions,
    };

    const tradesOrderBy: Prisma.JournalEntryOrderByWithRelationInput[] =
        statusFilter === "CLOSED"
            ? [{ exitDate: "desc" }, { entryDate: "desc" }]
            : [{ entryDate: "desc" }];

    const [
        kpiRows,
        symbolRows,
        syncSourceRows,
        openCount,
        openPositionRows,
        totalTradesMatching,
        tradeRows,
    ] = await Promise.all([
        prisma.$queryRaw<KpiAggregateRow[]>`
            WITH ${ratesCte},
            scoped AS (
                SELECT
                    je."type",
                    je."stopLoss",
                    je."magic_number",
                    je."entryDate",
                    je."exitDate",
                    ((COALESCE(je."pnl", 0) + COALESCE(je."commission", 0) + COALESCE(je."swap", 0)) * COALESCE(r."rate", 1.0)) AS "netPnlUsd",
                    (COALESCE(je."lotSize", 0) * (
                        CASE
                            WHEN COALESCE(je."sync_source", 'MANUAL') = 'MANUAL'
                                 AND COALESCE(r."is_cent", FALSE)
                            THEN 0.01
                            ELSE 1.0
                        END
                    )) AS "stdLots"
                FROM "journal_entries" je
                LEFT JOIN rates r ON r."account_id" = je."accountId"
                WHERE je."userId" = ${userId}::uuid
                  AND je."status" = 'CLOSED'
                  ${accountScopeSql}
                  ${closedDateFilterSql}
            )
            SELECT
                COUNT(*) AS "closedTrades",
                COUNT(*) FILTER (WHERE "netPnlUsd" > ${PNLEPSILON_USD}) AS "wins",
                COUNT(*) FILTER (WHERE "netPnlUsd" < ${-PNLEPSILON_USD}) AS "losses",
                COUNT(*) FILTER (WHERE ABS("netPnlUsd") <= ${PNLEPSILON_USD}) AS "breakevens",
                COALESCE(SUM("netPnlUsd"), 0) AS "netPnlUsd",
                COALESCE(SUM(CASE WHEN "netPnlUsd" > ${PNLEPSILON_USD} THEN "netPnlUsd" ELSE 0 END), 0) AS "grossProfitUsd",
                COALESCE(SUM(CASE WHEN "netPnlUsd" < ${-PNLEPSILON_USD} THEN ABS("netPnlUsd") ELSE 0 END), 0) AS "grossLossUsd",
                COALESCE(MIN(CASE WHEN "netPnlUsd" < ${-PNLEPSILON_USD} THEN "netPnlUsd" ELSE 0 END), 0) AS "maxSingleLossUsd",
                COALESCE(SUM("stdLots"), 0) AS "totalLotsStd",
                COUNT(*) FILTER (WHERE "stopLoss" IS NOT NULL AND "stopLoss" > 0) AS "slCount",
                COUNT(*) FILTER (WHERE "magic_number" IS NOT NULL AND "magic_number" > 0) AS "eaCount",
                COUNT(*) FILTER (WHERE "type" = 'BUY'::"TradeType") AS "buyCount",
                AVG(
                    CASE
                        WHEN "exitDate" IS NOT NULL AND "exitDate" >= "entryDate"
                        THEN EXTRACT(EPOCH FROM ("exitDate" - "entryDate")) / 60.0
                        ELSE NULL
                    END
                ) AS "avgHoldMinutes"
            FROM scoped
        `,
        prisma.$queryRaw<SymbolAggregateRow[]>`
            WITH ${ratesCte},
            scoped AS (
                SELECT
                    je."symbol",
                    ((COALESCE(je."pnl", 0) + COALESCE(je."commission", 0) + COALESCE(je."swap", 0)) * COALESCE(r."rate", 1.0)) AS "netPnlUsd",
                    (COALESCE(je."lotSize", 0) * (
                        CASE
                            WHEN COALESCE(je."sync_source", 'MANUAL') = 'MANUAL'
                                 AND COALESCE(r."is_cent", FALSE)
                            THEN 0.01
                            ELSE 1.0
                        END
                    )) AS "stdLots"
                FROM "journal_entries" je
                LEFT JOIN rates r ON r."account_id" = je."accountId"
                WHERE je."userId" = ${userId}::uuid
                  AND je."status" = 'CLOSED'
                  ${accountScopeSql}
                  ${closedDateFilterSql}
            )
            SELECT
                "symbol",
                COUNT(*) AS "trades",
                COUNT(*) FILTER (WHERE "netPnlUsd" > ${PNLEPSILON_USD}) AS "wins",
                COALESCE(SUM("netPnlUsd"), 0) AS "netPnlUsd",
                COALESCE(SUM("stdLots"), 0) AS "totalLotsStd"
            FROM scoped
            GROUP BY "symbol"
            ORDER BY COUNT(*) DESC, ABS(COALESCE(SUM("netPnlUsd"), 0)) DESC
            LIMIT 5
        `,
        prisma.$queryRaw<SyncSourceAggregateRow[]>`
            SELECT
                COALESCE(je."sync_source", 'UNKNOWN') AS "syncSource",
                COUNT(*) AS "trades"
            FROM "journal_entries" je
            WHERE je."userId" = ${userId}::uuid
              AND je."status" = 'CLOSED'
              ${accountScopeSql}
              ${closedDateFilterSql}
            GROUP BY COALESCE(je."sync_source", 'UNKNOWN')
        `,
        prisma.journalEntry.count({ where: openWhere }),
        summaryOnly
            ? Promise.resolve([])
            : prisma.journalEntry.findMany({
                  where: openWhere,
                  orderBy: { entryDate: "desc" },
                  take: MAX_OPEN_POSITIONS,
                  select: {
                      id: true,
                      symbol: true,
                      type: true,
                      lotSize: true,
                      entryPrice: true,
                      stopLoss: true,
                      takeProfit: true,
                      pnl: true,
                      commission: true,
                      swap: true,
                      entryDate: true,
                      syncSource: true,
                      externalTicket: true,
                      magicNumber: true,
                      accountId: true,
                  },
              }),
        summaryOnly
            ? Promise.resolve(0)
            : prisma.journalEntry.count({ where: tradesWhere }),
        summaryOnly
            ? Promise.resolve([])
            : prisma.journalEntry.findMany({
                  where: tradesWhere,
                  orderBy: tradesOrderBy,
                  skip: (page - 1) * limit,
                  take: limit,
                  select: {
                      id: true,
                      symbol: true,
                      type: true,
                      status: true,
                      lotSize: true,
                      entryPrice: true,
                      exitPrice: true,
                      stopLoss: true,
                      takeProfit: true,
                      pnl: true,
                      commission: true,
                      swap: true,
                      entryDate: true,
                      exitDate: true,
                      syncSource: true,
                      syncedAt: true,
                      externalTicket: true,
                      magicNumber: true,
                      accountId: true,
                      strategy: true,
                      notes: true,
                      emotionBefore: true,
                      emotionAfter: true,
                      notesPsychology: true,
                      images: true,
                  },
              }),
    ]);

    const agg = kpiRows[0];
    const closedTrades = Number(agg?.closedTrades ?? 0);
    const wins = Number(agg?.wins ?? 0);
    const losses = Number(agg?.losses ?? 0);
    const breakevens = Number(agg?.breakevens ?? 0);
    const netPnlUsd = roundTo(Number(agg?.netPnlUsd ?? 0), 2);
    const grossProfitUsd = roundTo(Number(agg?.grossProfitUsd ?? 0), 2);
    const grossLossUsd = roundTo(Number(agg?.grossLossUsd ?? 0), 2);
    const maxSingleLossUsd = roundTo(Number(agg?.maxSingleLossUsd ?? 0), 2);
    const totalLotsStd = roundTo(Number(agg?.totalLotsStd ?? 0), 2);
    const slCount = Number(agg?.slCount ?? 0);
    const eaCount = Number(agg?.eaCount ?? 0);
    const buyCount = Number(agg?.buyCount ?? 0);
    const avgHoldMinutes =
        agg?.avgHoldMinutes !== null &&
        agg?.avgHoldMinutes !== undefined &&
        Number.isFinite(Number(agg.avgHoldMinutes))
            ? roundTo(Number(agg.avgHoldMinutes), 1)
            : null;

    const winRate =
        closedTrades > 0 ? roundTo((wins / closedTrades) * 100, 1) : 0;
    const isProfitFactorInfinite = grossLossUsd === 0 && grossProfitUsd > 0;
    const profitFactor =
        grossLossUsd > 0
            ? roundTo(grossProfitUsd / grossLossUsd, 2)
            : isProfitFactorInfinite
              ? null
              : closedTrades > 0
                ? 0
                : null;
    const expectancyUsd =
        closedTrades > 0 ? roundTo(netPnlUsd / closedTrades, 2) : 0;
    const avgWinUsd = wins > 0 ? roundTo(grossProfitUsd / wins, 2) : 0;
    const avgLossUsd = losses > 0 ? roundTo(grossLossUsd / losses, 2) : 0;
    const payoffRatio =
        avgLossUsd > 0 ? roundTo(avgWinUsd / avgLossUsd, 2) : null;
    const normalizedExpectancy =
        avgLossUsd > 0
            ? roundTo(expectancyUsd / avgLossUsd, 3)
            : netPnlUsd > 0 && wins > 0
              ? 1
              : 0;
    const slCoveragePct =
        closedTrades > 0 ? roundTo((slCount / closedTrades) * 100, 1) : 0;
    const eaTradePct =
        closedTrades > 0 ? roundTo((eaCount / closedTrades) * 100, 1) : 0;
    const buyPct =
        closedTrades > 0 ? roundTo((buyCount / closedTrades) * 100, 1) : 0;

    const kpis: PerformanceKpis = {
        closedTrades,
        openTrades: openCount,
        wins,
        losses,
        breakevens,
        winRate,
        profitFactor,
        isProfitFactorInfinite,
        netPnlUsd,
        grossProfitUsd,
        grossLossUsd,
        expectancyUsd,
        normalizedExpectancy,
        avgWinUsd,
        avgLossUsd,
        payoffRatio,
        maxSingleLossUsd,
        totalLotsStd,
        floatingPnlUsd,
        slCoveragePct,
        eaTradePct,
        buyPct,
        avgHoldMinutes,
        hasCentAccounts,
    };

    const verdict = evaluateTraderVerdict(kpis, {
        fallbackToDemo,
        effectiveScope,
    });

    const topSymbols: SymbolBreakdownItem[] = symbolRows.map((row) => {
        const trades = Number(row.trades ?? 0);
        const symbolWins = Number(row.wins ?? 0);
        return {
            symbol: row.symbol,
            trades,
            wins: symbolWins,
            winRate: trades > 0 ? roundTo((symbolWins / trades) * 100, 1) : 0,
            netPnlUsd: roundTo(Number(row.netPnlUsd ?? 0), 2),
            totalLotsStd: roundTo(Number(row.totalLotsStd ?? 0), 2),
        };
    });

    const syncSources = aggregateSyncSources(syncSourceRows, closedTrades);

    const openPositions: OpenPositionItem[] = openPositionRows.map((row) => {
        const acc = row.accountId ? accountById.get(row.accountId) : undefined;
        const accCurrencyInfo = resolveAccountCurrencyInfo(acc);
        const accIsCent = acc
            ? accCurrencyInfo.isCent ||
              isCentAccount({
                  currency: acc.currency,
                  server: acc.server,
                  accountType: acc.accountType,
                  broker: acc.broker,
              })
            : false;
        const pnlNative = roundTo(
            (row.pnl ?? 0) + (row.commission ?? 0) + (row.swap ?? 0),
            2
        );
        const pnlUsd = convertAccountAmountToUsd(pnlNative, acc);

        return {
            id: row.id,
            symbol: row.symbol,
            type: row.type === "SELL" ? "SELL" : "BUY",
            lotSize: normalizeRowLotSize(row.lotSize, row.syncSource, accIsCent),
            entryPrice: row.entryPrice,
            stopLoss: row.stopLoss,
            takeProfit: row.takeProfit,
            pnlUsd,
            pnlNative,
            currency: accCurrencyInfo.code,
            isCent: accIsCent,
            entryDate: row.entryDate.toISOString(),
            syncSource: normalizeSyncSource(row.syncSource),
            externalTicket: row.externalTicket,
            magicNumber: row.magicNumber,
            accountId: row.accountId,
            accountName: acc?.name ?? null,
            accountIsDemo: acc ? isDemoTradingAccount(acc) : false,
        };
    });

    const trades: AdminTradeRow[] = tradeRows.map((row) => {
        const acc = row.accountId ? accountById.get(row.accountId) : undefined;
        const accCurrencyInfo = resolveAccountCurrencyInfo(acc);
        const accIsCent = acc
            ? accCurrencyInfo.isCent ||
              isCentAccount({
                  currency: acc.currency,
                  server: acc.server,
                  accountType: acc.accountType,
                  broker: acc.broker,
              })
            : false;
        const grossPnlNative = roundTo(row.pnl ?? 0, 2);
        const commissionNative = roundTo(row.commission ?? 0, 2);
        const swapNative = roundTo(row.swap ?? 0, 2);
        const netPnlNative = roundTo(
            grossPnlNative + commissionNative + swapNative,
            2
        );
        const netPnlUsd = convertAccountAmountToUsd(netPnlNative, acc);
        const holdMinutes =
            row.exitDate && row.exitDate.getTime() >= row.entryDate.getTime()
                ? roundTo(
                      (row.exitDate.getTime() - row.entryDate.getTime()) /
                          60_000,
                      1
                  )
                : null;

        return {
            id: row.id,
            symbol: row.symbol,
            type: row.type === "SELL" ? "SELL" : "BUY",
            status: row.status,
            lotSize: normalizeRowLotSize(row.lotSize, row.syncSource, accIsCent),
            entryPrice: row.entryPrice,
            exitPrice: row.exitPrice,
            stopLoss: row.stopLoss,
            takeProfit: row.takeProfit,
            grossPnlNative,
            commissionNative,
            swapNative,
            netPnlNative,
            netPnlUsd,
            currency: accCurrencyInfo.code,
            isCent: accIsCent,
            result: classifyClosedTradeResult(row.status, netPnlUsd),
            entryDate: row.entryDate.toISOString(),
            exitDate: row.exitDate ? row.exitDate.toISOString() : null,
            holdMinutes,
            syncSource: normalizeSyncSource(row.syncSource),
            rawSyncSource: row.syncSource,
            syncedAt: row.syncedAt ? row.syncedAt.toISOString() : null,
            externalTicket: row.externalTicket,
            magicNumber: row.magicNumber,
            accountId: row.accountId,
            accountName: acc?.name ?? null,
            accountBroker: acc?.broker ?? null,
            accountIsDemo: acc ? isDemoTradingAccount(acc) : false,
            strategy: row.strategy,
            notes: row.notes,
            emotionBefore: row.emotionBefore,
            emotionAfter: row.emotionAfter,
            notesPsychology: row.notesPsychology,
            images: row.images ?? [],
        };
    });

    const totalPages =
        totalTradesMatching > 0 ? Math.ceil(totalTradesMatching / limit) : 0;

    return {
        effectiveScope,
        fallbackToDemo,
        period,
        accountId,
        accounts: accountOptions,
        verdict,
        kpis,
        topSymbols,
        syncSources,
        openPositions,
        trades,
        pagination: {
            page,
            limit,
            total: totalTradesMatching,
            totalPages,
        },
    };
}

/**
 * Lightweight 60-day SQL summary for `classifyUser({ computedActivity })` in
 * `src/lib/admin/behavior/classify.server.ts`, eliminating the need to fetch
 * heavy 100-row `journalEntries` relations in `/admin/users/[id]/page.tsx`.
 */
export async function getUserActivitySummaryForClassify(
    userId: string
): Promise<UserActivitySummaryForClassify> {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const [summaryRows, streakRows] = await Promise.all([
        prisma.$queryRaw<ActivitySummaryRow[]>`
            SELECT
                COUNT(*) AS "totalTrades",
                COUNT(*) FILTER (
                    WHERE je."status" = 'CLOSED' AND je."entryDate" >= ${thirtyDaysAgo}
                ) AS "closedTrades30",
                COUNT(DISTINCT TO_CHAR(je."entryDate" AT TIME ZONE 'UTC', 'YYYY-MM-DD')) FILTER (
                    WHERE je."status" = 'CLOSED' AND je."entryDate" >= ${thirtyDaysAgo}
                ) AS "activeDays30",
                COUNT(DISTINCT TO_CHAR(je."entryDate" AT TIME ZONE 'UTC', 'YYYY-MM-DD')) FILTER (
                    WHERE je."status" = 'CLOSED'
                      AND je."entryDate" >= ${sixtyDaysAgo}
                      AND je."entryDate" < ${thirtyDaysAgo}
                ) AS "activeDaysPrev30",
                MAX(je."entryDate") FILTER (
                    WHERE je."status" = 'CLOSED'
                ) AS "lastTradeAt",
                MAX(COALESCE(je."synced_at", je."createdAt")) FILTER (
                    WHERE je."sync_source" IS NOT NULL AND je."sync_source" <> 'MANUAL'
                ) AS "lastSyncAt"
            FROM "journal_entries" je
            WHERE je."userId" = ${userId}::uuid
        `,
        prisma.$queryRaw<StreakSummaryRow[]>`
            WITH closed_30 AS (
                SELECT
                    je."entryDate",
                    je."id",
                    CASE
                        WHEN je."result" = 'LOSS' OR (je."result" IS NULL AND COALESCE(je."pnl", 0) < 0) THEN -1
                        WHEN je."result" = 'WIN' OR (je."result" IS NULL AND COALESCE(je."pnl", 0) > 0) THEN 1
                        ELSE 0
                    END AS outcome
                FROM "journal_entries" je
                WHERE je."userId" = ${userId}::uuid
                  AND je."status" = 'CLOSED'
                  AND je."entryDate" >= ${thirtyDaysAgo}
            ),
            numbered AS (
                SELECT
                    outcome,
                    ROW_NUMBER() OVER (ORDER BY "entryDate" ASC, "id" ASC)
                        - ROW_NUMBER() OVER (PARTITION BY outcome ORDER BY "entryDate" ASC, "id" ASC) AS grp
                FROM closed_30
            ),
            streaks AS (
                SELECT outcome, COUNT(*) AS len
                FROM numbered
                WHERE outcome <> 0
                GROUP BY outcome, grp
            )
            SELECT
                COALESCE(MAX(len) FILTER (WHERE outcome = 1), 0) AS "maxWinStreak",
                COALESCE(MAX(len) FILTER (WHERE outcome = -1), 0) AS "maxLossStreak"
            FROM streaks
        `,
    ]);

    const summary = summaryRows[0];
    const streak = streakRows[0];

    const totalTrades = Number(summary?.totalTrades ?? 0);
    const closedTrades30 = Number(summary?.closedTrades30 ?? 0);
    const activeDays30 = Number(summary?.activeDays30 ?? 0);
    const activeDaysPrev30 = Number(summary?.activeDaysPrev30 ?? 0);
    const lastTradeAt = summary?.lastTradeAt
        ? new Date(summary.lastTradeAt)
        : null;
    const lastSyncAt = summary?.lastSyncAt ? new Date(summary.lastSyncAt) : null;

    let trend: TrendDirection = "STEADY";
    if (activeDaysPrev30 === 0) {
        trend = activeDays30 > 0 ? "UP" : "STEADY";
    } else if (activeDays30 > activeDaysPrev30 + 1) {
        trend = "UP";
    } else if (activeDays30 < activeDaysPrev30 - 1) {
        trend = "DOWN";
    }

    const daysSinceLastTrade = lastTradeAt
        ? Math.max(
              0,
              Math.floor(
                  (now.getTime() - lastTradeAt.getTime()) /
                      (24 * 60 * 60 * 1000)
              )
          )
        : null;

    const maxWin = Number(streak?.maxWinStreak ?? 0);
    const maxLoss = Number(streak?.maxLossStreak ?? 0);
    let streakType: "WIN" | "LOSS" | "NONE" = "NONE";
    let maxStreak = 0;

    if (maxLoss >= 3 && maxLoss >= maxWin) {
        streakType = "LOSS";
        maxStreak = maxLoss;
    } else if (maxWin >= 3) {
        streakType = "WIN";
        maxStreak = maxWin;
    }

    return {
        activeDays30,
        activeDaysPrev30,
        trend,
        daysSinceLastTrade,
        lastTradeAt,
        lastSyncAt,
        stayedAfterLoss: null,
        closedTrades30,
        totalTrades,
        maxStreak,
        streakType,
    };
}
