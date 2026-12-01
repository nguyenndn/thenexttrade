import { prisma } from "@/lib/prisma";
import { convertToUsdEquivalent } from "@/lib/utils/cent-account";

export interface BrokerAdjustmentItem {
    type: string;
    label: string;
    amount: number;
    count: number;
}

export interface BrokerAdjustmentsSummary {
    total: number;
    count: number;
    breakdown: BrokerAdjustmentItem[];
}

export interface RawBrokerAdjustment {
    ticket: string | number;
    actionCode: number;
    type: string;
    amount: number;
    symbol?: string;
    comment?: string;
    time: number | string | Date;
}

export interface AdjustmentAccountMeta {
    id: string;
    currency?: string | null;
    server?: string | null;
}

export interface AdjustmentDateFilter {
    gte?: Date;
    lte?: Date;
}

export const BROKER_ADJUSTMENT_ACTION_CODES = new Set<number>([
    4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 20,
]);

const MT5_ACTION_TYPE_MAP: Record<number, string> = {
    4: "CHARGE",
    5: "CORRECTION",
    6: "BONUS",
    7: "COMMISSION",
    8: "COMMISSION_DAILY",
    9: "COMMISSION_MONTHLY",
    10: "AGENT_DAILY",
    11: "AGENT_MONTHLY",
    12: "INTERESTRATE",
    15: "DIVIDEND",
    16: "DIVIDEND_FRANKED",
    17: "TAX",
    18: "AGENT",
    19: "SO_COMPENSATION",
    20: "SO_COMPENSATION_CREDIT",
};

const ACTION_NAME_TO_CODE: Record<string, number> = Object.fromEntries(
    Object.entries(MT5_ACTION_TYPE_MAP).map(([code, label]) => [label, Number(code)])
);

const ADJUSTMENT_LABEL_MAP: Record<string, string> = {
    SO_COMPENSATION: "SO Compensation",
    SO_COMPENSATION_CREDIT: "SO Compensation Credit",
    DIVIDEND: "Dividend",
    DIVIDEND_FRANKED: "Dividend (Franked)",
    TAX: "Dividend Tax",
    CORRECTION: "Balance Correction",
    CHARGE: "Broker Charge",
    BONUS: "Bonus",
    COMMISSION: "Broker Commission",
    COMMISSION_DAILY: "Broker Commission",
    COMMISSION_MONTHLY: "Broker Commission",
    AGENT: "Agent Rebate",
    AGENT_DAILY: "Agent Rebate",
    AGENT_MONTHLY: "Agent Rebate",
    INTERESTRATE: "Interest Rate",
};

const ADJUSTMENT_BATCH_SIZE = 1000;

export const EMPTY_BROKER_ADJUSTMENTS_SUMMARY: BrokerAdjustmentsSummary = {
    total: 0,
    count: 0,
    breakdown: [],
};

function isMissingAdjustmentTableError(err: unknown): boolean {
    if (!err || typeof err !== "object") return false;
    const maybeCode = (err as { code?: unknown }).code;
    const maybeMessage = (err as { message?: unknown }).message;
    return (
        maybeCode === "P2021" ||
        (typeof maybeMessage === "string" &&
            maybeMessage.includes("account_adjustments") &&
            maybeMessage.includes("does not exist"))
    );
}

function parseAdjustmentTimestamp(val: number | string | Date): Date {
    if (val instanceof Date) {
        return Number.isNaN(val.getTime()) ? new Date() : val;
    }
    if (typeof val === "number") {
        const ms = val > 10_000_000_000 ? val : val * 1000;
        const d = new Date(ms);
        return Number.isNaN(d.getTime()) ? new Date() : d;
    }
    const trimmed = String(val || "").trim();
    if (/^\d+$/.test(trimmed)) {
        const n = Number(trimmed);
        const ms = n > 10_000_000_000 ? n : n * 1000;
        const d = new Date(ms);
        return Number.isNaN(d.getTime()) ? new Date() : d;
    }
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function formatAdjustmentTypeLabel(type: string): string {
    const normalized = String(type || "").trim().toUpperCase();
    if (ADJUSTMENT_LABEL_MAP[normalized]) {
        return ADJUSTMENT_LABEL_MAP[normalized];
    }
    if (!normalized) return "Broker Adjustment";
    return normalized
        .toLowerCase()
        .split("_")
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

export function extractBrokerAdjustmentsFromDeals(
    deals: Array<Record<string, unknown>>
): RawBrokerAdjustment[] {
    if (!Array.isArray(deals) || deals.length === 0) return [];

    const results: RawBrokerAdjustment[] = [];
    for (const deal of deals) {
        if (!deal || typeof deal !== "object") continue;

        const rawType = typeof deal.type === "string" ? deal.type.trim().toUpperCase() : "";
        const parsedAction =
            typeof deal.action === "number"
                ? deal.action
                : typeof deal.actionCode === "number"
                  ? deal.actionCode
                  : typeof deal.action === "string" && /^\d+$/.test(deal.action.trim())
                    ? Number(deal.action.trim())
                    : rawType && ACTION_NAME_TO_CODE[rawType] !== undefined
                      ? ACTION_NAME_TO_CODE[rawType]
                      : NaN;

        if (!Number.isInteger(parsedAction) || !BROKER_ADJUSTMENT_ACTION_CODES.has(parsedAction)) {
            continue;
        }

        const amount =
            typeof deal.amount === "number" && Number.isFinite(deal.amount)
                ? Number(deal.amount.toFixed(2))
                : Number(
                      (
                          Number(deal.profit ?? 0) +
                          Number(deal.commission ?? 0) +
                          Number(deal.commissionFee ?? 0) +
                          Number(deal.swap ?? 0)
                      ).toFixed(2)
                  );

        if (!Number.isFinite(amount) || Math.abs(amount) <= 0.0001) {
            continue;
        }

        const rawTicket = deal.ticket ?? deal.deal ?? deal.externalTicket;
        if (rawTicket === undefined || rawTicket === null || String(rawTicket).trim() === "") {
            continue;
        }

        const rawTime = (deal.time ?? deal.occurredAt ?? deal.date ?? 0) as
            | number
            | string
            | Date;

        results.push({
            ticket: String(rawTicket).trim(),
            actionCode: parsedAction,
            type: rawType || MT5_ACTION_TYPE_MAP[parsedAction] || `ACTION_${parsedAction}`,
            amount,
            symbol: typeof deal.symbol === "string" ? deal.symbol.trim() : "",
            comment: typeof deal.comment === "string" ? deal.comment.trim() : "",
            time: rawTime,
        });
    }

    return results;
}

export async function syncAccountAdjustments({
    userId,
    accountId,
    adjustments,
    syncSource = "CLOUD_WORKER",
}: {
    userId: string;
    accountId: string;
    adjustments: RawBrokerAdjustment[];
    syncSource?: string;
}): Promise<number> {
    if (!adjustments || adjustments.length === 0) return 0;
    const delegate = prisma.accountAdjustment;
    if (!delegate?.createMany) return 0;

    const deduped = new Map<
        string,
        {
            userId: string;
            accountId: string;
            externalTicket: string;
            actionCode: number;
            type: string;
            amount: number;
            symbol: string | null;
            comment: string | null;
            occurredAt: Date;
            syncSource: string;
        }
    >();

    for (const item of adjustments) {
        const externalTicket = String(item.ticket ?? "").trim();
        if (!externalTicket) continue;
        if (!BROKER_ADJUSTMENT_ACTION_CODES.has(Number(item.actionCode))) continue;
        const amount = Number(Number(item.amount ?? 0).toFixed(2));
        if (!Number.isFinite(amount) || Math.abs(amount) <= 0.0001) continue;

        deduped.set(externalTicket, {
            userId,
            accountId,
            externalTicket: externalTicket.slice(0, 100),
            actionCode: Number(item.actionCode),
            type: String(item.type || MT5_ACTION_TYPE_MAP[Number(item.actionCode)] || "ADJUSTMENT")
                .trim()
                .slice(0, 40),
            amount,
            symbol: item.symbol ? String(item.symbol).trim().slice(0, 32) || null : null,
            comment: item.comment ? String(item.comment).trim() || null : null,
            occurredAt: parseAdjustmentTimestamp(item.time),
            syncSource: String(syncSource || "CLOUD_WORKER").slice(0, 20),
        });
    }

    const rows = Array.from(deduped.values());
    if (rows.length === 0) return 0;

    let syncedCount = 0;
    try {
        const tickets = rows.map((r) => r.externalTicket);
        const existingRows = delegate.findMany
            ? await delegate.findMany({
                  where: { accountId, externalTicket: { in: tickets } },
                  select: { externalTicket: true, amount: true },
              })
            : [];
        const existingAmountByTicket = new Map(
            existingRows.map((e) => [e.externalTicket, e.amount])
        );

        const toInsert = rows.filter((r) => !existingAmountByTicket.has(r.externalTicket));
        const toUpdate = rows.filter((r) => {
            const prev = existingAmountByTicket.get(r.externalTicket);
            return prev !== undefined && Math.abs(prev - r.amount) > 0.005;
        });

        for (let i = 0; i < toInsert.length; i += ADJUSTMENT_BATCH_SIZE) {
            const batch = toInsert.slice(i, i + ADJUSTMENT_BATCH_SIZE);
            const res = await delegate.createMany({
                data: batch,
                skipDuplicates: true,
            });
            syncedCount += res.count;
        }

        if (toUpdate.length > 0 && delegate.updateMany) {
            for (const row of toUpdate) {
                const res = await delegate.updateMany({
                    where: { accountId, externalTicket: row.externalTicket },
                    data: {
                        amount: row.amount,
                        type: row.type,
                        actionCode: row.actionCode,
                        symbol: row.symbol,
                        comment: row.comment,
                        occurredAt: row.occurredAt,
                    },
                });
                syncedCount += res.count;
            }
        }
    } catch (err) {
        if (isMissingAdjustmentTableError(err)) {
            console.warn("[BrokerAdjustments] account_adjustments table missing; skipping sync.");
            return 0;
        }
        throw err;
    }

    return syncedCount;
}

export async function getAccountAdjustmentsSummary({
    userId,
    accountId,
    dateFilter,
    userAccounts = [],
}: {
    userId: string;
    accountId?: string;
    dateFilter?: AdjustmentDateFilter;
    userAccounts?: AdjustmentAccountMeta[];
}): Promise<BrokerAdjustmentsSummary> {
    const delegate = prisma.accountAdjustment;
    if (!delegate?.groupBy) {
        return EMPTY_BROKER_ADJUSTMENTS_SUMMARY;
    }

    const isSingleAccount = Boolean(accountId && accountId !== "all");
    const where: {
        userId: string;
        accountId?: string;
        occurredAt?: AdjustmentDateFilter;
    } = { userId };

    if (isSingleAccount && accountId) {
        where.accountId = accountId;
    }
    if (dateFilter && (dateFilter.gte || dateFilter.lte)) {
        where.occurredAt = dateFilter;
    }

    try {
        const grouped = await delegate.groupBy({
            by: ["accountId", "type"],
            where,
            _sum: { amount: true },
            _count: true,
        });

        if (!Array.isArray(grouped) || grouped.length === 0) {
            return EMPTY_BROKER_ADJUSTMENTS_SUMMARY;
        }

        const accountMap = new Map(userAccounts.map((acc) => [acc.id, acc]));
        const byType = new Map<string, { amount: number; count: number }>();

        for (const row of grouped) {
            const rawAmount = row._sum?.amount ?? 0;
            const rowCount = typeof row._count === "number" ? row._count : 0;
            const acctMeta = accountMap.get(row.accountId);
            const normalizedAmount = isSingleAccount
                ? rawAmount
                : convertToUsdEquivalent(rawAmount, acctMeta?.currency, acctMeta?.server);

            const prev = byType.get(row.type) ?? { amount: 0, count: 0 };
            byType.set(row.type, {
                amount: prev.amount + normalizedAmount,
                count: prev.count + rowCount,
            });
        }

        const breakdown: BrokerAdjustmentItem[] = Array.from(byType.entries())
            .map(([type, data]) => ({
                type,
                label: formatAdjustmentTypeLabel(type),
                amount: Number(data.amount.toFixed(2)),
                count: data.count,
            }))
            .filter((item) => Math.abs(item.amount) > 0.0001 || item.count > 0)
            .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));

        const total = Number(
            breakdown.reduce((acc, item) => acc + item.amount, 0).toFixed(2)
        );
        const count = breakdown.reduce((acc, item) => acc + item.count, 0);

        return { total, count, breakdown };
    } catch (err) {
        if (isMissingAdjustmentTableError(err)) {
            return EMPTY_BROKER_ADJUSTMENTS_SUMMARY;
        }
        throw err;
    }
}
