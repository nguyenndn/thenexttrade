import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";

// Mock React cache() so jsdom test runner executes functions directly without cross-test memoization
vi.mock("react", async (importOriginal) => {
    const actual = await importOriginal<typeof import("react")>();
    return {
        ...actual,
        cache: <T extends (...args: never[]) => unknown>(fn: T): T => fn,
    };
});

const mockHeadersGet = vi.fn<(name: string) => string | null>(() => null);
const mockCookiesGet = vi.fn<
    (name: string) => { name: string; value: string } | undefined
>(() => undefined);

vi.mock("next/headers", () => ({
    headers: vi.fn(async () => ({
        get: (name: string) => mockHeadersGet(name),
    })),
    cookies: vi.fn(async () => ({
        get: (name: string) => mockCookiesGet(name),
    })),
}));

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
    unstable_cache: <T extends (...args: never[]) => unknown>(fn: T): T => fn,
}));

const mockSupabaseGetUser = vi.fn();
const mockSupabaseGetAal = vi.fn();
const mockSupabaseResend = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
    createClient: vi.fn(async () => ({
        auth: {
            getUser: mockSupabaseGetUser,
            mfa: {
                getAuthenticatorAssuranceLevel: mockSupabaseGetAal,
            },
            resend: mockSupabaseResend,
        },
    })),
}));

vi.mock("@/lib/supabase/middleware", () => ({
    updateSession: vi.fn(async () => NextResponse.next()),
}));

vi.mock("@/lib/analytics", () => ({
    parseUserAgent: vi.fn(() => ({ device: "desktop", browser: "chrome", os: "windows" })),
    generateSessionId: vi.fn(() => "session-1"),
    isTrackablePath: vi.fn(() => false),
    getGeoFromHeaders: vi.fn(() => ({ country: "US", city: "NY", region: "NY" })),
    shouldTrackPageviewRequest: vi.fn(() => false),
}));

const mockPrismaUserFindUnique = vi.fn();
const mockPrismaUserFindFirst = vi.fn();
const mockPrismaUserFindMany = vi.fn();
const mockPrismaUserCount = vi.fn();
const mockPrismaProfileFindUnique = vi.fn();
const mockPrismaProfileFindMany = vi.fn();
const mockPrismaJournalEntryCount = vi.fn();
const mockPrismaQueryRaw = vi.fn();

vi.mock("@/lib/prisma", () => ({
    prisma: {
        user: {
            findUnique: (...args: unknown[]) => mockPrismaUserFindUnique(...args),
            findFirst: (...args: unknown[]) => mockPrismaUserFindFirst(...args),
            findMany: (...args: unknown[]) => mockPrismaUserFindMany(...args),
            count: (...args: unknown[]) => mockPrismaUserCount(...args),
        },
        profile: {
            findUnique: (...args: unknown[]) => mockPrismaProfileFindUnique(...args),
            findMany: (...args: unknown[]) => mockPrismaProfileFindMany(...args),
        },
        journalEntry: {
            count: (...args: unknown[]) => mockPrismaJournalEntryCount(...args),
        },
        $queryRaw: (...args: unknown[]) => mockPrismaQueryRaw(...args),
    },
}));

const mockS3Send = vi.fn();
vi.mock("@aws-sdk/client-s3", () => {
    class MockS3Client {
        send = mockS3Send;
    }
    class MockPutObjectCommand {
        input: unknown;
        constructor(input: unknown) {
            this.input = input;
        }
    }
    class MockDeleteObjectCommand {
        input: unknown;
        constructor(input: unknown) {
            this.input = input;
        }
    }
    class MockGetObjectCommand {
        input: unknown;
        constructor(input: unknown) {
            this.input = input;
        }
    }
    return {
        S3Client: MockS3Client,
        PutObjectCommand: MockPutObjectCommand,
        DeleteObjectCommand: MockDeleteObjectCommand,
        GetObjectCommand: MockGetObjectCommand,
    };
});

const mockAdminGenerateLink = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
    createClient: vi.fn(() => ({
        auth: {
            admin: {
                generateLink: mockAdminGenerateLink,
            },
        },
    })),
}));

const mockSendEmailWithDetails = vi.fn();
vi.mock("@/lib/services/email.service", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@/lib/services/email.service")>();
    return {
        ...actual,
        sendEmailWithDetails: (...args: unknown[]) => mockSendEmailWithDetails(...args),
    };
});

vi.mock("@/lib/security/auth-rate-limit", () => ({
    checkAuthRateLimit: vi.fn(async () => false),
}));

import {
    AUTH_AAL_HEADER,
    AUTH_SIG_HEADER,
    AUTH_TS_HEADER,
    AUTH_USER_ID_HEADER,
    safeCompareSecret,
    signImpersonationCookie,
    signProxyAuth,
    verifyImpersonationCookie,
    verifyProxyAuth,
} from "@/lib/security/proxy-auth-hmac";
import { config as proxyConfig } from "@/proxy";
import { getLeaderboard } from "@/app/dashboard/leaderboard/actions";
import { loadLeaderboardForUser } from "@/lib/leaderboard/leaderboard-preload.server";
import {
    canDeleteAssetKeyInEnv,
    deleteUserAvatarAsset,
} from "@/lib/storage/object-storage";
import { redactEaProductPaths } from "@/lib/ea/user-license-access.server";
import {
    isCentCurrencyOrServer,
    isTradingAccountIdentityLocked,
} from "@/lib/trading-account-lock.server";
import {
    normalizeLoyaltyAccountNumber,
    normalizeLoyaltyBrokerKey,
} from "@/lib/loyalty/loyalty.server";
import { isPrivateIP } from "@/lib/security/ssrf";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";
import { escapeHtml } from "@/lib/sanitize";
import { sanitizeSheetCell } from "@/lib/ea/gsn-sheet-license-sync.server";
import { getAuthUser, verifyAdminSession } from "@/lib/auth-cache";
import { requireAuth, verifyMfaSatisfied } from "@/lib/api-auth";
import { resendOtpAction, updatePassword } from "@/app/auth/actions";

function buildSignedProxyHeaders(
    userId: string,
    aal: "mfa_ok" | "unchecked" | "anon",
    ts: number
): Map<string, string> {
    const tsStr = String(ts);
    const sig = signProxyAuth({ userId, aal, ts: tsStr });
    return new Map<string, string>([
        [AUTH_USER_ID_HEADER, userId],
        [AUTH_AAL_HEADER, aal],
        [AUTH_TS_HEADER, tsStr],
        [AUTH_SIG_HEADER, sig],
    ]);
}

describe("Security & Performance Audit Suite (2026-12)", () => {
    const originalEnv = { ...process.env };

    beforeEach(() => {
        vi.clearAllMocks();
        process.env.INTERNAL_SECURITY_SECRET = "test-hmac-secret-32-bytes-minimum!!";
        mockHeadersGet.mockImplementation(() => null);
        mockCookiesGet.mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        process.env = { ...originalEnv };
    });

    describe("1. C1 Proxy Auth HMAC, Impersonation Cookie & Matcher", () => {
        it("accepts fresh valid proxy HMAC signature and rejects tampered/forged/expired proofs", () => {
            const ts = 1_700_000_000_000;
            const headersMap = buildSignedProxyHeaders("user-123", "mfa_ok", ts);
            const reader = { get: (k: string) => headersMap.get(k) ?? null };

            const valid = verifyProxyAuth(reader, ts + 5_000);
            expect(valid).toEqual({
                valid: true,
                userId: "user-123",
                aal: "mfa_ok",
            });

            // Tampered AAL escalation (unchecked -> mfa_ok) without re-signing must fail
            const signedUnchecked = buildSignedProxyHeaders(
                "user-123",
                "unchecked",
                ts
            );
            signedUnchecked.set(AUTH_AAL_HEADER, "mfa_ok");
            expect(
                verifyProxyAuth(
                    { get: (k) => signedUnchecked.get(k) ?? null },
                    ts + 1_000
                )
            ).toEqual({ valid: false });

            // Forged signature must fail
            const forged = new Map(headersMap);
            forged.set(AUTH_SIG_HEADER, "f".repeat(43));
            expect(
                verifyProxyAuth(
                    { get: (k) => forged.get(k) ?? null },
                    ts + 1_000
                )
            ).toEqual({ valid: false });

            // Expired (> 60_000ms) must fail
            expect(verifyProxyAuth(reader, ts + 61_000)).toEqual({
                valid: false,
            });

            // Missing user header
            const missingUser = new Map(headersMap);
            missingUser.delete(AUTH_USER_ID_HEADER);
            missingUser.delete(AUTH_TS_HEADER);
            expect(
                verifyProxyAuth(
                    { get: (k) => missingUser.get(k) ?? null },
                    ts + 1_000
                )
            ).toEqual({ valid: false });
        });

        it("signs and verifies impersonation cookies bound to adminUserId and expiry", async () => {
            const now = 1_700_000_000_000;
            const expMs = now + 7_200_000;
            const token = await signImpersonationCookie(
                "target-user-9",
                "admin-1",
                expMs
            );
            expect(token).toBeTruthy();

            expect(
                await verifyImpersonationCookie(token!, "admin-1", now + 1000)
            ).toEqual({
                valid: true,
                targetUserId: "target-user-9",
                adminUserId: "admin-1",
            });

            // Mismatched adminUserId rejected
            expect(
                await verifyImpersonationCookie(token!, "admin-2", now + 1000)
            ).toEqual({ valid: false });

            // Tampered payload rejected
            const parts = token!.split(".");
            const tampered = `${parts[0]}.${parts[1]}.${parts[2]}.0${parts[3]!.slice(1)}`;
            expect(
                await verifyImpersonationCookie(tampered, "admin-1", now + 1000)
            ).toEqual({ valid: false });

            // Expired cookie rejected
            expect(
                await verifyImpersonationCookie(token!, "admin-1", expMs + 1)
            ).toEqual({ valid: false });
        });

        it("compares secrets safely using safeCompareSecret", () => {
            expect(safeCompareSecret("super-secret-token", "super-secret-token")).toBe(
                true
            );
            expect(safeCompareSecret("super-secret-token", "super-secret-tokeN")).toBe(
                false
            );
            expect(safeCompareSecret("short", "longer-secret")).toBe(false);
            expect(safeCompareSecret("", "")).toBe(false);
            expect(safeCompareSecret(null, "secret")).toBe(false);
        });

        it("does NOT bypass proxy matcher for .txt, .xml, or .json route suffixes while skipping static assets", () => {
            const rawPattern = proxyConfig.matcher[0];
            const matcherRegex = new RegExp(`^${rawPattern}$`);

            // Protected dynamic/API routes with deceptive extensions MUST match
            expect(matcherRegex.test("/admin/users/report.txt")).toBe(true);
            expect(matcherRegex.test("/dashboard/trading-systems/config.xml")).toBe(
                true
            );
            expect(matcherRegex.test("/api/admin/export.json")).toBe(true);

            // Known static assets SHOULD skip proxy
            expect(matcherRegex.test("/_next/static/chunks/main.js")).toBe(false);
            expect(matcherRegex.test("/_next/image")).toBe(false);
            expect(matcherRegex.test("/favicon.ico")).toBe(false);
            expect(matcherRegex.test("/images/logo.png")).toBe(false);
            expect(matcherRegex.test("/robots.txt")).toBe(false);
            expect(matcherRegex.test("/sitemap.xml")).toBe(false);
        });
    });

    describe("2. C2 Leaderboard Server Action Boundary & Masking", () => {
        it("does not accept caller-controlled userId or includeFlagged arguments", () => {
            expect(getLeaderboard.length).toBeLessThanOrEqual(4);
        });

        it("hides avatar and masks displayName when showRealName is false for non-self viewers", async () => {
            mockPrismaUserFindMany.mockResolvedValue([
                {
                    id: "user-secret-1",
                    name: "Real Secret Name",
                    image: "https://cdn.example.com/avatars/user-secret-1/photo.png",
                    xp: 1200,
                    level: 5,
                },
            ]);
            mockPrismaUserCount.mockResolvedValue(1);
            mockPrismaQueryRaw.mockResolvedValue([]);
            mockPrismaProfileFindMany.mockResolvedValue([
                {
                    userId: "user-secret-1",
                    showRealName: false,
                    showMoney: false,
                    showPercentMetrics: true,
                    username: null,
                },
            ]);

            const result = await loadLeaderboardForUser(
                "xp",
                10,
                "currency",
                "30D",
                undefined,
                "viewer-other-99"
            );

            expect(result.data).toHaveLength(1);
            expect(result.data[0].avatar).toBeNull();
            expect(result.data[0].name).not.toContain("Real Secret Name");
            expect(result.data[0].pnl).toBeNull();
        });
    });

    describe("3. H3 & H4 R2 Storage Key Isolation & .ex5 Path Redaction", () => {
        it("blocks deletion of protected EA, backup, traversal, or cross-env keys", () => {
            expect(
                canDeleteAssetKeyInEnv("trading-systems/ea-v1.ex5", "production")
            ).toBe(false);
            expect(
                canDeleteAssetKeyInEnv("dev/trading-systems/ea-v1.ex5", "development")
            ).toBe(false);
            expect(
                canDeleteAssetKeyInEnv("avatars/mt5/secret.ex5", "production")
            ).toBe(false);
            expect(canDeleteAssetKeyInEnv("mt5/file.ex5", "production")).toBe(false);
            expect(
                canDeleteAssetKeyInEnv("backups/dump.sql", "production")
            ).toBe(false);
            expect(
                canDeleteAssetKeyInEnv("avatars/../mt5/ea.ex5", "production")
            ).toBe(false);
            // Cross-env isolation
            expect(
                canDeleteAssetKeyInEnv("avatars/user-1/a.webp", "development")
            ).toBe(false);
            expect(
                canDeleteAssetKeyInEnv("dev/avatars/user-1/a.webp", "production")
            ).toBe(false);
            // Allowed scoped public upload key
            expect(
                canDeleteAssetKeyInEnv("avatars/user-1/avatar.webp", "production")
            ).toBe(true);
        });

        it("prevents cross-user avatar deletion and only deletes caller-owned avatar keys", async () => {
            process.env.R2_ENDPOINT = "https://r2.example.com";
            process.env.R2_BUCKET = "test-bucket";
            process.env.R2_ACCESS_KEY_ID = "key";
            process.env.R2_SECRET_ACCESS_KEY = "secret";
            process.env.R2_PUBLIC_URL = "https://cdn.example.com";
            vi.stubEnv("NODE_ENV", "production");

            const crossUserRes = await deleteUserAvatarAsset(
                "https://cdn.example.com/avatars/victim-user/pic.webp",
                "attacker-user"
            );
            expect(crossUserRes).toBe(false);
            expect(mockS3Send).not.toHaveBeenCalled();

            const eaAssetRes = await deleteUserAvatarAsset(
                "https://cdn.example.com/trading-systems/ea.ex5",
                "attacker-user"
            );
            expect(eaAssetRes).toBe(false);
            expect(mockS3Send).not.toHaveBeenCalled();

            const ownAvatarRes = await deleteUserAvatarAsset(
                "https://cdn.example.com/avatars/user-1/pic.webp",
                "user-1"
            );
            expect(ownAvatarRes).toBe(true);
            expect(mockS3Send).toHaveBeenCalledTimes(1);
        });

        it("redacts raw fileMT5 and fileMT4 R2 storage keys via redactEaProductPaths", () => {
            const redacted = redactEaProductPaths({
                id: "ea-1",
                name: "Gold Scalper",
                fileMT5: "mt5/ea-1/secret-uuid/GoldScalper_v2.ex5",
                fileMT4: null,
            });

            expect(redacted.fileMT5).toBe("AVAILABLE");
            expect(redacted.fileMT4).toBeNull();
        });
    });

    describe("4. H5 Trading Account Identity Lock & Cent 100x Guard", () => {
        it("locks identity when account has trades, verified IB, Pro, or approved EA license", () => {
            expect(
                isTradingAccountIdentityLocked({
                    ibAttribution: "UNVERIFIED",
                    totalTrades: 0,
                    journalEntriesCount: 0,
                })
            ).toBe(false);

            expect(
                isTradingAccountIdentityLocked({
                    totalTrades: 1,
                })
            ).toBe(true);

            expect(
                isTradingAccountIdentityLocked({
                    ibAttribution: "PARTNER_IB",
                })
            ).toBe(true);

            expect(
                isTradingAccountIdentityLocked({
                    proEntitlement: {
                        status: "ACTIVE",
                        expiresAt: new Date(Date.now() + 86_400_000),
                    },
                })
            ).toBe(true);

            expect(
                isTradingAccountIdentityLocked({
                    hasApprovedLicense: true,
                })
            ).toBe(true);
        });

        it("identifies Cent currencies and servers accurately without false positives on standard USD", () => {
            expect(isCentCurrencyOrServer("USC", "Exness-MT5Real")).toBe(true);
            expect(isCentCurrencyOrServer("EUC", "Vantage-Live")).toBe(true);
            expect(isCentCurrencyOrServer("USD", "Exness-MT5Real9-Cent")).toBe(true);
            expect(isCentCurrencyOrServer("USD", "Exness-MT5Real9")).toBe(false);
        });
    });

    describe("5. MỚI-1 Loyalty Broker & Account Normalization", () => {
        it("folds broker entity suffixes and strips leading zeros on numeric accounts", () => {
            expect(normalizeLoyaltyBrokerKey("Exness Technologies Ltd")).toBe("EXNESS");
            expect(normalizeLoyaltyBrokerKey("Exness")).toBe("EXNESS");
            expect(normalizeLoyaltyBrokerKey("Vantage International")).toBe("VANTAGE");
            expect(normalizeLoyaltyAccountNumber(" 00123456 ")).toBe("123456");
        });
    });

    describe("6. M4 SSRF IPv4/IPv6 Bypasses", () => {
        it("blocks CGNAT, bogon, link-local, unique-local IPv6, and hex/dotted IPv4-mapped loopback while allowing public IPs", () => {
            expect(isPrivateIP("127.0.0.1")).toBe(true);
            expect(isPrivateIP("0.0.0.0")).toBe(true);
            expect(isPrivateIP("100.64.0.1")).toBe(true);
            expect(isPrivateIP("198.18.0.1")).toBe(true);
            expect(isPrivateIP("169.254.169.254")).toBe(true);
            expect(isPrivateIP("::1")).toBe(true);
            expect(isPrivateIP("::")).toBe(true);
            expect(isPrivateIP("fc00::1")).toBe(true);
            expect(isPrivateIP("fe80::1")).toBe(true);
            expect(isPrivateIP("::ffff:127.0.0.1")).toBe(true);
            expect(isPrivateIP("::ffff:7f00:1")).toBe(true);
            expect(isPrivateIP("0000::1")).toBe(true);
            expect(isPrivateIP("0:0::1")).toBe(true);
            expect(isPrivateIP("0000:0000:0000:0000:0000:ffff:7f00:0001")).toBe(true);
            expect(isPrivateIP("64:ff9b::127.0.0.1")).toBe(true);
            expect(isPrivateIP("64:ff9b:1::1")).toBe(true);
            expect(isPrivateIP("2002:7f00:1::")).toBe(true);
            expect(isPrivateIP("ff02::1")).toBe(true);
            expect(isPrivateIP("100::1")).toBe(true);
            expect(isPrivateIP("2001:db8::1")).toBe(true);

            expect(isPrivateIP("1.1.1.1")).toBe(false);
            expect(isPrivateIP("8.8.8.8")).toBe(false);
            expect(isPrivateIP("::ffff:1.1.1.1")).toBe(false);
            expect(isPrivateIP("2606:4700:4700::1111")).toBe(false);
        });
    });

    describe("7. NEW-H3 / M6 / M7 Email HTML Escaping, Sheet Neutralization & OTP Resend Guard", () => {
        it("escapes HTML payloads safely via escapeHtml", () => {
            const escaped = escapeHtml(`<img src=x onerror="alert('xss')">&`);
            expect(escaped).not.toContain("<");
            expect(escaped).not.toContain(">");
            expect(escaped).toContain("&lt;img");
            expect(escaped).toContain("&quot;");
            expect(escaped).toContain("&#39;");
            expect(escaped).toContain("&amp;");
        });

        it("neutralizes spreadsheet formula prefixes while leaving normal text intact", () => {
            expect(sanitizeSheetCell('=IMPORTXML("http://evil","//a")')).toBe(
                '\'=IMPORTXML("http://evil","//a")'
            );
            expect(sanitizeSheetCell("+1+1")).toBe("'+1+1");
            expect(sanitizeSheetCell("-cmd")).toBe("'-cmd");
            expect(sanitizeSheetCell("@SUM(1,1)")).toBe("'@SUM(1,1)");
            expect(sanitizeSheetCell("|calc")).toBe("'|calc");
            expect(sanitizeSheetCell("Alex Trader")).toBe("Alex Trader");
        });

        it("blocks OTP/magiclink resend generation when email belongs to an existing verified user", async () => {
            mockPrismaUserFindFirst.mockResolvedValue({ id: "verified-user-1" });
            const fd = new FormData();
            fd.set("email", "verified@example.com");

            const res = await resendOtpAction(fd);
            expect(res).toEqual({
                success: true,
                message: "A new 8-digit code has been sent to your email.",
            });
            expect(mockAdminGenerateLink).not.toHaveBeenCalled();
            expect(mockSupabaseResend).not.toHaveBeenCalled();
            expect(mockSendEmailWithDetails).not.toHaveBeenCalled();
        });
    });

    describe("8. Performance Benchmarks (0-RTT Admin Fast-Path & HMAC Throughput)", () => {
        it("runs 1,000 signProxyAuth + verifyProxyAuth round-trips under 100ms", () => {
            const now = Date.now();
            const tsStr = String(now);
            const start = performance.now();
            for (let i = 0; i < 1000; i++) {
                const sig = signProxyAuth({
                    userId: "bench-user-1",
                    aal: "mfa_ok",
                    ts: tsStr,
                });
                const ok = verifyProxyAuth(
                    {
                        get: (k) => {
                            if (k === AUTH_USER_ID_HEADER) return "bench-user-1";
                            if (k === AUTH_AAL_HEADER) return "mfa_ok";
                            if (k === AUTH_TS_HEADER) return tsStr;
                            if (k === AUTH_SIG_HEADER) return sig;
                            return null;
                        },
                    },
                    now + 500
                );
                if (!ok.valid) {
                    throw new Error("Unexpected verification failure during benchmark");
                }
            }
            const elapsedMs = performance.now() - start;
            expect(elapsedMs).toBeLessThan(100);
        });

        it("verifies admin session with 0 Supabase network RTT calls when signed proxy AAL2 header is present", async () => {
            const signedHeaders = buildSignedProxyHeaders(
                "admin-fast-1",
                "mfa_ok",
                Date.now()
            );
            mockHeadersGet.mockImplementation(
                (name: string) => signedHeaders.get(name.toLowerCase()) ?? null
            );
            mockCookiesGet.mockImplementation(() => undefined);
            mockPrismaProfileFindUnique.mockResolvedValue({ role: "ADMIN" });

            const result = await verifyAdminSession();

            expect(result).toEqual({ ok: true, id: "admin-fast-1" });
            expect(mockSupabaseGetUser).toHaveBeenCalledTimes(0);
            expect(mockSupabaseGetAal).toHaveBeenCalledTimes(0);
        });
    });

    describe("9. Workstream C Security Remediations (Redirect, Client-IP, AAL2 Fail-Closed)", () => {
        it("sanitizes open redirect targets and rejects control chars, backslashes, protocol-relative, and /auth/* loops", () => {
            expect(sanitizeNextPath("/dashboard/trades?tab=1#top")).toBe(
                "/dashboard/trades?tab=1#top"
            );
            expect(sanitizeNextPath("//evil.com")).toBe("/dashboard");
            expect(sanitizeNextPath("///evil.com")).toBe("/dashboard");
            expect(sanitizeNextPath("https://evil.com")).toBe("/dashboard");
            expect(sanitizeNextPath("/\\evil.com")).toBe("/dashboard");
            expect(sanitizeNextPath("/dashboard\nLocation: evil")).toBe(
                "/dashboard"
            );
            expect(sanitizeNextPath(" /dashboard")).toBe("/dashboard");
            expect(sanitizeNextPath("/auth/login")).toBe("/dashboard");
            expect(sanitizeNextPath("")).toBe("/dashboard");
            expect(sanitizeNextPath(null)).toBe("/dashboard");
        });

        it("ignores untrusted cf-connecting-ip when CF_ORIGIN_SECRET is unset, and trusts it only when verified", () => {
            delete process.env.CF_ORIGIN_SECRET;
            const spoofedHeaders = new Headers({
                "cf-connecting-ip": "198.51.100.77",
                "x-real-ip": "203.0.113.10",
            });
            expect(getClientIpFromHeaders(spoofedHeaders)).toBe("203.0.113.10");

            process.env.CF_ORIGIN_SECRET = "cf-secret-xyz";
            expect(getClientIpFromHeaders(spoofedHeaders)).toBe("127.0.0.1");

            const verifiedHeaders = new Headers({
                "x-cf-origin-secret": "cf-secret-xyz",
                "cf-connecting-ip": "198.51.100.77",
                "x-real-ip": "203.0.113.10",
            });
            expect(getClientIpFromHeaders(verifiedHeaders)).toBe("198.51.100.77");
        });

        it("getAuthUser uses 0-RTT fast path when proxy mfa_ok is signed and fails closed on AAL1->AAL2 or AAL error", async () => {
            const signedHeaders = buildSignedProxyHeaders(
                "user-fast-1",
                "mfa_ok",
                Date.now()
            );
            mockHeadersGet.mockImplementation(
                (name: string) => signedHeaders.get(name.toLowerCase()) ?? null
            );
            mockPrismaUserFindUnique.mockResolvedValue({
                id: "user-fast-1",
                name: "Fast User",
                email: "fast@example.com",
                image: null,
                createdAt: new Date(),
                streak: 0,
                level: 1,
                xp: 0,
                profile: { role: "USER", bio: "", username: "fast" },
                _count: { progress: 0 },
            });

            const fastUser = await getAuthUser();
            expect(fastUser?.id).toBe("user-fast-1");
            expect(mockSupabaseGetUser).not.toHaveBeenCalled();
            expect(mockSupabaseGetAal).not.toHaveBeenCalled();

            // Fallback branch: AAL1 -> AAL2 must fail closed (null)
            mockHeadersGet.mockImplementation(() => null);
            mockSupabaseGetUser.mockResolvedValue({
                data: { user: { id: "user-aal1" } },
            });
            mockSupabaseGetAal.mockResolvedValue({
                data: { currentLevel: "aal1", nextLevel: "aal2" },
                error: null,
            });
            expect(await getAuthUser()).toBeNull();

            // Fallback branch: AAL error must fail closed (null)
            mockSupabaseGetAal.mockResolvedValue({
                data: null,
                error: new Error("AAL failure"),
            });
            expect(await getAuthUser()).toBeNull();
        });

        it("requireAuth uses 0-RTT fast path on mfa_ok and enforces fail-closed MFA on fallback", async () => {
            const signedHeaders = buildSignedProxyHeaders(
                "api-user-1",
                "mfa_ok",
                Date.now()
            );
            mockHeadersGet.mockImplementation(
                (name: string) => signedHeaders.get(name.toLowerCase()) ?? null
            );
            mockPrismaUserFindUnique.mockResolvedValue({
                email: "api@example.com",
                profile: { role: "USER" },
            });

            const fastAuth = await requireAuth();
            expect(fastAuth).toEqual({
                user: { id: "api-user-1", email: "api@example.com", role: "USER" },
            });
            expect(mockSupabaseGetUser).not.toHaveBeenCalled();

            // Fallback with AAL1->AAL2 returns 403
            mockHeadersGet.mockImplementation(() => null);
            mockSupabaseGetUser.mockResolvedValue({
                data: { user: { id: "api-user-2", email: "u2@example.com" } },
            });
            mockSupabaseGetAal.mockResolvedValue({
                data: { currentLevel: "aal1", nextLevel: "aal2" },
                error: null,
            });
            const mfaRes = await requireAuth();
            expect(mfaRes).toBeInstanceOf(NextResponse);
            expect((mfaRes as NextResponse).status).toBe(403);
        });

        it("verifyMfaSatisfied fails closed on error/null AAL and blocks updatePassword at AAL1->AAL2", async () => {
            mockHeadersGet.mockImplementation(() => null);
            mockSupabaseGetAal.mockResolvedValue({
                data: null,
                error: null,
            });
            const fakeSupabase = {
                auth: {
                    mfa: {
                        getAuthenticatorAssuranceLevel: mockSupabaseGetAal,
                    },
                },
            } as unknown as Parameters<typeof verifyMfaSatisfied>[0];
            expect(await verifyMfaSatisfied(fakeSupabase)).toBe(false);

            mockSupabaseGetUser.mockResolvedValue({
                data: { user: { id: "u-pw", email: "pw@example.com" } },
            });
            mockSupabaseGetAal.mockResolvedValue({
                data: { currentLevel: "aal1", nextLevel: "aal2" },
                error: null,
            });
            const fd = new FormData();
            fd.set("password", "StrongPass123!");
            fd.set("confirmPassword", "StrongPass123!");
            const pwRes = await updatePassword(fd);
            expect(pwRes).toEqual({
                error: "Two-factor authentication is required before updating your password.",
            });
        });
    });
});
