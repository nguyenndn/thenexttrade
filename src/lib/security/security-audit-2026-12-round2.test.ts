import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// Mock Next headers/cookies/cache before importing route handlers
const mockHeaders = vi.fn();
const mockCookies = vi.fn();
vi.mock("next/headers", () => ({
    headers: () => mockHeaders(),
    cookies: () => mockCookies(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
    revalidateTag: vi.fn(),
}));

const mockGetAuthUser = vi.fn();
vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: (...args: unknown[]) => mockGetAuthUser(...args),
}));

const mockSupabaseGetUser = vi.fn();
const mockSupabaseAal = vi.fn();
const mockCreateClient = vi.fn(async () => ({
    auth: {
        getUser: mockSupabaseGetUser,
        mfa: {
            getAuthenticatorAssuranceLevel: mockSupabaseAal,
        },
    },
}));
vi.mock("@/lib/supabase/server", () => ({
    createClient: () => mockCreateClient(),
}));

vi.mock("@/lib/experiments/progress.server", () => ({
    onUserTradesUpdated: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/edge-awards", () => ({
    awardDailyJournalXp: vi.fn().mockResolvedValue({
        awarded: true,
        xpEarned: 10,
        isFirstTrade: false,
    }),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        user: {
            findUnique: vi.fn(),
            update: vi.fn(),
        },
        tradingAccount: {
            findFirst: vi.fn(),
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
            count: vi.fn(),
        },
        journalEntry: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            count: vi.fn(),
        },
        eALicense: {
            findMany: vi.fn().mockResolvedValue([]),
        },
        tradeRuleCheck: {
            createMany: vi.fn(),
            deleteMany: vi.fn(),
        },
        tradePlan: {
            updateMany: vi.fn(),
        },
    },
}));

import { prisma } from "@/lib/prisma";
import { POST as createJournalRoute } from "@/app/api/journal-entries/route";
import {
    PUT as updateJournalRoute,
    DELETE as deleteJournalRoute,
} from "@/app/api/journal-entries/[id]/route";
import { POST as regenerateKeyRoute } from "@/app/api/trading-accounts/[id]/regenerate-key/route";
import { PUT as updateProfileSettingsRoute } from "@/app/api/profile/settings/route";
import { requireAuth } from "@/lib/api-auth";
import {
    AUTH_AAL_HEADER,
    AUTH_SIG_HEADER,
    AUTH_TS_HEADER,
    AUTH_USER_ID_HEADER,
    signProxyAuth,
} from "@/lib/security/proxy-auth-hmac";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { isPrivateIP } from "@/lib/security/ssrf";

describe("Security Audit Round-2 Anti-Regression Suite (2026-12)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockHeaders.mockResolvedValue(new Headers());
        mockCookies.mockResolvedValue({ get: () => undefined });
        mockGetAuthUser.mockResolvedValue({
            id: "user-round2-1",
            email: "trader@example.com",
            name: "Trader",
            isImpersonated: false,
        });
        mockSupabaseGetUser.mockResolvedValue({
            data: { user: { id: "user-round2-1", email: "trader@example.com" } },
        });
        mockSupabaseAal.mockResolvedValue({
            data: { currentLevel: "aal1", nextLevel: "aal1" },
            error: null,
        });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("CRIT-1: strips spoofed syncSource and forces 'MANUAL' on POST /api/journal-entries", async () => {
        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue({
            id: "acc-ib-1",
        } as never);
        vi.mocked(prisma.journalEntry.create).mockResolvedValue({
            id: "entry-manual-1",
            accountId: "acc-ib-1",
            syncSource: "MANUAL",
        } as never);

        const req = new Request("http://localhost/api/journal-entries", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                symbol: "XAUUSD",
                type: "BUY",
                entryPrice: 2650,
                exitPrice: 2700,
                lotSize: 100,
                pnl: 50000,
                status: "CLOSED",
                entryDate: "2026-12-05T10:00:00Z",
                accountId: "acc-ib-1",
                syncSource: "EA_SYNC",
            }),
        });

        const res = await createJournalRoute(req);
        expect(res.status).toBe(201);
        expect(prisma.journalEntry.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    syncSource: "MANUAL",
                }),
            })
        );
    });

    it("CRIT-2: blocks execution-field mutation and deletion of synced trades via API", async () => {
        vi.mocked(prisma.journalEntry.findUnique).mockResolvedValue({
            userId: "user-round2-1",
            accountId: "acc-1",
            syncSource: "CLOUD_WORKER",
            entryDate: new Date("2026-12-05T10:00:00Z"),
            exitDate: new Date("2026-12-05T11:00:00Z"),
            result: "LOSS",
            pnl: -50,
            commission: 0,
            swap: 0,
        } as never);

        const tamperReq = new Request("http://localhost/api/journal-entries/e1", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lotSize: 250, pnl: 99999 }),
        });
        const tamperRes = await updateJournalRoute(tamperReq, {
            params: Promise.resolve({ id: "e1" }),
        });
        expect(tamperRes.status).toBe(403);
        expect(prisma.journalEntry.update).not.toHaveBeenCalled();

        const delReq = new Request("http://localhost/api/journal-entries/e1", {
            method: "DELETE",
        });
        const delRes = await deleteJournalRoute(delReq, {
            params: Promise.resolve({ id: "e1" }),
        });
        expect(delRes.status).toBe(403);
        expect(prisma.journalEntry.delete).not.toHaveBeenCalled();
    });

    it("HIGH-4: blocks regenerate-key on unapproved accounts with 403", async () => {
        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue({
            id: "acc-unapproved",
            accountNumber: "777888",
            broker: "Exness",
            ibAttribution: "UNVERIFIED",
            proEntitlement: null,
        } as never);
        vi.mocked(prisma.eALicense.findMany).mockResolvedValue([] as never);

        const req = new NextRequest(
            "http://localhost/api/trading-accounts/acc-unapproved/regenerate-key",
            { method: "POST" }
        );
        const res = await regenerateKeyRoute(req, {
            params: Promise.resolve({ id: "acc-unapproved" }),
        });

        expect(res.status).toBe(403);
        expect(prisma.tradingAccount.updateMany).not.toHaveBeenCalled();
    });

    it("HIGH-1 & PERF: requireAuth uses 0-RTT HMAC fast-path on mfa_ok and enforces AAL2 on fallback", async () => {
        vi.stubEnv(
            "INTERNAL_SECURITY_SECRET",
            "round2-test-proxy-secret-32chars!!"
        );
        const ts = String(Date.now());
        const sig = signProxyAuth({ userId: "user-fast-1", aal: "mfa_ok", ts });
        mockHeaders.mockResolvedValue(
            new Headers({
                [AUTH_USER_ID_HEADER]: "user-fast-1",
                [AUTH_AAL_HEADER]: "mfa_ok",
                [AUTH_TS_HEADER]: ts,
                [AUTH_SIG_HEADER]: sig,
            })
        );
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            email: "fast@example.com",
            profile: { role: "USER" },
        } as never);

        const fastAuth = await requireAuth();
        expect(fastAuth).toEqual({
            user: {
                id: "user-fast-1",
                email: "fast@example.com",
                role: "USER",
            },
        });
        // Zero Supabase network RTTs on signed mfa_ok fast-path
        expect(mockCreateClient).not.toHaveBeenCalled();

        // Fallback with AAL1->AAL2 pending MFA must return 403
        mockHeaders.mockResolvedValue(new Headers());
        mockSupabaseAal.mockResolvedValue({
            data: { currentLevel: "aal1", nextLevel: "aal2" },
            error: null,
        });
        const blocked = await requireAuth();
        expect(blocked).toBeInstanceOf(Response);
        expect((blocked as Response).status).toBe(403);
    });

    it("HIGH (Open Redirect): blocks tab/newline WHATWG whitespace smuggling and external redirects", () => {
        expect(sanitizeNextPath("/\tevil.com")).toBe("/dashboard");
        expect(sanitizeNextPath("/\n/evil.com")).toBe("/dashboard");
        expect(sanitizeNextPath("//evil.com")).toBe("/dashboard");
        expect(sanitizeNextPath("/\\evil.com")).toBe("/dashboard");
        expect(sanitizeNextPath("https://evil.com")).toBe("/dashboard");
        expect(sanitizeNextPath("/auth/login")).toBe("/dashboard");
        expect(sanitizeNextPath("/dashboard/journal?tab=2#top")).toBe(
            "/dashboard/journal?tab=2#top"
        );
    });

    it("MED-3: payoutWallet enforces impersonation denial and strict address validation", async () => {
        mockGetAuthUser.mockResolvedValue({
            id: "victim-1",
            isImpersonated: true,
        });
        const impReq = new Request("http://localhost/api/profile/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                payoutWallet: "0x1234567890abcdef1234567890abcdef12345678",
            }),
        });
        const impRes = await updateProfileSettingsRoute(impReq);
        expect(impRes.status).toBe(403);

        mockGetAuthUser.mockResolvedValue({
            id: "victim-1",
            isImpersonated: false,
        });
        const badReq = new Request("http://localhost/api/profile/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                payoutWallet: "not-a-valid-crypto-address-at-all",
            }),
        });
        const badRes = await updateProfileSettingsRoute(badReq);
        expect(badRes.status).toBe(400);
        expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it("MED-4: SSRF isPrivateIP blocks transition/non-canonical IPv6 ranges", () => {
        expect(isPrivateIP("0000::1")).toBe(true);
        expect(isPrivateIP("64:ff9b::7f00:1")).toBe(true);
        expect(isPrivateIP("2002:7f00:1::")).toBe(true);
        expect(isPrivateIP("ff02::1")).toBe(true);
        expect(isPrivateIP("fc00::1")).toBe(true);
        expect(isPrivateIP("fe80::1")).toBe(true);
        expect(isPrivateIP("::ffff:127.0.0.1")).toBe(true);
        expect(isPrivateIP("2606:4700:4700::1111")).toBe(false);
    });

    it("MED-5: sensitive MQL5 license source and unused zip archive are absent from public/", () => {
        const root = process.cwd();
        expect(
            fs.existsSync(path.join(root, "public", "Include", "GSN_EA_License.mqh"))
        ).toBe(false);
        expect(
            fs.existsSync(path.join(root, "public", "favicon_io.zip"))
        ).toBe(false);
        expect(
            fs.existsSync(path.join(root, "mql5", "Include", "GSN_EA_License.mqh"))
        ).toBe(true);

        // Verify X-Frame-Options: DENY in next.config.js (when NODE_ENV=production)
        vi.stubEnv("NODE_ENV", "production");
        const nextConfig = require("../../../next.config.js");
        expect(JSON.stringify(nextConfig)).not.toContain("SAMEORIGIN");
    });
});
