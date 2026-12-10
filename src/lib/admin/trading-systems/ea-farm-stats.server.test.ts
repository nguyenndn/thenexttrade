import { describe, expect, it } from "vitest";
import {
    buildProductFarmData,
    computeCrossProductFarmSummary,
    type RawProductForFarm,
} from "./ea-farm-stats.server";
import { resolveCanonicalProductSlug } from "@/lib/ea/telemetry.server";

describe("resolveCanonicalProductSlug", () => {
    it("maps explicit and inferred EA names to canonical product slugs", () => {
        expect(
            resolveCanonicalProductSlug({
                productSlug: "trade-manager",
            })
        ).toBe("trade-manager");

        expect(
            resolveCanonicalProductSlug({
                eaName: "GoldScalperNinja - TradeManager",
                eaVersion: "3.92",
            })
        ).toBe("trade-manager");

        expect(
            resolveCanonicalProductSlug({
                eaName: "GSN - Apex Gold Sentinel",
            })
        ).toBe("shadow-matrix");

        expect(
            resolveCanonicalProductSlug({
                eaName: "GoldScalperNinja v2.4",
            })
        ).toBe("goldscalperninja");

        expect(
            resolveCanonicalProductSlug({
                eaName: "GOLD ARUM PRO V3.3.4",
            })
        ).toBe("goldscalperninja");

        expect(
            resolveCanonicalProductSlug({
                eaName: "GoldScalperNinja - Shadow Matrix",
            })
        ).toBe("shadow-matrix");

        expect(
            resolveCanonicalProductSlug({
                eaName: "GoldScalperNinja_SNR",
            })
        ).toBe("snr-system");

        expect(resolveCanonicalProductSlug({})).toBeNull();
    });
});

describe("buildProductFarmData", () => {
    it("separates Confirmed EA Farm Capital from User Pool Capital and excludes DEMO accounts from capital totals", () => {
        const now = new Date();
        const result = buildProductFarmData({
            id: "prod-1",
            name: "Trade Manager",
            slug: "trade-manager",
            version: "3.92",
            accessRecords: [
                {
                    id: "ar-1",
                    userId: "user-1",
                    tradingAccountId: "acc-real-1",
                    status: "GRANTED",
                    createdAt: now,
                    lastUsedAt: now,
                    lastHeartbeatAt: now,
                    user: {
                        id: "user-1",
                        name: "Alice Trader",
                        email: "alice@example.com",
                        image: null,
                        tradingAccounts: [
                            {
                                id: "acc-real-1",
                                accountNumber: "10001",
                                broker: "Exness",
                                server: "Exness-MT5Real",
                                platform: "MT5",
                                accountType: "REAL",
                                balance: 5000,
                                equity: 5250,
                                currency: null,
                                status: "CONNECTED",
                                lastHeartbeat: null,
                                lastSync: null,
                            },
                            {
                                id: "acc-real-2",
                                accountNumber: "10002",
                                broker: "Vantage",
                                server: "Vantage-Live",
                                platform: "MT5",
                                accountType: "REAL",
                                balance: 3000,
                                equity: 3100,
                                currency: "USD",
                                status: "CONNECTED",
                                lastHeartbeat: now,
                                lastSync: now,
                            },
                        ],
                    },
                    tradingAccount: {
                        id: "acc-real-1",
                        accountNumber: "10001",
                        broker: "Exness",
                        server: "Exness-MT5Real",
                        platform: "MT5",
                        accountType: "REAL",
                        balance: 5000,
                        equity: 5250,
                        currency: null,
                        status: "CONNECTED",
                        lastHeartbeat: null,
                        lastSync: null,
                    },
                },
                {
                    id: "ar-demo",
                    userId: "user-2",
                    tradingAccountId: "acc-demo-1",
                    status: "GRANTED",
                    createdAt: now,
                    lastUsedAt: now,
                    lastHeartbeatAt: now,
                    user: {
                        id: "user-2",
                        name: "Bob Demo",
                        email: "bob@example.com",
                        image: null,
                        tradingAccounts: [],
                    },
                    tradingAccount: {
                        id: "acc-demo-1",
                        accountNumber: "99999",
                        broker: "Exness",
                        server: "Exness-MT5Trial",
                        platform: "MT5",
                        accountType: "DEMO",
                        balance: 100000,
                        equity: 100000,
                        currency: "USD",
                        status: "CONNECTED",
                        lastHeartbeat: now,
                        lastSync: now,
                    },
                },
            ],
        });

        // Confirmed farm capital should ONLY include acc-real-1 ($5,000, defaulted to USD when currency is null), ignoring acc-demo-1 ($100,000) and unlinked acc-real-2 ($3,000)
        expect(result.farmStats.confirmedFarmBalanceUSD).toBe(5000);
        expect(result.farmStats.confirmedFarmEquityUSD).toBe(5250);

        // User Pool capital should include both acc-real-1 ($5,000) + acc-real-2 ($3,000) = $8,000 (still excluding demo)
        expect(result.farmStats.userPoolBalanceUSD).toBe(8000);
        expect(result.farmStats.userPoolEquityUSD).toBe(8350);

        expect(result.farmStats.confirmedAccountsCount).toBe(2);
        // Only accounts with genuine EA product telemetry (acc-real-1 and acc-demo-1) count as online; unconfirmed acc-real-2 (Cloud-Synced only) does not
        expect(result.farmStats.onlineAccountsCount).toBe(2);
        expect(result.farmStats.uniqueTradersCount).toBe(2);
        // Operational counts stay separate from capital: demo is visible but
        // never counted as live.
        expect(result.farmStats.totalAccountsCount).toBe(3);
        expect(result.farmStats.liveAccountsCount).toBe(2);
        expect(result.farmStats.demoAccountsCount).toBe(1);
        expect(result.activeUsers).toHaveLength(2);
        expect(result.activeUsers[0].accountNumber).toBe("10001");
        expect(result.activeUsers[0].isConfirmedAccount).toBe(true);
        expect(result.activeUsers[0].isOnline).toBe(true);
    });

    it("does not count IB-granted EAProductAccess on a Cloud-Synced USC account as confirmed or online until real EA usageEvent telemetry arrives", () => {
        const now = new Date();
        const uscAccount = {
            id: "acc-usc-ib",
            accountNumber: "55501",
            broker: "Exness",
            server: "Exness-MT5RealCent",
            platform: "MT5",
            accountType: "CENT",
            balance: 101677.3, // 101,677.30 USC = $1,016.77 USD
            equity: 101677.3,
            currency: "USC",
            status: "CONNECTED",
            lastHeartbeat: now,
            lastSync: now,
        };

        const ibUser = {
            id: "user-ib-1",
            name: "IB Trader",
            email: "ib@example.com",
            image: null,
            tradingAccounts: [uscAccount],
        };

        const baseProduct: RawProductForFarm = {
            id: "prod-ib",
            name: "Trade Manager",
            slug: "trade-manager",
            version: "3.92",
            accessRecords: [
                {
                    id: "ar-ib-1",
                    userId: ibUser.id,
                    tradingAccountId: uscAccount.id,
                    status: "GRANTED",
                    createdAt: now,
                    grantedAt: now,
                    lastUsedAt: null,
                    lastHeartbeatAt: null,
                    user: ibUser,
                    tradingAccount: uscAccount,
                },
            ],
        };

        // Before any EA telemetry arrives: Cloud-Synced account must remain in User Pool only
        const beforeFarm = buildProductFarmData(baseProduct);
        const beforeSummary = computeCrossProductFarmSummary(
            [baseProduct],
            now.getTime()
        );

        expect(beforeFarm.farmStats.confirmedFarmBalanceUSD).toBe(0);
        expect(beforeFarm.farmStats.confirmedAccountsCount).toBe(0);
        expect(beforeFarm.farmStats.onlineAccountsCount).toBe(0);
        expect(beforeFarm.farmStats.uniqueTradersCount).toBe(1);
        expect(beforeFarm.farmStats.userPoolBalanceUSD).toBe(1016.77);
        expect(beforeFarm.activeUsers).toHaveLength(1);
        expect(beforeFarm.activeUsers[0].isConfirmedAccount).toBe(false);
        expect(beforeFarm.activeUsers[0].isOnline).toBe(false);
        expect(beforeFarm.activeUsers[0].lastUsedAt).toBeNull();
        expect(beforeFarm.activeUsers[0].lastHeartbeatAt).toBeNull();

        expect(beforeSummary.confirmedFarmCapitalUSD).toBe(0);
        expect(beforeSummary.onlineTerminalsCount).toBe(0);

        // Once a real EA usageEvent arrives, the account flips to confirmed & online
        const withUsageEvent: RawProductForFarm = {
            ...baseProduct,
            usageEvents: [
                {
                    id: "ev-ib-hb",
                    userId: ibUser.id,
                    tradingAccountId: uscAccount.id,
                    eventType: "HEARTBEAT",
                    occurredAt: now,
                    user: ibUser,
                    tradingAccount: uscAccount,
                },
            ],
        };

        const afterFarm = buildProductFarmData(withUsageEvent);
        const afterSummary = computeCrossProductFarmSummary(
            [withUsageEvent],
            now.getTime()
        );

        expect(afterFarm.farmStats.confirmedFarmBalanceUSD).toBe(1016.77);
        expect(afterFarm.farmStats.confirmedAccountsCount).toBe(1);
        expect(afterFarm.farmStats.onlineAccountsCount).toBe(1);
        expect(afterFarm.farmStats.uniqueTradersCount).toBe(1);
        expect(afterFarm.activeUsers).toHaveLength(1);
        expect(afterFarm.activeUsers[0].isConfirmedAccount).toBe(true);
        expect(afterFarm.activeUsers[0].isOnline).toBe(true);
        expect(afterFarm.activeUsers[0].lastUsedAt).toBe(now.toISOString());
        expect(afterFarm.activeUsers[0].lastHeartbeatAt).toBe(
            now.toISOString()
        );

        expect(afterSummary.confirmedFarmCapitalUSD).toBe(1016.77);
        expect(afterSummary.onlineTerminalsCount).toBe(1);
    });

    it("sorts activeUsers by USD-equivalent balance so a 100,000 USC account ($1,000) does not outrank a $50,000 USD account", () => {
        const now = new Date();
        const centAcc = {
            id: "acc-cent-sort",
            accountNumber: "66001",
            broker: "Exness",
            server: "Exness-MT5RealCent",
            platform: "MT5",
            accountType: "CENT",
            balance: 100000, // $1,000 USD equivalent
            equity: 100000,
            currency: "USC",
            status: "CONNECTED",
            lastHeartbeat: now,
            lastSync: now,
        };
        const usdAcc = {
            id: "acc-usd-sort",
            accountNumber: "66002",
            broker: "ICMarkets",
            server: "ICMarkets-Live",
            platform: "MT5",
            accountType: "REAL",
            balance: 50000, // $50,000 USD
            equity: 50000,
            currency: "USD",
            status: "CONNECTED",
            lastHeartbeat: now,
            lastSync: now,
        };

        const result = buildProductFarmData({
            id: "prod-sort",
            name: "Trade Manager",
            slug: "trade-manager",
            version: "3.92",
            accessRecords: [
                {
                    id: "ar-cent-sort",
                    userId: "user-cent-sort",
                    tradingAccountId: centAcc.id,
                    status: "GRANTED",
                    createdAt: now,
                    lastUsedAt: now,
                    lastHeartbeatAt: now,
                    user: {
                        id: "user-cent-sort",
                        name: "Cent Trader",
                        email: "cent@example.com",
                        image: null,
                        tradingAccounts: [centAcc],
                    },
                    tradingAccount: centAcc,
                },
                {
                    id: "ar-usd-sort",
                    userId: "user-usd-sort",
                    tradingAccountId: usdAcc.id,
                    status: "GRANTED",
                    createdAt: now,
                    lastUsedAt: now,
                    lastHeartbeatAt: now,
                    user: {
                        id: "user-usd-sort",
                        name: "USD Trader",
                        email: "usd@example.com",
                        image: null,
                        tradingAccounts: [usdAcc],
                    },
                    tradingAccount: usdAcc,
                },
            ],
        });

        expect(result.activeUsers).toHaveLength(2);
        expect(result.activeUsers[0].userId).toBe("user-usd-sort");
        expect(result.activeUsers[1].userId).toBe("user-cent-sort");
    });
});

describe("computeCrossProductFarmSummary", () => {
    const fixedNowMs = Date.parse("2026-05-01T12:00:00.000Z");
    const recentIso = new Date(fixedNowMs - 2 * 60 * 60 * 1000).toISOString();
    const staleIso = new Date(fixedNowMs - 48 * 60 * 60 * 1000).toISOString();

    it("deduplicates the same live account granted on 2 different EA products", () => {
        const sharedLiveAccount = {
            id: "acc-shared-1",
            accountNumber: "20001",
            broker: "Exness",
            server: "Exness-MT5Real",
            platform: "MT5",
            accountType: "REAL",
            balance: 4200,
            equity: 4300,
            currency: "USD",
            status: "CONNECTED",
            lastHeartbeat: recentIso,
            lastSync: recentIso,
        };

        const sharedUser = {
            id: "user-shared",
            name: "Shared Trader",
            email: "shared@example.com",
            image: null,
            tradingAccounts: [sharedLiveAccount],
        };

        const products: RawProductForFarm[] = [
            {
                id: "prod-a",
                name: "Product A",
                slug: "product-a",
                version: "1.0",
                accessRecords: [
                    {
                        id: "ar-a",
                        userId: sharedUser.id,
                        tradingAccountId: sharedLiveAccount.id,
                        status: "GRANTED",
                        createdAt: recentIso,
                        lastUsedAt: recentIso,
                        lastHeartbeatAt: recentIso,
                        user: sharedUser,
                        tradingAccount: sharedLiveAccount,
                    },
                ],
            },
            {
                id: "prod-b",
                name: "Product B",
                slug: "product-b",
                version: "2.0",
                accessRecords: [
                    {
                        id: "ar-b",
                        userId: sharedUser.id,
                        tradingAccountId: sharedLiveAccount.id,
                        status: "GRANTED",
                        createdAt: recentIso,
                        lastUsedAt: recentIso,
                        lastHeartbeatAt: recentIso,
                        user: sharedUser,
                        tradingAccount: sharedLiveAccount,
                    },
                ],
            },
        ];

        const summary = computeCrossProductFarmSummary(products, fixedNowMs);

        expect(summary.confirmedFarmCapitalUSD).toBe(4200);
        expect(summary.onlineTerminalsCount).toBe(1);
    });

    it("converts Cent (USC) balances by 0.01 into USD", () => {
        const centAccount = {
            id: "acc-cent-1",
            accountNumber: "30001",
            broker: "Exness",
            server: "Exness-MT5RealCent",
            platform: "MT5",
            accountType: "CENT",
            balance: 250000, // 250,000 USC = $2,500 USD
            equity: 255000,
            currency: "USC",
            status: "CONNECTED",
            lastHeartbeat: staleIso,
            lastSync: staleIso,
        };

        const usdAccount = {
            id: "acc-usd-1",
            accountNumber: "30002",
            broker: "Vantage",
            server: "Vantage-Live",
            platform: "MT5",
            accountType: "REAL",
            balance: 1500,
            equity: 1500,
            currency: null, // defaults to USD
            status: "CONNECTED",
            lastHeartbeat: recentIso,
            lastSync: recentIso,
        };

        const products: RawProductForFarm[] = [
            {
                id: "prod-cent",
                name: "Cent EA",
                slug: "cent-ea",
                version: "1.0",
                accessRecords: [
                    {
                        id: "ar-cent",
                        userId: "user-cent",
                        tradingAccountId: centAccount.id,
                        status: "GRANTED",
                        createdAt: recentIso,
                        lastUsedAt: staleIso,
                        lastHeartbeatAt: staleIso,
                        user: {
                            id: "user-cent",
                            name: "Cent Trader",
                            email: "cent@example.com",
                            image: null,
                            tradingAccounts: [centAccount],
                        },
                        tradingAccount: centAccount,
                    },
                ],
                usageEvents: [
                    {
                        id: "ev-usd",
                        userId: "user-usd",
                        tradingAccountId: usdAccount.id,
                        eventType: "HEARTBEAT",
                        occurredAt: recentIso,
                        user: {
                            id: "user-usd",
                            name: "USD Trader",
                            email: "usd@example.com",
                            image: null,
                            tradingAccounts: [usdAccount],
                        },
                        tradingAccount: usdAccount,
                    },
                ],
            },
        ];

        const summary = computeCrossProductFarmSummary(products, fixedNowMs);

        expect(summary.confirmedFarmCapitalUSD).toBe(4000);
        expect(summary.onlineTerminalsCount).toBe(1);
    });

    it("excludes Demo and PENDING accounts from confirmedFarmCapitalUSD while counting online terminals within 24h including Demo", () => {
        const liveConnected = {
            id: "acc-live-1",
            accountNumber: "40001",
            broker: "Exness",
            server: "Exness-MT5Real",
            platform: "MT5",
            accountType: "REAL",
            balance: 3000,
            equity: 3000,
            currency: "USD",
            status: "CONNECTED",
            lastHeartbeat: staleIso,
            lastSync: staleIso,
        };

        const pendingAccount = {
            id: "acc-pending-1",
            accountNumber: "40002",
            broker: "Exness",
            server: "Exness-MT5Real",
            platform: "MT5",
            accountType: "REAL",
            balance: 9000,
            equity: 9000,
            currency: "USD",
            status: "PENDING",
            lastHeartbeat: recentIso,
            lastSync: recentIso,
        };

        const demoAccount = {
            id: "acc-demo-1",
            accountNumber: "40003",
            broker: "Exness",
            server: "Exness-MT5Trial",
            platform: "MT5",
            accountType: "DEMO",
            balance: 100000,
            equity: 100000,
            currency: "USD",
            status: "CONNECTED",
            lastHeartbeat: recentIso,
            lastSync: recentIso,
        };

        const poolOnlineAccount = {
            id: "acc-pool-online",
            accountNumber: "40004",
            broker: "Vantage",
            server: "Vantage-Live",
            platform: "MT5",
            accountType: "REAL",
            balance: 7000,
            equity: 7000,
            currency: "USD",
            status: "CONNECTED",
            lastHeartbeat: recentIso,
            lastSync: recentIso,
        };

        const products: RawProductForFarm[] = [
            {
                id: "prod-mixed",
                name: "Mixed EA",
                slug: "mixed-ea",
                version: "1.0",
                accessRecords: [
                    {
                        id: "ar-live",
                        userId: "user-1",
                        tradingAccountId: liveConnected.id,
                        status: "GRANTED",
                        createdAt: staleIso,
                        lastUsedAt: staleIso,
                        lastHeartbeatAt: staleIso,
                        user: {
                            id: "user-1",
                            name: "Live User",
                            email: "live@example.com",
                            image: null,
                            tradingAccounts: [liveConnected, poolOnlineAccount],
                        },
                        tradingAccount: liveConnected,
                    },
                    {
                        id: "ar-pending",
                        userId: "user-2",
                        tradingAccountId: pendingAccount.id,
                        status: "GRANTED",
                        createdAt: recentIso,
                        lastUsedAt: recentIso,
                        lastHeartbeatAt: recentIso,
                        user: {
                            id: "user-2",
                            name: "Pending User",
                            email: "pending@example.com",
                            image: null,
                            tradingAccounts: [pendingAccount],
                        },
                        tradingAccount: pendingAccount,
                    },
                    {
                        id: "ar-demo",
                        userId: "user-3",
                        tradingAccountId: demoAccount.id,
                        status: "GRANTED",
                        createdAt: recentIso,
                        lastUsedAt: recentIso,
                        lastHeartbeatAt: recentIso,
                        user: {
                            id: "user-3",
                            name: "Demo User",
                            email: "demo@example.com",
                            image: null,
                            tradingAccounts: [demoAccount],
                        },
                        tradingAccount: demoAccount,
                    },
                ],
            },
        ];

        const summary = computeCrossProductFarmSummary(products, fixedNowMs);

        // Only liveConnected ($3,000) counts toward confirmedFarmCapitalUSD
        // (pendingAccount, demoAccount, and unconfirmed poolOnlineAccount are excluded).
        expect(summary.confirmedFarmCapitalUSD).toBe(3000);
        // Online within 24h via genuine EA telemetry: pendingAccount, demoAccount = 2 (liveConnected is stale at 48h; unconfirmed poolOnlineAccount is excluded).
        expect(summary.onlineTerminalsCount).toBe(2);
    });
});
