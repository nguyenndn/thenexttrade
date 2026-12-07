import { beforeEach, describe, expect, it, vi } from "vitest";

const findProduct = vi.hoisted(() => vi.fn());
const findAccount = vi.hoisted(() => vi.fn());

interface ProductLookup {
    where: {
        OR?: Array<{
            slug?: { in?: string[] };
            id?: string;
            name?: { contains?: string };
        }>;
    };
}

vi.mock("@/lib/prisma", () => ({
    prisma: {
        tradingAccount: { findUnique: findAccount },
        tradingAccountCapitalSnapshot: { findFirst: vi.fn(), create: vi.fn() },
        eAProduct: { findFirst: findProduct },
        eAProductAccess: {
            findMany: vi.fn(),
            findFirst: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
            create: vi.fn(),
        },
        eAProductUsageEvent: { findFirst: vi.fn(), create: vi.fn() },
    },
}));
vi.mock("@/lib/admin/ib/capital.server", () => ({
    captureCapitalSnapshot: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { captureCapitalSnapshot } from "@/lib/admin/ib/capital.server";
import { buildCandidateProductSlugs } from "./user-license-access.server";
import { recordEaProductTelemetry } from "./telemetry.server";

const product = {
    id: "764eef7e-4400-4411-801d-98a3d1127421",
    slug: "gsn-snr-system",
    name: "SNR System",
};

describe("SNR telemetry with the production product slug", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        findAccount.mockResolvedValue({
            broker: "StarTrader",
            server: "STARTRADERFinancial-Demo",
            accountType: "DEMO",
            status: "CONNECTED",
        });
        // Match the actual lookup against a product whose ID is a UUID,
        // rather than a legacy ID equal to its canonical slug.
        findProduct.mockImplementation(async (query: ProductLookup) => {
            const matches = (query.where.OR || []).some((condition) =>
                condition.slug?.in?.includes(product.slug) ||
                condition.id === product.id ||
                (condition.name?.contains && product.name.toLowerCase().includes(
                    condition.name.contains.toLowerCase()
                ))
            );
            return matches ? product : null;
        });
        // No account grant exists for this account; telemetry must still
        // record usage, without creating or reactivating a license grant.
        vi.mocked(prisma.eAProductAccess.findMany).mockResolvedValue([]);
        vi.mocked(prisma.eAProductAccess.findFirst).mockResolvedValue(null);
        vi.mocked(prisma.eAProductUsageEvent.findFirst).mockResolvedValue(null);
        vi.mocked(prisma.tradingAccountCapitalSnapshot.findFirst).mockResolvedValue(null);
    });

    it.each(["snr-system", "gsn-snr-system", " GSN-SNR-SYSTEM "])(
        "resolves both SNR slugs from %s", (slug) => {
            expect(buildCandidateProductSlugs(slug)).toEqual([
                "snr-system", "gsn-snr-system",
            ]);
        }
    );

    it.each(["HEARTBEAT", "SYNC"] as const)(
        "records %s for account 1610076507 under the SNR UUID", async (eventType) => {
            await recordEaProductTelemetry({
                userId: "test-user",
                tradingAccountId: "test-account",
                accountNumber: "1610076507",
                eventType,
                productSlug: "gsn-snr-system",
                eaName: "GoldScalperNinja_SNR",
                eaVersion: "1.0.0",
                balance: 128900.41,
                accountType: "DEMO",
            });

            expect(prisma.eAProductUsageEvent.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    productId: product.id,
                    tradingAccountId: "test-account",
                    eventType,
                    metadata: expect.objectContaining({
                        accountNumber: "1610076507",
                        productSlug: "gsn-snr-system",
                    }),
                }),
            });
            expect(prisma.eAProductAccess.create).not.toHaveBeenCalled();
            expect(prisma.eAProductAccess.update).not.toHaveBeenCalled();
        }
    );

    it("skips captureCapitalSnapshot and nulls balance/equity/currency metadata when skipCapitalSnapshot is true", async () => {
        findAccount.mockResolvedValue({
            broker: "Exness",
            server: "Exness-MT5Real14",
            accountType: "REAL",
            status: "CONNECTED",
        });

        await recordEaProductTelemetry({
            userId: "test-user",
            tradingAccountId: "test-live-account",
            accountNumber: "1059283",
            eventType: "HEARTBEAT",
            productSlug: "snr-system",
            eaName: "SNR System",
            eaVersion: "1.2.0",
            balance: 50000,
            equity: 50500,
            currency: "USD",
            accountType: "REAL",
            syncSource: "EA_LICENSE_VERIFY_KEYLESS",
            skipCapitalSnapshot: true,
        });

        expect(captureCapitalSnapshot).not.toHaveBeenCalled();
        expect(prisma.eAProductUsageEvent.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                productId: product.id,
                tradingAccountId: "test-live-account",
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
                metadata: expect.objectContaining({
                    accountNumber: "1059283",
                    balance: null,
                    equity: null,
                    currency: null,
                }),
            }),
        });
    });

    it("handles tradingAccountId: null by skipping account lookup/capital snapshot/account-scope grant and deduplicating by accountNumber", async () => {
        const before = Date.now();
        await recordEaProductTelemetry({
            userId: "test-user",
            tradingAccountId: null,
            accountNumber: "77889900",
            eventType: "HEARTBEAT",
            productSlug: "snr-system",
            eaName: "SNR System",
            eaVersion: "1.0.1",
            broker: "Exness",
            server: "Exness-MT5Real8",
            accountType: "REAL",
            syncSource: "EA_LICENSE_VERIFY_KEYLESS",
            skipCapitalSnapshot: true,
        });

        expect(findAccount).not.toHaveBeenCalled();
        expect(captureCapitalSnapshot).not.toHaveBeenCalled();
        expect(prisma.eAProductAccess.findFirst).not.toHaveBeenCalled();
        expect(prisma.eAProductAccess.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    scopeKey: `test-user:${product.id}:USER`,
                    userId: "test-user",
                    productId: product.id,
                    status: "GRANTED",
                }),
            })
        );

        const dedupCall = vi.mocked(prisma.eAProductUsageEvent.findFirst).mock.calls[0][0] as {
            where: {
                tradingAccountId: string | null;
                occurredAt: { gte: Date };
                metadata?: { path: string[]; equals: string };
            };
        };
        expect(dedupCall.where.tradingAccountId).toBeNull();
        expect(dedupCall.where.metadata).toEqual({
            path: ["accountNumber"],
            equals: "77889900",
        });

        // Verify 12-minute dedup threshold (~720,000 ms) rather than 15 minutes
        const diffMs = before - dedupCall.where.occurredAt.gte.getTime();
        expect(diffMs).toBeGreaterThanOrEqual(11 * 60 * 1000);
        expect(diffMs).toBeLessThanOrEqual(13 * 60 * 1000);

        expect(prisma.eAProductUsageEvent.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                tradingAccountId: null,
                productId: product.id,
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
            }),
        });
    });

    it("skips captureCapitalSnapshot on HEARTBEAT when a recent snapshot exists within 60 minutes", async () => {
        findAccount.mockResolvedValue({
            broker: "Exness",
            server: "Exness-MT5Real14",
            accountType: "REAL",
            status: "CONNECTED",
        });
        vi.mocked(prisma.tradingAccountCapitalSnapshot.findFirst).mockResolvedValue({
            id: "snap-recent-1",
        } as never);

        const before = Date.now();
        await recordEaProductTelemetry({
            userId: "test-user",
            tradingAccountId: "test-live-account",
            accountNumber: "1059283",
            eventType: "HEARTBEAT",
            productSlug: "snr-system",
            eaName: "SNR System",
            eaVersion: "1.2.0",
            balance: 50000,
            equity: 50500,
            currency: "USD",
            accountType: "REAL",
        });

        expect(prisma.tradingAccountCapitalSnapshot.findFirst).toHaveBeenCalledTimes(1);
        const dedupQuery = vi.mocked(
            prisma.tradingAccountCapitalSnapshot.findFirst
        ).mock.calls[0][0] as {
            where: {
                tradingAccountId: string;
                capturedAt: { gte: Date };
            };
        };
        expect(dedupQuery.where.tradingAccountId).toBe("test-live-account");
        const diffMs = before - dedupQuery.where.capturedAt.gte.getTime();
        expect(diffMs).toBeGreaterThanOrEqual(59 * 60 * 1000);
        expect(diffMs).toBeLessThanOrEqual(61 * 60 * 1000);
        expect(captureCapitalSnapshot).not.toHaveBeenCalled();
    });

    it("writes captureCapitalSnapshot on HEARTBEAT when no snapshot exists within 60 minutes", async () => {
        findAccount.mockResolvedValue({
            broker: "Exness",
            server: "Exness-MT5Real14",
            accountType: "REAL",
            status: "CONNECTED",
        });
        vi.mocked(prisma.tradingAccountCapitalSnapshot.findFirst).mockResolvedValue(null);

        await recordEaProductTelemetry({
            userId: "test-user",
            tradingAccountId: "test-live-account",
            accountNumber: "1059283",
            eventType: "HEARTBEAT",
            productSlug: "snr-system",
            eaName: "SNR System",
            eaVersion: "1.2.0",
            balance: 50000,
            equity: 50500,
            currency: "USD",
            accountType: "REAL",
        });

        expect(prisma.tradingAccountCapitalSnapshot.findFirst).toHaveBeenCalledTimes(1);
        expect(captureCapitalSnapshot).toHaveBeenCalledWith({
            tradingAccountId: "test-live-account",
            balance: 50000,
            equity: 50500,
            currency: "USD",
            source: "EA_HEARTBEAT",
        });
    });
});
