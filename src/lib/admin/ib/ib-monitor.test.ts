import { describe, it, expect } from "vitest";
import {
    getAccountEffectiveSyncLabel,
    getSyncSourceLabel,
    normalizeSyncSource,
} from "@/lib/sync/sync-source";
import { computeCapitalBreakdown } from "./capital.server";
import { accountFreshness, resolveLifecycleStage } from "./pipeline.server";
import { buildProductSummaries } from "./product-usage.server";

describe("Admin IB Monitor — Data Safety & Logic Tests", () => {
    it("normalizes sync sources strictly according to spec", () => {
        expect(normalizeSyncSource("CLOUD_WORKER")).toBe("CLOUD_SYNC");
        expect(normalizeSyncSource("EA")).toBe("EA_SYNC");
        expect(normalizeSyncSource("EA_SYNC")).toBe("EA_SYNC");
        expect(normalizeSyncSource("WINDOWS_IMPORT")).toBe("WINDOWS_IMPORT");
        expect(normalizeSyncSource("VPS_SYNC")).toBe("WINDOWS_IMPORT");
        expect(normalizeSyncSource("MANUAL")).toBe("MANUAL");
        expect(normalizeSyncSource(null)).toBe("UNKNOWN");

        expect(getSyncSourceLabel("CLOUD_SYNC")).toBe("Cloud Sync");
        expect(getSyncSourceLabel("EA_SYNC")).toBe("Trade Manager");
        expect(getSyncSourceLabel("WINDOWS_IMPORT")).toBe("Trade Manager");
        expect(
            getAccountEffectiveSyncLabel({
                syncSource: "EA",
                lastSync: null,
                lastHeartbeat: null,
            })
        ).toBe("Waiting Sync");
    });

    it("calculates capital breakdown and warns on mixed currency", () => {
        const singleCurrencyAccounts = [
            { balance: 1000, equity: 1100, currency: "USD", lastHeartbeat: new Date(), lastSync: null, status: "CONNECTED" },
            { balance: 2500, equity: 2400, currency: "USD", lastHeartbeat: new Date(), lastSync: null, status: "CONNECTED" },
        ];

        const singleBreakdown = computeCapitalBreakdown(singleCurrencyAccounts);
        expect(singleBreakdown.isMixedCurrency).toBe(false);
        expect(singleBreakdown.usdBalanceTotal).toBe(3500);

        const mixedCurrencyAccounts = [
            { balance: 1000, equity: 1100, currency: "USD", lastHeartbeat: new Date(), lastSync: null, status: "CONNECTED" },
            { balance: 500000, equity: 510000, currency: "JPY", lastHeartbeat: new Date(), lastSync: null, status: "CONNECTED" },
        ];

        const mixedBreakdown = computeCapitalBreakdown(mixedCurrencyAccounts);
        expect(mixedBreakdown.isMixedCurrency).toBe(true);
        expect(mixedBreakdown.usdBalanceTotal).toBe(4350);
        expect(mixedBreakdown.byCurrency["USD"]).toBe(1000);
        expect(mixedBreakdown.byCurrency["JPY"]).toBe(500000);
    });

    it("does not invent USD when a live account has no currency", () => {
        const breakdown = computeCapitalBreakdown([
            {
                balance: 2500,
                equity: 2400,
                currency: null,
                accountType: "REAL",
                lastHeartbeat: new Date(),
                lastSync: null,
                status: "CONNECTED",
            },
        ]);

        expect(breakdown.byCurrency).toEqual({ UNKNOWN: 2500 });
        expect(breakdown.usdBalanceTotal).toBe(0);
    });

    it("excludes demo accounts from live capital totals", () => {
        const breakdown = computeCapitalBreakdown([
            {
                balance: 100000,
                equity: 100000,
                currency: "USD",
                accountType: "DEMO",
                lastHeartbeat: new Date(),
                lastSync: null,
                status: "CONNECTED",
            },
        ]);

        expect(breakdown.byCurrency).toEqual({});
        expect(breakdown.usdBalanceTotal).toBe(0);
    });

    it("excludes personal accounts connected to a demo server", () => {
        const breakdown = computeCapitalBreakdown([
            {
                balance: 927600.57,
                equity: 929369.09,
                currency: "USD",
                accountType: "PERSONAL",
                server: "JustMarkets-Demo",
                lastHeartbeat: new Date(),
                lastSync: new Date(),
                status: "CONNECTED",
            },
            {
                balance: 2990.88,
                equity: 2990.88,
                currency: "USD",
                accountType: "PERSONAL",
                server: "VantageInternational-Live",
                lastHeartbeat: new Date(),
                lastSync: new Date(),
                status: "CONNECTED",
            },
        ]);

        expect(breakdown.usdBalanceTotal).toBe(2990.88);
        expect(breakdown.usdEquityTotal).toBe(2990.88);
    });

    it("normalizes Cent servers reporting raw USD and Cent currency codes via cent-account rates", () => {
        const now = new Date();
        const breakdown = computeCapitalBreakdown([
            {
                balance: 100000, // 100,000 USC = $1,000.00
                equity: 102000,
                currency: "USD",
                accountType: "REAL",
                server: "Exness-MT5RealCent",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
            {
                balance: 50000, // 50,000 USC = $500.00
                equity: 50000,
                currency: "USDCENT",
                accountType: "CENT",
                server: "Exness-MT5Real12",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
            {
                balance: 10000, // 10,000 EUC = $108.00
                equity: 10000,
                currency: "EURC",
                accountType: "CENT",
                server: "Exness-MT5Real12",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
        ]);

        expect(breakdown.byCurrency).toEqual({
            USC: 150000,
            EUC: 10000,
        });
        expect(breakdown.usdBalanceTotal).toBe(1608);
        expect(breakdown.usdEquityTotal).toBe(1628);
        expect(breakdown.centCapitalUSD).toBe(1608);
        expect(breakdown.centEquityUSD).toBe(1628);
        expect(breakdown.centAccountsCount).toBe(3);
        expect(breakdown.standardAccountsCount).toBe(0);
        expect(breakdown.centByCurrency).toEqual({
            USC: 150000,
            EUC: 10000,
        });
        expect(breakdown.isMixedCurrency).toBe(true);
    });

    it("splits standard vs cent capital for 10 Exness USC + 1 RoboForex-Pro 1:2000 + 1 standard USD + 1 demo", () => {
        const now = new Date();
        const exnessUscAccounts = Array.from({ length: 10 }, (_, idx) => ({
            balance: idx === 0 ? 244166.988 : 244166.988,
            equity: 244166.988,
            currency: "USC",
            accountType: "REAL",
            server: "Exness-MT5RealCent",
            broker: "Exness",
            leverage: "1:2000",
            lastHeartbeat: now,
            lastSync: now,
            status: "CONNECTED",
        }));

        const breakdown = computeCapitalBreakdown([
            ...exnessUscAccounts,
            {
                balance: 32944.04,
                equity: 32944.04,
                currency: "USD",
                accountType: "REAL",
                server: "RoboForex-Pro",
                broker: "RoboForex",
                leverage: "1:2000",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
            {
                balance: 1500,
                equity: 1550,
                currency: "USD",
                accountType: "REAL",
                server: "Exness-MT5Real15",
                broker: "Exness",
                leverage: "1:500",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
            {
                balance: 100000,
                equity: 100000,
                currency: "USD",
                accountType: "DEMO",
                server: "RoboForex-Demo",
                broker: "RoboForex",
                leverage: "1:2000",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
        ]);

        expect(breakdown.centAccountsCount).toBe(11);
        expect(breakdown.standardAccountsCount).toBe(1);
        expect(breakdown.centByCurrency.USC).toBeCloseTo(2474613.92, 2);
        expect(breakdown.centCapitalUSD).toBe(24746.14);
        expect(breakdown.centEquityUSD).toBe(24746.14);
        expect(breakdown.standardCapitalUSD).toBe(1500);
        expect(breakdown.standardEquityUSD).toBe(1550);
        expect(breakdown.usdBalanceTotal).toBe(26246.14);
        expect(breakdown.usdEquityTotal).toBe(26296.14);
    });

    it("keeps RoboForex-Pro with <= 10000 USD or lev 1:500 in standard capital", () => {
        const now = new Date();
        const breakdown = computeCapitalBreakdown([
            {
                balance: 10000,
                equity: 10000,
                currency: "USD",
                accountType: "REAL",
                server: "RoboForex-Pro",
                broker: "RoboForex",
                leverage: "1:2000",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
            {
                balance: 25000,
                equity: 25000,
                currency: "USD",
                accountType: "REAL",
                server: "RoboForex-Pro",
                broker: "RoboForex",
                leverage: "1:500",
                lastHeartbeat: now,
                lastSync: now,
                status: "CONNECTED",
            },
        ]);

        expect(breakdown.standardAccountsCount).toBe(2);
        expect(breakdown.centAccountsCount).toBe(0);
        expect(breakdown.standardCapitalUSD).toBe(35000);
        expect(breakdown.centCapitalUSD).toBe(0);
    });

    it("resolves evidence-backed lifecycle stages accurately", () => {
        expect(
            resolveLifecycleStage({
                hasUser: true,
                hasProfile: true,
                hasTradingAccount: true,
                totalTrades: 5,
                hasVipRequest: true,
                vipStatus: "APPROVED",
                hasProductAccess: true,
                hasProductUsage: true,
                isStale: false,
            })
        ).toBe("TOOL_ACTIVE");

        expect(
            resolveLifecycleStage({
                hasUser: true,
                hasProfile: true,
                hasTradingAccount: true,
                totalTrades: 0,
                hasVipRequest: true,
                vipStatus: "PENDING",
                hasProductAccess: false,
                hasProductUsage: false,
                isStale: false,
            })
        ).toBe("VIP_REQUESTED");

        expect(
            resolveLifecycleStage({
                hasUser: true,
                hasProfile: true,
                hasTradingAccount: true,
                totalTrades: 1,
                hasFirstSync: true,
                hasVipRequest: true,
                vipStatus: "APPROVED",
                hasProductAccess: false,
                hasProductUsage: false,
                isStale: false,
            })
        ).toBe("VIP_APPROVED");
    });

    it("requires a current Trade Manager heartbeat or sync to be connected", () => {
        const now = new Date("2026-07-31T12:00:00.000Z");
        expect(
            accountFreshness(
                {
                    lastHeartbeat: new Date("2026-07-20T12:00:00.000Z"),
                    lastSync: new Date("2026-07-20T12:00:00.000Z"),
                },
                now
            )
        ).toBe("DISCONNECTED");
    });

    it("does not mark a download-only product as recently used", () => {
        const summaries = buildProductSummaries({
            accesses: [],
            downloads: [],
            usageEvents: [
                {
                    productId: "goldscalperninja",
                    eventType: "DOWNLOAD",
                    occurredAt: new Date(),
                },
            ],
            hasActiveProEntitlement: false,
        });

        expect(summaries.find((item) => item.productSlug === "goldscalperninja")).toMatchObject({
            usageState: "DOWNLOADED",
            lastUsedAt: null,
        });
    });
});
