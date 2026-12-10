import { getCurrencyInfo } from "@/lib/utils/cent-account";

export interface IbProductAdoptionItem {
    id: string;
    slug: string;
    name: string;
    description: string;
    grantedUsers: number;
    activeUsers24h: number;
}

export interface IbTargetMilestone {
    label: string;
    usd: number;
    lots: number;
    pct: number;
}

export interface ProUserClassification {
    activeProUsers: number;
    verifiedUsers: number;
    confirmedIbProUsers: number;
    trialOrManualProUsers: number;
    graceUsers: number;
}

const MILESTONE_PERCENTAGES = [25, 50, 75, 100] as const;

export function computeIbTargetMilestones(
    targetRevenueUSD: number,
    commissionPerLot: number
): IbTargetMilestone[] {
    const safeTarget =
        Number.isFinite(targetRevenueUSD) && targetRevenueUSD > 0
            ? targetRevenueUSD
            : 0;
    const safeCommission =
        Number.isFinite(commissionPerLot) && commissionPerLot > 0
            ? commissionPerLot
            : 17.0;
    const targetLots = safeTarget / safeCommission;

    return MILESTONE_PERCENTAGES.map((pct) => ({
        label: `${pct}%`,
        usd: (safeTarget * pct) / 100,
        lots: Math.round(((targetLots * pct) / 100) * 10) / 10,
        pct,
    }));
}

export function classifyProUsers(params: {
    activeEntitlements: Array<{ userId: string; source: string | null }>;
    graceUserIds: string[];
    confirmedIbUserIds: string[];
}): ProUserClassification {
    const activeUserSet = new Set<string>();
    const ibVerifiedActiveSet = new Set<string>();

    for (const entitlement of params.activeEntitlements) {
        activeUserSet.add(entitlement.userId);
        if (entitlement.source === "IB_VERIFIED") {
            ibVerifiedActiveSet.add(entitlement.userId);
        }
    }

    const graceUserSet = new Set(params.graceUserIds);
    const activeAndGraceSet = new Set([...activeUserSet, ...graceUserSet]);
    const confirmedIbSet = new Set(params.confirmedIbUserIds);

    let confirmedIbProUsers = 0;
    for (const userId of activeAndGraceSet) {
        if (ibVerifiedActiveSet.has(userId) || confirmedIbSet.has(userId)) {
            confirmedIbProUsers += 1;
        }
    }

    const activeProUsers = activeAndGraceSet.size;
    const trialOrManualProUsers = Math.max(
        0,
        activeProUsers - confirmedIbProUsers
    );

    return {
        activeProUsers,
        verifiedUsers: activeUserSet.size,
        confirmedIbProUsers,
        trialOrManualProUsers,
        graceUsers: graceUserSet.size,
    };
}

export interface BrokerSymbolRate {
    symbol: string;
    commissionPerLot: number;
    currency?: string | null;
    effectiveFrom?: Date | string | null;
}

export interface BrokerCommissionConfig {
    id?: string;
    name?: string | null;
    slug?: string | null;
    commissionPerLot: number | null;
    commissionCurrency?: string | null;
    commissionRates?: BrokerSymbolRate[];
}

const CORPORATE_BROKER_SUFFIXES =
    /\b(technologies\s+ltd|international|pty\s+ltd|limited|global|financial|trading|group|ltd|llc|inc|corp)\b/g;

export function normalizeBrokerMatchKey(raw?: string | null): string {
    if (!raw) return "";
    return raw
        .toLowerCase()
        .replace(CORPORATE_BROKER_SUFFIXES, " ")
        .replace(/[^a-z0-9]/g, "")
        .trim();
}

export function normalizeCommissionSymbol(raw?: string | null): string {
    if (!raw) return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";

    let upper = trimmed
        .toUpperCase()
        .replace(
            /(?:\.(?:PRO|RAW|ECN|STD|MICRO|CENT|MINI|[ABCIMR])|_(?:I|C|M)|[+#])+$/g,
            ""
        );

    if (upper === "GOLD") return "XAUUSD";
    if (upper === "SILVER") return "XAGUSD";

    // Strip single-char MT5 account-tier/cent suffixes (e.g. XAUUSDc, XAUUSDm) while
    // preserving uppercase crypto USDC quote pairs like BTCUSDC.
    if (
        /^[A-Z]{6}[CMRIPES]$/.test(upper) &&
        !(upper.endsWith("USDC") && trimmed.endsWith("C"))
    ) {
        upper = upper.slice(0, 6);
    }

    return upper;
}

function toUsdCommissionAmount(
    amount: number,
    currency?: string | null
): number {
    if (!Number.isFinite(amount)) return 0;
    const trimmed = currency?.trim().toUpperCase();
    if (!trimmed || trimmed === "USD") return amount;
    const rate = getCurrencyInfo(trimmed, null).usdRate;
    return Math.round(amount * rate * 10000) / 10000;
}

function findMatchingBroker(
    brokerName: string | null | undefined,
    brokers: BrokerCommissionConfig[]
): BrokerCommissionConfig | null {
    if (!brokerName || brokers.length === 0) return null;
    const exactLower = brokerName.trim().toLowerCase();
    if (!exactLower) return null;

    for (const broker of brokers) {
        if (
            broker.name?.trim().toLowerCase() === exactLower ||
            broker.slug?.trim().toLowerCase() === exactLower
        ) {
            return broker;
        }
    }

    const targetKey = normalizeBrokerMatchKey(brokerName);
    if (!targetKey) return null;

    for (const broker of brokers) {
        const nameKey = normalizeBrokerMatchKey(broker.name);
        const slugKey = normalizeBrokerMatchKey(broker.slug);
        if (
            (nameKey && nameKey === targetKey) ||
            (slugKey && slugKey === targetKey)
        ) {
            return broker;
        }
    }

    let bestMatch: BrokerCommissionConfig | null = null;
    let bestKeyLength = 0;
    for (const broker of brokers) {
        const keys = [
            normalizeBrokerMatchKey(broker.name),
            normalizeBrokerMatchKey(broker.slug),
        ].filter((k) => k.length >= 3);
        for (const key of keys) {
            if (targetKey.includes(key) || key.includes(targetKey)) {
                if (key.length > bestKeyLength) {
                    bestKeyLength = key.length;
                    bestMatch = broker;
                }
            }
        }
    }

    return bestMatch;
}

function parseTimestamp(value?: Date | string | null): number | null {
    if (!value) return null;
    const ms = value instanceof Date ? value.getTime() : Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
}

export function resolveBrokerCommissionRate(params: {
    brokerName?: string | null;
    symbol?: string | null;
    tradeDate?: Date | string | null;
    brokers: BrokerCommissionConfig[];
    fallbackRate: number;
}): number {
    const matched = findMatchingBroker(params.brokerName, params.brokers);
    if (!matched) return params.fallbackRate;

    const targetSymbol = normalizeCommissionSymbol(params.symbol);
    const rates = matched.commissionRates ?? [];

    if (targetSymbol && rates.length > 0) {
        const exactUpper = params.symbol?.trim().toUpperCase() || "";
        const matchingRates = rates.filter(
            (r) => normalizeCommissionSymbol(r.symbol) === targetSymbol
        );

        if (matchingRates.length > 0) {
            const exactRates = matchingRates.filter(
                (r) => r.symbol.trim().toUpperCase() === exactUpper
            );
            const pool = exactRates.length > 0 ? exactRates : matchingRates;

            const sorted = [...pool].sort(
                (a, b) =>
                    (parseTimestamp(b.effectiveFrom) ?? 0) -
                    (parseTimestamp(a.effectiveFrom) ?? 0)
            );
            const tradeMs = parseTimestamp(params.tradeDate);
            const chosen =
                tradeMs !== null
                    ? sorted.find((r) => {
                          const eff = parseTimestamp(r.effectiveFrom);
                          return eff === null || eff <= tradeMs;
                      }) ?? sorted[0]
                    : sorted[0];

            if (chosen && Number.isFinite(chosen.commissionPerLot)) {
                return toUsdCommissionAmount(
                    chosen.commissionPerLot,
                    chosen.currency
                );
            }
        }
    }

    if (
        matched.commissionPerLot !== null &&
        matched.commissionPerLot !== undefined &&
        matched.commissionPerLot > 0
    ) {
        return toUsdCommissionAmount(
            matched.commissionPerLot,
            matched.commissionCurrency
        );
    }

    return params.fallbackRate;
}
