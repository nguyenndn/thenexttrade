import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";
import { prisma } from "@/lib/prisma";
import {
    parseAccountsCsv,
    serializeAccountsCsv,
} from "@/lib/ea/github-license-sync.server";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        eALicense: {
            findMany: vi.fn(),
        },
        tradingAccount: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            findMany: vi.fn(),
            update: vi.fn(),
        },
        user: {
            findUnique: vi.fn(),
        },
    },
}));

vi.mock("@/lib/ea/telemetry.server", () => ({
    recordEaProductTelemetry: vi.fn().mockResolvedValue(undefined),
}));

describe("POST /api/ea/license/verify & GitHub CSV Backup", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([]);
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue(null);
        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue(null);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([]);
        vi.mocked(prisma.tradingAccount.update).mockResolvedValue({} as never);
        vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    });

    it("rejects with ACCOUNT_MISMATCH (REVOKED) when License Key of Account A is used on Real Account B", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-1",
            userId: "user-1",
            accountNumber: "1059283",
            broker: "Exness",
            platform: "MT5",
            ibAttribution: "VERIFIED",
            proEntitlement: null,
        } as never);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-License-Key": "TNT-AAAA-BBBB-CCCC",
            },
            body: JSON.stringify({
                accountNumber: "9999999",
                broker: "Exness Technologies Ltd",
                server: "Exness-MT5Real14",
                accountTradeMode: 2, // REAL
                productSlug: "trade-manager",
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.state).toBe("REVOKED");
        expect(json.code).toBe("ACCOUNT_MISMATCH");
        expect(json.expectedAccount).toBeUndefined();
        expect(json.message).not.toContain("1059283");
        expect(json.actualAccount).toBe("9999999");
    });

    it("blocks isDemo spoofing when accountNumber belongs to a known REAL account or REJECTED license", async () => {
        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue({
            id: "ta-real-1",
            broker: "Exness",
            server: "Exness-MT5Real14",
            accountType: "REAL",
        } as never);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-rej",
                userId: "user-1",
                accountNumber: "5556667",
                broker: "Exness",
                status: "REJECTED",
                startDate: null,
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.0.51",
            },
            body: JSON.stringify({
                accountNumber: "5556667",
                broker: "Exness",
                server: "Exness-Trial",
                accountTradeMode: 0, // Spoofed DEMO mode
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.code).not.toBe("DEMO_AUTHORIZED");
    });

    it("rejects when License Key matches accountNumber but account is still PENDING IB approval", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-2",
            userId: "user-1",
            accountNumber: "7748291",
            broker: "Vantage",
            platform: "MT5",
            ibAttribution: "UNKNOWN",
            proEntitlement: null,
        } as never);

        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-2",
                userId: "user-1",
                accountNumber: "7748291",
                broker: "Vantage",
                status: "PENDING",
                startDate: null,
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-License-Key": "TNT-1111-2222-3333",
            },
            body: JSON.stringify({
                accountNumber: "7748291",
                broker: "Vantage",
                server: "VantageInternational-Live",
                accountTradeMode: 2,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.state).toBe("REVOKED");
        expect(json.code).toBe("ACCOUNT_NOT_APPROVED_UNDER_IB");
    });

    it("authorizes (VALID) when License Key matches accountNumber and EALicense is APPROVED", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-1",
            userId: "user-1",
            accountNumber: "1059283",
            broker: "Exness",
            platform: "MT5",
            ibAttribution: "VERIFIED",
            proEntitlement: null,
        } as never);

        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-1",
                userId: "user-1",
                accountNumber: "1059283",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null, // Lifetime
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-License-Key": "TNT-AAAA-BBBB-CCCC",
            },
            body: JSON.stringify({
                accountNumber: "1059283",
                broker: "Exness Technologies Ltd",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                balance: 5000,
                equity: 5120,
                currency: "USD",
                productSlug: "trade-manager",
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.valid).toBe(true);
        expect(json.state).toBe("VALID");
        expect(json.code).toBe("LICENSE_VALID");
        expect(json.expiryDate).toBe("2099-12-31");
    });

    it("does not let payload identity fields replace a stored demo account", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-demo",
            userId: "user-1",
            accountNumber: "1059283",
            broker: "Vantage",
            server: "Vantage-Demo",
            accountType: "PERSONAL",
            platform: "MT5",
            ibAttribution: "VERIFIED",
            proEntitlement: null,
        } as never);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-License-Key": "TNT-AAAA-BBBB-CCCC",
            },
            body: JSON.stringify({
                accountNumber: "1059283",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                balance: 5000,
                currency: "USD",
            }),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect(prisma.tradingAccount.update).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.not.objectContaining({
                    broker: expect.anything(),
                    server: expect.anything(),
                    accountType: expect.anything(),
                }),
            })
        );
    });

    it("does not authorize with an approved license that belongs to another user", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-2",
            userId: "user-1",
            accountNumber: "7748291",
            broker: "Vantage",
            server: "VantageInternational-Live",
            accountType: "PERSONAL",
            platform: "MT5",
            ibAttribution: "UNKNOWN",
            proEntitlement: null,
        } as never);

        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-other-user",
                userId: "user-2",
                accountNumber: "7748291",
                broker: "Vantage",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-License-Key": "TNT-1111-2222-3333",
            },
            body: JSON.stringify({
                accountNumber: "7748291",
                broker: "Vantage",
                server: "VantageInternational-Live",
                accountTradeMode: 2,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.code).toBe("ACCOUNT_NOT_APPROVED_UNDER_IB");
    });

    it.each([
        {
            label: "evaluation",
            server: "Vantage-Evaluation",
            broker: "Vantage",
        },
        {
            label: "trial",
            server: "Vantage-Live",
            broker: "Exness-Trial",
        },
    ])(
        "treats a $label marker as demo even when accountTradeMode is REAL",
        async ({ server, broker }) => {
            vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
                id: "ta-non-live",
                userId: "user-1",
                accountNumber: "7748291",
                broker: "Vantage",
                server: "Vantage-Live",
                accountType: "PERSONAL",
                platform: "MT5",
                ibAttribution: "VERIFIED",
                proEntitlement: null,
            } as never);

            const req = new NextRequest(
                "http://localhost:3500/api/ea/license/verify",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-License-Key": "TNT-AAAA-BBBB-CCCC",
                    },
                    body: JSON.stringify({
                        accountNumber: "7748291",
                        broker,
                        server,
                        accountTradeMode: 2,
                    }),
                }
            );

            const res = await POST(req);
            const json = await res.json();

            expect(res.status).toBe(200);
            expect(json.valid).toBe(true);
            expect(json.code).toBe("LICENSE_VALID");
            expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        }
    );

    it("rejects unapproved DEMO accounts until Admin explicitly approves them", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-demo-pending",
            userId: "user-1",
            accountNumber: "8880001",
            broker: "Exness",
            server: "Exness-MT5Trial",
            accountType: "DEMO",
            platform: "MT5",
            ibAttribution: "UNVERIFIED",
            proEntitlement: null,
        } as never);

        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-demo-pending",
                userId: "user-1",
                accountNumber: "8880001",
                broker: "Exness",
                status: "PENDING",
                startDate: null,
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest(
            "http://localhost:3500/api/ea/license/verify",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-License-Key": "TNT-DEMO-PEND-0001",
                },
                body: JSON.stringify({
                    accountNumber: "8880001",
                    broker: "Exness",
                    server: "Exness-MT5Trial",
                    accountTradeMode: 0,
                }),
            }
        );

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.state).toBe("REVOKED");
        expect(json.code).toBe("ACCOUNT_NOT_APPROVED_UNDER_IB");
    });

    it("rejects mismatched License Key even on DEMO accounts (strict 1-to-1 binding)", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-demo-other",
            userId: "user-1",
            accountNumber: "8880001",
            broker: "Exness",
            server: "Exness-MT5Trial",
            accountType: "DEMO",
            platform: "MT5",
            ibAttribution: "VERIFIED",
            proEntitlement: null,
        } as never);

        const req = new NextRequest(
            "http://localhost:3500/api/ea/license/verify",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-License-Key": "TNT-DEMO-OTHR-0002",
                },
                body: JSON.stringify({
                    accountNumber: "8889999",
                    broker: "Exness",
                    server: "Exness-MT5Trial",
                    accountTradeMode: 0,
                }),
            }
        );

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.code).toBe("ACCOUNT_MISMATCH");
    });

    it("authorizes keyless (accountNumber + broker) request when EALicense is APPROVED", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-keyless-1",
                userId: "user-1",
                accountNumber: "2059283",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.1",
            },
            body: JSON.stringify({
                accountNumber: "2059283",
                broker: "Exness Technologies Ltd",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.valid).toBe(true);
        expect(json.state).toBe("VALID");
        expect(json.code).toBe("LICENSE_VALID");
        expect(json.expiryDate).toBe("2099-12-31");
        expect(prisma.tradingAccount.findUnique).not.toHaveBeenCalled();
    });

    it("authorizes keyless (accountNumber + broker) request via TradingAccount ibAttribution CONFIRMED", async () => {
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-ib-1",
                userId: "user-1",
                broker: "Vantage",
                platform: "MT5",
                ibAttribution: "CONFIRMED",
                proEntitlement: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.2",
            },
            body: JSON.stringify({
                accountNumber: "3059283",
                broker: "Vantage International",
                server: "VantageInternational-Live",
                accountTradeMode: 2,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.valid).toBe(true);
        expect(json.state).toBe("VALID");
        expect(json.code).toBe("LICENSE_VALID");
        expect(json.expiryDate).toBe("2099-12-31");
    });

    it("authorizes keyless (accountNumber + broker) request via active ProEntitlement and blocks expired ProEntitlement", async () => {
        const futureDate = new Date("2028-06-15T00:00:00Z");
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValueOnce([
            {
                id: "ta-pro-active",
                userId: "user-1",
                broker: "Exness",
                platform: "MT5",
                ibAttribution: "UNKNOWN",
                proEntitlement: {
                    status: "ACTIVE",
                    expiresAt: futureDate,
                },
            } as never,
        ]);

        const activeReq = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.3",
            },
            body: JSON.stringify({
                accountNumber: "4059283",
                broker: "Exness",
                server: "Exness-MT5Real8",
                accountTradeMode: 2,
            }),
        });

        const activeRes = await POST(activeReq);
        const activeJson = await activeRes.json();

        expect(activeRes.status).toBe(200);
        expect(activeJson.valid).toBe(true);
        expect(activeJson.expiryDate).toBe("2028-06-15");

        const expiredDate = new Date("2020-01-01T00:00:00Z");
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValueOnce([
            {
                id: "ta-pro-expired",
                userId: "user-1",
                broker: "Exness",
                platform: "MT5",
                ibAttribution: "UNKNOWN",
                proEntitlement: {
                    status: "ACTIVE",
                    expiresAt: expiredDate,
                },
            } as never,
        ]);

        const expiredReq = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.4",
            },
            body: JSON.stringify({
                accountNumber: "4059284",
                broker: "Exness",
                server: "Exness-MT5Real8",
                accountTradeMode: 2,
            }),
        });

        const expiredRes = await POST(expiredReq);
        const expiredJson = await expiredRes.json();

        expect(expiredRes.status).toBe(403);
        expect(expiredJson.valid).toBe(false);
        expect(expiredJson.code).toBe("ACCOUNT_NOT_AUTHORIZED");
    });

    it("rejects keyless request when approved accountNumber is used on a different broker", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-exness",
                userId: "user-1",
                accountNumber: "5059283",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.5",
            },
            body: JSON.stringify({
                accountNumber: "5059283",
                broker: "Vantage",
                server: "VantageInternational-Live",
                accountTradeMode: 2,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.state).toBe("REVOKED");
        expect(json.code).toBe("ACCOUNT_NOT_AUTHORIZED");
        expect(json.message).not.toContain("License Key");
    });

    it("rejects keyless request when EALicense is SUSPENDED or EXPIRED even if TradingAccount is IB-verified", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValueOnce([
            {
                id: "lic-susp",
                userId: "user-1",
                accountNumber: "6059283",
                broker: "Exness",
                status: "SUSPENDED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-susp",
                userId: "user-1",
                broker: "Exness",
                platform: "MT5",
                ibAttribution: "CONFIRMED",
                proEntitlement: null,
            } as never,
        ]);

        const suspReq = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.6",
            },
            body: JSON.stringify({
                accountNumber: "6059283",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
            }),
        });

        const suspRes = await POST(suspReq);
        const suspJson = await suspRes.json();

        expect(suspRes.status).toBe(403);
        expect(suspJson.valid).toBe(false);
        expect(suspJson.code).toBe("LICENSE_REVOKED");
        expect(suspJson.message).toContain("suspended");

        vi.mocked(prisma.eALicense.findMany).mockResolvedValueOnce([
            {
                id: "lic-exp",
                userId: "user-1",
                accountNumber: "6059284",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2025-01-01T00:00:00Z"),
                expiryDate: new Date("2025-12-31T00:00:00Z"),
            } as never,
        ]);

        const expReq = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.7",
            },
            body: JSON.stringify({
                accountNumber: "6059284",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
            }),
        });

        const expRes = await POST(expReq);
        const expJson = await expRes.json();

        expect(expRes.status).toBe(403);
        expect(expJson.valid).toBe(false);
        expect(expJson.code).toBe("LICENSE_REVOKED");
        expect(expJson.message).toContain("expired");
    });

    it("rejects unapproved keyless DEMO account until Admin approves it", async () => {
        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.8",
            },
            body: JSON.stringify({
                accountNumber: "7059283",
                broker: "Exness",
                server: "Exness-MT5Trial",
                accountTradeMode: 0,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.state).toBe("REVOKED");
        expect(json.code).toBe("ACCOUNT_NOT_AUTHORIZED");
        expect(json.message).toContain("Trading Systems");
        expect(json.message).not.toContain("License Key");
    });

    it("authorizes (200 VALID) SYSTEM_DEMO_AUTO license when incoming MT5 payload is DEMO", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-demo-auto-1",
                userId: "user-1",
                accountNumber: "8059283",
                broker: "Exness",
                status: "APPROVED",
                approvedBy: "SYSTEM_DEMO_AUTO",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.9",
            },
            body: JSON.stringify({
                accountNumber: "8059283",
                broker: "Exness",
                server: "Exness-MT5Trial",
                accountTradeMode: 0,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.success).toBe(true);
        expect(json.valid).toBe(true);
        expect(json.state).toBe("VALID");
        expect(json.code).toBe("LICENSE_VALID");
        expect(json.accountNumber).toBe("8059283");
    });

    it("blocks (403 DEMO_ONLY_LICENSE) SYSTEM_DEMO_AUTO license when incoming MT5 payload is REAL", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-demo-auto-2",
                userId: "user-1",
                accountNumber: "8059284",
                broker: "Exness",
                status: "APPROVED",
                approvedBy: "SYSTEM_DEMO_AUTO",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.10",
            },
            body: JSON.stringify({
                accountNumber: "8059284",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.success).toBe(false);
        expect(json.valid).toBe(false);
        expect(json.state).toBe("REVOKED");
        expect(json.code).toBe("DEMO_ONLY_LICENSE");
        expect(json.accountNumber).toBe("8059284");
        expect(json.message).toBe(
            "Account #8059284 is authorized for Demo only. Live accounts require IB approval on Trading Systems."
        );
    });

    it("blocks (403 DEMO_ONLY_LICENSE) legacy key request when approvedAccountLicense is SYSTEM_DEMO_AUTO and payload is REAL", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-demo-auto-key",
            userId: "user-1",
            accountNumber: "8059285",
            broker: "Exness",
            server: "Exness-MT5Trial",
            accountType: "DEMO",
            platform: "MT5",
            ibAttribution: "UNVERIFIED",
            proEntitlement: null,
        } as never);

        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-demo-auto-3",
                userId: "user-1",
                accountNumber: "8059285",
                broker: "Exness",
                status: "APPROVED",
                approvedBy: "SYSTEM_DEMO_AUTO",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-License-Key": "TNT-DEMO-AUTO-8059",
                "x-real-ip": "10.0.1.11",
            },
            body: JSON.stringify({
                accountNumber: "8059285",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.state).toBe("REVOKED");
        expect(json.code).toBe("DEMO_ONLY_LICENSE");
        expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
    });

    it("blocks (403 DEMO_ONLY_LICENSE) keyless matched verified Demo TradingAccount when incoming MT5 payload is REAL", async () => {
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-demo-verified",
                userId: "user-1",
                broker: "Exness",
                server: "Exness-MT5Trial",
                accountType: "DEMO",
                platform: "MT5",
                ibAttribution: "VERIFIED",
                proEntitlement: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.1.12",
            },
            body: JSON.stringify({
                accountNumber: "8059286",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
            }),
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(403);
        expect(json.valid).toBe(false);
        expect(json.state).toBe("REVOKED");
        expect(json.code).toBe("DEMO_ONLY_LICENSE");
        expect(json.accountNumber).toBe("8059286");
    });

    it("preserves existing VIP rows when parsing and serializing GitHub accounts.csv", () => {
        const sampleCsv = [
            "account,start_date,end_date,status,note",
            "2001140658,2024-01-01,2030-12-30,active,VIP Client Current Account",
            "19286871,2024-06-01,2030-12-31,active,VantageReal: @Arynox",
        ].join("\n");

        const map = parseAccountsCsv(sampleCsv);
        expect(map.size).toBe(2);
        // Legacy rows without a broker are keyed by account only.
        expect(map.get("acct::2001140658")?.status).toBe("active");

        map.set("EXNESS::1059283", {
            account: "1059283",
            startDate: "2026-10-19",
            endDate: "2099-12-31",
            status: "active",
            note: "Exness: Trader Kee",
            broker: "Exness",
        });

        const serialized = serializeAccountsCsv(map);
        expect(serialized).toContain(
            "2001140658,2024-01-01,2030-12-30,active,VIP Client Current Account,"
        );
        expect(serialized).toContain(
            "1059283,2026-10-19,2099-12-31,active,Exness: Trader Kee,Exness"
        );
    });

    it("keeps the same login at two brokers as separate CSV rows", () => {
        const sampleCsv = [
            "account,start_date,end_date,status,note,broker",
            "1059283,2026-01-01,2099-12-31,active,Exness,Exness",
            "1059283,2026-01-01,2099-12-31,active,Vantage,Vantage",
        ].join("\n");

        const map = parseAccountsCsv(sampleCsv);
        expect(map.size).toBe(2);
        expect(map.get("EXNESS::1059283")?.broker).toBe("Exness");
        expect(map.get("VANTAGE::1059283")?.broker).toBe("Vantage");
    });
});
