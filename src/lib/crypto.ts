import crypto from "crypto";

const GCM_IV_BYTES = 12;
const GCM_AUTH_TAG_BYTES = 16;
const HEX_PATTERN = /^[0-9a-fA-F]+$/;
const V2_PREFIX = "v2";
const V2_HKDF_SALT = Buffer.from("thenexttrade-mt5-credential-v2", "utf8");
const V2_HKDF_INFO = Buffer.from("aes-256-gcm:investor-password", "utf8");

function getLegacyV1KeyBuffer(): Buffer {
    const rawKey =
        process.env.MT5_IMPORT_ENCRYPTION_KEY ||
        process.env.NEXTAUTH_SECRET ||
        process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!rawKey) {
        if (process.env.NODE_ENV === "production") {
            throw new Error(
                "[Crypto] Missing encryption key material in production."
            );
        }
        return crypto
            .createHash("sha256")
            .update("thenexttrade-mt5-cloud-sync-key-2026")
            .digest();
    }
    return crypto.createHash("sha256").update(rawKey).digest();
}

function getV2KeyBuffer(): Buffer {
    const rawKey =
        process.env.MT5_IMPORT_ENCRYPTION_KEY?.trim() ||
        process.env.NEXTAUTH_SECRET?.trim();
    if (!rawKey) {
        if (process.env.NODE_ENV === "production") {
            throw new Error(
                "[Crypto] Missing dedicated encryption key (MT5_IMPORT_ENCRYPTION_KEY) in production."
            );
        }
        return Buffer.from(
            crypto.hkdfSync(
                "sha256",
                "thenexttrade-mt5-cloud-sync-key-2026-dev",
                V2_HKDF_SALT,
                V2_HKDF_INFO,
                32
            )
        );
    }
    return Buffer.from(
        crypto.hkdfSync("sha256", rawKey, V2_HKDF_SALT, V2_HKDF_INFO, 32)
    );
}

function decryptWithKey(
    key: Buffer,
    ivHex: string,
    encryptedHex: string,
    authTagHex: string
): string {
    if (
        !ivHex ||
        !encryptedHex ||
        !authTagHex ||
        !HEX_PATTERN.test(ivHex) ||
        !HEX_PATTERN.test(authTagHex) ||
        !HEX_PATTERN.test(encryptedHex) ||
        encryptedHex.length % 2 !== 0
    ) {
        throw new Error("Malformed ciphertext payload.");
    }
    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(authTagHex, "hex");
    if (iv.length !== GCM_IV_BYTES || authTag.length !== GCM_AUTH_TAG_BYTES) {
        throw new Error("Malformed ciphertext payload.");
    }
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, {
        authTagLength: GCM_AUTH_TAG_BYTES,
    });
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encryptedHex, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
}

export function encryptPassword(text: string): string {
    const key = getV2KeyBuffer();
    const iv = crypto.randomBytes(GCM_IV_BYTES);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");
    const authTag = cipher.getAuthTag().toString("hex");
    return `${V2_PREFIX}:${iv.toString("hex")}:${encrypted}:${authTag}`;
}

export function decryptPassword(ciphertext: string): string {
    if (!ciphertext || typeof ciphertext !== "string") {
        throw new Error("Malformed ciphertext payload.");
    }
    const parts = ciphertext.split(":");
    if (parts[0] === V2_PREFIX) {
        if (parts.length !== 4) {
            throw new Error("Malformed ciphertext payload.");
        }
        return decryptWithKey(getV2KeyBuffer(), parts[1], parts[2], parts[3]);
    }
    if (parts.length !== 3) {
        throw new Error("Malformed ciphertext payload.");
    }
    return decryptWithKey(
        getLegacyV1KeyBuffer(),
        parts[0],
        parts[1],
        parts[2]
    );
}
