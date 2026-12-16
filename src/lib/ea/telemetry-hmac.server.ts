import { createHmac, timingSafeEqual } from "crypto";
import { getRedisClient } from "@/lib/redis";

export const EA_TELEMETRY_TIMESTAMP_HEADER = "X-EA-Timestamp";
export const EA_TELEMETRY_SIGNATURE_HEADER = "X-EA-Signature";
export const EA_TELEMETRY_NONCE_HEADER = "X-EA-Nonce";
export const EA_TELEMETRY_MAX_SKEW_SECONDS = 300; // 5 minutes

const EA_TELEMETRY_NONCE_TTL_SECONDS = 300;
const MAX_MAP_SIZE = 5000;
const nonceMemoryStore = new Map<string, number>();

const UNIX_SECONDS_PATTERN = /^\d{9,11}$/;
const HEX_SHA256_PATTERN = /^[0-9a-f]{64}$/i;

export type EaTelemetryHmacReason =
    | "verified"
    | "missing_secret"
    | "missing_headers"
    | "invalid_timestamp"
    | "expired_timestamp"
    | "invalid_signature";

export interface EaTelemetryHmacResult {
    valid: boolean;
    reason: EaTelemetryHmacReason;
    matchedKeySlot?: "primary" | "previous";
}

export interface VerifyEaTelemetrySignatureInput {
    rawBody: string;
    timestampHeader: string | null | undefined;
    signatureHeader: string | null | undefined;
    nowMs?: number;
    primarySecret?: string;
    previousSecret?: string;
}

/**
 * Computes lowercase 64-char hex HMAC-SHA256 over the canonical signing string
 * `${timestamp}.${rawBody}` (exact UTF-8 raw JSON body).
 */
export function computeEaTelemetrySignature(
    secret: string,
    timestamp: string | number,
    rawBody: string
): string {
    const canonical = `${String(timestamp).trim()}.${rawBody}`;
    return createHmac("sha256", secret)
        .update(canonical, "utf8")
        .digest("hex");
}

function constantTimeHexEquals(expectedHex: string, providedHex: string): boolean {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    const providedBuf = Buffer.from(providedHex, "hex");
    if (expectedBuf.length !== providedBuf.length) {
        return false;
    }
    return timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Verifies an EA telemetry HMAC-SHA256 signature against the primary secret
 * and optional previous rotation secret using constant-time comparison.
 */
export function verifyEaTelemetrySignature(
    input: VerifyEaTelemetrySignatureInput
): EaTelemetryHmacResult {
    const primary = (
        input.primarySecret ??
        process.env.EA_TELEMETRY_HMAC_SECRET ??
        ""
    ).trim();
    const previous = (
        input.previousSecret ??
        process.env.EA_TELEMETRY_HMAC_SECRET_PREVIOUS ??
        ""
    ).trim();

    if (!primary && !previous) {
        return { valid: false, reason: "missing_secret" };
    }

    const timestamp = (input.timestampHeader ?? "").trim();
    const signature = (input.signatureHeader ?? "").trim();

    if (!timestamp || !signature) {
        return { valid: false, reason: "missing_headers" };
    }

    if (!UNIX_SECONDS_PATTERN.test(timestamp)) {
        return { valid: false, reason: "invalid_timestamp" };
    }

    const tsSec = Number(timestamp);
    if (!Number.isSafeInteger(tsSec) || tsSec <= 0) {
        return { valid: false, reason: "invalid_timestamp" };
    }

    const nowSec = Math.floor((input.nowMs ?? Date.now()) / 1000);
    if (Math.abs(nowSec - tsSec) > EA_TELEMETRY_MAX_SKEW_SECONDS) {
        return { valid: false, reason: "expired_timestamp" };
    }

    if (!HEX_SHA256_PATTERN.test(signature)) {
        return { valid: false, reason: "invalid_signature" };
    }

    if (primary) {
        const expectedPrimary = computeEaTelemetrySignature(
            primary,
            timestamp,
            input.rawBody
        );
        if (constantTimeHexEquals(expectedPrimary, signature)) {
            return {
                valid: true,
                reason: "verified",
                matchedKeySlot: "primary",
            };
        }
    }

    if (previous) {
        const expectedPrevious = computeEaTelemetrySignature(
            previous,
            timestamp,
            input.rawBody
        );
        if (constantTimeHexEquals(expectedPrevious, signature)) {
            return {
                valid: true,
                reason: "verified",
                matchedKeySlot: "previous",
            };
        }
    }

    return { valid: false, reason: "invalid_signature" };
}

export function isEaTelemetryHmacConfigured(
    primarySecret?: string,
    previousSecret?: string
): boolean {
    const primary = (
        primarySecret ??
        process.env.EA_TELEMETRY_HMAC_SECRET ??
        ""
    ).trim();
    const previous = (
        previousSecret ??
        process.env.EA_TELEMETRY_HMAC_SECRET_PREVIOUS ??
        ""
    ).trim();
    return Boolean(primary || previous);
}

function consumeNonceInMemory(nonce: string, nowMs: number): boolean {
    const existingExpiry = nonceMemoryStore.get(nonce);
    if (existingExpiry !== undefined) {
        if (existingExpiry > nowMs) {
            return false;
        }
        nonceMemoryStore.delete(nonce);
    }

    if (nonceMemoryStore.size >= MAX_MAP_SIZE) {
        for (const [key, expiresAt] of nonceMemoryStore.entries()) {
            if (expiresAt <= nowMs) {
                nonceMemoryStore.delete(key);
            }
        }
        while (nonceMemoryStore.size >= MAX_MAP_SIZE) {
            const oldestKey = nonceMemoryStore.keys().next().value;
            if (oldestKey === undefined) break;
            nonceMemoryStore.delete(oldestKey);
        }
    }

    nonceMemoryStore.set(nonce, nowMs + EA_TELEMETRY_NONCE_TTL_SECONDS * 1000);
    return true;
}

/**
 * Atomically consumes a telemetry nonce (300s TTL) to prevent replay attacks.
 * Uses Redis `SET key "1" EX 300 NX` when available, with a bounded Map fallback.
 */
export async function consumeEaTelemetryNonce(
    nonce: string,
    nowMs: number = Date.now()
): Promise<boolean> {
    const trimmed = nonce.trim();
    if (!trimmed || trimmed.length > 256) {
        return false;
    }

    const redis = getRedisClient();
    if (redis) {
        try {
            const result = await redis.set(
                `ea-telemetry-nonce:${trimmed}`,
                "1",
                "EX",
                EA_TELEMETRY_NONCE_TTL_SECONDS,
                "NX"
            );
            return result === "OK";
        } catch (err) {
            console.warn(
                "[EA Telemetry] Redis nonce check failed, falling back to memory store:",
                err instanceof Error ? err.message : String(err)
            );
        }
    }

    return consumeNonceInMemory(trimmed, nowMs);
}
