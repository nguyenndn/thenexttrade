import { prisma } from "@/lib/prisma";
import { AccountStatus } from "@prisma/client";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { buildCsvRowKey } from "@/lib/trading-account-identity";
import {
    APPROVED_LICENSE_NOTE_PREFIX,
    formatApprovedLicenseNote,
    formatSheetDisplayName,
    resolveLicenseUserIdentitiesMap,
} from "@/lib/ea/license-note.server";

export type GsnSheetAccountType = "DEMO" | "REAL";

export type GsnSheetOperation =
    | {
          type: "upsert";
          accountNumber: string;
          accountType: GsnSheetAccountType;
          status?: boolean;
          startDay?: string;
          expiryDate?: string; // "" for Lifetime IB (never 2040/2099)
          note?: string;
          name?: string;
          broker?: string;
      }
    | {
          type: "revoke";
          accountNumber: string;
          note?: string;
      }
    | {
          type: "delete";
          accountNumber: string;
          broker?: string;
          note?: string;
      };

export interface GsnSheetSyncResult {
    success: boolean;
    synced: boolean;
    skipped?: boolean;
    mode?: string;
    row?: number;
    section?: GsnSheetAccountType;
    deleted?: boolean;
    error?: string;
}

interface GasWebhookResponse {
    ok: boolean;
    code?: string;
    message?: string;
    action?: string;
    mode?: string;
    found?: boolean;
    deleted?: boolean;
    row?: number;
    section?: GsnSheetAccountType;
    inserted?: number;
    updated?: number;
    revoked?: number;
}

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_ATTEMPTS = 2;

export const DEFAULT_GSN_SHEET_START_DAY = "2026-12-01";

export function isGsnSheetSyncConfigured(): boolean {
    if (process.env.GSN_SHEET_AUTO_SYNC_ENABLED === "false") {
        return false;
    }
    const url = process.env.GSN_SHEET_WEBHOOK_URL?.trim();
    const secret = process.env.GSN_SHEET_WEBHOOK_SECRET?.trim();
    return Boolean(url && secret);
}

export function resolveSheetAccountType(input: {
    explicitType?: string | null;
    accountType?: string | null;
    server?: string | null;
    broker?: string | null;
}): GsnSheetAccountType {
    const explicit = input.explicitType?.trim().toUpperCase();
    if (explicit === "DEMO") return "DEMO";
    if (explicit === "REAL") return "REAL";
    return isDemoTradingAccount(input) ? "DEMO" : "REAL";
}

function formatYmdInVietnamTz(date: Date): string {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);
    const year = parts.find((p) => p.type === "year")?.value ?? "2026";
    const month = parts.find((p) => p.type === "month")?.value ?? "01";
    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${year}-${month}-${day}`;
}

export function formatSheetStartDay(date?: Date | string | null): string {
    if (!date) return DEFAULT_GSN_SHEET_START_DAY;
    if (typeof date === "string") {
        const trimmed = date.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
        const parsed = new Date(trimmed);
        if (!Number.isNaN(parsed.getTime())) {
            return formatYmdInVietnamTz(parsed);
        }
        return DEFAULT_GSN_SHEET_START_DAY;
    }
    if (Number.isNaN(date.getTime())) {
        return DEFAULT_GSN_SHEET_START_DAY;
    }
    return formatYmdInVietnamTz(date);
}

/**
 * Formats expiryDate for Column D ("EXPIRY DATE") on GoldScalperNinja_EA sheet.
 * Lifetime IB licenses (null, empty, or legacy >= 2040 sentinels) always write "".
 */
export function formatSheetExpiryDate(
    expiryDate?: Date | string | null
): string {
    if (!expiryDate) return "";

    let ymd = "";
    let year = 0;

    if (typeof expiryDate === "string") {
        const trimmed = expiryDate.trim();
        if (!trimmed) return "";
        const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
        if (match) {
            year = Number(match[1]);
            ymd = `${match[1]}-${match[2]}-${match[3]}`;
        } else {
            const parsed = new Date(trimmed);
            if (Number.isNaN(parsed.getTime())) return "";
            year = parsed.getUTCFullYear();
            ymd = parsed.toISOString().slice(0, 10);
        }
    } else {
        if (Number.isNaN(expiryDate.getTime())) return "";
        year = expiryDate.getUTCFullYear();
        ymd = expiryDate.toISOString().slice(0, 10);
    }

    if (year >= 2040) return "";
    return ymd;
}

function sanitizeSheetAccountNumber(raw: string): string {
    const trimmed = String(raw || "").trim();
    if (!/^\d{4,20}$/.test(trimmed)) {
        throw new Error(`Invalid MT5 accountNumber for Google Sheet sync: "${raw}"`);
    }
    return trimmed;
}

const NON_RETRYABLE_CODES = new Set([
    "UNAUTHORIZED",
    "INVALID_ACCOUNT",
    "INVALID_ACCOUNT_TYPE",
    "INVALID_JSON",
    "INVALID_ITEMS",
    "EMPTY_BODY",
    "SHEET_NOT_FOUND",
    "UNSUPPORTED_ACTION",
    "UNSAFE_DELETE_TARGET",
]);

async function postToGsnSheetWebhook(
    body: Record<string, unknown>
): Promise<GasWebhookResponse> {
    const url = process.env.GSN_SHEET_WEBHOOK_URL!.trim();
    const secret = process.env.GSN_SHEET_WEBHOOK_SECRET!.trim();
    const payload = JSON.stringify({ ...body, secret });

    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

        try {
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: payload,
                redirect: "follow",
                signal: controller.signal,
            });

            const text = await res.text();
            let json: GasWebhookResponse;
            try {
                json = JSON.parse(text) as GasWebhookResponse;
            } catch {
                throw new Error(
                    `Non-JSON GAS response (HTTP ${res.status}): ${text.slice(0, 200)}`
                );
            }

            if (!json.ok) {
                if (json.code && NON_RETRYABLE_CODES.has(json.code)) {
                    return json;
                }
                throw new Error(
                    `GAS error ${json.code || "UNKNOWN"}: ${json.message || "Request failed"}`
                );
            }

            return json;
        } catch (err) {
            lastError = err;
            if (attempt < MAX_ATTEMPTS) {
                await new Promise((r) => setTimeout(r, 800 * attempt));
            }
        } finally {
            clearTimeout(timer);
        }
    }

    throw lastError instanceof Error
        ? lastError
        : new Error(String(lastError));
}

export function sanitizeSheetCell(value: string | null | undefined): string {
    const cleaned = String(value ?? "")
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, " ")
        .trim();
    if (!cleaned) return "";
    return /^[=+\-@|\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
}

function buildOperationBody(op: GsnSheetOperation): Record<string, unknown> {
    const accountNumber = sanitizeSheetAccountNumber(op.accountNumber);
    if (op.type === "revoke") {
        return {
            action: "revoke",
            accountNumber,
            note: sanitizeSheetCell(op.note || "Revoked via TheNextTrade"),
        };
    }

    if (op.type === "delete") {
        return {
            action: "delete",
            accountNumber,
            broker: sanitizeSheetCell(op.broker || ""),
            note: sanitizeSheetCell(op.note || "Deleted via TheNextTrade"),
        };
    }

    return {
        action: "upsert",
        accountNumber,
        accountType: op.accountType,
        status: op.status ?? true,
        startDay: formatSheetStartDay(op.startDay),
        expiryDate: formatSheetExpiryDate(op.expiryDate),
        note: sanitizeSheetCell(op.note || APPROVED_LICENSE_NOTE_PREFIX),
        name: sanitizeSheetCell(op.name || "Trader"),
        broker: sanitizeSheetCell(op.broker || ""),
    };
}

export async function executeGsnSheetOperation(
    op: GsnSheetOperation
): Promise<GsnSheetSyncResult> {
    if (!isGsnSheetSyncConfigured()) {
        return {
            success: false,
            synced: false,
            skipped: true,
            error: "GSN_SHEET_WEBHOOK_URL is not configured.",
        };
    }

    try {
        const res = await postToGsnSheetWebhook(buildOperationBody(op));
        if (!res.ok) {
            if (op.type === "delete" && res.code === "UNSUPPORTED_ACTION") {
                return executeGsnSheetOperation({
                    type: "revoke",
                    accountNumber: op.accountNumber,
                    note: op.note || "Deleted via TheNextTrade",
                });
            }
            return {
                success: false,
                synced: false,
                error: `${res.code || "GAS_ERROR"}: ${res.message || "Request failed"}`,
            };
        }
        return {
            success: true,
            synced: true,
            mode: res.mode,
            row: res.row,
            section: res.section,
            ...(res.deleted !== undefined ? { deleted: res.deleted } : {}),
        };
    } catch (error) {
        return {
            success: false,
            synced: false,
            error:
                error instanceof Error
                    ? error.message
                    : "Unknown Google Sheet sync error",
        };
    }
}

export async function syncAllLicensesToGsnSheet(options?: {
    removedAccountNumber?: string;
    revokeReason?: string;
}): Promise<GsnSheetSyncResult> {
    if (!isGsnSheetSyncConfigured()) {
        return {
            success: false,
            synced: false,
            skipped: true,
            error: "GSN_SHEET_WEBHOOK_URL is not configured.",
        };
    }

    try {
        const [licenses, tradingAccounts] = await Promise.all([
            prisma.eALicense.findMany({
                include: {
                    user: {
                        select: {
                            name: true,
                            email: true,
                            profile: {
                                select: {
                                    telegramId: true,
                                    username: true,
                                },
                            },
                        },
                    },
                },
                orderBy: { createdAt: "asc" },
            }),
            prisma.tradingAccount.findMany({
                where: { accountNumber: { not: null } },
                select: {
                    userId: true,
                    accountNumber: true,
                    broker: true,
                    accountType: true,
                    server: true,
                },
            }),
        ]);

        const taByKey = new Map<string, (typeof tradingAccounts)[number]>();
        for (const ta of tradingAccounts) {
            if (!ta.accountNumber) continue;
            const key = buildCsvRowKey(ta.accountNumber, ta.broker);
            if (!taByKey.has(key)) taByKey.set(key, ta);
        }

        const now = new Date();
        const approvedLicenses = licenses.filter(
            (lic) =>
                lic.status === AccountStatus.APPROVED &&
                (!lic.expiryDate || lic.expiryDate >= now)
        );
        const identitiesMap = await resolveLicenseUserIdentitiesMap({
            users: approvedLicenses.map((lic) => ({
                userId: lic.userId,
                profile: lic.user?.profile,
            })),
        });

        const items: Record<string, unknown>[] = [];
        const queuedAccounts = new Set<string>();

        for (const lic of licenses) {
            const acct = lic.accountNumber.trim();
            if (!/^\d{4,20}$/.test(acct)) continue;

            const isApproved =
                lic.status === AccountStatus.APPROVED &&
                (!lic.expiryDate || lic.expiryDate >= now);

            if (isApproved) {
                const ta = taByKey.get(buildCsvRowKey(acct, lic.broker));
                const accountType = resolveSheetAccountType({
                    accountType: ta?.accountType,
                    server: ta?.server,
                    broker: lic.broker,
                });
                const identity = identitiesMap.get(lic.userId);
                const userLabel = formatSheetDisplayName({
                    telegramId: identity?.telegramId,
                    name: lic.user?.name,
                    email: lic.user?.email,
                });

                items.push({
                    action: "upsert",
                    accountNumber: acct,
                    accountType,
                    status: true,
                    startDay: DEFAULT_GSN_SHEET_START_DAY,
                    expiryDate: formatSheetExpiryDate(lic.expiryDate),
                    note: sanitizeSheetCell(
                        formatApprovedLicenseNote({
                            ...identity,
                            accountType,
                        })
                    ),
                    name: sanitizeSheetCell(userLabel),
                    broker: sanitizeSheetCell(lic.broker),
                });
                queuedAccounts.add(acct);
            } else if (
                lic.status === AccountStatus.REJECTED ||
                lic.status === AccountStatus.SUSPENDED ||
                lic.status === AccountStatus.EXPIRED ||
                (lic.status === AccountStatus.APPROVED &&
                    lic.expiryDate &&
                    lic.expiryDate < now)
            ) {
                items.push({
                    action: "revoke",
                    accountNumber: acct,
                    note: sanitizeSheetCell(
                        lic.rejectReason?.trim() ||
                        options?.revokeReason ||
                        `Status ${lic.status}`
                    ),
                });
                queuedAccounts.add(acct);
            }
        }

        const extraRemoved = options?.removedAccountNumber?.trim();
        if (
            extraRemoved &&
            /^\d{4,20}$/.test(extraRemoved) &&
            !queuedAccounts.has(extraRemoved)
        ) {
            items.push({
                action: "revoke",
                accountNumber: extraRemoved,
                note: sanitizeSheetCell(options?.revokeReason || "Removed via TheNextTrade"),
            });
        }

        if (items.length === 0) {
            return { success: true, synced: true };
        }

        const batchRes = await postToGsnSheetWebhook({
            action: "batch_sync",
            items,
        });

        if (batchRes.ok) {
            return { success: true, synced: true };
        }

        // Backward-compatibility fallback if deployed Code.gs predates batch_sync
        if (batchRes.code === "UNSUPPORTED_ACTION") {
            for (const item of items) {
                const singleRes = await postToGsnSheetWebhook(item);
                if (!singleRes.ok) {
                    return {
                        success: false,
                        synced: false,
                        error: `${singleRes.code || "GAS_ERROR"}: ${singleRes.message || "Item sync failed"}`,
                    };
                }
            }
            return { success: true, synced: true };
        }

        return {
            success: false,
            synced: false,
            error: `${batchRes.code || "GAS_ERROR"}: ${batchRes.message || "Batch sync failed"}`,
        };
    } catch (error) {
        return {
            success: false,
            synced: false,
            error:
                error instanceof Error
                    ? error.message
                    : "Unknown Google Sheet sync error",
        };
    }
}
