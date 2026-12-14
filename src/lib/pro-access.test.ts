import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    isVipEligibleBroker,
    normalizeBrokerKey,
    getTrialDaysRemaining,
    isTrialActive,
    TRIAL_DURATION_DAYS,
    MIN_30D_LOTS,
    INACTIVITY_WARNING_DAYS,
    INACTIVITY_PAUSE_DAYS,
    FUNDING_MIN_BALANCE,
    FUNDING_GRACE_DAYS,
    FUNDING_RECHECK_DAYS,
    VALID_SYNC_SOURCES,
    VIP_ELIGIBLE_BROKERS,
    getAccountProAccess,
    getUserProAccess,
    hasVerifiedPartnerPro,
    isCentAccount,
    isCentSymbol,
    normalizeLotSize,
    normalizeUsdBalance,
    CENT_LOT_DIVISOR,
    countTradingDaysBetween,
    subtractTradingDays,
} from "@/lib/pro-access";
import { prisma } from "@/lib/prisma";

// Mock Prisma client for integration test cases
vi.mock("@/lib/prisma", () => ({
    prisma: {
        tradingAccount: {
            findFirst: vi.fn(),
            findMany: vi.fn(),
            update: vi.fn(),
        },
        proEntitlement: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            findMany: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
            upsert: vi.fn(),
        },
        journalEntry: {
            aggregate: vi.fn(),
            findFirst: vi.fn(),
        },
        user: {
            findUnique: vi.fn(),
        },
        eABroker: {
            findMany: vi.fn(),
        },
    },
}));

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.proEntitlement.update).mockResolvedValue({} as never);
    vi.mocked(prisma.eABroker.findMany).mockResolvedValue([
        { name: "Vantage", slug: "vantage" },
        { name: "Exness", slug: "exness" },
        { name: "VT Markets", slug: "vtmarkets" },
        { name: "Ultima Markets", slug: "ultima-markets" },
    ] as any);
});

describe("TC-00: VIP & Trial Constants & Whitelists", () => {
    it("has exact parameters according to v1.4.0 specification", () => {
        expect(TRIAL_DURATION_DAYS).toBe(7);
        expect(MIN_30D_LOTS).toBe(2.0);
        expect(INACTIVITY_WARNING_DAYS).toBe(7);
        expect(INACTIVITY_PAUSE_DAYS).toBe(14);
        expect(FUNDING_MIN_BALANCE).toBe(200);
        expect(FUNDING_GRACE_DAYS).toBe(7);
        expect(FUNDING_RECHECK_DAYS).toBe(30);
        expect(VALID_SYNC_SOURCES).toEqual([
            "EA_SYNC",
            "EA_HISTORY",
            "CLOUD_WORKER",
            "CLOUD_SYNC",
            "METATRADER",
            "APP",
        ]);
        expect(VIP_ELIGIBLE_BROKERS).toEqual(["VANTAGE", "EXNESS", "VTMARKETS", "ULTIMAMARKETS"]);
    });
});

describe("TC-01 & TC-02: 7-Day Free Trial Calculations", () => {
    const NOW = new Date("2026-09-02T12:00:00Z");

    it("TC-01.1: Day 0 of signup -> isTrialActive = true, 7 days remaining", () => {
        const createdAt = new Date(NOW.getTime() - 1000 * 60 * 60 * 2); // 2 hours ago
        expect(isTrialActive(createdAt, NOW)).toBe(true);
        expect(getTrialDaysRemaining(createdAt, NOW)).toBe(7);
    });

    it("TC-01.2: Day 3 of signup -> isTrialActive = true, 4 days remaining", () => {
        const createdAt = new Date(NOW.getTime() - 1000 * 60 * 60 * 24 * 3); // 3 days ago
        expect(isTrialActive(createdAt, NOW)).toBe(true);
        expect(getTrialDaysRemaining(createdAt, NOW)).toBe(4);
    });

    it("TC-01.3: Day 6 of signup -> isTrialActive = true, 1 day remaining", () => {
        const createdAt = new Date(NOW.getTime() - 1000 * 60 * 60 * 24 * 6); // 6 days ago
        expect(isTrialActive(createdAt, NOW)).toBe(true);
        expect(getTrialDaysRemaining(createdAt, NOW)).toBe(1);
    });

    it("TC-02.1: Day 7.1 (past 7 days) -> isTrialActive = false, 0 days remaining", () => {
        const createdAt = new Date(NOW.getTime() - 1000 * 60 * 60 * 24 * 7.1);
        expect(isTrialActive(createdAt, NOW)).toBe(false);
        expect(getTrialDaysRemaining(createdAt, NOW)).toBe(0);
    });

    it("TC-02.2: Day 30 -> isTrialActive = false, 0 days remaining", () => {
        const createdAt = new Date(NOW.getTime() - 1000 * 60 * 60 * 24 * 30);
        expect(isTrialActive(createdAt, NOW)).toBe(false);
        expect(getTrialDaysRemaining(createdAt, NOW)).toBe(0);
    });
});

describe("TC-03 & TC-04: Partner Broker Identification & Normalization", () => {
    it("TC-03: recognizes supported partner brokers regardless of case or suffix", () => {
        expect(isVipEligibleBroker("Vantage")).toBe(true);
        expect(isVipEligibleBroker("Vantage FX")).toBe(true);
        expect(isVipEligibleBroker("vantage-markets")).toBe(true);
        expect(isVipEligibleBroker("VANTAGE INTERNATIONAL")).toBe(true);
        expect(isVipEligibleBroker("Exness")).toBe(true);
        expect(isVipEligibleBroker("exness-real")).toBe(true);
        expect(isVipEligibleBroker("VTMarkets")).toBe(true);
        expect(isVipEligibleBroker("VT Markets Live")).toBe(true);
        expect(isVipEligibleBroker("Ultima Markets")).toBe(true);
        expect(isVipEligibleBroker("ULTIMA MARKETS PTY")).toBe(true);
    });

    it("TC-04: rejects unsupported brokers or invalid inputs", () => {
        expect(isVipEligibleBroker("IC Markets")).toBe(false);
        expect(isVipEligibleBroker("XM")).toBe(false);
        expect(isVipEligibleBroker("FTMO")).toBe(false);
        expect(isVipEligibleBroker("Forex.com")).toBe(false);
        expect(isVipEligibleBroker(null)).toBe(false);
        expect(isVipEligibleBroker(undefined)).toBe(false);
        expect(isVipEligibleBroker("")).toBe(false);
    });
});

describe("TC-05 to TC-14: Account Pro Access & Activity Policy Engine", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("TC-05: ACTIVE VIP trader with 2.5 lots and trade 2 days ago -> policyState = ACTIVE", async () => {
        const now = new Date("2026-09-02T12:00:00Z"); // Wednesday (trading day)
        const twoDaysAgo = subtractTradingDays(now, 2);

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "Vantage",
            balance: 500,
            fundingVerifiedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
            fundingAmount: 500,
            fundingLastVerifiedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 2.5 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: twoDaysAgo,
            entryDate: twoDaysAgo,
        });

        const result = await getAccountProAccess("user-1", "acc-1", now);

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("ACTIVE");
        expect(result.policyState).toBe("ACTIVE");
        expect(result.activityInfo?.rolling30dLots).toBe(2.5);
        expect(result.activityInfo?.daysSinceLastTrade).toBe(2);
        expect(result.fundingInfo?.verified).toBe(true);
    });

    it("TC-06: Inactivity Warning when no trades for 8 trading days (7-14 trading days) -> policyState = WARNED", async () => {
        const now = new Date("2026-09-02T12:00:00Z"); // Wednesday (trading day)
        const eightDaysAgo = subtractTradingDays(now, 8);

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "Exness",
            balance: 400,
            fundingVerifiedAt: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
            fundingAmount: 400,
            fundingLastVerifiedAt: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 3.0 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: eightDaysAgo,
            entryDate: eightDaysAgo,
        });

        const result = await getAccountProAccess("user-1", "acc-1", now);

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("ACTIVE");
        expect(result.policyState).toBe("WARNED");
        expect(result.activityInfo?.daysSinceLastTrade).toBe(8);
    });

    it("TC-07: Account is PAUSED after 15 trading days without trades", async () => {
        const now = new Date("2026-09-02T12:00:00Z"); // Wednesday (trading day)
        const fifteenDaysAgo = subtractTradingDays(now, 15);

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "VTMarkets",
            balance: 600,
            fundingVerifiedAt: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000),
            fundingAmount: 600,
            fundingLastVerifiedAt: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000),
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 3.0 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: fifteenDaysAgo,
            entryDate: fifteenDaysAgo,
        });

        const result = await getAccountProAccess("user-1", "acc-1", now);

        expect(result.isPro).toBe(false);
        expect(result.policyState).toBe("PAUSED");
        expect(result.activityInfo?.daysSinceLastTrade).toBe(15);
    });

    it("TC-08: Account is PAUSED when rolling 30-day volume is below 2.0 lots", async () => {
        const now = new Date();
        const oneDayAgo = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "Ultima Markets",
            balance: 350,
            fundingVerifiedAt: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000),
            fundingAmount: 350,
            fundingLastVerifiedAt: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000),
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 1.2 }, // Only 1.2 lots
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: oneDayAgo,
            entryDate: oneDayAgo,
        });

        const result = await getAccountProAccess("user-1", "acc-1");

        expect(result.isPro).toBe(false);
        expect(result.policyState).toBe("PAUSED");
        expect(result.activityInfo?.rolling30dLots).toBe(1.2);
    });

    it("TC-09: Unsupported Non-Partner Broker -> policyState = PAUSED", async () => {
        const now = new Date();

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "RandomBroker",
            balance: 1000,
            fundingVerifiedAt: null,
            fundingAmount: null,
            fundingLastVerifiedAt: null,
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "MANUAL",
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 5.0 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: now,
            entryDate: now,
        });

        const result = await getAccountProAccess("user-1", "acc-1");

        expect(result.isPro).toBe(false);
        expect(result.policyState).toBe("PAUSED");
        expect(result.activityInfo?.rolling30dLots).toBe(0); // non-partner lots ignored
    });

    it("TC-10: 30-day Periodic Funding Check in Grace (balance < $200) -> policyState = WARNED", async () => {
        const now = new Date();
        const futureGrace = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000); // 4 days remaining

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "Vantage",
            balance: 150,
            fundingVerifiedAt: new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000),
            fundingAmount: 200,
            fundingLastVerifiedAt: new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000),
            fundingGraceUntil: futureGrace,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 3.5 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
            entryDate: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
        });

        const result = await getAccountProAccess("user-1", "acc-1");

        expect(result.isPro).toBe(true);
        expect(result.policyState).toBe("WARNED");
        expect(result.fundingInfo?.inGrace).toBe(true);
        expect(result.fundingInfo?.expired).toBe(false);
    });

    it("TC-11: Funding Grace Expired -> policyState = PAUSED, isPro = false", async () => {
        const now = new Date();
        const pastGrace = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000); // Expired yesterday

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "Vantage",
            balance: 200,
            fundingVerifiedAt: new Date(now.getTime() - 40 * 24 * 60 * 60 * 1000),
            fundingAmount: 300,
            fundingLastVerifiedAt: new Date(now.getTime() - 40 * 24 * 60 * 60 * 1000),
            fundingGraceUntil: pastGrace,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 3.5 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
            entryDate: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
        });

        const result = await getAccountProAccess("user-1", "acc-1");

        expect(result.isPro).toBe(false);
        expect(result.policyState).toBe("PAUSED");
        expect(result.fundingInfo?.expired).toBe(true);
    });

    it("TC-11b: recognizes global user-level ProEntitlement when account has no specific entitlement", async () => {
        const now = new Date("2026-09-02T12:00:00Z");
        const twoDaysAgo = subtractTradingDays(now, 2);

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-global",
            broker: "Vantage",
            balance: 500,
            fundingVerifiedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
            fundingAmount: 500,
            fundingLastVerifiedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
            fundingGraceUntil: null,
        });

        // No account-specific entitlement
        (prisma.proEntitlement.findUnique as any).mockResolvedValue(null);

        // Active user-level global entitlement
        (prisma.proEntitlement.findFirst as any).mockResolvedValue({
            id: "ent-global",
            status: "ACTIVE",
            source: "MANUAL_ADMIN",
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 3.0 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: twoDaysAgo,
            entryDate: twoDaysAgo,
        });

        const result = await getAccountProAccess("user-1", "acc-global", now);

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("ACTIVE");
        expect(result.source).toBe("MANUAL_ADMIN");
        expect(result.policyState).toBe("ACTIVE");
    });

    it("TC-11c: account-level MANUAL_ADMIN bypasses business policy with zero activity", async () => {
        const now = new Date("2026-09-02T12:00:00Z");

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-manual",
            broker: "RandomBroker",
            accountNumber: "9001",
            balance: 0,
            currency: "USD",
            server: "Random-Live",
            accountType: "REAL",
            status: "CONNECTED",
            fundingVerifiedAt: null,
            fundingAmount: null,
            fundingLastVerifiedAt: null,
            fundingGraceUntil: null,
        });
        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-manual",
            status: "ACTIVE",
            source: "MANUAL_ADMIN",
            expiresAt: null,
        });
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 0 },
        });
        (prisma.journalEntry.findFirst as any).mockResolvedValue(null);

        const result = await getAccountProAccess(
            "user-manual",
            "acc-manual",
            now
        );

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("ACTIVE");
        expect(result.source).toBe("MANUAL_ADMIN");
        expect(result.policyState).toBe("ACTIVE");
        expect(result.activityInfo?.rolling30dLots).toBe(0);
        expect(result.fundingInfo?.verified).toBe(false);
    });

    it("TC-11d: links an unlinked entitlement when broker names normalize equally", async () => {
        const now = new Date("2026-09-02T12:00:00Z");
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue({
            id: "acc-unlinked",
            broker: "Vantage Markets",
            accountNumber: "1001",
            balance: 500,
            currency: "USD",
            server: "Vantage-Live",
            accountType: "REAL",
            status: "CONNECTED",
            fundingVerifiedAt: now,
            fundingAmount: 500,
            fundingLastVerifiedAt: now,
            fundingGraceUntil: null,
        } as never);
        vi.mocked(prisma.proEntitlement.findUnique).mockResolvedValue(null);
        vi.mocked(prisma.proEntitlement.findMany).mockResolvedValue([
            {
                id: "ent-unlinked",
                broker: "Vantage",
                status: "ACTIVE",
                source: "IB_VERIFIED",
                expiresAt: null,
            },
        ] as never);
        vi.mocked(prisma.journalEntry.aggregate).mockResolvedValue({
            _sum: { lotSize: 2.5 },
        } as never);
        vi.mocked(prisma.journalEntry.findFirst).mockResolvedValue({
            exitDate: oneDayAgo,
            entryDate: oneDayAgo,
        } as never);

        const result = await getAccountProAccess(
            "user-unlinked",
            "acc-unlinked",
            now
        );

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("ACTIVE");
        expect(prisma.proEntitlement.update).toHaveBeenCalledWith({
            where: { id: "ent-unlinked" },
            data: { tradingAccountId: "acc-unlinked" },
        });
    });
});

describe("TC-12 to TC-15: Anti-Bypass & Security Safeguards", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("TC-12: Anti-Bypass: Cent account balance normalization converts USC to USD", () => {
        expect(isCentAccount("USC", "Exness-Real1")).toBe(true);
        expect(isCentAccount("EU_CENT", "VTMarkets-Cent")).toBe(true);
        expect(isCentAccount("USD", "Vantage-Live")).toBe(false);

        // 200 USC ($2 USD) -> normalized to $2 (fails $200 threshold)
        expect(normalizeUsdBalance(200, "USC", "Exness-Cent")).toBe(2);

        // 20,000 USC ($200 USD) -> normalized to $200 (passes $200 threshold)
        expect(normalizeUsdBalance(20000, "USC", "Exness-Cent")).toBe(200);

        // Standard USD account -> unchanged
        expect(normalizeUsdBalance(500, "USD", "Vantage-Live")).toBe(500);
    });

    it("TC-13: Anti-Bypass: Historical trade dump (>30 days old) excluded by aggregate query filter", async () => {
        const now = new Date();

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "Exness",
            balance: 1000,
            fundingVerifiedAt: new Date(),
            fundingAmount: 1000,
            fundingLastVerifiedAt: new Date(),
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        });

        // 500 lots from last year filtered out by 30d window -> aggregate returns 0 lots
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 0 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue(null);

        const result = await getAccountProAccess("user-1", "acc-1");

        expect(result.activityInfo?.rolling30dLots).toBe(0);
        expect(result.isPro).toBe(false);
        expect(result.policyState).toBe("PAUSED");
    });

    it("TC-14: Anti-Bypass: Manual web entries (syncSource: MANUAL) excluded from volume", async () => {
        const now = new Date();

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-1",
            broker: "VTMarkets",
            balance: 500,
            fundingVerifiedAt: new Date(),
            fundingAmount: 500,
            fundingLastVerifiedAt: new Date(),
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        });

        // Manual trades excluded by syncSource query filter -> returns 0 lots
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 0 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue(null);

        const result = await getAccountProAccess("user-1", "acc-1");

        expect(result.activityInfo?.rolling30dLots).toBe(0);
        expect(result.isPro).toBe(false);
        expect(result.policyState).toBe("PAUSED");
    });

    it("counts CLOUD_WORKER trades as verified cloud-sync volume", async () => {
        const now = new Date();

        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue({
            id: "acc-cloud",
            broker: "Vantage",
            balance: 500,
            currency: "USD",
            server: "Vantage-Live",
            accountType: "REAL",
            status: "CONNECTED",
            fundingVerifiedAt: now,
            fundingAmount: 500,
            fundingLastVerifiedAt: now,
            fundingGraceUntil: null,
        } as never);
        vi.mocked(prisma.proEntitlement.findUnique).mockResolvedValue({
            id: "ent-cloud",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
        } as never);
        vi.mocked(prisma.journalEntry.aggregate).mockResolvedValue({
            _sum: { lotSize: 2.5 },
        } as never);
        vi.mocked(prisma.journalEntry.findFirst).mockResolvedValue({
            exitDate: new Date(now.getTime() - 24 * 60 * 60 * 1000),
            entryDate: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        } as never);

        const result = await getAccountProAccess(
            "user-cloud",
            "acc-cloud",
            now
        );

        expect(prisma.journalEntry.aggregate).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    syncSource: {
                        in: expect.arrayContaining(["CLOUD_WORKER"]),
                    },
                }),
            })
        );
        expect(result.activityInfo?.rolling30dLots).toBe(2.5);
        expect(result.policyState).toBe("ACTIVE");
    });

    it.each([
        { label: "account type DEMO", accountType: "DEMO", server: "Vantage-Live" },
        { label: "contest server", accountType: "STANDARD", server: "Vantage-Contest" },
        { label: "evaluation account", accountType: "EVALUATION", server: "Vantage-Live" },
        { label: "trial account", accountType: "TRIAL", server: "Vantage-Live" },
    ])(
        "TC-15: $label is excluded from funding and VIP volume",
        async ({ accountType, server }) => {
            const now = new Date("2026-09-02T12:00:00Z");

            vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue({
                id: "acc-non-live",
                broker: "Vantage",
                balance: 5000,
                currency: "USD",
                server,
                accountType,
                status: "ACTIVE",
                fundingVerifiedAt: new Date(
                    now.getTime() - 10 * 24 * 60 * 60 * 1000
                ),
                fundingAmount: 5000,
                fundingLastVerifiedAt: new Date(
                    now.getTime() - 10 * 24 * 60 * 60 * 1000
                ),
                fundingGraceUntil: null,
            } as never);

            vi.mocked(prisma.proEntitlement.findUnique).mockResolvedValue({
                id: "ent-non-live",
                status: "ACTIVE",
                source: "IB_VERIFIED",
                expiresAt: null,
            } as never);

            vi.mocked(prisma.journalEntry.aggregate).mockResolvedValue({
                _sum: { lotSize: 10 },
            } as never);
            vi.mocked(prisma.journalEntry.findFirst).mockResolvedValue({
                exitDate: new Date(now.getTime() - 24 * 60 * 60 * 1000),
                entryDate: new Date(now.getTime() - 24 * 60 * 60 * 1000),
            } as never);

            const result = await getAccountProAccess(
                "user-non-live",
                "acc-non-live",
                now
            );

            expect(result.activityInfo?.rolling30dLots).toBe(0);
            expect(result.policyState).toBe("PAUSED");
            expect(result.fundingInfo?.verified).toBe(false);
            expect(result.isPro).toBe(false);
        }
    );
});

describe("Trading Days Calculation (skipping Saturday & Sunday)", () => {
    it("returns 0 when startDate >= endDate", () => {
        const now = new Date("2026-09-02T10:00:00Z");
        expect(countTradingDaysBetween(now, now)).toBe(0);
        expect(countTradingDaysBetween(new Date("2026-09-03T10:00:00Z"), now)).toBe(0);
    });

    it("skips Saturday and Sunday from Friday to Monday", () => {
        // Friday 2026-09-04 15:00 UTC
        const friday = new Date("2026-09-04T15:00:00Z");
        const saturday = new Date("2026-09-05T15:00:00Z");
        const sunday = new Date("2026-09-06T15:00:00Z");
        const monday = new Date("2026-09-07T15:00:00Z");

        expect(countTradingDaysBetween(friday, saturday)).toBe(0); // Sat skipped
        expect(countTradingDaysBetween(friday, sunday)).toBe(0);   // Sun skipped
        expect(countTradingDaysBetween(friday, monday)).toBe(1);   // Mon counted (+1)
    });

    it("counts exactly 5 trading days in a full calendar week", () => {
        // Monday 2026-09-07 10:00 UTC to next Monday 2026-09-14 10:00 UTC
        const startMonday = new Date("2026-09-07T10:00:00Z");
        const endMonday = new Date("2026-09-14T10:00:00Z");

        expect(countTradingDaysBetween(startMonday, endMonday)).toBe(5);
    });

    it("counts exactly 7 trading days across two weeks", () => {
        // Friday 2026-09-04 10:00 UTC
        const startFriday = new Date("2026-09-04T10:00:00Z");
        // Following Tuesday 2026-09-15 10:00 UTC (11 calendar days later)
        const tuesdayWeek2 = new Date("2026-09-15T10:00:00Z");

        expect(countTradingDaysBetween(startFriday, tuesdayWeek2)).toBe(7);
    });

    it("correctly roundtrips with subtractTradingDays", () => {
        const refDate = new Date("2026-09-02T12:00:00Z");
        for (const days of [1, 2, 5, 7, 8, 14, 15]) {
            const pastDate = subtractTradingDays(refDate, days);
            expect(countTradingDaysBetween(pastDate, refDate)).toBe(days);
        }
    });
});

describe("User-level Pro Access aggregation", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("grants Pro for a global MANUAL_ADMIN entitlement with no eligible linked account", async () => {
        (prisma.tradingAccount.findMany as any).mockResolvedValue([]);
        (prisma.user.findUnique as any).mockResolvedValue({
            createdAt: new Date("2026-08-01T00:00:00Z"),
        });
        (prisma.proEntitlement.findMany as any).mockResolvedValue([
            {
                id: "ent-global-manual",
                status: "ACTIVE",
                source: "MANUAL_ADMIN",
                tradingAccountId: null,
                accountNumber: null,
                broker: null,
                expiresAt: null,
                tradingAccount: null,
            },
        ]);

        const result = await getUserProAccess("user-global-manual");

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("ACTIVE");
        expect(result.source).toBe("MANUAL_ADMIN");
        expect(result.policyState).toBe("ACTIVE");
        expect(result.activityInfo?.rolling30dLots).toBe(0);
    });

    it("propagates global MANUAL_ADMIN entitlement to all trading accounts in getUserProAccess().accounts", async () => {
        (prisma.tradingAccount.findMany as any).mockResolvedValue([
            {
                id: "acc-live-1",
                name: "VANTAGE 1145",
                broker: "Vantage",
                accountNumber: "688801145",
                balance: 2492.53,
                currency: "USD",
                server: "VantageMarkets-Live",
                accountType: "REAL",
                status: "CONNECTED",
                fundingVerifiedAt: null,
                fundingAmount: null,
                fundingLastVerifiedAt: null,
                fundingGraceUntil: null,
            },
            {
                id: "acc-demo-1",
                name: "StartTrader",
                broker: "STARTRADER",
                accountNumber: "1610076587",
                balance: 30728.51,
                currency: "USD",
                server: "STARTRADERFinancial-Demo",
                accountType: "DEMO",
                status: "CONNECTED",
                fundingVerifiedAt: null,
                fundingAmount: null,
                fundingLastVerifiedAt: null,
                fundingGraceUntil: null,
            },
        ]);
        (prisma.user.findUnique as any).mockResolvedValue({
            createdAt: new Date("2026-04-08T00:00:00Z"),
        });
        (prisma.proEntitlement.findMany as any).mockResolvedValue([
            {
                id: "ent-global-manual",
                status: "ACTIVE",
                source: "MANUAL_ADMIN",
                tradingAccountId: null,
                accountNumber: null,
                broker: null,
                expiresAt: null,
                tradingAccount: null,
            },
        ]);
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 0 },
        });
        (prisma.journalEntry.findFirst as any).mockResolvedValue(null);

        const result = await getUserProAccess("user-global-with-accounts");

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("ACTIVE");
        const realAccounts = result.accounts.filter((a) => a.tradingAccountId !== "");
        expect(realAccounts).toHaveLength(2);
        expect(realAccounts[0].status).toBe("ACTIVE");
        expect(realAccounts[0].isPro).toBe(true);
        expect(realAccounts[1].status).toBe("ACTIVE");
        expect(realAccounts[1].isPro).toBe(true);
    });

    it("preserves aggregate GRACE status for an eligible entitlement", async () => {
        const now = new Date();
        const tradingAccount = {
            id: "acc-grace",
            name: "Vantage #1001",
            broker: "Vantage",
            accountNumber: "1001",
            balance: 500,
            currency: "USD",
            server: "Vantage-Live",
            accountType: "REAL",
            status: "CONNECTED",
            fundingVerifiedAt: now,
            fundingAmount: 500,
            fundingLastVerifiedAt: now,
            fundingGraceUntil: null,
        };

        (prisma.tradingAccount.findMany as any).mockResolvedValue([
            tradingAccount,
        ]);
        (prisma.user.findUnique as any).mockResolvedValue({
            createdAt: new Date("2026-08-01T00:00:00Z"),
        });
        (prisma.proEntitlement.findMany as any).mockResolvedValue([
            {
                id: "ent-grace",
                status: "GRACE",
                source: "IB_VERIFIED",
                tradingAccountId: "acc-grace",
                accountNumber: "1001",
                broker: "Vantage",
                expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
                tradingAccount,
            },
        ]);
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 3 },
        });
        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: new Date(now.getTime() - 24 * 60 * 60 * 1000),
            entryDate: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        });

        const result = await getUserProAccess("user-grace");

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("GRACE");
        expect(result.policyState).toBe("ACTIVE");
    });

    it("does not grant Pro for an orphaned entitlement on an ineligible broker", async () => {
        const tradingAccount = {
            id: "acc-ineligible",
            name: "Random #2002",
            broker: "RandomBroker",
            accountNumber: "2002",
            balance: 5000,
            currency: "USD",
            server: "Random-Live",
            accountType: "REAL",
            status: "CONNECTED",
            fundingVerifiedAt: new Date(),
            fundingAmount: 5000,
            fundingLastVerifiedAt: new Date(),
            fundingGraceUntil: null,
        };

        (prisma.tradingAccount.findMany as any).mockResolvedValue([
            tradingAccount,
        ]);
        (prisma.user.findUnique as any).mockResolvedValue({
            createdAt: new Date("2026-08-01T00:00:00Z"),
        });
        (prisma.proEntitlement.findMany as any).mockResolvedValue([
            {
                id: "ent-ineligible",
                status: "ACTIVE",
                source: "IB_VERIFIED",
                tradingAccountId: null,
                accountNumber: "2002",
                broker: "RandomBroker",
                expiresAt: null,
                tradingAccount: null,
            },
        ]);

        const result = await getUserProAccess("user-ineligible");

        expect(result.isPro).toBe(false);
        expect(result.status).toBe("NONE");
        expect(result.accounts[0].status).toBe("NONE");
        expect(result.accounts[0].isPro).toBe(false);
    });

    it("enforces Free Plan (isPro = false) when Admin sets status to REVOKED even during 7-day trial window", async () => {
        const now = new Date();
        const createdOneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const tradingAccount = {
            id: "acc-single",
            name: "Main MT5",
            broker: "Exness",
            accountNumber: "8888",
            balance: 1000,
            currency: "USD",
            server: "Exness-Real",
            accountType: "REAL",
            status: "CONNECTED",
            fundingVerifiedAt: null,
            fundingAmount: null,
            fundingLastVerifiedAt: null,
            fundingGraceUntil: null,
        };

        (prisma.tradingAccount.findMany as any).mockResolvedValue([tradingAccount]);
        (prisma.user.findUnique as any).mockResolvedValue({
            createdAt: createdOneDayAgo,
        });
        (prisma.proEntitlement.findMany as any).mockResolvedValue([
            {
                id: "ent-revoked",
                status: "REVOKED",
                source: "MANUAL_ADMIN",
                tradingAccountId: "acc-single",
                accountNumber: "8888",
                broker: "Exness",
                expiresAt: now,
                tradingAccount,
            },
        ]);
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 0 },
        });
        (prisma.journalEntry.findFirst as any).mockResolvedValue(null);

        const userResult = await getUserProAccess("user-revoked-trial");
        expect(userResult.isPro).toBe(false);
        expect(userResult.status).toBe("REVOKED");

        (prisma.tradingAccount.findFirst as any).mockResolvedValue(tradingAccount);
        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-revoked",
            status: "REVOKED",
            source: "MANUAL_ADMIN",
            expiresAt: now,
        });
        (prisma.proEntitlement.findFirst as any).mockResolvedValue(null);

        const accResult = await getAccountProAccess("user-revoked-trial", "acc-single", now);
        expect(accResult.isPro).toBe(false);
        expect(accResult.status).toBe("REVOKED");
    });

    it("does NOT fall back to 7-day TRIAL when entitlement is EXPIRED within 7 days", async () => {
        const now = new Date("2026-09-02T12:00:00Z");
        const createdOneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const tradingAccount = {
            id: "acc-expired-ent",
            name: "Main MT5",
            broker: "Vantage",
            accountNumber: "7777",
            balance: 500,
            currency: "USD",
            server: "Vantage-Live",
            accountType: "REAL",
            status: "CONNECTED",
            fundingVerifiedAt: null,
            fundingAmount: null,
            fundingLastVerifiedAt: null,
            fundingGraceUntil: null,
        };

        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            tradingAccount,
        ] as never);
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            createdAt: createdOneDayAgo,
        } as never);
        vi.mocked(prisma.proEntitlement.findMany).mockResolvedValue([
            {
                id: "ent-expired",
                status: "EXPIRED",
                source: "IB_VERIFIED",
                tradingAccountId: "acc-expired-ent",
                accountNumber: "7777",
                broker: "Vantage",
                expiresAt: now,
                tradingAccount,
            },
        ] as never);
        vi.mocked(prisma.journalEntry.aggregate).mockResolvedValue({
            _sum: { lotSize: 0 },
        } as never);
        vi.mocked(prisma.journalEntry.findFirst).mockResolvedValue(null);

        const userResult = await getUserProAccess("user-expired-trial-window");
        expect(userResult.isPro).toBe(false);
        expect(userResult.status).toBe("EXPIRED");
        expect(userResult.trialInfo).toBeNull();

        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue(
            tradingAccount as never
        );
        vi.mocked(prisma.proEntitlement.findUnique).mockResolvedValue({
            id: "ent-expired",
            status: "EXPIRED",
            source: "IB_VERIFIED",
            expiresAt: now,
        } as never);
        vi.mocked(prisma.proEntitlement.findFirst).mockResolvedValue(null);

        const accResult = await getAccountProAccess(
            "user-expired-trial-window",
            "acc-expired-ent",
            now
        );
        expect(accResult.isPro).toBe(false);
        expect(accResult.status).toBe("EXPIRED");
        expect(accResult.trialInfo).toBeNull();
    });

    describe("hasVerifiedPartnerPro", () => {
        it("returns false for non-Pro and TRIAL access", () => {
            expect(
                hasVerifiedPartnerPro({ isPro: false, status: "NONE" })
            ).toBe(false);
            expect(
                hasVerifiedPartnerPro({
                    isPro: true,
                    status: "TRIAL",
                    trialInfo: { isTrial: true },
                })
            ).toBe(false);
            expect(
                hasVerifiedPartnerPro({
                    isPro: true,
                    status: "TRIAL",
                    trialInfo: null,
                })
            ).toBe(false);
            expect(
                hasVerifiedPartnerPro({
                    isPro: true,
                    status: "ACTIVE",
                    trialInfo: { isTrial: true },
                })
            ).toBe(false);
        });

        it("returns true for ACTIVE, GRACE, and MANUAL_ADMIN verified Pro access", () => {
            expect(
                hasVerifiedPartnerPro({
                    isPro: true,
                    status: "ACTIVE",
                    trialInfo: null,
                })
            ).toBe(true);
            expect(
                hasVerifiedPartnerPro({
                    isPro: true,
                    status: "GRACE",
                    trialInfo: null,
                })
            ).toBe(true);
            expect(
                hasVerifiedPartnerPro({
                    isPro: true,
                    status: "ACTIVE",
                    trialInfo: { isTrial: false },
                })
            ).toBe(true);
        });
    });

    it("propagates 7-day TRIAL status and isPro=true to all linked trading accounts in getUserProAccess().accounts", async () => {
        const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

        (prisma.tradingAccount.findMany as any).mockResolvedValue([
            {
                id: "acc-trial-real",
                name: "ICMarkets Live",
                broker: "ICMarkets",
                accountNumber: "550011",
                balance: 500,
                currency: "USD",
                server: "ICMarkets-Live01",
                accountType: "REAL",
                status: "CONNECTED",
                fundingVerifiedAt: null,
                fundingAmount: null,
                fundingLastVerifiedAt: null,
                fundingGraceUntil: null,
            },
            {
                id: "acc-trial-demo",
                name: "Exness Demo",
                broker: "Exness",
                accountNumber: "550022",
                balance: 10000,
                currency: "USD",
                server: "Exness-Trial",
                accountType: "DEMO",
                status: "CONNECTED",
                fundingVerifiedAt: null,
                fundingAmount: null,
                fundingLastVerifiedAt: null,
                fundingGraceUntil: null,
            },
        ]);
        (prisma.user.findUnique as any).mockResolvedValue({
            createdAt: twoDaysAgo,
        });
        (prisma.proEntitlement.findMany as any).mockResolvedValue([]);
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 0 },
        });
        (prisma.journalEntry.findFirst as any).mockResolvedValue(null);

        const result = await getUserProAccess("user-active-trial");

        expect(result.isPro).toBe(true);
        expect(result.status).toBe("TRIAL");
        expect(result.source).toBe("PROMO");
        expect(result.trialInfo?.isTrial).toBe(true);
        expect(result.trialInfo?.daysRemaining).toBe(5);
        expect(result.activeAccountCount).toBe(2);
        expect(result.accounts).toHaveLength(2);
        for (const account of result.accounts) {
            expect(account.status).toBe("TRIAL");
            expect(account.isPro).toBe(true);
            expect(account.source).toBe("PROMO");
            expect(account.policyState).toBe("ACTIVE");
            expect(account.expiresAt).toEqual(result.trialInfo?.trialEndsAt);
        }
    });

    it("reverts linked trading accounts to status=NONE and isPro=false after 7-day trial expires without entitlement", async () => {
        const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);

        (prisma.tradingAccount.findMany as any).mockResolvedValue([
            {
                id: "acc-expired-trial",
                name: "ICMarkets Live",
                broker: "ICMarkets",
                accountNumber: "660011",
                balance: 500,
                currency: "USD",
                server: "ICMarkets-Live01",
                accountType: "REAL",
                status: "CONNECTED",
                fundingVerifiedAt: null,
                fundingAmount: null,
                fundingLastVerifiedAt: null,
                fundingGraceUntil: null,
            },
        ]);
        (prisma.user.findUnique as any).mockResolvedValue({
            createdAt: eightDaysAgo,
        });
        (prisma.proEntitlement.findMany as any).mockResolvedValue([]);
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 0 },
        });
        (prisma.journalEntry.findFirst as any).mockResolvedValue(null);

        const result = await getUserProAccess("user-expired-trial");

        expect(result.isPro).toBe(false);
        expect(result.status).toBe("NONE");
        expect(result.trialInfo).toBeNull();
        expect(result.activeAccountCount).toBe(0);
        expect(result.accounts).toHaveLength(1);
        expect(result.accounts[0].status).toBe("NONE");
        expect(result.accounts[0].isPro).toBe(false);
    });
});

describe("Cent Account Detection & Lot Size Normalization (100 Cent Lots = 1 Standard Lot)", () => {
    it("identifies cent accounts correctly via currency, server, or accountType", () => {
        expect(isCentAccount("USC", "Exness-Real")).toBe(true);
        expect(isCentAccount("CENT", "Exness-Real")).toBe(true);
        expect(isCentAccount("EU_CENT", "Exness-Real")).toBe(true);
        expect(isCentAccount("USD", "Exness-Cent2")).toBe(true);
        expect(isCentAccount("USD", "RoboForex-ProCent-4")).toBe(true);
        expect(isCentAccount("USD", "Exness-Real", "CENT")).toBe(true);

        // Standard accounts
        expect(isCentAccount("USD", "Vantage-Live")).toBe(false);
        expect(isCentAccount("EUR", "Exness-Real10")).toBe(false);
        expect(isCentAccount(null, null)).toBe(false);
    });

    it("identifies cent symbol suffixes correctly", () => {
        expect(isCentSymbol("XAUUSDc")).toBe(true);
        expect(isCentSymbol("EURUSDc")).toBe(true);
        expect(isCentSymbol("GBPUSD.c")).toBe(true);
        expect(isCentSymbol("USDJPY_c")).toBe(true);

        expect(isCentSymbol("XAUUSD")).toBe(false);
        expect(isCentSymbol("BTCUSD")).toBe(false);
        expect(isCentSymbol("USDC")).toBe(false);
        expect(isCentSymbol(null)).toBe(false);
    });

    it("normalizes cent lot sizes by factor of 100 (CENT_LOT_DIVISOR)", () => {
        expect(CENT_LOT_DIVISOR).toBe(100);

        // Cent account: 100 cent lots = 1 standard lot
        expect(normalizeLotSize(100, true)).toBe(1.0);
        expect(normalizeLotSize(1063.65, true)).toBeCloseTo(10.6365, 4);
        expect(normalizeLotSize(58.4, true)).toBeCloseTo(0.584, 3);
        expect(normalizeLotSize(0.01, true)).toBe(0.0001);

        // Standard account: lot size untouched
        expect(normalizeLotSize(1.5, false)).toBe(1.5);
        expect(normalizeLotSize(100, false)).toBe(100);
        expect(normalizeLotSize(0, true)).toBe(0);
    });

    it("uses pre-normalized standard lots from JournalEntry.lotSize in getAccountProAccess (no double /100 division)", async () => {
        const now = new Date("2026-09-02T12:00:00Z");
        const fortyDaysAgo = new Date(now.getTime() - 40 * 24 * 60 * 60 * 1000);

        // Mock Cent account past 30-day onboarding grace with $500 balance (50,000 USC)
        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-cent-1",
            broker: "EXNESS",
            currency: "USC",
            server: "Exness-Cent",
            accountType: "CENT",
            balance: 50000,
            ibAttributionAt: fortyDaysAgo,
            fundingVerifiedAt: fortyDaysAgo,
            fundingAmount: 50000,
            fundingLastVerifiedAt: now,
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-cent-1",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            startsAt: fortyDaysAgo,
            createdAt: fortyDaysAgo,
            expiresAt: null,
        });

        // 100 Cent lots were already normalized on ingest to 1.0 standard lot in JournalEntry.lotSize
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 1.0 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: now,
            entryDate: now,
        });

        const result = await getAccountProAccess("user-cent-1", "acc-cent-1", now);

        expect(result.activityInfo?.rolling30dLots).toBe(1.0);
        expect(result.policyState).toBe("PAUSED");
        expect(result.isPro).toBe(false);
    });

    it("passes VIP volume qualification when cent volume reaches 200 Cent lots (stored as 2.5 Standard lots)", async () => {
        const now = new Date("2026-09-02T12:00:00Z");
        const fortyDaysAgo = new Date(now.getTime() - 40 * 24 * 60 * 60 * 1000);

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-cent-2",
            broker: "EXNESS",
            currency: "USC",
            server: "Exness-Cent",
            accountType: "CENT",
            balance: 50000,
            ibAttributionAt: fortyDaysAgo,
            fundingVerifiedAt: fortyDaysAgo,
            fundingAmount: 50000,
            fundingLastVerifiedAt: now,
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-cent-2",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            startsAt: fortyDaysAgo,
            createdAt: fortyDaysAgo,
            expiresAt: null,
        });

        // 250 Cent lots normalized on ingest -> 2.5 standard lots (>= 2.0 MIN_30D_LOTS)
        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 2.5 },
        });

        (prisma.journalEntry.findFirst as any).mockResolvedValue({
            exitDate: now,
            entryDate: now,
        });

        const result = await getAccountProAccess("user-cent-2", "acc-cent-2", now);

        expect(result.activityInfo?.rolling30dLots).toBe(2.5);
        expect(result.policyState).toBe("ACTIVE");
        expect(result.isPro).toBe(true);
    });

    it("keeps newly approved IB_VERIFIED accounts ACTIVE during 30-day onboarding grace even with 0 lots", async () => {
        const now = new Date("2026-09-02T12:00:00Z");
        const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);

        (prisma.tradingAccount.findFirst as any).mockResolvedValue({
            id: "acc-new-ib",
            broker: "Vantage",
            currency: "USD",
            server: "Vantage-Live",
            accountType: "REAL",
            balance: 500,
            ibAttributionAt: twoDaysAgo,
            fundingVerifiedAt: twoDaysAgo,
            fundingAmount: 500,
            fundingLastVerifiedAt: twoDaysAgo,
            fundingGraceUntil: null,
        });

        (prisma.proEntitlement.findUnique as any).mockResolvedValue({
            id: "ent-new-ib",
            status: "ACTIVE",
            source: "IB_VERIFIED",
            startsAt: twoDaysAgo,
            createdAt: twoDaysAgo,
            expiresAt: null,
        });

        (prisma.journalEntry.aggregate as any).mockResolvedValue({
            _sum: { lotSize: 0 },
        });
        (prisma.journalEntry.findFirst as any).mockResolvedValue(null);

        const result = await getAccountProAccess("user-new-ib", "acc-new-ib", now);

        expect(result.isPro).toBe(true);
        expect(result.policyState).toBe("ACTIVE");
    });
});



