import crypto from "crypto";
import { describe, it, expect, afterEach } from "vitest";
import { encryptPassword, decryptPassword } from "./crypto";

function encryptLegacyV1(plaintext: string, rawKey: string): string {
    const key = crypto.createHash("sha256").update(rawKey).digest();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    let encrypted = cipher.update(plaintext, "utf8", "hex");
    encrypted += cipher.final("hex");
    const authTag = cipher.getAuthTag().toString("hex");
    return `${iv.toString("hex")}:${encrypted}:${authTag}`;
}

describe("crypto module (AES-256-GCM)", () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
        process.env = { ...originalEnv };
    });

    it("successfully encrypts and decrypts passwords", () => {
        const password = "mySecretInvestorPass123!@#";
        const encrypted = encryptPassword(password);

        expect(encrypted).not.toBe(password);
        expect(encrypted).toContain(":");
        expect(encrypted.startsWith("v2:")).toBe(true);

        const decrypted = decryptPassword(encrypted);
        expect(decrypted).toBe(password);
    });

    it("generates different IVs and ciphertexts for identical inputs", () => {
        const password = "samePassword";
        const enc1 = encryptPassword(password);
        const enc2 = encryptPassword(password);

        expect(enc1).not.toBe(enc2);
        expect(decryptPassword(enc1)).toBe(password);
        expect(decryptPassword(enc2)).toBe(password);
    });

    it("throws an error when ciphertext is malformed or tampered with", () => {
        expect(() => decryptPassword("invalid-cipher")).toThrow(
            /Malformed ciphertext/
        );

        const valid = encryptPassword("validPass");
        const parts = valid.split(":");
        // Tamper with encrypted content
        const tampered = `${parts[0]}:${parts[1]}:${parts[2].slice(0, -2)}aa:${parts[3]}`;
        expect(() => decryptPassword(tampered)).toThrow();
    });

    it("supports v1 legacy and v2 domain-separated roundtrips", () => {
        process.env.MT5_IMPORT_ENCRYPTION_KEY = "dedicated-mt5-key-for-testing";
        const password = "LegacyAndModernPassword#2026";

        const v1Payload = encryptLegacyV1(
            password,
            process.env.MT5_IMPORT_ENCRYPTION_KEY
        );
        expect(decryptPassword(v1Payload)).toBe(password);

        const v2Payload = encryptPassword(password);
        expect(v2Payload.startsWith("v2:")).toBe(true);
        expect(decryptPassword(v2Payload)).toBe(password);

        // Domain separation: stripping v2: prefix must NOT decrypt as v1
        expect(() => decryptPassword(v2Payload.slice(3))).toThrow();
    });

    it("does not fall back to SUPABASE_SERVICE_ROLE_KEY for new encryptions in production while preserving v1 reads", () => {
        (process.env as Record<string, string | undefined>).NODE_ENV =
            "production";
        delete process.env.MT5_IMPORT_ENCRYPTION_KEY;
        delete process.env.NEXTAUTH_SECRET;
        process.env.SUPABASE_SERVICE_ROLE_KEY = "supabase-service-role-secret";

        expect(() => encryptPassword("newPassword123")).toThrow(
            /Missing dedicated encryption key/
        );

        const legacyRow = encryptLegacyV1(
            "existingDbPassword",
            process.env.SUPABASE_SERVICE_ROLE_KEY
        );
        expect(decryptPassword(legacyRow)).toBe("existingDbPassword");
    });

    it("rejects invalid IV and authTag lengths", () => {
        process.env.MT5_IMPORT_ENCRYPTION_KEY = "length-validation-key";
        const validV2 = encryptPassword("testSecret");
        const [, ivHex, cipherHex, tagHex] = validV2.split(":");

        // Short / long IV (must be 12 bytes = 24 hex chars)
        expect(() =>
            decryptPassword(`v2:${ivHex.slice(0, 16)}:${cipherHex}:${tagHex}`)
        ).toThrow(/Malformed ciphertext/);
        expect(() =>
            decryptPassword(`v2:${ivHex}00112233:${cipherHex}:${tagHex}`)
        ).toThrow(/Malformed ciphertext/);

        // Short / long authTag (must be 16 bytes = 32 hex chars)
        expect(() =>
            decryptPassword(`v2:${ivHex}:${cipherHex}:${tagHex.slice(0, 8)}`)
        ).toThrow(/Malformed ciphertext/);
        expect(() =>
            decryptPassword(`v2:${ivHex}:${cipherHex}:${tagHex}00`)
        ).toThrow(/Malformed ciphertext/);

        // Legacy v1 invalid lengths
        const validV1 = encryptLegacyV1(
            "testSecret",
            process.env.MT5_IMPORT_ENCRYPTION_KEY
        );
        const [v1Iv, v1Cipher, v1Tag] = validV1.split(":");
        expect(() =>
            decryptPassword(`${v1Iv.slice(0, 16)}:${v1Cipher}:${v1Tag}`)
        ).toThrow(/Malformed ciphertext/);
        expect(() =>
            decryptPassword(`${v1Iv}:${v1Cipher}:${v1Tag.slice(0, 8)}`)
        ).toThrow(/Malformed ciphertext/);
    });
});
