import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AccountStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
    executeGsnSheetOperation,
    formatSheetExpiryDate,
    formatSheetStartDay,
    isGsnSheetSyncConfigured,
    resolveSheetAccountType,
    syncAllLicensesToGsnSheet,
} from "./gsn-sheet-license-sync.server";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        eALicense: {
            findMany: vi.fn(),
        },
        tradingAccount: {
            findMany: vi.fn(),
        },
        profile: {
            findUnique: vi.fn(),
            findMany: vi.fn(),
        },
        vipRequest: {
            findFirst: vi.fn(),
            findMany: vi.fn(),
        },
    },
}));

describe("gsn-sheet-license-sync.server", () => {
    const originalEnv = { ...process.env };

    beforeEach(() => {
        vi.clearAllMocks();
        process.env = { ...originalEnv };
    });

    afterEach(() => {
        process.env = originalEnv;
        vi.restoreAllMocks();
    });

    describe("resolveSheetAccountType", () => {
        it("honors explicit REAL / DEMO override first", () => {
            expect(
                resolveSheetAccountType({
                    explicitType: "DEMO",
                    accountType: "REAL",
                    server: "Exness-MT5Real14",
                })
            ).toBe("DEMO");

            expect(
                resolveSheetAccountType({
                    explicitType: "REAL",
                    accountType: "DEMO",
                    server: "Exness-MT5Trial",
                })
            ).toBe("REAL");
        });

        it("auto-detects DEMO from accountType, server, or broker markers", () => {
            expect(
                resolveSheetAccountType({
                    accountType: "PERSONAL",
                    server: "VantageInternational-Demo",
                    broker: "Vantage",
                })
            ).toBe("DEMO");

            expect(
                resolveSheetAccountType({
                    accountType: "DEMO",
                    server: "Exness-MT5",
                    broker: "Exness",
                })
            ).toBe("DEMO");

            expect(
                resolveSheetAccountType({
                    accountType: "PERSONAL",
                    server: "Exness-MT5Real14",
                    broker: "Exness",
                })
            ).toBe("REAL");
        });
    });

    describe("formatSheetExpiryDate", () => {
        it("returns blank string for Lifetime IB (null, undefined, empty, or >= 2040 sentinels)", () => {
            expect(formatSheetExpiryDate(null)).toBe("");
            expect(formatSheetExpiryDate(undefined)).toBe("");
            expect(formatSheetExpiryDate("")).toBe("");
            expect(formatSheetExpiryDate("2040-12-31")).toBe("");
            expect(formatSheetExpiryDate("2099-12-31")).toBe("");
            expect(
                formatSheetExpiryDate(new Date("2040-12-31T23:59:59.000Z"))
            ).toBe("");
        });

        it("preserves explicit finite expiry dates before 2040", () => {
            expect(formatSheetExpiryDate("2027-06-30")).toBe("2027-06-30");
            expect(
                formatSheetExpiryDate(new Date("2027-11-15T10:00:00.000Z"))
            ).toBe("2027-11-15");
        });
    });

    describe("formatSheetStartDay", () => {
        it("keeps YYYY-MM-DD strings intact and defaults empty to 2026-12-01", () => {
            expect(formatSheetStartDay("2026-11-30")).toBe("2026-11-30");
            expect(formatSheetStartDay(undefined)).toBe("2026-12-01");
            expect(formatSheetStartDay(null)).toBe("2026-12-01");
        });
    });

    describe("executeGsnSheetOperation", () => {
        it("skips gracefully when webhook URL or secret is not configured", async () => {
            delete process.env.GSN_SHEET_WEBHOOK_URL;
            delete process.env.GSN_SHEET_WEBHOOK_SECRET;

            expect(isGsnSheetSyncConfigured()).toBe(false);
            const result = await executeGsnSheetOperation({
                type: "upsert",
                accountNumber: "253151099",
                accountType: "REAL",
            });

            expect(result.success).toBe(false);
            expect(result.synced).toBe(false);
            expect(result.skipped).toBe(true);
        });

        it("sends upsert payload with blank expiryDate for Lifetime licenses", async () => {
            process.env.GSN_SHEET_AUTO_SYNC_ENABLED = "true";
            process.env.GSN_SHEET_WEBHOOK_URL =
                "https://script.google.com/macros/s/test-deploy/exec";
            process.env.GSN_SHEET_WEBHOOK_SECRET = "sec_12345";

            const fetchMock = vi.fn().mockResolvedValue({
                status: 200,
                text: async () =>
                    JSON.stringify({
                        ok: true,
                        action: "upsert",
                        mode: "inserted",
                        row: 125,
                        section: "DEMO",
                    }),
            });
            vi.stubGlobal("fetch", fetchMock);

            const res = await executeGsnSheetOperation({
                type: "upsert",
                accountNumber: "999999001",
                accountType: "DEMO",
                startDay: "2026-12-01",
                expiryDate: "",
                note: "Approved via Web",
                name: "@kee",
                broker: "EXNESS",
            });

            expect(res.success).toBe(true);
            expect(res.synced).toBe(true);
            expect(res.row).toBe(125);
            expect(res.section).toBe("DEMO");

            expect(fetchMock).toHaveBeenCalledTimes(1);
            const [, init] = fetchMock.mock.calls[0] as [
                string,
                RequestInit,
            ];
            expect(init.method).toBe("POST");
            expect(init.redirect).toBe("follow");
            const sentBody = JSON.parse(String(init.body));
            expect(sentBody).toMatchObject({
                secret: "sec_12345",
                action: "upsert",
                accountNumber: "999999001",
                accountType: "DEMO",
                status: true,
                startDay: "2026-12-01",
                expiryDate: "",
                broker: "EXNESS",
            });
        });

        it("sends revoke payload and does not retry UNAUTHORIZED responses", async () => {
            process.env.GSN_SHEET_AUTO_SYNC_ENABLED = "true";
            process.env.GSN_SHEET_WEBHOOK_URL =
                "https://script.google.com/macros/s/test-deploy/exec";
            process.env.GSN_SHEET_WEBHOOK_SECRET = "bad_secret";

            const fetchMock = vi.fn().mockResolvedValue({
                status: 200,
                text: async () =>
                    JSON.stringify({
                        ok: false,
                        code: "UNAUTHORIZED",
                        message: "Invalid webhook secret.",
                    }),
            });
            vi.stubGlobal("fetch", fetchMock);

            const res = await executeGsnSheetOperation({
                type: "revoke",
                accountNumber: "253151099",
                note: "Suspended by Admin",
            });

            expect(res.success).toBe(false);
            expect(res.synced).toBe(false);
            expect(res.error).toContain("UNAUTHORIZED");
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it("sends delete payload and handles successful delete response", async () => {
            process.env.GSN_SHEET_AUTO_SYNC_ENABLED = "true";
            process.env.GSN_SHEET_WEBHOOK_URL =
                "https://script.google.com/macros/s/test-deploy/exec";
            process.env.GSN_SHEET_WEBHOOK_SECRET = "sec_12345";

            const fetchMock = vi.fn().mockResolvedValue({
                status: 200,
                text: async () =>
                    JSON.stringify({
                        ok: true,
                        action: "delete",
                        found: true,
                        deleted: true,
                        row: 18,
                        section: "DEMO",
                        accountNumber: "999999001",
                    }),
            });
            vi.stubGlobal("fetch", fetchMock);

            const res = await executeGsnSheetOperation({
                type: "delete",
                accountNumber: "999999001",
                broker: "EXNESS",
                note: "Trading account deleted by user",
            });

            expect(res.success).toBe(true);
            expect(res.synced).toBe(true);
            expect(res.deleted).toBe(true);
            expect(res.row).toBe(18);
            expect(res.section).toBe("DEMO");

            expect(fetchMock).toHaveBeenCalledTimes(1);
            const [, init] = fetchMock.mock.calls[0] as [
                string,
                RequestInit,
            ];
            const sentBody = JSON.parse(String(init.body));
            expect(sentBody).toMatchObject({
                secret: "sec_12345",
                action: "delete",
                accountNumber: "999999001",
                broker: "EXNESS",
                note: "Trading account deleted by user",
            });
        });

        it("falls back to revoke when GAS returns UNSUPPORTED_ACTION for delete", async () => {
            process.env.GSN_SHEET_AUTO_SYNC_ENABLED = "true";
            process.env.GSN_SHEET_WEBHOOK_URL =
                "https://script.google.com/macros/s/test-deploy/exec";
            process.env.GSN_SHEET_WEBHOOK_SECRET = "sec_12345";

            const fetchMock = vi
                .fn()
                .mockResolvedValueOnce({
                    status: 200,
                    text: async () =>
                        JSON.stringify({
                            ok: false,
                            code: "UNSUPPORTED_ACTION",
                            message:
                                "Supported actions: upsert, revoke, check, batch_sync",
                        }),
                })
                .mockResolvedValueOnce({
                    status: 200,
                    text: async () =>
                        JSON.stringify({
                            ok: true,
                            action: "revoke",
                            found: true,
                            row: 18,
                            section: "DEMO",
                            accountNumber: "999999001",
                            status: false,
                        }),
                });
            vi.stubGlobal("fetch", fetchMock);

            const res = await executeGsnSheetOperation({
                type: "delete",
                accountNumber: "999999001",
                broker: "EXNESS",
            });

            expect(res.success).toBe(true);
            expect(res.synced).toBe(true);
            expect(res.row).toBe(18);
            expect(res.section).toBe("DEMO");

            expect(fetchMock).toHaveBeenCalledTimes(2);
            const [, firstInit] = fetchMock.mock.calls[0] as [
                string,
                RequestInit,
            ];
            const [, secondInit] = fetchMock.mock.calls[1] as [
                string,
                RequestInit,
            ];
            expect(JSON.parse(String(firstInit.body))).toMatchObject({
                action: "delete",
                accountNumber: "999999001",
                broker: "EXNESS",
                note: "Deleted via TheNextTrade",
            });
            expect(JSON.parse(String(secondInit.body))).toMatchObject({
                action: "revoke",
                accountNumber: "999999001",
                note: "Deleted via TheNextTrade",
            });
        });
    });

    describe("syncAllLicensesToGsnSheet", () => {
        it("writes unified Approved via TheNextTrade note with REAL/DEMO and prioritizes @telegramId in Column F name", async () => {
            process.env.GSN_SHEET_AUTO_SYNC_ENABLED = "true";
            process.env.GSN_SHEET_WEBHOOK_URL =
                "https://script.google.com/macros/s/test-deploy/exec";
            process.env.GSN_SHEET_WEBHOOK_SECRET = "sec_12345";

            vi.mocked(prisma.eALicense.findMany).mockResolvedValueOnce([
                {
                    id: "lic-1",
                    userId: "user-1",
                    accountNumber: "253151099",
                    broker: "Exness",
                    status: AccountStatus.APPROVED,
                    expiryDate: null,
                    note: "Legacy Admin Note",
                    rejectReason: null,
                    user: {
                        name: "Alice Trader",
                        email: "alice@example.com",
                        profile: {
                            telegramId: "https://t.me/alice_tg/",
                            username: "@alice_handle",
                        },
                    },
                },
                {
                    id: "lic-2",
                    userId: "user-2",
                    accountNumber: "253151100",
                    broker: "Exness",
                    status: AccountStatus.APPROVED,
                    expiryDate: null,
                    note: null,
                    rejectReason: null,
                    user: {
                        name: null,
                        email: "bob@example.com",
                        profile: {
                            telegramId: null,
                            username: "bob_handle",
                        },
                    },
                },
                {
                    id: "lic-3",
                    userId: "user-3",
                    accountNumber: "253151101",
                    broker: "Vantage",
                    status: AccountStatus.APPROVED,
                    expiryDate: null,
                    note: null,
                    rejectReason: null,
                    user: {
                        name: "Charlie NoTG",
                        email: "charlie@example.com",
                        profile: {
                            telegramId: null,
                            username: "charlie_web",
                        },
                    },
                },
            ] as never);

            vi.mocked(prisma.tradingAccount.findMany).mockResolvedValueOnce([
                {
                    userId: "user-1",
                    accountNumber: "253151099",
                    broker: "Exness",
                    accountType: "PERSONAL",
                    server: "Exness-MT5Real14",
                },
                {
                    userId: "user-2",
                    accountNumber: "253151100",
                    broker: "Exness",
                    accountType: "DEMO",
                    server: "Exness-MT5Trial",
                },
                {
                    userId: "user-3",
                    accountNumber: "253151101",
                    broker: "Vantage",
                    accountType: "REAL",
                    server: "VantageInternational-Live",
                },
            ] as never);

            vi.mocked(prisma.vipRequest.findMany).mockResolvedValueOnce([
                {
                    userId: "user-2",
                    telegramId: "@bob_from_vip",
                },
            ] as never);

            const fetchMock = vi.fn().mockResolvedValue({
                status: 200,
                text: async () =>
                    JSON.stringify({
                        ok: true,
                        action: "batch_sync",
                        inserted: 3,
                    }),
            });
            vi.stubGlobal("fetch", fetchMock);

            const res = await syncAllLicensesToGsnSheet();

            expect(res).toEqual({ success: true, synced: true });
            expect(prisma.eALicense.findMany).toHaveBeenCalledWith({
                include: {
                    user: {
                        select: {
                            name: true,
                            email: true,
                            profile: {
                                select: {
                                    telegramId: true,
                                    username: true,
                                },
                            },
                        },
                    },
                },
                orderBy: { createdAt: "asc" },
            });

            expect(fetchMock).toHaveBeenCalledTimes(1);
            const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
            const payload = JSON.parse(String(init.body)) as {
                action: string;
                items: Array<Record<string, unknown>>;
            };

            expect(payload.action).toBe("batch_sync");
            expect(payload.items).toHaveLength(3);
            expect(payload.items[0]).toMatchObject({
                action: "upsert",
                accountNumber: "253151099",
                accountType: "REAL",
                startDay: "2026-12-01",
                name: "'@alice_tg",
                note: "Approved via TheNextTrade | REAL | TG: @alice_tg | User: @alice_handle",
                broker: "Exness",
            });
            expect(payload.items[1]).toMatchObject({
                action: "upsert",
                accountNumber: "253151100",
                accountType: "DEMO",
                startDay: "2026-12-01",
                name: "'@bob_from_vip",
                note: "Approved via TheNextTrade | DEMO | TG: @bob_from_vip | User: @bob_handle",
                broker: "Exness",
            });
            expect(payload.items[2]).toMatchObject({
                action: "upsert",
                accountNumber: "253151101",
                accountType: "REAL",
                startDay: "2026-12-01",
                name: "Charlie NoTG",
                note: "Approved via TheNextTrade | REAL | User: @charlie_web",
                broker: "Vantage",
            });
        });
    });
});
