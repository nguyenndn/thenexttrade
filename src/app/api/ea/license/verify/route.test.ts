import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";
import { prisma } from "@/lib/prisma";
import { recordEaProductTelemetry } from "@/lib/ea/telemetry.server";
import {
    computeEaTelemetrySignature,
    EA_TELEMETRY_NONCE_HEADER,
    EA_TELEMETRY_SIGNATURE_HEADER,
    EA_TELEMETRY_TIMESTAMP_HEADER,
} from "@/lib/ea/telemetry-hmac.server";
import {
    parseAccountsCsv,
    serializeAccountsCsv,
} from "@/lib/ea/github-license-sync.server";

const TEST_HMAC_SECRET = "test-ea-telemetry-hmac-secret-32bytes";

function buildSignedVerifyRequest(params: {
    body: Record<string, unknown>;
    ip: string;
    secret?: string;
    timestampSec?: number;
    signatureOverride?: string;
    nonce?: string;
}) {
    const rawBody = JSON.stringify(params.body);
    const ts = String(
        params.timestampSec ?? Math.floor(Date.now() / 1000)
    );
    const sig =
        params.signatureOverride ??
        computeEaTelemetrySignature(
            params.secret ?? TEST_HMAC_SECRET,
            ts,
            rawBody
        );

    return new NextRequest("http://localhost:3500/api/ea/license/verify", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "x-real-ip": params.ip,
            [EA_TELEMETRY_TIMESTAMP_HEADER]: ts,
            [EA_TELEMETRY_SIGNATURE_HEADER]: sig,
            ...(params.nonce
                ? { [EA_TELEMETRY_NONCE_HEADER]: params.nonce }
                : {}),
        },
        body: rawBody,
    });
}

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
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", "");
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET_PREVIOUS", "");
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([]);
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue(null);
        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue(null);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([]);
        vi.mocked(prisma.tradingAccount.update).mockResolvedValue({} as never);
        vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    });

    afterEach(() => {
        vi.unstubAllEnvs();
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

    it("records presence-only telemetry on keyless approvedEaLicense with matching TradingAccount (never writes balance/equity/currency/status)", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-pres-1",
                userId: "user-pres-1",
                accountNumber: "9100001",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-pres-1",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.2.1",
            },
            body: JSON.stringify({
                accountNumber: "9100001",
                broker: "Exness Technologies Ltd",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                productSlug: "goldscalperninja",
                eaName: "GoldScalperNinja",
                eaVersion: "v2.5.12345678901234567890",
                platform: "MT5",
                balance: 999999,
                equity: 999999,
                currency: "USD",
            }),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);

        expect(prisma.tradingAccount.update).toHaveBeenCalledTimes(1);
        const updateCall = vi.mocked(prisma.tradingAccount.update).mock.calls[0][0];
        expect(updateCall.where).toEqual({ id: "ta-pres-1" });
        expect(updateCall.data.lastHeartbeat).toBeInstanceOf(Date);
        expect(updateCall.data.eaVersion).toBe("v2.5.123456789012345");
        expect(updateCall.data.eaVersion).toHaveLength(20);
        expect(updateCall.data).not.toHaveProperty("balance");
        expect(updateCall.data).not.toHaveProperty("equity");
        expect(updateCall.data).not.toHaveProperty("currency");
        expect(updateCall.data).not.toHaveProperty("status");
        expect(updateCall.data).not.toHaveProperty("broker");
        expect(updateCall.data).not.toHaveProperty("server");
        expect(updateCall.data).not.toHaveProperty("accountType");

        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "user-pres-1",
                tradingAccountId: "ta-pres-1",
                accountNumber: "9100001",
                eventType: "HEARTBEAT",
                productSlug: "goldscalperninja",
                eaName: "GoldScalperNinja",
                eaVersion: "v2.5.12345678901234567890",
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
                skipCapitalSnapshot: true,
            })
        );
        const telemetryArg = vi.mocked(recordEaProductTelemetry).mock.calls[0][0];
        expect(telemetryArg.balance).toBeUndefined();
        expect(telemetryArg.equity).toBeUndefined();
        expect(telemetryArg.currency).toBeUndefined();
    });

    it("records user-scoped telemetry with tradingAccountId: null on keyless approvedEaLicense when no TradingAccount matches", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-pres-2",
                userId: "user-pres-2",
                accountNumber: "9100002",
                broker: "Vantage",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.2.2",
            },
            body: JSON.stringify({
                accountNumber: "9100002",
                broker: "Vantage",
                server: "VantageInternational-Live",
                accountTradeMode: 2,
                productSlug: "snr-system",
                eaVersion: "1.2.0",
            }),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "user-pres-2",
                tradingAccountId: null,
                accountNumber: "9100002",
                eventType: "HEARTBEAT",
                productSlug: "snr-system",
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
                skipCapitalSnapshot: true,
            })
        );
    });

    it("records presence-only telemetry on keyless verifiedTradingAccount (no balance/equity/status writes)", async () => {
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-verified-pres",
                userId: "user-verified-1",
                broker: "Exness",
                server: "Exness-MT5Real8",
                accountType: "REAL",
                platform: "MT5",
                ibAttribution: "VERIFIED",
                proEntitlement: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.2.3",
            },
            body: JSON.stringify({
                accountNumber: "9100003",
                broker: "Exness",
                server: "Exness-MT5Real8",
                accountTradeMode: 2,
                productSlug: "trade-manager",
                eaVersion: "3.1.0",
                balance: 50000,
                equity: 51000,
                currency: "USD",
            }),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);

        expect(prisma.tradingAccount.update).toHaveBeenCalledTimes(1);
        const updateCall = vi.mocked(prisma.tradingAccount.update).mock.calls[0][0];
        expect(updateCall.where).toEqual({ id: "ta-verified-pres" });
        expect(updateCall.data).toEqual({
            lastHeartbeat: expect.any(Date),
            eaVersion: "3.1.0",
        });
        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "user-verified-1",
                tradingAccountId: "ta-verified-pres",
                productSlug: "trade-manager",
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
                skipCapitalSnapshot: true,
            })
        );
    });

    it("skips TradingAccount update when a keyless Demo payload targets a stored REAL account, but still records telemetry", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-pres-real",
                userId: "user-pres-real",
                accountNumber: "9100004",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-pres-real",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-real-ip": "10.0.2.4",
            },
            body: JSON.stringify({
                accountNumber: "9100004",
                broker: "Exness",
                server: "Exness-MT5Trial",
                accountTradeMode: 0, // Demo payload targeting REAL account
                productSlug: "shadow-matrix",
            }),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "user-pres-real",
                tradingAccountId: "ta-pres-real",
                productSlug: "shadow-matrix",
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
                skipCapitalSnapshot: true,
            })
        );
    });

    it("records presence-only telemetry on User.syncApiKey without writing balance/equity/status", async () => {
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            id: "user-sync-key-1",
        } as never);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-sync-key-1",
                broker: "Exness",
                server: "Exness-MT5Real10",
                accountType: "REAL",
                platform: "MT5",
                ibAttribution: "VERIFIED",
                proEntitlement: null,
            } as never,
        ]);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Sync-Key": "TNT-USER-SYNC-9999",
                "x-real-ip": "10.0.2.5",
            },
            body: JSON.stringify({
                accountNumber: "9100005",
                broker: "Exness",
                server: "Exness-MT5Real10",
                accountTradeMode: 2,
                productSlug: "trade-manager",
                eaVersion: "3.0.1",
                balance: 88888,
                equity: 88888,
                currency: "USD",
            }),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect(prisma.tradingAccount.update).toHaveBeenCalledWith({
            where: { id: "ta-sync-key-1" },
            data: {
                lastHeartbeat: expect.any(Date),
                eaVersion: "3.0.1",
            },
        });
        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "user-sync-key-1",
                tradingAccountId: "ta-sync-key-1",
                productSlug: "trade-manager",
                syncSource: "EA_LICENSE_VERIFY",
                skipCapitalSnapshot: true,
            })
        );
    });

    it("does not downgrade stored Cent (USC) currency to USD on legacy TradingAccount.apiKey verify", async () => {
        vi.mocked(prisma.tradingAccount.findUnique).mockResolvedValue({
            id: "ta-cent-legacy",
            userId: "user-cent-1",
            accountNumber: "9100006",
            broker: "Exness",
            server: "Exness-MT5RealCent1",
            currency: "USC",
            accountType: "REAL",
            platform: "MT5",
            ibAttribution: "VERIFIED",
            proEntitlement: null,
        } as never);

        const req = new NextRequest("http://localhost:3500/api/ea/license/verify", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-License-Key": "TNT-CENT-LEG-0006",
                "x-real-ip": "10.0.2.6",
            },
            body: JSON.stringify({
                accountNumber: "9100006",
                broker: "Exness",
                server: "Exness-MT5RealCent1",
                accountTradeMode: 2,
                balance: 150000,
                equity: 150000,
                currency: "USD",
                productSlug: "goldscalperninja",
            }),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect(prisma.tradingAccount.update).toHaveBeenCalledTimes(1);
        const updateData = vi.mocked(prisma.tradingAccount.update).mock.calls[0][0].data;
        expect(updateData.currency).toBe("USC");
    });

    it("writes signed balance/equity/currency and promotes PENDING status on valid HMAC keyless approvedEaLicense", async () => {
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", TEST_HMAC_SECRET);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-hmac-1",
                userId: "user-hmac-1",
                accountNumber: "9200001",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-hmac-1",
                broker: "Exness",
                server: "Exness-MT5Real14",
                currency: null,
                status: "PENDING",
                lastSync: null,
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const req = buildSignedVerifyRequest({
            ip: "10.0.3.1",
            body: {
                accountNumber: "9200001",
                broker: "Exness Technologies Ltd",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                productSlug: "goldscalperninja",
                eaName: "GoldScalperNinja",
                eaVersion: "v3.2.0",
                platform: "MT5",
                balance: 12500.5,
                equity: 12750.25,
                currency: "usd",
            },
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.valid).toBe(true);
        expect(json.code).toBe("LICENSE_VALID");
        expect(json.telemetrySigned).toBe(true);

        expect(prisma.tradingAccount.update).toHaveBeenCalledTimes(1);
        const updateCall = vi.mocked(prisma.tradingAccount.update).mock.calls[0][0];
        expect(updateCall.where).toEqual({ id: "ta-hmac-1" });
        expect(updateCall.data).toEqual({
            lastHeartbeat: expect.any(Date),
            eaVersion: "v3.2.0",
            balance: 12500.5,
            equity: 12750.25,
            currency: "USD",
            status: "CONNECTED",
        });

        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "user-hmac-1",
                tradingAccountId: "ta-hmac-1",
                accountNumber: "9200001",
                balance: 12500.5,
                equity: 12750.25,
                currency: "USD",
                syncSource: "EA_LICENSE_VERIFY_HMAC",
                skipCapitalSnapshot: false,
            })
        );
    });

    it("keeps presence-only writes when valid HMAC targets an account with fresh Cloud Sync (<24h)", async () => {
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", TEST_HMAC_SECRET);
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-hmac-2",
                userId: "user-hmac-2",
                accountNumber: "9200002",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-hmac-2",
                broker: "Exness",
                server: "Exness-MT5Real14",
                currency: "USD",
                status: "PENDING",
                lastSync: oneHourAgo,
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const req = buildSignedVerifyRequest({
            ip: "10.0.3.2",
            body: {
                accountNumber: "9200002",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                productSlug: "goldscalperninja",
                eaVersion: "v3.2.1",
                balance: 50000,
                equity: 51000,
                currency: "EUR",
            },
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.valid).toBe(true);
        expect(json.telemetrySigned).toBe(true);

        expect(prisma.tradingAccount.update).toHaveBeenCalledTimes(1);
        const updateData = vi.mocked(prisma.tradingAccount.update).mock.calls[0][0].data;
        expect(updateData).toEqual({
            lastHeartbeat: expect.any(Date),
            eaVersion: "v3.2.1",
        });

        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "user-hmac-2",
                tradingAccountId: "ta-hmac-2",
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
                skipCapitalSnapshot: true,
            })
        );
        const telemetryArg = vi.mocked(recordEaProductTelemetry).mock.calls[0][0];
        expect(telemetryArg.balance).toBeUndefined();
        expect(telemetryArg.equity).toBeUndefined();
        expect(telemetryArg.currency).toBeUndefined();
    });

    it("returns read-only 200 LICENSE_VALID with telemetrySigned: false and skips DB writes on invalid or expired HMAC when HMAC secret is configured", async () => {
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", TEST_HMAC_SECRET);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-hmac-3",
                userId: "user-hmac-3",
                accountNumber: "9200003",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-hmac-3",
                broker: "Exness",
                server: "Exness-MT5Real14",
                currency: "USD",
                status: "PENDING",
                lastSync: null,
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        // Case 1: Tampered signature
        const tamperedReq = buildSignedVerifyRequest({
            ip: "10.0.3.3",
            body: {
                accountNumber: "9200003",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                eaVersion: "v3.2.2",
                balance: 99999,
                equity: 99999,
                currency: "EUR",
            },
            signatureOverride: "0".repeat(64),
        });

        const tamperedRes = await POST(tamperedReq);
        const tamperedJson = await tamperedRes.json();

        expect(tamperedRes.status).toBe(200);
        expect(tamperedJson.valid).toBe(true);
        expect(tamperedJson.code).toBe("LICENSE_VALID");
        expect(tamperedJson.telemetrySigned).toBe(false);
        expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        expect(recordEaProductTelemetry).not.toHaveBeenCalled();

        // Case 2: Expired timestamp (>5 min old)
        const expiredReq = buildSignedVerifyRequest({
            ip: "10.0.3.3",
            timestampSec: Math.floor(Date.now() / 1000) - 600,
            body: {
                accountNumber: "9200003",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                eaVersion: "v3.2.2",
                balance: 88888,
                equity: 88888,
                currency: "EUR",
            },
        });

        const expiredRes = await POST(expiredReq);
        const expiredJson = await expiredRes.json();

        expect(expiredRes.status).toBe(200);
        expect(expiredJson.valid).toBe(true);
        expect(expiredJson.code).toBe("LICENSE_VALID");
        expect(expiredJson.telemetrySigned).toBe(false);
        expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        expect(recordEaProductTelemetry).not.toHaveBeenCalled();
    });

    it("does not downgrade stored Cent (USC) currency to USD on valid HMAC keyless verify", async () => {
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", TEST_HMAC_SECRET);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-hmac-4",
                userId: "user-hmac-4",
                accountNumber: "9200004",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-hmac-4",
                broker: "Exness",
                server: "Exness-MT5Real14",
                currency: "USC",
                status: "CONNECTED",
                lastSync: null,
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const req = buildSignedVerifyRequest({
            ip: "10.0.3.4",
            body: {
                accountNumber: "9200004",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                eaVersion: "v3.2.3",
                balance: 250000,
                equity: 252000,
                currency: "USD",
            },
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.telemetrySigned).toBe(true);

        const updateData = vi.mocked(prisma.tradingAccount.update).mock.calls[0][0].data;
        expect(updateData.balance).toBe(250000);
        expect(updateData.equity).toBe(252000);
        expect(updateData).not.toHaveProperty("currency");
        expect(updateData).not.toHaveProperty("status");

        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                currency: "USC",
                balance: 250000,
                equity: 252000,
                syncSource: "EA_LICENSE_VERIFY_HMAC",
                skipCapitalSnapshot: false,
            })
        );
    });

    it("ignores out-of-range balance/equity on valid HMAC while still updating presence", async () => {
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", TEST_HMAC_SECRET);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-hmac-5",
                userId: "user-hmac-5",
                accountNumber: "9200005",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-hmac-5",
                broker: "Exness",
                server: "Exness-MT5Real14",
                currency: "USD",
                status: "CONNECTED",
                lastSync: null,
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const req = buildSignedVerifyRequest({
            ip: "10.0.3.5",
            body: {
                accountNumber: "9200005",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                eaVersion: "v3.2.4",
                balance: -50,
                equity: 999_999_999,
            },
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.telemetrySigned).toBe(true);

        const updateData = vi.mocked(prisma.tradingAccount.update).mock.calls[0][0].data;
        expect(updateData).toEqual({
            lastHeartbeat: expect.any(Date),
            eaVersion: "v3.2.4",
        });
        expect(updateData).not.toHaveProperty("balance");
        expect(updateData).not.toHaveProperty("equity");

        const telemetryArg = vi.mocked(recordEaProductTelemetry).mock.calls[0][0];
        expect(telemetryArg.balance).toBeUndefined();
        expect(telemetryArg.equity).toBeUndefined();
        expect(telemetryArg.skipCapitalSnapshot).toBe(false);
    });

    it("does not promote SUSPENDED account status to CONNECTED on valid HMAC verify", async () => {
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", TEST_HMAC_SECRET);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-hmac-6",
                userId: "user-hmac-6",
                accountNumber: "9200006",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-hmac-6",
                broker: "Exness",
                server: "Exness-MT5Real14",
                currency: "USD",
                status: "SUSPENDED",
                lastSync: null,
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const req = buildSignedVerifyRequest({
            ip: "10.0.3.6",
            body: {
                accountNumber: "9200006",
                broker: "Exness",
                server: "Exness-MT5Real14",
                accountTradeMode: 2,
                eaVersion: "v3.2.5",
                balance: 4200,
                equity: 4180,
                currency: "USD",
            },
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.telemetrySigned).toBe(true);

        const updateData = vi.mocked(prisma.tradingAccount.update).mock.calls[0][0].data;
        expect(updateData.balance).toBe(4200);
        expect(updateData.equity).toBe(4180);
        expect(updateData).not.toHaveProperty("status");
    });

    it("writes signed balance/equity/currency and captures snapshot on valid HMAC keyless verifiedTradingAccount", async () => {
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", TEST_HMAC_SECRET);
        const staleSync = new Date(Date.now() - 48 * 60 * 60 * 1000);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-hmac-7",
                userId: "user-hmac-7",
                broker: "Vantage",
                server: "VantageInternational-Live",
                currency: null,
                status: "DISCONNECTED",
                lastSync: staleSync,
                accountType: "REAL",
                platform: "MT5",
                ibAttribution: "VERIFIED",
                proEntitlement: null,
            } as never,
        ]);

        const req = buildSignedVerifyRequest({
            ip: "10.0.3.7",
            body: {
                accountNumber: "9200007",
                broker: "Vantage International",
                server: "VantageInternational-Live",
                accountTradeMode: 2,
                productSlug: "trade-manager",
                eaVersion: "v3.3.0",
                balance: 18500,
                equity: 18920.75,
                currency: "EUR",
            },
        });

        const res = await POST(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.valid).toBe(true);
        expect(json.code).toBe("LICENSE_VALID");
        expect(json.telemetrySigned).toBe(true);

        expect(prisma.tradingAccount.update).toHaveBeenCalledTimes(1);
        expect(
            vi.mocked(prisma.tradingAccount.update).mock.calls[0][0]
        ).toEqual({
            where: { id: "ta-hmac-7" },
            data: {
                lastHeartbeat: expect.any(Date),
                eaVersion: "v3.3.0",
                balance: 18500,
                equity: 18920.75,
                currency: "EUR",
                status: "CONNECTED",
            },
        });

        expect(recordEaProductTelemetry).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "user-hmac-7",
                tradingAccountId: "ta-hmac-7",
                accountNumber: "9200007",
                balance: 18500,
                equity: 18920.75,
                currency: "EUR",
                syncSource: "EA_LICENSE_VERIFY_HMAC",
                skipCapitalSnapshot: false,
            })
        );
    });

    it("never writes presence telemetry or mutates TradingAccount on GET /api/ea/license/verify", async () => {
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-get-1",
                userId: "user-get-1",
                accountNumber: "9200008",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-get-1",
                broker: "Exness",
                server: "Exness-MT5Real14",
                currency: "USD",
                status: "PENDING",
                lastSync: null,
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const req = new NextRequest(
            "http://localhost:3500/api/ea/license/verify?accountNumber=9200008&broker=Exness&server=Exness-MT5Real14&accountTradeMode=2",
            {
                method: "GET",
                headers: { "x-real-ip": "10.0.3.8" },
            }
        );

        const res = await GET(req);
        const json = await res.json();

        expect(res.status).toBe(200);
        expect(json.valid).toBe(true);
        expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
        expect(recordEaProductTelemetry).not.toHaveBeenCalled();
    });

    it("rejects replayed X-EA-Nonce with 401 when HMAC is valid", async () => {
        vi.stubEnv("EA_TELEMETRY_HMAC_SECRET", TEST_HMAC_SECRET);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([
            {
                id: "lic-nonce-1",
                userId: "user-nonce-1",
                accountNumber: "9200009",
                broker: "Exness",
                status: "APPROVED",
                startDate: new Date("2026-01-01T00:00:00Z"),
                expiryDate: null,
            } as never,
        ]);
        vi.mocked(prisma.tradingAccount.findMany).mockResolvedValue([
            {
                id: "ta-nonce-1",
                broker: "Exness",
                server: "Exness-MT5Real14",
                currency: "USD",
                status: "CONNECTED",
                lastSync: null,
                accountType: "REAL",
                platform: "MT5",
            } as never,
        ]);

        const nonce = `replay-test-${Date.now()}`;
        const body = {
            accountNumber: "9200009",
            broker: "Exness",
            server: "Exness-MT5Real14",
            accountTradeMode: 2,
            balance: 1000,
            equity: 1000,
        };

        const firstRes = await POST(
            buildSignedVerifyRequest({ ip: "10.0.3.9", body, nonce })
        );
        expect(firstRes.status).toBe(200);
        expect(prisma.tradingAccount.update).toHaveBeenCalledTimes(1);

        const replayRes = await POST(
            buildSignedVerifyRequest({ ip: "10.0.3.9", body, nonce })
        );
        const replayJson = await replayRes.json();
        expect(replayRes.status).toBe(401);
        expect(replayJson.code).toBe("REPLAY_NONCE");
        expect(prisma.tradingAccount.update).toHaveBeenCalledTimes(1);
    });
});
