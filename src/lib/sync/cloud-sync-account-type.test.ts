import { createRequire } from "module";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveCloudSyncAccountType } from "./cloud-sync-account-type";

const { mockExecuteRaw } = vi.hoisted(() => ({
    mockExecuteRaw: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        $executeRaw: mockExecuteRaw,
    },
}));

import { reconcileMisclassifiedCloudSyncAccounts } from "./cloud-sync-account-type.server";

const require = createRequire(import.meta.url);
const { resolveAccountTradeMode } = require("../../../mt5-cloud-sync/apk/terminal/TradesBase.js") as {
    resolveAccountTradeMode: (input: {
        nativeAccountRecord?: {
            demo?: boolean;
            contest?: boolean;
            real?: boolean;
        } | null;
        matchedAcc?: {
            demo?: boolean;
            contest?: boolean;
            real?: boolean;
        } | null;
        serverRecord?: { demoEnable?: boolean } | null;
        serverName?: string | null;
    }) => {
        accountTradeMode: "REAL" | "DEMO" | "CONTEST";
        accountTradeModeSource: "MT5_NATIVE" | "SERVER_HEURISTIC";
    };
};

describe("resolveCloudSyncAccountType", () => {
    it("respects MT5_NATIVE REAL and DEMO/CONTEST flags", () => {
        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "REAL",
                accountTradeModeSource: "MT5_NATIVE",
                server: "Exness-MT5Real48",
                broker: "Exness",
            })
        ).toBe("REAL");

        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "DEMO",
                accountTradeModeSource: "MT5_NATIVE",
                server: "CustomBroker-Server01",
                broker: "CustomBroker",
            })
        ).toBe("DEMO");

        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "CONTEST",
                accountTradeModeSource: "MT5_NATIVE",
                server: "CustomBroker-Server01",
                broker: "CustomBroker",
            })
        ).toBe("DEMO");
    });

    it("forces DEMO whenever server or broker carries non-live markers even if MT5_NATIVE says REAL", () => {
        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "REAL",
                accountTradeModeSource: "MT5_NATIVE",
                server: "Exness-MT5Trial8",
                broker: "Exness",
            })
        ).toBe("DEMO");

        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "REAL",
                accountTradeModeSource: "MT5_NATIVE",
                server: "STARTRADERFinancial-Demo",
                broker: "StarTrader",
            })
        ).toBe("DEMO");
    });

    it("recovers REAL for legacy payloads lacking MT5_NATIVE when server is a real broker server", () => {
        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "DEMO",
                server: "Exness-MT5Real48",
                broker: "Exness",
            })
        ).toBe("REAL");

        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "DEMO",
                accountTradeModeSource: "SERVER_HEURISTIC",
                server: "Exness-MT5Real48",
                broker: "Exness",
            })
        ).toBe("REAL");
    });

    it("keeps DEMO for legacy payloads when server matches demo or trial", () => {
        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "DEMO",
                server: "Exness-MT5Trial8",
                broker: "Exness",
            })
        ).toBe("DEMO");

        expect(
            resolveCloudSyncAccountType({
                accountTradeMode: "DEMO",
                server: "STARTRADERFinancial-Demo",
                broker: "StarTrader",
            })
        ).toBe("DEMO");
    });
});

describe("TradesBase.resolveAccountTradeMode", () => {
    it("prioritizes native MT5 AccountRecord over server heuristics", () => {
        expect(
            resolveAccountTradeMode({
                nativeAccountRecord: { demo: false, contest: false, real: true },
                matchedAcc: null,
                serverRecord: { demoEnable: false },
                serverName: "Exness-MT5Real48",
            })
        ).toEqual({
            accountTradeMode: "REAL",
            accountTradeModeSource: "MT5_NATIVE",
        });

        expect(
            resolveAccountTradeMode({
                nativeAccountRecord: { demo: true, contest: false, real: false },
                matchedAcc: null,
                serverRecord: null,
                serverName: "Broker-Live01",
            })
        ).toEqual({
            accountTradeMode: "DEMO",
            accountTradeModeSource: "MT5_NATIVE",
        });
    });

    it("does not fall back to demo when external login is absent from accounts.dat.json", () => {
        expect(
            resolveAccountTradeMode({
                nativeAccountRecord: null,
                matchedAcc: null,
                serverRecord: { demoEnable: false },
                serverName: "Exness-MT5Real48",
            })
        ).toEqual({
            accountTradeMode: "REAL",
            accountTradeModeSource: "SERVER_HEURISTIC",
        });

        expect(
            resolveAccountTradeMode({
                nativeAccountRecord: null,
                matchedAcc: null,
                serverRecord: { demoEnable: false },
                serverName: "Exness-MT5Trial8",
            })
        ).toEqual({
            accountTradeMode: "DEMO",
            accountTradeModeSource: "SERVER_HEURISTIC",
        });
    });
});

describe("reconcileMisclassifiedCloudSyncAccounts", () => {
    beforeEach(() => {
        mockExecuteRaw.mockReset();
    });

    it("updates only CLOUD_WORKER/CLOUD_SYNC DEMO rows that have non-demo servers", async () => {
        mockExecuteRaw.mockResolvedValue(2);

        const count = await reconcileMisclassifiedCloudSyncAccounts();

        expect(count).toBe(2);
        expect(mockExecuteRaw).toHaveBeenCalledTimes(1);
        const callStrings = (mockExecuteRaw.mock.calls[0]?.[0] ?? []) as string[];
        const sql = Array.isArray(callStrings) ? callStrings.join("?") : "";

        expect(sql).toContain('UPDATE "trading_accounts"');
        expect(sql).toContain("SET \"account_type\" = 'REAL'");
        expect(sql).toContain("'CLOUD_WORKER', 'CLOUD_SYNC'");
        expect(sql).toContain("%demo%");
        expect(sql).toContain("%trial%");
        expect(sql).toContain("%contest%");
        expect(sql).toContain("%evaluation%");
    });
});
