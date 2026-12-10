import { prisma } from "@/lib/prisma";

export const APPROVED_LICENSE_NOTE_PREFIX = "Approved via TheNextTrade";

export interface LicenseUserIdentity {
    accountType?: "REAL" | "DEMO" | null;
    telegramId?: string | null;
    username?: string | null;
}

/**
 * Normalizes a Telegram handle or username into a clean handle without leading `@`,
 * `t.me/` URL prefixes, trailing slashes, commas, newlines, or extra whitespace.
 */
export function normalizeHandle(raw?: string | null): string | null {
    if (typeof raw !== "string") return null;

    const cleaned = raw
        .trim()
        .replace(/^https?:\/\/(?:www\.)?t\.me\//i, "")
        .replace(/\/+$/, "")
        .replace(/[\r\n,]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^@+/, "")
        .trim();

    return cleaned ? cleaned : null;
}

/**
 * Formats the unified approved EA license note used across DB, CSV backup,
 * and Google Sheet syncs:
 * `Approved via TheNextTrade | REAL | TG: @... | User: @...`
 */
export function formatApprovedLicenseNote(
    identity?: LicenseUserIdentity | null
): string {
    const parts: string[] = [APPROVED_LICENSE_NOTE_PREFIX];
    if (identity?.accountType === "REAL" || identity?.accountType === "DEMO") {
        parts.push(identity.accountType);
    }

    const tg = normalizeHandle(identity?.telegramId);
    const user = normalizeHandle(identity?.username);

    if (tg) {
        parts.push(`TG: @${tg}`);
    }
    if (user) {
        parts.push(`User: @${user}`);
    }

    return parts.join(" | ");
}

/**
 * Formats the Column F (`NAME`) display value on Google Sheet, preferring the
 * user's normalized `@telegram` handle and falling back to display name/email.
 */
export function formatSheetDisplayName(params: {
    telegramId?: string | null;
    name?: string | null;
    email?: string | null;
    fallback?: string;
}): string {
    const tg = normalizeHandle(params.telegramId);
    if (tg) {
        return `@${tg}`;
    }

    return (
        params.name?.trim() ||
        params.email?.trim() ||
        params.fallback ||
        "Trader"
    );
}

/**
 * Resolves a user's Telegram handle and platform username for license notes,
 * preferring Profile data and falling back to explicit or VipRequest Telegram IDs.
 */
export async function resolveLicenseUserIdentity(params: {
    userId: string;
    accountNumber?: string | null;
    profile?: LicenseUserIdentity | null;
    fallbackTelegramId?: string | null;
}): Promise<{ telegramId: string | null; username: string | null }> {
    let telegramId = normalizeHandle(params.profile?.telegramId);
    let username = normalizeHandle(params.profile?.username);

    if (!params.profile && params.userId) {
        try {
            const profile = await prisma.profile?.findUnique?.({
                where: { userId: params.userId },
                select: { telegramId: true, username: true },
            });
            if (profile) {
                telegramId = normalizeHandle(profile.telegramId);
                username = normalizeHandle(profile.username);
            }
        } catch {
            // Non-fatal: continue with fallback sources
        }
    }

    if (!telegramId) {
        telegramId = normalizeHandle(params.fallbackTelegramId);
    }

    if (!telegramId && params.userId) {
        try {
            const cleanAccount = params.accountNumber?.trim();
            if (cleanAccount) {
                const accountVip = await prisma.vipRequest?.findFirst?.({
                    where: {
                        userId: params.userId,
                        accountNumber: cleanAccount,
                        telegramId: { not: "" },
                    },
                    select: { telegramId: true },
                    orderBy: { createdAt: "desc" },
                });
                telegramId = normalizeHandle(accountVip?.telegramId);
            }

            if (!telegramId) {
                const latestVip = await prisma.vipRequest?.findFirst?.({
                    where: {
                        userId: params.userId,
                        telegramId: { not: "" },
                    },
                    select: { telegramId: true },
                    orderBy: { createdAt: "desc" },
                });
                telegramId = normalizeHandle(latestVip?.telegramId);
            }
        } catch {
            // Non-fatal: partial prisma mocks or transient DB errors
        }
    }

    return {
        telegramId: telegramId ?? null,
        username: username ?? null,
    };
}

/**
 * Batch-resolves Telegram handles and platform usernames across many users
 * without N+1 queries.
 */
export async function resolveLicenseUserIdentitiesMap(params: {
    users: Array<{
        userId: string;
        profile?: LicenseUserIdentity | null;
    }>;
}): Promise<Map<string, { telegramId: string | null; username: string | null }>> {
    const result = new Map<
        string,
        { telegramId: string | null; username: string | null }
    >();
    const seenWithDefinedProfile = new Set<string>();

    for (const u of params.users) {
        if (!u.userId) continue;

        let entry = result.get(u.userId);
        if (!entry) {
            entry = { telegramId: null, username: null };
            result.set(u.userId, entry);
        }

        if (u.profile !== undefined) {
            seenWithDefinedProfile.add(u.userId);
        }

        if (u.profile) {
            entry.telegramId =
                entry.telegramId ?? normalizeHandle(u.profile.telegramId);
            entry.username =
                entry.username ?? normalizeHandle(u.profile.username);
        }
    }

    const missingProfileIds = Array.from(result.keys()).filter(
        (userId) => !seenWithDefinedProfile.has(userId)
    );

    if (missingProfileIds.length > 0) {
        try {
            const profiles = await prisma.profile?.findMany?.({
                where: { userId: { in: missingProfileIds } },
                select: { userId: true, telegramId: true, username: true },
            });
            if (Array.isArray(profiles)) {
                for (const profile of profiles) {
                    const entry = result.get(profile.userId);
                    if (!entry) continue;
                    entry.telegramId =
                        entry.telegramId ??
                        normalizeHandle(profile.telegramId);
                    entry.username =
                        entry.username ?? normalizeHandle(profile.username);
                }
            }
        } catch {
            // Non-fatal: continue with fallback sources
        }
    }

    const missingTgIds = Array.from(result.entries())
        .filter(([, identity]) => !identity.telegramId)
        .map(([userId]) => userId);

    if (missingTgIds.length > 0) {
        try {
            const vipRequests = await prisma.vipRequest?.findMany?.({
                where: {
                    userId: { in: missingTgIds },
                    telegramId: { not: "" },
                },
                select: { userId: true, telegramId: true },
                orderBy: { createdAt: "desc" },
            });
            if (Array.isArray(vipRequests)) {
                for (const vip of vipRequests) {
                    const entry = result.get(vip.userId);
                    if (!entry || entry.telegramId) continue;
                    const normalized = normalizeHandle(vip.telegramId);
                    if (normalized) {
                        entry.telegramId = normalized;
                    }
                }
            }
        } catch {
            // Non-fatal: partial prisma mocks or transient DB errors
        }
    }

    return result;
}
