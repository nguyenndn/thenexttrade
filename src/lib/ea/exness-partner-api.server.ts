import "server-only";

import {
    createHash,
    createPrivateKey,
    createPublicKey,
    sign,
    timingSafeEqual,
    type KeyObject,
} from "node:crypto";
import { normalizeAccountNumber, normalizeBrokerKey } from "@/lib/trading-account-identity";

export const EXNESS_NOT_FOUND_MARKER = "Exness API: NOT FOUND";
export const SYSTEM_EXNESS_APPROVED_BY = "SYSTEM_EXNESS_API";

const DEFAULT_BASE_URL = "https://api.exness.com";
const DEFAULT_FALLBACK_URL = "https://api.exness-api.com";
const REQUEST_TIMEOUT_MS = 8_000;
const USER_AGENT = "TheNextTrade/1.0";
const PKCS8_ED25519_DER_PREFIX_HEX = "302e020100300506032b657004220420";
const RATE_LIMIT_MAX_CALLS = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const FAILOVER_STATUS_CODES = new Set([502, 503, 504]);

export interface ExnessClientAccountRecord {
    client_account: string;
    client_uid?: string | null;
    partner_code?: string | null;
    client_account_type?: string | null;
    client_account_created?: string | null;
    client_country?: string | null;
    volume_lots?: number | string | null;
    volume_mln_usd?: number | string | null;
    reward_usd?: number | string | null;
    [key: string]: unknown;
}

export type ExnessVerificationOutcome =
    | {
          outcome: "FOUND";
          source: "CLIENT_ACCOUNTS_REPORT" | "AFFILIATION";
          accountNumber: string;
          record?: ExnessClientAccountRecord;
          partnerCode?: string | null;
          clientUid?: string | null;
          clientAccountType?: string | null;
          volumeLots?: number | null;
          rewardUsd?: number | null;
          accounts?: string[];
      }
    | {
          outcome: "NOT_FOUND";
          accountNumber: string;
      }
    | {
          outcome: "UNCONFIGURED";
          error: string;
      }
    | {
          outcome: "RATE_LIMITED";
          error: string;
          retryAfterSeconds: number;
      }
    | {
          outcome: "ERROR";
          error: string;
          statusCode?: number;
          errorCode?: number;
      };

export interface VerifyExnessIbRealAccountParams {
    accountNumber: string;
    email?: string | null;
    mt5OwnershipVerified?: boolean;
    userIdForRateLimit?: string | null;
    bypassRateLimit?: boolean;
}

interface ExnessSignPayload {
    api_key: string;
    idempotency_key: string;
    timestamp: number;
    sign_version: number;
    method: string;
    path: string;
    body_hash: string;
}

interface ExnessApiErrorBody {
    code?: number;
    description?: string;
    message?: string;
    detail?: string;
}

let cachedClockOffsetMs = 0;
const rateLimitBuckets = new Map<string, number[]>();

export function resetExnessRateLimitForTests(): void {
    rateLimitBuckets.clear();
}

export function resetExnessClockOffsetForTests(): void {
    cachedClockOffsetMs = 0;
}

export function isExnessBroker(broker: string | null | undefined): boolean {
    return normalizeBrokerKey(broker) === "EXNESS";
}

export function hasExnessNotFoundNote(note: string | null | undefined): boolean {
    return typeof note === "string" && note.includes(EXNESS_NOT_FOUND_MARKER);
}

function getApiKey(): string {
    return (process.env.EXN_API_KEY || "").trim();
}

function getPrivateKeyRaw(): string {
    return (process.env.EXN_PRIVATE_KEY || "").trim();
}

function getBaseUrls(): string[] {
    const primary = (process.env.EXN_API_BASE_URL || DEFAULT_BASE_URL)
        .trim()
        .replace(/\/+$/, "");
    const fallback = (process.env.EXN_API_FALLBACK_URL || DEFAULT_FALLBACK_URL)
        .trim()
        .replace(/\/+$/, "");

    const urls: string[] = [];
    if (primary) urls.push(primary);
    if (fallback && fallback !== primary) urls.push(fallback);
    return urls.length > 0 ? urls : [DEFAULT_BASE_URL, DEFAULT_FALLBACK_URL];
}

export function isExnessPartnerApiConfigured(): boolean {
    return Boolean(getApiKey() && getPrivateKeyRaw());
}

function parseExnessPrivateKey(rawInput: string): KeyObject {
    const trimmed = rawInput.trim();
    if (!trimmed) {
        throw new Error("EXN_PRIVATE_KEY is empty.");
    }

    if (/^[0-9a-fA-F]{128}$/.test(trimmed)) {
        const raw = Buffer.from(trimmed, "hex");
        const seed = raw.subarray(0, 32);
        const expectedPublic = raw.subarray(32, 64);

        const pkcs8Der = Buffer.concat([
            Buffer.from(PKCS8_ED25519_DER_PREFIX_HEX, "hex"),
            seed,
        ]);

        const privateKey = createPrivateKey({
            key: pkcs8Der,
            format: "der",
            type: "pkcs8",
        });

        const spkiDer = createPublicKey(privateKey).export({
            type: "spki",
            format: "der",
        });
        const spkiBuffer = Buffer.isBuffer(spkiDer)
            ? spkiDer
            : Buffer.from(spkiDer);
        const derivedPublic = spkiBuffer.subarray(spkiBuffer.length - 32);

        if (
            derivedPublic.length !== 32 ||
            !timingSafeEqual(derivedPublic, expectedPublic)
        ) {
            throw new Error(
                "Exness Ed25519 private key public-key suffix mismatch."
            );
        }

        return privateKey;
    }

    const pem = trimmed.replace(/\\n/g, "\n");
    if (pem.includes("-----BEGIN PRIVATE KEY-----")) {
        const privateKey = createPrivateKey({
            key: pem,
            format: "pem",
            type: "pkcs8",
        });
        if (privateKey.asymmetricKeyType !== "ed25519") {
            throw new Error(
                `Unsupported Exness private key type: ${privateKey.asymmetricKeyType ?? "unknown"}.`
            );
        }
        return privateKey;
    }

    throw new Error(
        "EXN_PRIVATE_KEY must be a 128-character hex Ed25519 key or PKCS#8 PEM."
    );
}

function signExnessRequest(params: {
    apiKey: string;
    privateKey: KeyObject;
    method: string;
    path: string;
    body: string;
    timestampMs: number;
}): Record<string, string> {
    const bodyHash = createHash("sha256")
        .update(params.body, "utf8")
        .digest("base64url");

    const payload: ExnessSignPayload = {
        api_key: params.apiKey,
        idempotency_key: "",
        timestamp: params.timestampMs,
        sign_version: 1,
        method: params.method.toUpperCase(),
        path: params.path,
        body_hash: bodyHash,
    };

    const rawPayloadBytes = Buffer.from(JSON.stringify(payload), "utf8");
    const exnData = rawPayloadBytes.toString("base64url");
    const exnSign = sign(null, rawPayloadBytes, params.privateKey).toString(
        "base64url"
    );

    const headers: Record<string, string> = {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
        "EXN-API-KEY": params.apiKey,
        "EXN-TIMESTAMP": String(params.timestampMs),
        "EXN-SIGN-VERSION": "1",
        "EXN-DATA": exnData,
        "EXN-SIGN": exnSign,
    };

    if (params.body.length > 0) {
        headers["Content-Type"] = "application/json";
    }

    return headers;
}

function parseJsonSafe(text: string): unknown {
    if (!text) return null;
    try {
        return JSON.parse(text) as unknown;
    } catch {
        return null;
    }
}

function parseOptionalFiniteNumber(value: unknown): number | null {
    if (typeof value === "number") {
        return Number.isFinite(value) ? value : null;
    }
    if (typeof value === "string" && value.trim()) {
        const parsed = Number(value.trim());
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}

function isTimestampDrift401(status: number, body: unknown): boolean {
    if (status !== 401 || !body || typeof body !== "object") {
        return false;
    }
    const errBody = body as ExnessApiErrorBody;
    return (
        Number(errBody.code) === 1001 &&
        typeof errBody.description === "string" &&
        errBody.description.toLowerCase().includes("timestamp")
    );
}

async function executeSignedExnessRequest(params: {
    method: "GET" | "POST";
    path: string;
    body?: string;
}): Promise<
    | { ok: true; status: number; data: unknown }
    | { ok: false; error: string; statusCode?: number; errorCode?: number }
> {
    const apiKey = getApiKey();
    let privateKey: KeyObject;
    try {
        privateKey = parseExnessPrivateKey(getPrivateKeyRaw());
    } catch (err) {
        return {
            ok: false,
            error:
                err instanceof Error
                    ? err.message
                    : "Invalid EXN_PRIVATE_KEY configuration.",
        };
    }

    const bodyStr = params.body ?? "";
    const baseUrls = getBaseUrls();
    let lastErrorMessage = "Exness Partner API request failed.";
    let lastStatusCode: number | undefined;
    let lastErrorCode: number | undefined;

    for (let urlIndex = 0; urlIndex < baseUrls.length; urlIndex++) {
        const baseUrl = baseUrls[urlIndex];
        const targetUrl = `${baseUrl}${params.path}`;
        let clockRetried = false;

        while (true) {
            const timestampMs = Math.round(Date.now() + cachedClockOffsetMs);
            const headers = signExnessRequest({
                apiKey,
                privateKey,
                method: params.method,
                path: params.path,
                body: bodyStr,
                timestampMs,
            });

            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

            try {
                const response = await fetch(targetUrl, {
                    method: params.method,
                    headers,
                    ...(params.method === "POST" ? { body: bodyStr } : {}),
                    redirect: "error",
                    cache: "no-store",
                    signal: controller.signal,
                });

                const rawText = await response.text();
                const parsedBody = parseJsonSafe(rawText);

                if (
                    !clockRetried &&
                    isTimestampDrift401(response.status, parsedBody)
                ) {
                    const serverDateHeader = response.headers.get("date");
                    const serverDateMs = serverDateHeader
                        ? Date.parse(serverDateHeader)
                        : Number.NaN;
                    if (Number.isFinite(serverDateMs)) {
                        cachedClockOffsetMs = serverDateMs - Date.now();
                        clockRetried = true;
                        continue;
                    }
                }

                if (FAILOVER_STATUS_CODES.has(response.status)) {
                    lastStatusCode = response.status;
                    lastErrorMessage = `Exness API upstream error (HTTP ${response.status})`;
                    break;
                }

                if (!response.ok) {
                    const errObj =
                        parsedBody && typeof parsedBody === "object"
                            ? (parsedBody as ExnessApiErrorBody)
                            : null;
                    const errCode =
                        errObj?.code !== undefined
                            ? Number(errObj.code)
                            : undefined;
                    const errDesc =
                        errObj?.description ||
                        errObj?.message ||
                        errObj?.detail ||
                        rawText.slice(0, 200) ||
                        `HTTP ${response.status}`;
                    return {
                        ok: false,
                        statusCode: response.status,
                        ...(errCode !== undefined && Number.isFinite(errCode)
                            ? { errorCode: errCode }
                            : {}),
                        error: `Exness API error (${response.status}): ${errDesc}`,
                    };
                }

                return {
                    ok: true,
                    status: response.status,
                    data: parsedBody,
                };
            } catch (err) {
                lastErrorMessage =
                    err instanceof Error
                        ? err.message
                        : "Network error reaching Exness API";
                lastStatusCode = undefined;
                lastErrorCode = undefined;
                break;
            } finally {
                clearTimeout(timer);
            }
        }
    }

    return {
        ok: false,
        error: lastErrorMessage,
        ...(lastStatusCode !== undefined ? { statusCode: lastStatusCode } : {}),
        ...(lastErrorCode !== undefined ? { errorCode: lastErrorCode } : {}),
    };
}

function consumeRateLimit(userKey: string): {
    allowed: boolean;
    retryAfterSeconds: number;
} {
    const now = Date.now();
    const cutoff = now - RATE_LIMIT_WINDOW_MS;
    const existing = (rateLimitBuckets.get(userKey) || []).filter(
        (ts) => ts > cutoff
    );

    if (existing.length >= RATE_LIMIT_MAX_CALLS) {
        rateLimitBuckets.set(userKey, existing);
        const oldest = existing[0] ?? now;
        const retryAfterSeconds = Math.max(
            1,
            Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000)
        );
        return { allowed: false, retryAfterSeconds };
    }

    existing.push(now);
    rateLimitBuckets.set(userKey, existing);
    return { allowed: true, retryAfterSeconds: 0 };
}

function extractClientAccountRows(data: unknown): ExnessClientAccountRecord[] {
    if (Array.isArray(data)) {
        return data.filter(
            (item): item is ExnessClientAccountRecord =>
                Boolean(item && typeof item === "object")
        );
    }
    if (data && typeof data === "object") {
        const obj = data as { data?: unknown; results?: unknown };
        const candidate = Array.isArray(obj.data)
            ? obj.data
            : Array.isArray(obj.results)
              ? obj.results
              : [];
        return candidate.filter(
            (item): item is ExnessClientAccountRecord =>
                Boolean(item && typeof item === "object")
        );
    }
    return [];
}

function isDemoOrTrialClientRow(row: ExnessClientAccountRecord): boolean {
    const acctType = String(row.client_account_type ?? "").toLowerCase();
    return acctType.includes("demo") || acctType.includes("trial");
}

export async function findExnessClientAccount(
    accountNumber: string
): Promise<ExnessVerificationOutcome> {
    const cleanAccountNumber = normalizeAccountNumber(accountNumber);
    if (!/^\d{4,20}$/.test(cleanAccountNumber)) {
        return {
            outcome: "ERROR",
            error: "Invalid Exness account number format.",
        };
    }

    if (!isExnessPartnerApiConfigured()) {
        return {
            outcome: "UNCONFIGURED",
            error: "Exness Partner API credentials are not configured.",
        };
    }

    const path = `/v1/partnership/reports/clients/accounts?client_account=${encodeURIComponent(cleanAccountNumber)}&limit=10`;
    const res = await executeSignedExnessRequest({
        method: "GET",
        path,
    });

    if (!res.ok) {
        return {
            outcome: "ERROR",
            error: res.error,
            ...(res.statusCode !== undefined
                ? { statusCode: res.statusCode }
                : {}),
            ...(res.errorCode !== undefined
                ? { errorCode: res.errorCode }
                : {}),
        };
    }

    const rows = extractClientAccountRows(res.data);
    const matched = rows.find((row) => {
        const rowAccount = String(row.client_account ?? "").trim();
        if (rowAccount !== cleanAccountNumber) return false;
        if (isDemoOrTrialClientRow(row)) return false;
        return true;
    });

    if (!matched) {
        return {
            outcome: "NOT_FOUND",
            accountNumber: cleanAccountNumber,
        };
    }

    return {
        outcome: "FOUND",
        source: "CLIENT_ACCOUNTS_REPORT",
        accountNumber: cleanAccountNumber,
        record: matched,
        partnerCode: matched.partner_code ?? null,
        clientUid: matched.client_uid ?? null,
        clientAccountType: matched.client_account_type ?? null,
        volumeLots: parseOptionalFiniteNumber(matched.volume_lots),
        rewardUsd: parseOptionalFiniteNumber(matched.reward_usd),
    };
}

export async function checkExnessClientAffiliation(
    email: string,
    accountNumber: string
): Promise<ExnessVerificationOutcome> {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanAccountNumber = normalizeAccountNumber(accountNumber);

    if (!/^\d{4,20}$/.test(cleanAccountNumber)) {
        return {
            outcome: "ERROR",
            error: "Invalid Exness account number format.",
        };
    }

    if (!cleanEmail) {
        return {
            outcome: "NOT_FOUND",
            accountNumber: cleanAccountNumber,
        };
    }

    if (!isExnessPartnerApiConfigured()) {
        return {
            outcome: "UNCONFIGURED",
            error: "Exness Partner API credentials are not configured.",
        };
    }

    const res = await executeSignedExnessRequest({
        method: "POST",
        path: "/v1/partnership/affiliation",
        body: JSON.stringify({ email: cleanEmail }),
    });

    if (!res.ok) {
        return {
            outcome: "ERROR",
            error: res.error,
            ...(res.statusCode !== undefined
                ? { statusCode: res.statusCode }
                : {}),
            ...(res.errorCode !== undefined
                ? { errorCode: res.errorCode }
                : {}),
        };
    }

    const payload =
        res.data && typeof res.data === "object"
            ? (res.data as {
                  affiliation?: unknown;
                  accounts?: unknown;
                  client_uid?: string | null;
                  partner_code?: string | null;
              })
            : null;

    const accounts = Array.isArray(payload?.accounts)
        ? payload.accounts
              .map((acct) => String(acct ?? "").trim())
              .filter(Boolean)
        : [];

    if (payload?.affiliation === true && accounts.includes(cleanAccountNumber)) {
        return {
            outcome: "FOUND",
            source: "AFFILIATION",
            accountNumber: cleanAccountNumber,
            partnerCode: payload.partner_code ?? null,
            clientUid: payload.client_uid ?? null,
            accounts,
        };
    }

    return {
        outcome: "NOT_FOUND",
        accountNumber: cleanAccountNumber,
    };
}

export async function verifyExnessIbRealAccount(
    params: VerifyExnessIbRealAccountParams
): Promise<ExnessVerificationOutcome> {
    const cleanAccountNumber = normalizeAccountNumber(params.accountNumber);
    if (!/^\d{4,20}$/.test(cleanAccountNumber)) {
        return {
            outcome: "ERROR",
            error: "Account number must be 4 to 20 digits.",
        };
    }

    if (!isExnessPartnerApiConfigured()) {
        return {
            outcome: "UNCONFIGURED",
            error: "Exness Partner API credentials are not configured.",
        };
    }

    if (!params.bypassRateLimit) {
        const rateLimitKey =
            params.userIdForRateLimit?.trim() || "__anonymous__";
        const quota = consumeRateLimit(rateLimitKey);
        if (!quota.allowed) {
            return {
                outcome: "RATE_LIMITED",
                retryAfterSeconds: quota.retryAfterSeconds,
                error: `Rate limit exceeded. Try again in ${quota.retryAfterSeconds}s.`,
            };
        }
    }

    const cleanEmail = params.email?.trim() || "";

    if (params.mt5OwnershipVerified !== true) {
        if (!cleanEmail) {
            return {
                outcome: "NOT_FOUND",
                accountNumber: cleanAccountNumber,
            };
        }
        return checkExnessClientAffiliation(cleanEmail, cleanAccountNumber);
    }

    const accountReportOutcome =
        await findExnessClientAccount(cleanAccountNumber);
    if (accountReportOutcome.outcome !== "NOT_FOUND") {
        return accountReportOutcome;
    }

    if (!cleanEmail) {
        return accountReportOutcome;
    }

    return checkExnessClientAffiliation(cleanEmail, cleanAccountNumber);
}
