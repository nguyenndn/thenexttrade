"use server";

import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { revalidatePath, revalidateTag } from "next/cache";
import { onUserTradesUpdated } from "@/lib/experiments/progress.server";
import { z } from "zod";
import { TradeType, TradeStatus, TradeResult, Prisma } from "@prisma/client";
import { buildDateRangeFilter } from "@/lib/utils";
import {
    CENT_LOT_DIVISOR,
    convertToUsdEquivalent,
    isCentAccount,
    normalizeCurrencyCode,
    normalizeLotSize,
} from "@/lib/utils/cent-account";
import {
    EMPTY_BROKER_ADJUSTMENTS_SUMMARY,
    getAccountAdjustmentsSummary,
} from "@/lib/broker-adjustments";

const httpsImageArraySchema = z
    .array(
        z
            .string()
            .url()
            .refine(
                (u) => u.startsWith("https://"),
                "Only HTTPS image URLs are allowed"
            )
    )
    .max(5);

function revalidateJournalDependencies() {
    revalidateTag("dashboard-stats", "max");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/journal");
    revalidatePath("/dashboard/analytics");
    revalidatePath("/dashboard/intelligence");
    revalidatePath("/dashboard/strategies");
}

const journalSchema = z.object({
    symbol: z.string().min(1),
    type: z.nativeEnum(TradeType),
    status: z.nativeEnum(TradeStatus).optional(),
    result: z.nativeEnum(TradeResult).optional(),
    entryPrice: z.number(),
    exitPrice: z.number().optional(),
    lotSize: z.number(),
    pnl: z.number().optional(),
    commission: z.number().optional().nullable(),
    swap: z.number().optional().nullable(),
    // magicNumber/ticket not in schema excerpt?
    entryDate: z.string().or(z.date()),
    exitDate: z.string().or(z.date()).optional(),
    notes: z.string().optional(),
    images: httpsImageArraySchema.optional(),
    mistakes: z.array(z.string()).optional(), // JSON in DB
    accountId: z.string().min(1),
    strategy: z.string().optional().nullable(), // String field
    thesis: z.string().optional().nullable(),
    invalidation: z.string().optional().nullable(),
    postTradeLesson: z.string().optional().nullable(),
    followedPlan: z.boolean().optional().nullable(),
    playbookGrade: z.string().max(10).optional().nullable(),
    playbookComplianceScore: z.number().min(0).max(100).optional().nullable(),
});

// Partial update schema for updateJournalEntry. journalSchema.partial()
// covers the base trade fields; the extend block covers the fields the
// journal UI's quick-edit actually sends (tags/emotion/mistakes/strategy)
// and makes strategy nullable so the "clear strategy" action works.
const updateEntrySchema = journalSchema.partial().extend({
    strategy: z.string().nullable().optional(),
    tags: z.array(z.string()).optional(),
    emotionBefore: z.string().nullable().optional(),
    emotionAfter: z.string().nullable().optional(),
    confidenceLevel: z.number().int().min(1).max(5).nullable().optional(),
    followedPlan: z.boolean().nullable().optional(),
    playbookGrade: z.string().max(10).nullable().optional(),
    playbookComplianceScore: z.number().min(0).max(100).nullable().optional(),
    notesPsychology: z.string().nullable().optional(),
});

const AUTOMATED_SYNC_SOURCES = [
    "EA",
    "EA_SYNC",
    "EA_HISTORY",
    "WEBHOOK",
    "APP",
    "CLOUD_WORKER",
    "MT5_CLOUD",
];

const MANUAL_SYNC_SOURCE_FILTER: Prisma.JournalEntryWhereInput = {
    syncSource: "MANUAL",
};

const SYNCED_BROKER_SOURCE_FILTER: Prisma.JournalEntryWhereInput = {
    syncSource: { not: "MANUAL" },
};

const SYNCED_TRADE_ALLOWED_REFLECTION_FIELDS = new Set<string>([
    "notes",
    "images",
    "mistakes",
    "strategy",
    "thesis",
    "invalidation",
    "postTradeLesson",
    "followedPlan",
    "playbookGrade",
    "playbookComplianceScore",
    "tags",
    "emotionBefore",
    "emotionAfter",
    "confidenceLevel",
    "notesPsychology",
]);

export async function getJournalEntries(
    page = 1,
    limit = 20,
    filters: {
        accountId?: string;
        symbol?: string;
        type?: string;
        direction?: string;
        result?: string;
        source?: string;
        comment?: string;
        magicNumber?: string;
        status?: string;
        tag?: string;
        strategy?: string;
        dateFrom?: string;
        dateTo?: string;
        sortBy?: string;
        sortOrder?: "asc" | "desc";
        hasImages?: boolean;
        timezone?: string;
    } = {}
) {
    const user = await getAuthUser();
    if (!user)
        return { entries: [], meta: { total: 0, page, limit, totalPages: 0 } };

    const {
        accountId,
        symbol,
        type,
        direction,
        result,
        source,
        comment,
        magicNumber,
        status,
        tag,
        strategy,
        dateFrom,
        dateTo,
        sortBy,
        sortOrder,
        hasImages,
        timezone,
    } = filters;
    const safePage = Number.isInteger(page) && page > 0 ? page : 1;
    const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 20;
    const skip = (safePage - 1) * safeLimit;

    const where: any = { userId: user.id };
    if (accountId && accountId !== "all") where.accountId = accountId;
    if (symbol) where.symbol = { contains: symbol, mode: "insensitive" };

    const effectiveDirection = type || direction;
    if (effectiveDirection && ["BUY", "SELL"].includes(effectiveDirection)) {
        where.type = effectiveDirection as TradeType;
    }

    if (status) {
        if (status === "BREAK_EVEN") {
            where.result = { in: ["BREAK_EVEN", "BE_PLUS"] as TradeResult[] };
        } else if (["WIN", "LOSS", "BE_PLUS"].includes(status)) {
            where.result = status as TradeResult;
        } else if (["OPEN", "CLOSED"].includes(status)) {
            where.status = status as TradeStatus;
        }
    }

    if (result) {
        if (result === "BREAK_EVEN") {
            where.result = { in: ["BREAK_EVEN", "BE_PLUS"] as TradeResult[] };
        } else if (["WIN", "LOSS", "BE_PLUS"].includes(result)) {
            where.result = result as TradeResult;
        }
    }

    if (source === "EA") {
        where.syncSource = { in: AUTOMATED_SYNC_SOURCES };
    } else if (source === "MANUAL") {
        where.OR = [{ syncSource: "MANUAL" }, { syncSource: null }];
    }

    if (comment) {
        where.notes = { contains: comment, mode: "insensitive" };
    }

    if (magicNumber && magicNumber.trim() !== "") {
        const parsedMagic = Number(magicNumber.trim());
        if (!Number.isNaN(parsedMagic)) {
            where.magicNumber = parsedMagic;
        }
    }

    if (strategy) where.strategy = { equals: strategy, mode: "insensitive" };

    const dateFilter = buildDateRangeFilter(dateFrom, dateTo, timezone);
    if (dateFilter) {
        const dateOrCondition =
            status === "OPEN"
                ? [{ entryDate: dateFilter }]
                : status === "CLOSED"
                    ? [{ exitDate: dateFilter }]
                    : [
                        { status: "CLOSED" as TradeStatus, exitDate: dateFilter },
                        { status: "OPEN" as TradeStatus, entryDate: dateFilter },
                    ];

        if (where.OR) {
            where.AND = [{ OR: where.OR }, { OR: dateOrCondition }];
            delete where.OR;
        } else {
            where.OR = dateOrCondition;
        }
    }

    if (hasImages) {
        where.images = { isEmpty: false };
    }

    if (tag) {
        where.tags = { has: tag };
    }

    // Determine sorting
    const ALLOWED_SORT_FIELDS = new Set([
        "entryDate",
        "exitDate",
        "symbol",
        "pnl",
        "entryPrice",
        "exitPrice",
        "lotSize",
        "commission",
        "swap",
        "stopLoss",
        "takeProfit",
        "type",
        "status",
        "result",
        "createdAt",
    ]);

    let field = "entryDate";
    if (sortBy) {
        let candidateField = sortBy;
        if (sortBy === "date" || sortBy === "openTime")
            candidateField = "entryDate";
        else if (sortBy === "closeTime") candidateField = "exitDate";
        else if (sortBy === "size" || sortBy === "lots")
            candidateField = "lotSize";
        else if (sortBy === "profit") candidateField = "pnl";

        if (ALLOWED_SORT_FIELDS.has(candidateField)) {
            field = candidateField;
        }
    }

    const orderBy: any = { [field]: sortOrder === "asc" ? "asc" : "desc" };

    // Summary statistics (Realized P&L, completed setups, win rate) strictly
    // reflect closed trades by default (matching MT5 History and Dashboard),
    // unless the user explicitly filters for OPEN positions.
    const statsWhere: any = { ...where };
    if (status !== "OPEN") {
        statsWhere.status = "CLOSED";
        if (dateFilter) {
            delete statsWhere.OR;
            if (statsWhere.AND) {
                statsWhere.AND = statsWhere.AND.filter(
                    (cond: any) =>
                        !cond.OR?.some(
                            (o: any) => o.exitDate || o.entryDate
                        )
                );
                if (statsWhere.AND.length === 0) delete statsWhere.AND;
            }
            statsWhere.exitDate = dateFilter;
        }
    }

    const isSingleAccount = Boolean(accountId && accountId !== "all");
    const userAccounts =
        !isSingleAccount && prisma.tradingAccount?.findMany
            ? await prisma.tradingAccount.findMany({
                where: { userId: user.id },
                select: {
                    id: true,
                    currency: true,
                    server: true,
                    accountType: true,
                },
            })
            : [];
    const hasNonUsdAccount = userAccounts.some(
        (acc) =>
            normalizeCurrencyCode(acc.currency, acc.server) !== "USD" ||
            isCentAccount(acc)
    );
    const useSingleAggregate = isSingleAccount || !hasNonUsdAccount;

    const includeAdjustments =
        status !== "OPEN" &&
        !symbol &&
        !effectiveDirection &&
        !result &&
        !tag &&
        !strategy &&
        !comment &&
        !magicNumber &&
        !hasImages &&
        source !== "MANUAL";

    const [
        entries,
        total,
        singlePnlResult,
        perAccountAggregates,
        resultsGrouped,
        statsTotal,
        adjustmentsSummary,
    ] = await Promise.all([
        prisma.journalEntry.findMany({
            where,
            orderBy,
            include: {
                account: {
                    select: {
                        name: true,
                        color: true,
                        accountType: true,
                        timezone: true,
                        currency: true,
                        server: true,
                        initialBalance: true,
                        balance: true,
                    },
                },
                tradePlan: {
                    include: {
                        tradeCheckSnapshot: true,
                    },
                },
                ruleChecks: {
                    include: {
                        tradingRule: true,
                    },
                },
            },
            skip,
            take: limit,
        }),
        prisma.journalEntry.count({ where }),
        useSingleAggregate
            ? prisma.journalEntry.aggregate({
                where: statsWhere,
                _sum: {
                    pnl: true,
                    swap: true,
                    commission: true,
                    lotSize: true,
                },
            })
            : Promise.resolve(null),
        !useSingleAggregate
            ? Promise.all([
                ...userAccounts.map(async (acc) => {
                    const [baseAgg, manualCentAgg] = await Promise.all([
                        prisma.journalEntry.aggregate({
                            where: { AND: [statsWhere, { accountId: acc.id }] },
                            _sum: {
                                pnl: true,
                                swap: true,
                                commission: true,
                                lotSize: true,
                            },
                        }),
                        isCentAccount(acc)
                            ? prisma.journalEntry.aggregate({
                                where: {
                                    AND: [
                                        statsWhere,
                                        { accountId: acc.id },
                                        {
                                            OR: [
                                                { syncSource: "MANUAL" },
                                                { syncSource: null },
                                            ],
                                        },
                                    ],
                                },
                                _sum: { lotSize: true },
                            })
                            : Promise.resolve(null),
                    ]);
                    return {
                        acc,
                        baseAgg,
                        manualCentLots: manualCentAgg?._sum.lotSize || 0,
                    };
                }),
                prisma.journalEntry
                    .aggregate({
                        where: { AND: [statsWhere, { accountId: null }] },
                        _sum: {
                            pnl: true,
                            swap: true,
                            commission: true,
                            lotSize: true,
                        },
                    })
                    .then((baseAgg) => ({
                        acc: null,
                        baseAgg,
                        manualCentLots: 0,
                    })),
            ])
            : Promise.resolve([]),
        prisma.journalEntry.groupBy({
            by: ["result"],
            where: statsWhere,
            _count: true,
        }),
        status === "OPEN"
            ? Promise.resolve(0)
            : prisma.journalEntry.count({ where: statsWhere }),
        includeAdjustments
            ? getAccountAdjustmentsSummary({
                userId: user.id,
                accountId,
                dateFilter,
                userAccounts,
            })
            : Promise.resolve(EMPTY_BROKER_ADJUSTMENTS_SUMMARY),
    ]);

    let winCount = 0;
    let lossCount = 0;
    let breakEvenCount = 0;
    resultsGrouped.forEach((g) => {
        if (g.result === "WIN") winCount += g._count;
        if (g.result === "LOSS") lossCount += g._count;
        if (g.result === "BREAK_EVEN" || g.result === "BE_PLUS")
            breakEvenCount += g._count;
    });
    // Win rate is computed against decided (closed) trades only — OPEN
    // positions have result null and are not in the groups, so dividing by
    // `total` would understate the rate.
    const decided = winCount + lossCount + breakEvenCount;
    const winRate = decided > 0 ? (winCount / decided) * 100 : 0;

    let totalPnL = 0;
    let totalLots = 0;
    let totalCommission = 0;
    let totalSwap = 0;

    if (useSingleAggregate && singlePnlResult) {
        totalCommission = singlePnlResult._sum.commission || 0;
        totalSwap = singlePnlResult._sum.swap || 0;
        totalLots = singlePnlResult._sum.lotSize || 0;
        totalPnL =
            status === "OPEN"
                ? 0
                : (singlePnlResult._sum.pnl || 0) +
                totalSwap +
                totalCommission;
    } else {
        for (const item of perAccountAggregates) {
            const acctCurrency = item.acc?.currency;
            const acctServer = item.acc?.server;
            const rawPnl = item.baseAgg._sum.pnl || 0;
            const rawComm = item.baseAgg._sum.commission || 0;
            const rawSwap = item.baseAgg._sum.swap || 0;
            const rawLots = item.baseAgg._sum.lotSize || 0;

            totalCommission += convertToUsdEquivalent(
                rawComm,
                acctCurrency,
                acctServer
            );
            totalSwap += convertToUsdEquivalent(
                rawSwap,
                acctCurrency,
                acctServer
            );
            const syncedLots = Math.max(0, rawLots - item.manualCentLots);
            totalLots +=
                syncedLots +
                (item.manualCentLots > 0
                    ? item.manualCentLots / CENT_LOT_DIVISOR
                    : 0);
            if (status !== "OPEN") {
                totalPnL += convertToUsdEquivalent(
                    rawPnl + rawSwap + rawComm,
                    acctCurrency,
                    acctServer
                );
            }
        }
    }

    const roundedTotalPnL = Number(totalPnL.toFixed(2));
    const stats = {
        // B2: Never sum floating PnL of OPEN positions into realized P&L
        totalPnL: roundedTotalPnL,
        brokerAdjustments: adjustmentsSummary.total,
        brokerAdjustmentsBreakdown: adjustmentsSummary.breakdown,
        mt5TotalPnL: Number(
            (roundedTotalPnL + adjustmentsSummary.total).toFixed(2)
        ),
        totalTrades: status === "OPEN" ? total : statsTotal,
        winCount,
        lossCount,
        winRate,
        totalLots: Number(totalLots.toFixed(2)),
        totalCommission: Number(totalCommission.toFixed(2)),
        totalSwap: Number(totalSwap.toFixed(2)),
    };

    const formattedEntries = entries.map((entry) => {
        const isOpen = entry.status === "OPEN";
        return {
            ...entry,
            grossProfit: isOpen ? 0 : entry.pnl,
            pnl: isOpen
                ? 0
                : entry.pnl != null
                    ? Number(
                        (
                            entry.pnl +
                            (entry.swap || 0) +
                            (entry.commission || 0)
                        ).toFixed(2)
                    )
                    : null,
            commission: entry.commission ?? 0,
            swap: entry.swap ?? 0,
            entryDate: entry.entryDate.toISOString(),
            exitDate: entry.exitDate?.toISOString() || null,
            createdAt: entry.createdAt.toISOString(),
            updatedAt: entry.updatedAt.toISOString(),
            syncedAt: entry.syncedAt?.toISOString() || null,
            // Ensure mistakes is string[] (it's Json? in DB)
            mistakes: Array.isArray(entry.mistakes)
                ? (entry.mistakes as string[])
                : [],
        };
    });

    return {
        entries: formattedEntries,
        meta: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        },
        stats,
    };
}

export async function createJournalEntry(data: z.infer<typeof journalSchema>) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const validation = journalSchema.safeParse(data);
    if (!validation.success) return { error: "Invalid data" };

    try {
        const account = await prisma.tradingAccount.findFirst({
            where: { id: validation.data.accountId, userId: user.id },
            select: { id: true },
        });
        if (!account) return { error: "Invalid trading account" };

        const entry = await prisma.journalEntry.create({
            data: {
                ...validation.data,
                userId: user.id,
                shareMode: "private",
                syncSource: "MANUAL",
                entryDate: new Date(validation.data.entryDate),
                exitDate: validation.data.exitDate
                    ? new Date(validation.data.exitDate)
                    : undefined,
                mistakes: validation.data.mistakes
                    ? validation.data.mistakes
                    : undefined,
            },
        });

        if (entry.accountId) {
            const exactTotalTrades = await prisma.journalEntry.count({
                where: { accountId: entry.accountId },
            });
            await prisma.tradingAccount.update({
                where: { id: entry.accountId },
                data: { totalTrades: exactTotalTrades },
            });
        }

        // Award daily-capped XP for logging trade (at most once per UTC day)
        let xpEarned = 0;
        let isFirstTrade = false;
        try {
            const { awardDailyJournalXp } = await import("@/lib/edge-awards");
            const reward = await awardDailyJournalXp(user.id);
            xpEarned = reward.xpEarned;
            isFirstTrade = reward.isFirstTrade;
        } catch {
            /* XP award failure should not block journal creation */
        }

        try {
            await onUserTradesUpdated(user.id, entry.accountId || undefined);
        } catch {
            /* Experiment progress update should not block journal creation */
        }

        revalidateJournalDependencies();
        return { success: true, gamification: { xpEarned, isFirstTrade } };
    } catch (error) {
        return { error: "Failed to create entry" };
    }
}

export async function updateJournalEntry(
    id: string,
    data: Partial<z.infer<typeof journalSchema>>
) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    // Whitelist + validate: rejects unknown columns and strips anything the
    // caller has no business writing (externalTicket, syncSource, userId…).
    let parsed: z.infer<typeof updateEntrySchema>;
    try {
        parsed = updateEntrySchema.parse(data);
    } catch {
        return { error: "Invalid update data" };
    }

    try {
        const existing = await prisma.journalEntry.findFirst({
            where: { id, userId: user.id },
            select: { id: true, syncSource: true },
        });
        if (!existing) return { error: "Trade not found" };

        const isSyncedTrade = Boolean(
            existing.syncSource && existing.syncSource !== "MANUAL"
        );
        if (isSyncedTrade) {
            const disallowedKeys = Object.entries(parsed)
                .filter(([, val]) => val !== undefined)
                .map(([key]) => key)
                .filter((key) => !SYNCED_TRADE_ALLOWED_REFLECTION_FIELDS.has(key));

            if (disallowedKeys.length > 0) {
                return {
                    error: "Execution fields on synced trades cannot be modified.",
                };
            }
        }

        // accountId must stay within the user's own accounts
        if (parsed.accountId) {
            const acct = await prisma.tradingAccount.findFirst({
                where: { id: parsed.accountId, userId: user.id },
                select: { id: true },
            });
            if (!acct) return { error: "Invalid account" };
        }

        // Handle date conversion if strings are passed, reject invalid dates
        const updateData: any = { ...parsed };
        if (parsed.entryDate !== undefined) {
            const d = new Date(parsed.entryDate);
            if (isNaN(d.getTime())) return { error: "Invalid entry date" };
            updateData.entryDate = d;
        }
        if (parsed.exitDate !== undefined) {
            const d = parsed.exitDate ? new Date(parsed.exitDate) : null;
            if (d && isNaN(d.getTime()))
                return { error: "Invalid exit date" };
            updateData.exitDate = d;
        }

        const updated = await prisma.journalEntry.update({
            where: { id, userId: user.id },
            data: updateData,
        });

        try {
            await onUserTradesUpdated(user.id, updated.accountId || undefined);
        } catch {
            /* Experiment progress update should not block journal update */
        }

        revalidateJournalDependencies();
        return { success: true };
    } catch (error) {
        return { error: "Failed to update entry" };
    }
}

export async function deleteJournalEntry(id: string) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    try {
        const existing = await prisma.journalEntry.findFirst({
            where: {
                id,
                userId: user.id,
            },
            select: { id: true, syncSource: true },
        });
        if (!existing) return { error: "Trade not found" };
        const isManualEntry =
            !existing.syncSource || existing.syncSource === "MANUAL";
        if (!isManualEntry) {
            return { error: "Synced broker trades cannot be deleted." };
        }

        // Detach any MATCHED trade plan first — the DB SetNull would leave
        // it orphaned at status "MATCHED" pointing at a deleted entry.
        await prisma.tradePlan.updateMany({
            where: {
                journalEntryId: id,
                userId: user.id,
                journalEntry: MANUAL_SYNC_SOURCE_FILTER,
            },
            data: { journalEntryId: null, status: "PLANNED" },
        });

        const deletedEntry = await prisma.journalEntry.delete({
            where: { id, userId: user.id },
        });

        if (deletedEntry.accountId) {
            const exactTotalTrades = await prisma.journalEntry.count({
                where: { accountId: deletedEntry.accountId },
            });
            await prisma.tradingAccount.update({
                where: { id: deletedEntry.accountId },
                data: { totalTrades: exactTotalTrades },
            });
        }

        try {
            await onUserTradesUpdated(
                user.id,
                deletedEntry.accountId || undefined
            );
        } catch {
            /* Experiment progress update should not block journal deletion */
        }

        revalidateJournalDependencies();
        return { success: true };
    } catch (error) {
        return { error: "Failed to delete entry" };
    }
}

export async function bulkDeleteJournalEntries(ids: string[]) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    if (!Array.isArray(ids) || ids.length === 0) {
        return { error: "No entries selected" };
    }

    try {
        const manualWhere: Prisma.JournalEntryWhereInput = {
            id: { in: ids },
            userId: user.id,
            ...MANUAL_SYNC_SOURCE_FILTER,
        };

        const [affectedAccounts, skippedSyncedCount] = await Promise.all([
            prisma.journalEntry.findMany({
                where: manualWhere,
                select: { accountId: true },
                distinct: ["accountId"],
            }),
            prisma.journalEntry.count({
                where: {
                    id: { in: ids },
                    userId: user.id,
                    ...SYNCED_BROKER_SOURCE_FILTER,
                },
            }),
        ]);

        await prisma.tradePlan.updateMany({
            where: {
                journalEntryId: { in: ids },
                userId: user.id,
                journalEntry: MANUAL_SYNC_SOURCE_FILTER,
            },
            data: {
                journalEntryId: null,
                status: "PLANNED",
            },
        });

        const deleted = await prisma.journalEntry.deleteMany({
            where: manualWhere,
        });

        for (const item of affectedAccounts) {
            if (item.accountId) {
                const exactTotalTrades = await prisma.journalEntry.count({
                    where: { accountId: item.accountId },
                });
                await prisma.tradingAccount.update({
                    where: { id: item.accountId },
                    data: { totalTrades: exactTotalTrades },
                });
            }
        }

        try {
            await onUserTradesUpdated(user.id);
        } catch {
            /* Experiment progress update should not block bulk deletion */
        }

        revalidateJournalDependencies();
        return {
            success: true,
            count: deleted.count,
            skippedSyncedCount,
        };
    } catch (error) {
        return { error: "Failed to delete entries" };
    }
}

export async function deleteAllJournalEntries(accountId?: string) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const normalizedAccountId =
        accountId && accountId !== "all" ? accountId : undefined;

    try {
        const deleteWhere: Prisma.JournalEntryWhereInput = {
            userId: user.id,
            ...MANUAL_SYNC_SOURCE_FILTER,
            ...(normalizedAccountId ? { accountId: normalizedAccountId } : {}),
        };

        const [affectedAccounts, skippedSyncedCount] = await Promise.all([
            prisma.journalEntry.findMany({
                where: deleteWhere,
                select: { accountId: true },
                distinct: ["accountId"],
            }),
            prisma.journalEntry.count({
                where: {
                    userId: user.id,
                    ...(normalizedAccountId
                        ? { accountId: normalizedAccountId }
                        : {}),
                    ...SYNCED_BROKER_SOURCE_FILTER,
                },
            }),
        ]);

        await prisma.tradePlan.updateMany({
            where: {
                userId: user.id,
                ...(normalizedAccountId
                    ? { accountId: normalizedAccountId }
                    : {}),
                journalEntryId: { not: null },
                journalEntry: MANUAL_SYNC_SOURCE_FILTER,
            },
            data: {
                journalEntryId: null,
                status: "PLANNED",
            },
        });

        const deleted = await prisma.journalEntry.deleteMany({
            where: deleteWhere,
        });

        for (const item of affectedAccounts) {
            if (item.accountId) {
                const exactTotalTrades = await prisma.journalEntry.count({
                    where: { accountId: item.accountId },
                });
                await prisma.tradingAccount.update({
                    where: { id: item.accountId },
                    data: { totalTrades: exactTotalTrades },
                });
            }
        }

        try {
            await onUserTradesUpdated(user.id);
        } catch {
            /* Experiment progress update should not block bulk deletion */
        }

        revalidateJournalDependencies();
        return {
            success: true,
            count: deleted.count,
            skippedSyncedCount,
        };
    } catch {
        return { error: "Failed to delete all entries" };
    }
}

export async function bulkAddTagsToJournalEntries(
    ids: string[],
    tagsToAdd: string[]
) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    if (!tagsToAdd || tagsToAdd.length === 0)
        return { error: "No tags provided" };

    try {
        // Since Prisma doesn't support pushing to string arrays within updateMany perfectly for all dbs,
        // we'll fetch existing, append securely, and update each.
        const entries = await prisma.journalEntry.findMany({
            where: { id: { in: ids }, userId: user.id },
            select: { id: true, tags: true },
        });

        const updates = entries.map((entry) => {
            // Merge unique tags
            const newTags = Array.from(new Set([...entry.tags, ...tagsToAdd]));
            return prisma.journalEntry.update({
                where: { id: entry.id },
                data: { tags: newTags },
            });
        });

        await prisma.$transaction(updates);

        revalidatePath("/dashboard/journal");
        return { success: true, count: updates.length };
    } catch (error) {
        return { error: "Failed to add tags" };
    }
}

/**
 * Get all unique tags across user's trades
 */
export async function getUserTags(): Promise<string[]> {
    const user = await getAuthUser();
    if (!user) return [];

    // Flatten + dedupe in Postgres: `distinct: ["tags"]` used to ship one row
    // per distinct tag-array back to Node just to re-dedupe it here.
    const rows = await prisma.$queryRaw<Array<{ tag: string }>>`
        SELECT DISTINCT unnest("tags") AS "tag"
        FROM "journal_entries"
        WHERE "userId" = ${user.id}::uuid
          AND "tags" IS NOT NULL
    `;

    return rows.map((row) => row.tag).sort();
}

/**
 * Get Daily PnL summary for Calendar Heatmap
 * Returns array of { date, pnl, tradeCount } for all closed trades
 */
export async function getDailyPnlForCalendar(accountId?: string) {
    const user = await getAuthUser();
    if (!user) return [];

    const validAccountId =
        accountId && accountId !== "all" ? accountId : undefined;

    const trades = await prisma.journalEntry.findMany({
        where: {
            userId: user.id,
            status: "CLOSED",
            exitDate: { not: null },
            ...(validAccountId ? { accountId: validAccountId } : {}),
        },
        select: {
            exitDate: true,
            pnl: true,
            commission: true,
            swap: true,
            account: {
                select: {
                    currency: true,
                    server: true,
                },
            },
        },
        orderBy: { exitDate: "asc" },
    });

    const dailyMap = new Map<string, { pnl: number; tradeCount: number }>();

    for (const trade of trades) {
        if (!trade.exitDate) continue;
        const dateKey = trade.exitDate.toISOString().split("T")[0];
        const rawNetPnl =
            (trade.pnl || 0) + (trade.commission || 0) + (trade.swap || 0);
        const netPnl = validAccountId
            ? rawNetPnl
            : convertToUsdEquivalent(
                rawNetPnl,
                trade.account?.currency,
                trade.account?.server
            );

        const existing = dailyMap.get(dateKey);
        if (existing) {
            existing.pnl += netPnl;
            existing.tradeCount += 1;
        } else {
            dailyMap.set(dateKey, { pnl: netPnl, tradeCount: 1 });
        }
    }

    return Array.from(dailyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, data]) => ({
            date,
            pnl: Number(data.pnl.toFixed(2)),
            tradeCount: data.tradeCount,
        }));
}

export async function exportJournalEntries(filters: {
    accountId?: string;
    symbol?: string;
    search?: string;
    type?: string;
    direction?: string;
    result?: string;
    source?: string;
    comment?: string;
    magicNumber?: string;
    status?: string;
    tag?: string;
    strategy?: string;
    session?: string;
    dateFrom?: string;
    dateTo?: string;
    timezone?: string;
}) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const {
        accountId,
        symbol,
        search,
        type,
        direction,
        result,
        source,
        comment,
        magicNumber,
        status,
        tag,
        strategy,
        session,
        dateFrom,
        dateTo,
        timezone,
    } = filters;
    const where: any = { userId: user.id };
    const andConditions: any[] = [];

    const normalizedAccountId =
        accountId && accountId !== "all" ? accountId : undefined;
    let resolvedTimezone = timezone;

    if (normalizedAccountId) {
        const acc = await prisma.tradingAccount.findFirst({
            where: { id: normalizedAccountId, userId: user.id },
            select: { id: true, timezone: true },
        });
        if (acc) {
            where.accountId = acc.id;
            if (!resolvedTimezone) {
                resolvedTimezone = acc.timezone || undefined;
            }
        }
    }

    if (symbol) where.symbol = { contains: symbol, mode: "insensitive" };

    if (search && search.trim() !== "") {
        const term = search.trim();
        andConditions.push({
            OR: [
                { symbol: { contains: term, mode: "insensitive" } },
                { notes: { contains: term, mode: "insensitive" } },
                { strategy: { contains: term, mode: "insensitive" } },
            ],
        });
    }

    const effectiveDirection = type || direction;
    if (effectiveDirection && ["BUY", "SELL"].includes(effectiveDirection)) {
        where.type = effectiveDirection as TradeType;
    }

    if (status) {
        if (status === "BREAK_EVEN") {
            where.result = { in: ["BREAK_EVEN", "BE_PLUS"] as TradeResult[] };
        } else if (["WIN", "LOSS", "BE_PLUS"].includes(status)) {
            where.result = status as TradeResult;
        } else if (["OPEN", "CLOSED"].includes(status)) {
            where.status = status as TradeStatus;
        }
    }

    if (result) {
        if (result === "BREAK_EVEN") {
            where.result = { in: ["BREAK_EVEN", "BE_PLUS"] as TradeResult[] };
        } else if (["WIN", "LOSS", "BE_PLUS"].includes(result)) {
            where.result = result as TradeResult;
        }
    }

    if (source === "EA") {
        where.syncSource = { in: AUTOMATED_SYNC_SOURCES };
    } else if (source === "MANUAL") {
        andConditions.push({
            OR: [{ syncSource: "MANUAL" }, { syncSource: null }],
        });
    }

    if (comment) {
        where.notes = { contains: comment, mode: "insensitive" };
    }

    if (magicNumber && magicNumber.trim() !== "") {
        const parsedMagic = Number(magicNumber.trim());
        if (!Number.isNaN(parsedMagic)) {
            where.magicNumber = parsedMagic;
        }
    }

    if (strategy) {
        where.strategy = { equals: strategy, mode: "insensitive" };
    }

    if (session && session !== "ALL") {
        where.tradingSession = session;
    }

    if (tag && tag !== "ALL") {
        where.tags = { has: tag };
    }

    const dateFilter = buildDateRangeFilter(dateFrom, dateTo, resolvedTimezone);
    if (dateFilter) {
        if (status === "OPEN") {
            where.entryDate = dateFilter;
        } else if (status === "CLOSED") {
            where.exitDate = dateFilter;
        } else {
            andConditions.push({
                OR: [
                    { status: "CLOSED" as TradeStatus, exitDate: dateFilter },
                    { status: "OPEN" as TradeStatus, entryDate: dateFilter },
                ],
            });
        }
    }

    if (andConditions.length > 0) {
        where.AND = andConditions;
    }

    try {
        const entries = await prisma.journalEntry.findMany({
            where,
            orderBy: [{ exitDate: "desc" }, { entryDate: "desc" }],
            include: { account: { select: { name: true } } },
            take: 5000, // Reasonable limit for CSV export
        });

        // Format specifically for CSV
        const csvData = entries.map((entry) => {
            const isOpen = entry.status === "OPEN";
            return {
                id: entry.id,
                account: entry.account?.name || "Unknown",
                symbol: entry.symbol,
                type: entry.type,
                status: entry.status,
                result: entry.result || "",
                entryDate: entry.entryDate.toISOString(),
                exitDate: entry.exitDate ? entry.exitDate.toISOString() : "",
                entryPrice: entry.entryPrice,
                exitPrice: entry.exitPrice || "",
                stopLoss: entry.stopLoss || "",
                takeProfit: entry.takeProfit || "",
                lotSize: entry.lotSize,
                grossProfit: isOpen ? 0 : entry.pnl || 0,
                commission: entry.commission || 0,
                swap: entry.swap || 0,
                pnl: isOpen
                    ? 0
                    : (entry.pnl || 0) +
                    (entry.commission || 0) +
                    (entry.swap || 0),
                strategy: entry.strategy || "",
                tags: entry.tags.join("; "),
                mistakes: ((entry.mistakes as string[]) || []).join("; "),
            };
        });

        return { data: csvData };
    } catch (error) {
        return { error: "Failed to export data" };
    }
}

/**
 * Get all trades and specific statistics for a given day (for calendar modal)
 */
export async function getDayDetails(
    date: string,
    accountId?: string,
    timezone?: string
) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const normalizedAccountId =
        accountId && accountId !== "all" ? accountId : undefined;
    let resolvedTimezone = timezone;
    let validAccountId: string | undefined;

    if (normalizedAccountId) {
        const acc = await prisma.tradingAccount.findFirst({
            where: { id: normalizedAccountId, userId: user.id },
            select: { id: true, timezone: true },
        });
        if (acc) {
            validAccountId = acc.id;
            if (!resolvedTimezone) {
                resolvedTimezone = acc.timezone || undefined;
            }
        }
    }

    const dateFilter = buildDateRangeFilter(
        date,
        date,
        resolvedTimezone || "Etc/UTC"
    );

    const where: Prisma.JournalEntryWhereInput = {
        userId: user.id,
        status: "CLOSED",
        ...(dateFilter ? { exitDate: dateFilter } : {}),
        ...(validAccountId ? { accountId: validAccountId } : {}),
    };

    try {
        const trades = await prisma.journalEntry.findMany({
            where,
            orderBy: { exitDate: "desc" },
            select: {
                id: true,
                symbol: true,
                type: true,
                status: true,
                result: true,
                pnl: true,
                commission: true,
                swap: true,
                entryDate: true,
                exitDate: true,
                lotSize: true,
                syncSource: true,
                account: {
                    select: {
                        currency: true,
                        server: true,
                        accountType: true,
                    },
                },
            },
        });

        let buys = 0;
        let sells = 0;
        let totalLots = 0;
        let bestTrade = -Infinity;
        let worstTrade = Infinity;
        let totalHoldTimeMs = 0;
        let totalCommission = 0;
        let totalSwap = 0;
        let totalCommissions = 0;
        let grossProfit = 0;
        let grossLoss = 0;
        let winCount = 0;
        let lossCount = 0;
        let breakEvenCount = 0;

        const normalizeAmount = (
            amount: number,
            acct?: { currency?: string | null; server?: string | null } | null
        ) =>
            validAccountId
                ? amount
                : convertToUsdEquivalent(amount, acct?.currency, acct?.server);

        // Simulate intraday equity curve to compute Max Drawdown
        // Sort trades by exit time ascending (ASC) to reconstruct curve
        const sortedTradesAsc = [...trades].sort((a, b) => {
            if (!a.exitDate || !b.exitDate) return 0;
            return a.exitDate.getTime() - b.exitDate.getTime();
        });

        let peak = 0;
        let maxDrawdown = 0;
        let runningPnl = 0;

        const formattedTrades = trades.map((t) => {
            const rawNetPnl =
                (t.pnl || 0) + (t.commission || 0) + (t.swap || 0);
            const netPnl = Number(normalizeAmount(rawNetPnl, t.account).toFixed(2));
            const normComm = normalizeAmount(t.commission || 0, t.account);
            const normSwap = normalizeAmount(t.swap || 0, t.account);
            const normLots =
                validAccountId || (t.syncSource && t.syncSource !== "MANUAL")
                    ? t.lotSize || 0
                    : normalizeLotSize(t.lotSize || 0, {
                        currency: t.account?.currency,
                        server: t.account?.server,
                        accountType: t.account?.accountType,
                        symbol: t.symbol,
                    });

            if (t.type === "BUY") buys++;
            if (t.type === "SELL") sells++;
            totalLots += normLots;

            if (netPnl > bestTrade) bestTrade = netPnl;
            if (netPnl < worstTrade) worstTrade = netPnl;

            if (t.exitDate && t.entryDate) {
                totalHoldTimeMs += t.exitDate.getTime() - t.entryDate.getTime();
            }

            totalCommission += normComm;
            totalSwap += normSwap;
            totalCommissions += normComm + normSwap;

            if (netPnl > 0) {
                grossProfit += netPnl;
            } else if (netPnl < 0) {
                grossLoss += Math.abs(netPnl);
            }

            if (t.result === "WIN") {
                winCount++;
            } else if (t.result === "LOSS") {
                lossCount++;
            } else if (t.result === "BREAK_EVEN" || t.result === "BE_PLUS") {
                breakEvenCount++;
            } else if (netPnl > 0) {
                winCount++;
            } else if (netPnl < 0) {
                lossCount++;
            } else {
                breakEvenCount++;
            }

            return {
                ...t,
                commission: Number(normComm.toFixed(2)),
                swap: Number(normSwap.toFixed(2)),
                lotSize: Number(normLots.toFixed(2)),
                netPnl,
                entryDate: t.entryDate.toISOString(),
                exitDate: t.exitDate?.toISOString() || null,
            };
        });

        // Calculate max drawdown intraday
        sortedTradesAsc.forEach((t) => {
            const rawNetPnl =
                (t.pnl || 0) + (t.commission || 0) + (t.swap || 0);
            const netPnl = normalizeAmount(rawNetPnl, t.account);
            runningPnl += netPnl;
            if (runningPnl > peak) {
                peak = runningPnl;
            }
            const drawdown = peak - runningPnl;
            if (drawdown > maxDrawdown) {
                maxDrawdown = drawdown;
            }
        });

        const totalClosed = winCount + lossCount + breakEvenCount;

        return {
            trades: formattedTrades,
            stats: {
                buys,
                sells,
                totalTrades: trades.length,
                totalLots,
                bestTrade: bestTrade === -Infinity ? 0 : bestTrade,
                worstTrade: worstTrade === Infinity ? 0 : worstTrade,
                avgHoldTimeMinutes: trades.length
                    ? Math.round(totalHoldTimeMs / trades.length / 60000)
                    : 0,
                maxDrawdown,
                totalCommission,
                totalSwap,
                commissionsAndFees: totalCommissions,
                winrate:
                    totalClosed > 0
                        ? (winCount / totalClosed) * 100
                        : 0,
                profitFactor:
                    grossLoss > 0
                        ? grossProfit / grossLoss
                        : grossProfit > 0
                            ? 99
                            : 0,
                expectancy: trades.length
                    ? (grossProfit - grossLoss) / trades.length
                    : 0,
            },
        };
    } catch (error) {
        return { error: "Failed to load day details" };
    }
}

export async function getTradeMarketContext(symbol: string, entryDate: string) {
    const user = await getAuthUser();
    if (!user) return { success: false, events: [] };

    try {
        const parsedDate = new Date(entryDate);
        if (isNaN(parsedDate.getTime())) {
            return { success: false, events: [] };
        }
        const { getMatchingEconomicEventsForTrade } = await import(
            "@/lib/services/economic-calendar"
        );
        const events = await getMatchingEconomicEventsForTrade(
            symbol,
            parsedDate,
            4
        );
        return {
            success: true,
            events: events.map((e) => ({
                id: e.id,
                title: e.title,
                currency: e.currency,
                impact: e.impact,
                date: e.date.toISOString(),
                forecast: e.forecast || null,
                previous: e.previous || null,
                actual: e.actual || null,
            })),
        };
    } catch (error) {
        console.error("Failed to fetch market context for trade:", error);
        return { success: false, events: [] };
    }
}
