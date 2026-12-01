import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    BROKER_ADJUSTMENT_ACTION_CODES,
    EMPTY_BROKER_ADJUSTMENTS_SUMMARY,
    extractBrokerAdjustmentsFromDeals,
    formatAdjustmentTypeLabel,
    getAccountAdjustmentsSummary,
    syncAccountAdjustments,
} from "./broker-adjustments";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        accountAdjustment: {
            findMany: vi.fn(),
            createMany: vi.fn(),
            updateMany: vi.fn(),
            groupBy: vi.fn(),
        },
    },
}));

describe("broker-adjustments", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("formats known and fallback adjustment type labels cleanly", () => {
        expect(formatAdjustmentTypeLabel("SO_COMPENSATION")).toBe("SO Compensation");
        expect(formatAdjustmentTypeLabel("DIVIDEND")).toBe("Dividend");
        expect(formatAdjustmentTypeLabel("TAX")).toBe("Dividend Tax");
        expect(formatAdjustmentTypeLabel("CORRECTION")).toBe("Balance Correction");
        expect(formatAdjustmentTypeLabel("CUSTOM_FEE_ITEM")).toBe("Custom Fee Item");
    });

    it("extracts only non-trade broker adjustments and excludes BUY/SELL/BALANCE/CREDIT/CANCELED", () => {
        const rawDeals: Array<Record<string, unknown>> = [
            { ticket: 1, action: 0, type: "BUY", profit: 100, commission: -2, swap: 0, time: 1700000000 },
            { ticket: 2, action: 1, type: "SELL", profit: -50, commission: -2, swap: -1, time: 1700000100 },
            { ticket: 3, action: 2, type: "BALANCE", profit: 25000, commission: 0, swap: 0, time: 1700000200 },
            { ticket: 4, action: 3, type: "CREDIT", profit: 500, commission: 0, swap: 0, time: 1700000300 },
            { ticket: 5, action: 13, type: "BUY_CANCELED", profit: 10, commission: 0, swap: 0, time: 1700000400 },
            { ticket: 1403059698, action: 15, type: "DIVIDEND", profit: 0.02, commission: 0, swap: 0, comment: "DV USTEC", time: 1780964167 },
            { ticket: 1403059700, action: 15, type: "DIVIDEND", profit: 0.02, commission: 0, swap: 0, comment: "DV USTEC", time: 1780964167 },
            { ticket: 1403059699, action: 17, type: "TAX", profit: -0.01, commission: 0, swap: 0, comment: "Dividend tax", time: 1780964167 },
            { ticket: 1403059701, action: 17, type: "TAX", profit: -0.01, commission: 0, swap: 0, comment: "Dividend tax", time: 1780964167 },
            { ticket: 1559984142, action: 19, type: "SO_COMPENSATION", profit: 103.07, commission: 0, swap: 0, comment: "negative balance compensation", time: 1789584433 },
        ];

        const extracted = extractBrokerAdjustmentsFromDeals(rawDeals);
        expect(extracted).toHaveLength(5);
        expect(extracted.every((a) => BROKER_ADJUSTMENT_ACTION_CODES.has(a.actionCode))).toBe(true);

        const total = Number(extracted.reduce((s, a) => s + a.amount, 0).toFixed(2));
        expect(total).toBe(103.09);
    });

    it("returns empty summary defensively when prisma.accountAdjustment delegate is unavailable", async () => {
        const saved = (prisma as unknown as { accountAdjustment?: unknown }).accountAdjustment;
        delete (prisma as unknown as { accountAdjustment?: unknown }).accountAdjustment;

        const summary = await getAccountAdjustmentsSummary({
            userId: "u1",
            accountId: "acc-1",
        });
        expect(summary).toEqual(EMPTY_BROKER_ADJUSTMENTS_SUMMARY);

        (prisma as unknown as { accountAdjustment?: unknown }).accountAdjustment = saved;
    });

    it("summarizes single-account breakdown sorted by absolute amount descending", async () => {
        (prisma.accountAdjustment.groupBy as ReturnType<typeof vi.fn>).mockResolvedValue([
            { accountId: "acc-1", type: "TAX", _sum: { amount: -0.02 }, _count: 2 },
            { accountId: "acc-1", type: "SO_COMPENSATION", _sum: { amount: 103.07 }, _count: 1 },
            { accountId: "acc-1", type: "DIVIDEND", _sum: { amount: 0.04 }, _count: 2 },
        ]);

        const summary = await getAccountAdjustmentsSummary({
            userId: "u1",
            accountId: "acc-1",
        });

        expect(summary.total).toBe(103.09);
        expect(summary.count).toBe(5);
        expect(summary.breakdown.map((b) => b.type)).toEqual([
            "SO_COMPENSATION",
            "DIVIDEND",
            "TAX",
        ]);
        expect(summary.breakdown[0]).toEqual({
            type: "SO_COMPENSATION",
            label: "SO Compensation",
            amount: 103.07,
            count: 1,
        });
    });

    it("normalizes cent accounts to USD equivalent when aggregating all accounts", async () => {
        (prisma.accountAdjustment.groupBy as ReturnType<typeof vi.fn>).mockResolvedValue([
            { accountId: "acc-usd", type: "CORRECTION", _sum: { amount: 25 }, _count: 1 },
            { accountId: "acc-usc", type: "CORRECTION", _sum: { amount: 500 }, _count: 1 },
        ]);

        const summary = await getAccountAdjustmentsSummary({
            userId: "u1",
            accountId: "all",
            userAccounts: [
                { id: "acc-usd", currency: "USD", server: "ICMarketsSC-Demo" },
                { id: "acc-usc", currency: "USC", server: "Exness-Real2" },
            ],
        });

        expect(summary.total).toBe(30);
        expect(summary.breakdown[0]?.amount).toBe(30);
        expect(summary.breakdown[0]?.count).toBe(2);
    });

    it("idempotently inserts new adjustments and updates changed amounts", async () => {
        (prisma.accountAdjustment.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
            { externalTicket: "1559984142", amount: 50 },
        ]);
        (prisma.accountAdjustment.createMany as ReturnType<typeof vi.fn>).mockResolvedValue({
            count: 1,
        });
        (prisma.accountAdjustment.updateMany as ReturnType<typeof vi.fn>).mockResolvedValue({
            count: 1,
        });

        const synced = await syncAccountAdjustments({
            userId: "u1",
            accountId: "acc-1",
            adjustments: [
                {
                    ticket: "1559984142",
                    actionCode: 19,
                    type: "SO_COMPENSATION",
                    amount: 103.07,
                    time: 1789584433,
                },
                {
                    ticket: "1403059698",
                    actionCode: 15,
                    type: "DIVIDEND",
                    amount: 0.02,
                    time: 1780964167,
                },
            ],
        });

        expect(synced).toBe(2);
        expect(prisma.accountAdjustment.createMany).toHaveBeenCalledTimes(1);
        expect(prisma.accountAdjustment.updateMany).toHaveBeenCalledTimes(1);
    });
});
