import crypto from "node:crypto";

export const AUTH_USER_ID_HEADER = "x-auth-user-id";
export const AUTH_AAL_HEADER = "x-auth-aal";
export const AUTH_TS_HEADER = "x-auth-ts";
export const AUTH_SIG_HEADER = "x-auth-sig";

export type ProxyAalState = "mfa_ok" | "unchecked" | "anon";

export interface HeaderReader {
    get(name: string): string | null | undefined;
}

const MAX_PROXY_CLOCK_SKEW_MS = 60_000;

declare global {
    var __tntProxyHmacSecret: string | undefined;
}

let cachedRawSecret: string | undefined;
let cachedProxyHmacKey: Buffer | null = null;

function getProxyHmacSecret(): string {
    const envSecret =
        process.env.INTERNAL_SECURITY_SECRET?.trim() ||
        process.env.ENCRYPTION_SECRET?.trim() ||
        process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (envSecret) {
        return envSecret;
    }

    if (!globalThis.__tntProxyHmacSecret) {
        globalThis.__tntProxyHmacSecret = crypto.randomBytes(32).toString("hex");
    }
    return globalThis.__tntProxyHmacSecret;
}

function getProxyHmacKey(): Buffer {
    const raw = getProxyHmacSecret();
    if (!cachedProxyHmacKey || cachedRawSecret !== raw) {
        cachedRawSecret = raw;
        cachedProxyHmacKey = crypto
            .createHash("sha256")
            .update(`tnt-proxy-auth-v1:${raw}`)
            .digest();
    }
    return cachedProxyHmacKey;
}

/**
 * Constant-time secret comparison via SHA-256 normalization.
 * Prevents length-leak timing side channels while avoiding raw-length throw.
 */
export function safeCompareSecret(
    provided: string | null | undefined,
    expected: string | null | undefined
): boolean {
    if (
        typeof provided !== "string" ||
        typeof expected !== "string" ||
        provided.length === 0 ||
        expected.length === 0
    ) {
        return false;
    }

    const providedDigest = crypto.createHash("sha256").update(provided).digest();
    const expectedDigest = crypto.createHash("sha256").update(expected).digest();
    return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

export function signProxyAuth(payload: {
    userId: string;
    aal: ProxyAalState;
    ts: string;
}): string {
    const key = getProxyHmacKey();
    return crypto
        .createHmac("sha256", key)
        .update(`${payload.userId}|${payload.aal}|${payload.ts}`)
        .digest("base64url");
}

export function verifyProxyAuth(
    headerReader: HeaderReader,
    nowMs = Date.now(),
    maxSkewMs = MAX_PROXY_CLOCK_SKEW_MS
):
    | { valid: true; userId: string; aal: ProxyAalState }
    | { valid: false } {
    const userId = headerReader.get(AUTH_USER_ID_HEADER);
    const aal = headerReader.get(AUTH_AAL_HEADER);
    const ts = headerReader.get(AUTH_TS_HEADER);
    const sig = headerReader.get(AUTH_SIG_HEADER);

    if (
        userId === null ||
        userId === undefined ||
        !aal ||
        !ts ||
        !sig ||
        (aal !== "mfa_ok" && aal !== "unchecked" && aal !== "anon")
    ) {
        return { valid: false };
    }

    const tsNum = Number(ts);
    if (!Number.isFinite(tsNum) || Math.abs(nowMs - tsNum) > maxSkewMs) {
        return { valid: false };
    }

    const expectedSig = signProxyAuth({ userId, aal, ts });
    const providedBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");

    if (
        providedBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
        return { valid: false };
    }

    return { valid: true, userId, aal };
}

function getImpersonationHmacKey(): Buffer {
    const raw = getProxyHmacSecret();
    return crypto
        .createHash("sha256")
        .update(`tnt-impersonate-cookie-v1:${raw}`)
        .digest();
}

export function signImpersonationCookie(
    targetUserId: string,
    adminUserId: string,
    expMs: number
): string {
    const payload = `${targetUserId}.${adminUserId}.${expMs}`;
    const sig = crypto
        .createHmac("sha256", getImpersonationHmacKey())
        .update(payload)
        .digest("base64url");
    return `${payload}.${sig}`;
}

export function verifyImpersonationCookie(
    cookieValue: string | undefined,
    expectedAdminUserId?: string,
    nowMs = Date.now()
): { valid: true; targetUserId: string; adminUserId: string } | { valid: false } {
    if (!cookieValue || typeof cookieValue !== "string") {
        return { valid: false };
    }

    const parts = cookieValue.split(".");
    if (parts.length !== 4) {
        return { valid: false };
    }

    const [targetUserId, adminUserId, expRaw, sig] = parts;
    if (!targetUserId || !adminUserId || !expRaw || !sig) {
        return { valid: false };
    }

    const expMs = Number(expRaw);
    if (!Number.isFinite(expMs) || nowMs > expMs) {
        return { valid: false };
    }

    if (expectedAdminUserId && adminUserId !== expectedAdminUserId) {
        return { valid: false };
    }

    const expectedSig = crypto
        .createHmac("sha256", getImpersonationHmacKey())
        .update(`${targetUserId}.${adminUserId}.${expRaw}`)
        .digest("base64url");

    const providedBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");

    if (
        providedBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
        return { valid: false };
    }

    return { valid: true, targetUserId, adminUserId };
}
