import { afterEach, describe, expect, it, vi } from "vitest";
import {
    EA_TELEMETRY_MAX_SKEW_SECONDS,
    EA_TELEMETRY_NONCE_HEADER,
    EA_TELEMETRY_SIGNATURE_HEADER,
    EA_TELEMETRY_TIMESTAMP_HEADER,
    computeEaTelemetrySignature,
    consumeEaTelemetryNonce,
    isEaTelemetryHmacConfigured,
    verifyEaTelemetrySignature,
} from "./telemetry-hmac.server";
import * as redisModule from "@/lib/redis";

const PRIMARY_SECRET = "primary-secret-0123456789abcdef0123456789abcdef";
const PREVIOUS_SECRET = "previous-secret-fedcba9876543210fedcba9876543210";
const FIXED_TS_SEC = 1700000000;
const FIXED_NOW_MS = FIXED_TS_SEC * 1000;
const SAMPLE_BODY = '{"accountNumber":"1059283","balance":12500.5,"equity":12480.25}';

// Pinned RFC-2104 known-vector for cross-checking MQL5 CryptoEncode(CRYPT_HASH_SHA256)
// Canonical string: 1700000000.{"accountNumber":"1059283"}
const RFC2104_VECTOR_SECRET = "test-secret-key";
const RFC2104_VECTOR_TS = "1700000000";
const RFC2104_VECTOR_BODY = '{"accountNumber":"1059283"}';
const RFC2104_VECTOR_HEX =
    "588298f3729514963295b00fef0606e659a3d9baea32946cefbb5fbdf5818d1e";

const ORIGINAL_PRIMARY_ENV = process.env.EA_TELEMETRY_HMAC_SECRET;
const ORIGINAL_PREVIOUS_ENV = process.env.EA_TELEMETRY_HMAC_SECRET_PREVIOUS;

describe("telemetry-hmac.server", () => {
    afterEach(() => {
        if (ORIGINAL_PRIMARY_ENV === undefined) {
            delete process.env.EA_TELEMETRY_HMAC_SECRET;
        } else {
            process.env.EA_TELEMETRY_HMAC_SECRET = ORIGINAL_PRIMARY_ENV;
        }
        if (ORIGINAL_PREVIOUS_ENV === undefined) {
            delete process.env.EA_TELEMETRY_HMAC_SECRET_PREVIOUS;
        } else {
            process.env.EA_TELEMETRY_HMAC_SECRET_PREVIOUS = ORIGINAL_PREVIOUS_ENV;
        }
    });

    it("exports canonical header names and 300s skew limit", () => {
        expect(EA_TELEMETRY_TIMESTAMP_HEADER).toBe("X-EA-Timestamp");
        expect(EA_TELEMETRY_SIGNATURE_HEADER).toBe("X-EA-Signature");
        expect(EA_TELEMETRY_NONCE_HEADER).toBe("X-EA-Nonce");
        expect(EA_TELEMETRY_MAX_SKEW_SECONDS).toBe(300);
    });

    it("matches the pinned RFC-2104 known vector for MQL5 cross-verification", () => {
        const computed = computeEaTelemetrySignature(
            RFC2104_VECTOR_SECRET,
            RFC2104_VECTOR_TS,
            RFC2104_VECTOR_BODY
        );
        expect(computed).toBe(RFC2104_VECTOR_HEX);

        const result = verifyEaTelemetrySignature({
            rawBody: RFC2104_VECTOR_BODY,
            timestampHeader: RFC2104_VECTOR_TS,
            signatureHeader: RFC2104_VECTOR_HEX,
            nowMs: FIXED_NOW_MS,
            primarySecret: RFC2104_VECTOR_SECRET,
            previousSecret: "",
        });
        expect(result).toEqual({
            valid: true,
            reason: "verified",
            matchedKeySlot: "primary",
        });
    });

    it("verifies a valid signature with the primary secret", () => {
        const signature = computeEaTelemetrySignature(
            PRIMARY_SECRET,
            FIXED_TS_SEC,
            SAMPLE_BODY
        );

        const result = verifyEaTelemetrySignature({
            rawBody: SAMPLE_BODY,
            timestampHeader: String(FIXED_TS_SEC),
            signatureHeader: signature,
            nowMs: FIXED_NOW_MS,
            primarySecret: PRIMARY_SECRET,
            previousSecret: PREVIOUS_SECRET,
        });

        expect(result).toEqual({
            valid: true,
            reason: "verified",
            matchedKeySlot: "primary",
        });
    });

    it("verifies a valid signature with the previous rotation secret", () => {
        const signature = computeEaTelemetrySignature(
            PREVIOUS_SECRET,
            FIXED_TS_SEC,
            SAMPLE_BODY
        );

        const result = verifyEaTelemetrySignature({
            rawBody: SAMPLE_BODY,
            timestampHeader: String(FIXED_TS_SEC),
            signatureHeader: signature,
            nowMs: FIXED_NOW_MS,
            primarySecret: PRIMARY_SECRET,
            previousSecret: PREVIOUS_SECRET,
        });

        expect(result).toEqual({
            valid: true,
            reason: "verified",
            matchedKeySlot: "previous",
        });
    });

    it("accepts uppercase hex signatures", () => {
        const signature = computeEaTelemetrySignature(
            PRIMARY_SECRET,
            FIXED_TS_SEC,
            SAMPLE_BODY
        ).toUpperCase();

        const result = verifyEaTelemetrySignature({
            rawBody: SAMPLE_BODY,
            timestampHeader: String(FIXED_TS_SEC),
            signatureHeader: signature,
            nowMs: FIXED_NOW_MS,
            primarySecret: PRIMARY_SECRET,
            previousSecret: "",
        });

        expect(result).toEqual({
            valid: true,
            reason: "verified",
            matchedKeySlot: "primary",
        });
    });

    it("rejects a tampered body", () => {
        const signature = computeEaTelemetrySignature(
            PRIMARY_SECRET,
            FIXED_TS_SEC,
            SAMPLE_BODY
        );

        const result = verifyEaTelemetrySignature({
            rawBody: SAMPLE_BODY.replace("12500.5", "999999.9"),
            timestampHeader: String(FIXED_TS_SEC),
            signatureHeader: signature,
            nowMs: FIXED_NOW_MS,
            primarySecret: PRIMARY_SECRET,
            previousSecret: PREVIOUS_SECRET,
        });

        expect(result).toEqual({
            valid: false,
            reason: "invalid_signature",
        });
    });

    it("rejects a signature computed with the wrong secret", () => {
        const signature = computeEaTelemetrySignature(
            "completely-wrong-secret",
            FIXED_TS_SEC,
            SAMPLE_BODY
        );

        const result = verifyEaTelemetrySignature({
            rawBody: SAMPLE_BODY,
            timestampHeader: String(FIXED_TS_SEC),
            signatureHeader: signature,
            nowMs: FIXED_NOW_MS,
            primarySecret: PRIMARY_SECRET,
            previousSecret: PREVIOUS_SECRET,
        });

        expect(result).toEqual({
            valid: false,
            reason: "invalid_signature",
        });
    });

    it("accepts timestamps at exact +-300s skew and rejects >300s past or future", () => {
        const exactPastTs = FIXED_TS_SEC - EA_TELEMETRY_MAX_SKEW_SECONDS;
        const exactFutureTs = FIXED_TS_SEC + EA_TELEMETRY_MAX_SKEW_SECONDS;
        const expiredPastTs = FIXED_TS_SEC - EA_TELEMETRY_MAX_SKEW_SECONDS - 1;
        const expiredFutureTs = FIXED_TS_SEC + EA_TELEMETRY_MAX_SKEW_SECONDS + 1;

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: String(exactPastTs),
                signatureHeader: computeEaTelemetrySignature(
                    PRIMARY_SECRET,
                    exactPastTs,
                    SAMPLE_BODY
                ),
                nowMs: FIXED_NOW_MS,
                primarySecret: PRIMARY_SECRET,
            })
        ).toEqual({
            valid: true,
            reason: "verified",
            matchedKeySlot: "primary",
        });

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: String(exactFutureTs),
                signatureHeader: computeEaTelemetrySignature(
                    PRIMARY_SECRET,
                    exactFutureTs,
                    SAMPLE_BODY
                ),
                nowMs: FIXED_NOW_MS,
                primarySecret: PRIMARY_SECRET,
            })
        ).toEqual({
            valid: true,
            reason: "verified",
            matchedKeySlot: "primary",
        });

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: String(expiredPastTs),
                signatureHeader: computeEaTelemetrySignature(
                    PRIMARY_SECRET,
                    expiredPastTs,
                    SAMPLE_BODY
                ),
                nowMs: FIXED_NOW_MS,
                primarySecret: PRIMARY_SECRET,
            })
        ).toEqual({
            valid: false,
            reason: "expired_timestamp",
        });

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: String(expiredFutureTs),
                signatureHeader: computeEaTelemetrySignature(
                    PRIMARY_SECRET,
                    expiredFutureTs,
                    SAMPLE_BODY
                ),
                nowMs: FIXED_NOW_MS,
                primarySecret: PRIMARY_SECRET,
            })
        ).toEqual({
            valid: false,
            reason: "expired_timestamp",
        });
    });

    it.each([
        "not-a-timestamp",
        "1700000000000", // 13-digit milliseconds
        "-1700000000",
        "1700000000.123",
        "12345678", // 8 digits (too short)
        "0000000000", // zero
    ])("rejects invalid timestamp %s", (badTimestamp) => {
        const signature = computeEaTelemetrySignature(
            PRIMARY_SECRET,
            badTimestamp,
            SAMPLE_BODY
        );

        const result = verifyEaTelemetrySignature({
            rawBody: SAMPLE_BODY,
            timestampHeader: badTimestamp,
            signatureHeader: signature,
            nowMs: FIXED_NOW_MS,
            primarySecret: PRIMARY_SECRET,
        });

        expect(result).toEqual({
            valid: false,
            reason: "invalid_timestamp",
        });
    });

    it("rejects missing or empty headers", () => {
        const signature = computeEaTelemetrySignature(
            PRIMARY_SECRET,
            FIXED_TS_SEC,
            SAMPLE_BODY
        );

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: null,
                signatureHeader: signature,
                nowMs: FIXED_NOW_MS,
                primarySecret: PRIMARY_SECRET,
            })
        ).toEqual({ valid: false, reason: "missing_headers" });

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: String(FIXED_TS_SEC),
                signatureHeader: undefined,
                nowMs: FIXED_NOW_MS,
                primarySecret: PRIMARY_SECRET,
            })
        ).toEqual({ valid: false, reason: "missing_headers" });

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: "   ",
                signatureHeader: "   ",
                nowMs: FIXED_NOW_MS,
                primarySecret: PRIMARY_SECRET,
            })
        ).toEqual({ valid: false, reason: "missing_headers" });
    });

    it("rejects when no env or explicit HMAC secrets are configured", () => {
        delete process.env.EA_TELEMETRY_HMAC_SECRET;
        delete process.env.EA_TELEMETRY_HMAC_SECRET_PREVIOUS;

        const signature = computeEaTelemetrySignature(
            PRIMARY_SECRET,
            FIXED_TS_SEC,
            SAMPLE_BODY
        );

        const result = verifyEaTelemetrySignature({
            rawBody: SAMPLE_BODY,
            timestampHeader: String(FIXED_TS_SEC),
            signatureHeader: signature,
            nowMs: FIXED_NOW_MS,
        });

        expect(result).toEqual({
            valid: false,
            reason: "missing_secret",
        });
    });

    it("reads secrets from process.env when explicit secrets are omitted", () => {
        process.env.EA_TELEMETRY_HMAC_SECRET = PRIMARY_SECRET;
        process.env.EA_TELEMETRY_HMAC_SECRET_PREVIOUS = PREVIOUS_SECRET;

        const sigPrimary = computeEaTelemetrySignature(
            PRIMARY_SECRET,
            FIXED_TS_SEC,
            SAMPLE_BODY
        );
        const sigPrevious = computeEaTelemetrySignature(
            PREVIOUS_SECRET,
            FIXED_TS_SEC,
            SAMPLE_BODY
        );

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: String(FIXED_TS_SEC),
                signatureHeader: sigPrimary,
                nowMs: FIXED_NOW_MS,
            })
        ).toEqual({
            valid: true,
            reason: "verified",
            matchedKeySlot: "primary",
        });

        expect(
            verifyEaTelemetrySignature({
                rawBody: SAMPLE_BODY,
                timestampHeader: String(FIXED_TS_SEC),
                signatureHeader: sigPrevious,
                nowMs: FIXED_NOW_MS,
            })
        ).toEqual({
            valid: true,
            reason: "verified",
            matchedKeySlot: "previous",
        });
    });

    it.each([
        "short-hex",
        "g".repeat(64), // non-hex character
        "a".repeat(63), // 63 chars
        "a".repeat(65), // 65 chars
        `sha256=${"a".repeat(64)}`, // prefixed
    ])("rejects malformed hex signature %s", (badSig) => {
        const result = verifyEaTelemetrySignature({
            rawBody: SAMPLE_BODY,
            timestampHeader: String(FIXED_TS_SEC),
            signatureHeader: badSig,
            nowMs: FIXED_NOW_MS,
            primarySecret: PRIMARY_SECRET,
        });

        expect(result).toEqual({
            valid: false,
            reason: "invalid_signature",
        });
    });

    it("detects whether EA telemetry HMAC secrets are configured", () => {
        delete process.env.EA_TELEMETRY_HMAC_SECRET;
        delete process.env.EA_TELEMETRY_HMAC_SECRET_PREVIOUS;
        expect(isEaTelemetryHmacConfigured()).toBe(false);

        process.env.EA_TELEMETRY_HMAC_SECRET = PRIMARY_SECRET;
        expect(isEaTelemetryHmacConfigured()).toBe(true);
    });

    it("enforces one-time nonce consumption with 300s TTL in memory fallback", async () => {
        vi.spyOn(redisModule, "getRedisClient").mockReturnValue(null);
        const nonce = `mem-nonce-${Date.now()}`;
        const t0 = 1_700_000_000_000;

        expect(await consumeEaTelemetryNonce("", t0)).toBe(false);
        expect(await consumeEaTelemetryNonce("x".repeat(257), t0)).toBe(false);
        expect(await consumeEaTelemetryNonce(nonce, t0)).toBe(true);
        expect(await consumeEaTelemetryNonce(nonce, t0 + 10_000)).toBe(false);
        expect(await consumeEaTelemetryNonce(nonce, t0 + 301_000)).toBe(true);

        vi.restoreAllMocks();
    });

    it("uses Redis SET EX 300 NX when Redis is available and rejects duplicates", async () => {
        const mockSet = vi
            .fn()
            .mockResolvedValueOnce("OK")
            .mockResolvedValueOnce(null);
        vi.spyOn(redisModule, "getRedisClient").mockReturnValue({
            set: mockSet,
        } as never);

        expect(await consumeEaTelemetryNonce("redis-nonce-1")).toBe(true);
        expect(await consumeEaTelemetryNonce("redis-nonce-1")).toBe(false);
        expect(mockSet).toHaveBeenNthCalledWith(
            1,
            "ea-telemetry-nonce:redis-nonce-1",
            "1",
            "EX",
            300,
            "NX"
        );

        vi.restoreAllMocks();
    });
});
