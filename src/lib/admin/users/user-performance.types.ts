export type PerformanceScope = "real" | "demo" | "all";

export type PerformancePeriod = "7d" | "30d" | "90d" | "all";

export type TradeStatusFilter = "CLOSED" | "OPEN" | "ALL";

export type TradeResultFilter = "WIN" | "LOSS" | "BREAKEVEN";

export type TradeSideFilter = "BUY" | "SELL";

export type TradeSlFilter = "all" | "missing" | "present";

export type TraderVerdictTier =
    | "INSUFFICIENT_DATA"
    | "HIGH_RISK"
    | "STRONG"
    | "SOLID"
    | "MIXED";

export interface TraderVerdict {
    tier: TraderVerdictTier;
    label: string;
    headline: string;
    reasons: string[];
    flags: string[];
}

export interface PerformanceKpis {
    closedTrades: number;
    openTrades: number;
    wins: number;
    losses: number;
    breakevens: number;
    winRate: number;
    profitFactor: number | null;
    isProfitFactorInfinite: boolean;
    netPnlUsd: number;
    grossProfitUsd: number;
    grossLossUsd: number;
    expectancyUsd: number;
    normalizedExpectancy: number;
    avgWinUsd: number;
    avgLossUsd: number;
    payoffRatio: number | null;
    maxSingleLossUsd: number;
    totalLotsStd: number;
    floatingPnlUsd: number;
    slCoveragePct: number;
    eaTradePct: number;
    buyPct: number;
    avgHoldMinutes: number | null;
    hasCentAccounts: boolean;
}

export interface SymbolBreakdownItem {
    symbol: string;
    trades: number;
    wins: number;
    winRate: number;
    netPnlUsd: number;
    totalLotsStd: number;
}

export interface SyncSourceBreakdownItem {
    source: string;
    label: string;
    trades: number;
    pct: number;
}

export interface OpenPositionItem {
    id: string;
    symbol: string;
    type: "BUY" | "SELL";
    lotSize: number;
    entryPrice: number;
    stopLoss: number | null;
    takeProfit: number | null;
    pnlUsd: number;
    pnlNative: number;
    currency: string;
    isCent: boolean;
    entryDate: string;
    syncSource: string;
    externalTicket: string | null;
    magicNumber: number | null;
    accountId: string | null;
    accountName: string | null;
    accountIsDemo: boolean;
}

export interface AdminTradeRow {
    id: string;
    symbol: string;
    type: "BUY" | "SELL";
    status: string;
    lotSize: number;
    entryPrice: number;
    exitPrice: number | null;
    stopLoss: number | null;
    takeProfit: number | null;
    grossPnlNative: number;
    commissionNative: number;
    swapNative: number;
    netPnlNative: number;
    netPnlUsd: number;
    currency: string;
    isCent: boolean;
    result: "WIN" | "LOSS" | "BREAKEVEN" | "OPEN";
    entryDate: string;
    exitDate: string | null;
    holdMinutes: number | null;
    syncSource: string;
    rawSyncSource: string | null;
    syncedAt: string | null;
    externalTicket: string | null;
    magicNumber: number | null;
    accountId: string | null;
    accountName: string | null;
    accountBroker: string | null;
    accountIsDemo: boolean;
    strategy: string | null;
    notes: string | null;
    emotionBefore: string | null;
    emotionAfter: string | null;
    notesPsychology: string | null;
    images: string[];
}

export interface AdminAccountOption {
    id: string;
    name: string;
    broker: string | null;
    accountNumber: string | null;
    isDemo: boolean;
    isCent: boolean;
    currency: string;
    balance: number;
    equity: number | null;
}

export interface AdminUserTradesPagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface AdminUserTradesResponse {
    effectiveScope: PerformanceScope;
    fallbackToDemo: boolean;
    period: PerformancePeriod;
    accountId: string | null;
    accounts: AdminAccountOption[];
    verdict: TraderVerdict;
    kpis: PerformanceKpis;
    topSymbols: SymbolBreakdownItem[];
    syncSources: SyncSourceBreakdownItem[];
    openPositions: OpenPositionItem[];
    trades: AdminTradeRow[];
    pagination: AdminUserTradesPagination;
}

export interface AdminUserTradesQueryParams {
    scope?: PerformanceScope;
    accountId?: string;
    period?: PerformancePeriod;
    status?: TradeStatusFilter;
    result?: TradeResultFilter;
    type?: TradeSideFilter;
    symbol?: string;
    syncSource?: string;
    sl?: TradeSlFilter;
    search?: string;
    page?: number;
    limit?: number;
    summaryOnly?: boolean;
}
