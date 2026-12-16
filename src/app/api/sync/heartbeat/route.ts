import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { detectBroker } from "@/lib/ea/broker-detection";
import { parseBrokerNumber } from "@/lib/utils";
import { rateLimit } from "@/lib/rate-limit";
import { normalizeSyncApiKey } from "@/lib/utils/api-key";
import { normalizeCurrencyCode } from "@/lib/utils/cent-account";
import { isCentCurrencyOrServer } from "@/lib/trading-account-lock.server";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";

const MAX_BODY_BYTES = 1 * 1024 * 1024;
const MAX_ACCOUNTS_PER_REQUEST = 25;

const limiter = rateLimit({
    uniqueTokenPerInterval: 500,
    interval: 60000,
});

const ipLimiter = rateLimit({
    uniqueTokenPerInterval: 500,
    interval: 60000,
});

/**
 * Parse a numeric value from a Trade Manager payload, tolerating locale
 * formatting (US "1,234.56" or EU "1.234,56") and rejecting null/empty/NaN
 * instead of corrupting the column.
 */
function parseNumeric(val: unknown): number | undefined {
    const n = parseBrokerNumber(val);
    return n === null ? undefined : n;
}

/**
 * POST /api/sync/heartbeat
 * Trade Manager app sends periodic heartbeats for all connected accounts.
 * Auth: X-Sync-Key header
 */
export async function POST(request: NextRequest) {
    try {
        const clientIp = getClientIpFromHeaders(request.headers, "anon");
        try {
            await ipLimiter.check(120, `sync-heartbeat-ip:${clientIp}`);
        } catch {
            return NextResponse.json(
                { error: "Rate limit exceeded" },
                { status: 429 }
            );
        }

        const rawApiKey =
            request.headers.get("X-Sync-Key") ||
            request.headers.get("X-API-Key");
        const syncApiKey = normalizeSyncApiKey(rawApiKey);
        if (!syncApiKey) {
            return NextResponse.json(
                { error: "Missing sync API key" },
                { status: 401 }
            );
        }

        // Rate limit by key (consistent with the other sync routes)
        try {
            await limiter.check(120, syncApiKey);
        } catch {
            return NextResponse.json(
                { error: "Rate limit exceeded" },
                { status: 429 }
            );
        }

        let user = await prisma.user.findUnique({
            where: { syncApiKey },
            select: {
                id: true,
                tradingAccounts: {
                    select: {
                        id: true,
                        accountNumber: true,
                        broker: true,
                        server: true,
                        currency: true,
                    },
                },
            },
        });

        if (!user && rawApiKey && rawApiKey.trim() !== syncApiKey) {
            user = await prisma.user.findUnique({
                where: { syncApiKey: rawApiKey.trim() },
                select: {
                    id: true,
                    tradingAccounts: {
                        select: {
                            id: true,
                            accountNumber: true,
                            broker: true,
                            server: true,
                            currency: true,
                        },
                    },
                },
            });
        }

        if (!user) {
            return NextResponse.json(
                { error: "Invalid sync API key" },
                { status: 401 }
            );
        }

        const contentLengthHeader = Number(
            request.headers.get("content-length") || "0"
        );
        if (
            Number.isFinite(contentLengthHeader) &&
            contentLengthHeader > MAX_BODY_BYTES
        ) {
            return NextResponse.json(
                { error: "Payload exceeds 1MB limit" },
                { status: 413 }
            );
        }

        const rawText = await request.text();
        if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
            return NextResponse.json(
                { error: "Payload exceeds 1MB limit" },
                { status: 413 }
            );
        }

        type HeartbeatAccountPayload = {
            accountNumber: string;
            connected: boolean;
            balance?: number;
            equity?: number;
            broker?: string;
            server?: string;
            currency?: string;
            leverage?: string;
        };

        let body: { accounts?: HeartbeatAccountPayload[]; [key: string]: unknown };
        try {
            body = JSON.parse(rawText);
        } catch {
            return NextResponse.json(
                { error: "Invalid JSON payload" },
                { status: 400 }
            );
        }

        const { accounts } = body;

        if (!Array.isArray(accounts)) {
            return NextResponse.json(
                { error: "Invalid payload" },
                { status: 400 }
            );
        }

        if (accounts.length > MAX_ACCOUNTS_PER_REQUEST) {
            return NextResponse.json(
                {
                    error: `Too many accounts in a single request (max ${MAX_ACCOUNTS_PER_REQUEST})`,
                },
                { status: 413 }
            );
        }

        const dedupedAccounts: HeartbeatAccountPayload[] = [];
        const seenAccountNumbers = new Set<string>();
        for (const acct of accounts) {
            const key = String(acct?.accountNumber ?? "").trim();
            if (!key || seenAccountNumbers.has(key)) continue;
            seenAccountNumbers.add(key);
            dedupedAccounts.push(acct);
        }

        // Build account map
        const accountMap = new Map(
            user.tradingAccounts
                .filter((a) => a.accountNumber)
                .map((a) => [a.accountNumber!, a])
        );

        const updated: string[] = [];

        for (const acct of dedupedAccounts) {
            const dbAccount = accountMap.get(String(acct.accountNumber));
            if (!dbAccount) continue;

            const updateData: Record<string, any> = {
                appLastHeartbeat: new Date(),
                lastHeartbeat: new Date(),
                status: acct.connected ? "CONNECTED" : "DISCONNECTED",
            };

            // Update balance/equity if provided (locale-tolerant, no NaN)
            const balance = parseNumeric(acct.balance);
            const equity = parseNumeric(acct.equity);
            if (balance !== undefined) updateData.balance = balance;
            if (equity !== undefined) updateData.equity = equity;

            // Auto-detect broker & server only on first connect (lock once set, matching /api/ea/heartbeat)
            if (acct.server) {
                if (!dbAccount.broker) {
                    const detectedBroker = detectBroker(
                        acct.server,
                        acct.broker || ""
                    );
                    if (detectedBroker) updateData.broker = detectedBroker;
                }
                if (!dbAccount.server) {
                    updateData.server = acct.server;
                }
            }
            const wasCentAccount = isCentCurrencyOrServer(
                dbAccount.currency,
                dbAccount.server
            );
            if (acct.currency) {
                const normalizedCurrency = normalizeCurrencyCode(
                    acct.currency,
                    dbAccount.server || acct.server
                );
                if (
                    !wasCentAccount ||
                    isCentCurrencyOrServer(normalizedCurrency)
                ) {
                    updateData.currency = normalizedCurrency;
                }
            }
            if (acct.leverage) updateData.leverage = String(acct.leverage);

            await prisma.tradingAccount.update({
                where: { id: dbAccount.id },
                data: updateData,
            });

            try {
                const { recordEaProductTelemetry } = await import(
                    "@/lib/ea/telemetry.server"
                );
                await recordEaProductTelemetry({
                    userId: user.id,
                    tradingAccountId: dbAccount.id,
                    accountNumber: String(acct.accountNumber),
                    eventType: "HEARTBEAT",
                    productSlug:
                        (acct as any).productSlug ||
                        (body as any).productSlug ||
                        "trade-manager",
                    eaName:
                        (acct as any).eaName ||
                        (body as any).eaName ||
                        "Trade Manager",
                    eaVersion:
                        (acct as any).eaVersion ||
                        (body as any).eaVersion ||
                        null,
                    balance,
                    equity,
                    currency: acct.currency || "USD",
                    broker: acct.broker || null,
                    server: acct.server || null,
                    syncSource: "APP_HEARTBEAT",
                });
            } catch {
                // Non-blocking telemetry error
            }

            updated.push(acct.accountNumber);
        }

        return NextResponse.json({
            success: true,
            updated,
            serverTime: new Date().toISOString(),
        });
    } catch (error) {
        console.error("Sync heartbeat error:", error);
        return NextResponse.json(
            { error: "Heartbeat failed" },
            { status: 500 }
        );
    }
}
