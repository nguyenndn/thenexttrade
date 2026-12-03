import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateTradeHash } from "@/lib/importers";
import { resolveSyncAuth } from "@/lib/sync-auth";
import { rateLimit } from "@/lib/rate-limit";
import { isCentAccount, isCentSymbol, normalizeLotSize } from "@/lib/utils/cent-account";
import { isNonLiveTradingPayload } from "@/lib/trading-account-classification";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";

// Allow EA to access without browser cookies.
// Auth: X-Sync-Key / X-API-Key header must authenticate the account owner.
export const dynamic = "force-dynamic";

const limiter = rateLimit({
    uniqueTokenPerInterval: 500,
    interval: 60000,
});

const MAX_TRADES_PER_REQUEST = 500;
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB

interface EATrade {
    ticket: number;
    symbol: string;
    type: string; // "Buy" | "Sell" | 0 | 1
    lots: number;
    openTime: string | number; // ISO string or Unix timestamp
    openPrice: number;
    closeTime: string | number;
    closePrice: number;
    sl: number;
    tp: number;
    commission: number;
    swap: number;
    profit: number;
    comment: string;
    magic: number;
}

interface SyncPayload {
    accountId?: string;
    accountNumber?: string | number;
    accountType?: string;
    accountTradeMode?: string | number;
    server?: string;
    broker?: string;
    trades: EATrade[];
}

export async function POST(request: NextRequest) {
    try {
        // Rate limit by sync key or client IP BEFORE reading body
        const rawKey =
            request.headers.get("X-Sync-Key") ||
            request.headers.get("X-API-Key") ||
            "";
        const rateLimitToken =
            rawKey || `ip:${getClientIpFromHeaders(request.headers, "anon")}`;
        try {
            await limiter.check(60, rateLimitToken);
        } catch {
            return NextResponse.json(
                { error: "Rate limit exceeded" },
                { status: 429 }
            );
        }

        const contentLength = Number(
            request.headers.get("content-length") || "0"
        );
        if (contentLength > MAX_BODY_BYTES) {
            return NextResponse.json(
                { error: "Payload too large" },
                { status: 413 }
            );
        }

        const rawBody = await request.text();
        if (rawBody.length > MAX_BODY_BYTES) {
            return NextResponse.json(
                { error: "Payload too large" },
                { status: 413 }
            );
        }

        const body: SyncPayload = JSON.parse(rawBody);
        const { accountId, accountNumber, trades } = body;

        // 1. Validate Account — require the caller to authenticate and own
        //    the account (previously the DB id itself was treated as secret).
        if (!accountId && !accountNumber) {
            return NextResponse.json(
                { error: "Missing Account ID" },
                { status: 400 }
            );
        }

        const auth = await resolveSyncAuth({
            request,
            accountId: accountId || null,
            accountNumber:
                accountNumber !== undefined && accountNumber !== null
                    ? String(accountNumber)
                    : null,
            requireAccount: true,
        });

        if (!auth.success) {
            return NextResponse.json(
                { error: auth.error },
                { status: auth.status }
            );
        }

        const account = auth.data.account!;
        const authenticatedAccountId = account.id;
        const userId = account.userId;

        if (!Array.isArray(trades)) {
            return NextResponse.json(
                { error: "Invalid trades data" },
                { status: 400 }
            );
        }

        if (trades.length > MAX_TRADES_PER_REQUEST) {
            return NextResponse.json(
                {
                    error: `Batch size exceeds maximum of ${MAX_TRADES_PER_REQUEST} trades per request`,
                },
                { status: 413 }
            );
        }

        let processedCount = 0;
        let newCount = 0;
        let updatedCount = 0;

        // 2. Process Trades
        for (const trade of trades) {
            try {
                const ticket = trade.ticket.toString();

                // Normalize Type
                let normalizedType: "BUY" | "SELL" = "BUY";
                const rawType = trade.type.toString().toLowerCase();
                if (rawType === "1" || rawType.includes("sell"))
                    normalizedType = "SELL";

                // Normalize Dates (Support Unix Timestamp or ISO)
                const parseDate = (val: string | number) => {
                    if (typeof val === "number") return new Date(val * 1000); // MT5 uses seconds
                    return new Date(val);
                };

                const entryDate = parseDate(trade.openTime);
                const exitDate = trade.closeTime
                    ? parseDate(trade.closeTime)
                    : null;

                if (isNaN(entryDate.getTime())) continue;

                // Calculate PnL (Net) — guard missing fields against NaN
                const profit = trade.profit || 0;
                const commission = trade.commission || 0;
                const swap = trade.swap || 0;
                const netPnl = profit + commission + swap;
                if (!Number.isFinite(profit)) continue;

                // Heuristic for "Open" trade from MT5 report: close time is 0/1970
                const isClosed =
                    !!exitDate &&
                    !isNaN(exitDate.getTime()) &&
                    exitDate.getFullYear() > 1980;

                const status = isClosed ? "CLOSED" : "OPEN";

                let result: "WIN" | "LOSS" | "BREAK_EVEN" | null = null;
                if (isClosed) {
                    if (netPnl > 0.01) result = "WIN";
                    else if (netPnl < -0.01) result = "LOSS";
                    else result = "BREAK_EVEN";
                }

                const hash = generateTradeHash({
                    symbol: trade.symbol,
                    type: normalizedType,
                    entryDate,
                    entryPrice: trade.openPrice,
                });

                // 3. Upsert
                const existing = await prisma.journalEntry.findFirst({
                    where: {
                        userId,
                        accountId: authenticatedAccountId,
                        externalTicket: ticket,
                    },
                });

                if (existing) {
                    // Update existing trade (e.g. it closed)
                    await prisma.journalEntry.update({
                        where: { id: existing.id },
                        data: {
                            exitDate: isClosed ? exitDate : null,
                            exitPrice: trade.closePrice,
                            pnl: profit,
                            status,
                            result,
                            commission,
                            swap,
                            // Update SL/TP if changed
                            stopLoss: trade.sl,
                            takeProfit: trade.tp,
                            updatedAt: new Date(),
                        },
                    });
                    updatedCount++;
                } else {
                    try {
                        const isCent = isCentAccount(account);
                        const isTradeCent = isCent || isCentSymbol(trade.symbol);
                        const normalizedLot = normalizeLotSize(trade.lots, isTradeCent);

                        await prisma.journalEntry.create({
                            data: {
                                userId,
                                accountId: authenticatedAccountId,
                                externalTicket: ticket,
                                externalHash: hash,
                                symbol: trade.symbol,
                                type: normalizedType,
                                entryDate,
                                entryPrice: trade.openPrice,
                                exitDate: isClosed ? exitDate : null,
                                exitPrice: trade.closePrice,
                                lotSize: normalizedLot,
                                pnl: profit,
                                commission,
                                swap,
                                stopLoss: trade.sl,
                                takeProfit: trade.tp,
                                status,
                                result,
                                syncSource: "EA_SYNC",
                                syncedAt: new Date(),
                                shareMode: "private",
                                entryReason: "Synced from MT5",
                                notes: trade.comment,
                            },
                        });
                        newCount++;
                    } catch (err: unknown) {
                        // Concurrent duplicate → treat as already imported
                        const prismaCode =
                            err && typeof err === "object" && "code" in err
                                ? (err as { code?: string }).code
                                : undefined;
                        if (prismaCode === "P2002") {
                            updatedCount++;
                        } else {
                            throw err;
                        }
                    }
                }
                processedCount++;
            } catch (err: unknown) {
                // Per-trade isolation: a bad row must not abort the whole batch
                console.error("MT5 sync trade error:", err);
            }
        }

        // 4. Freshen account sync stats (and downgrade to DEMO when MT5 telemetry identifies non-live account)
        const isPayloadDemo = isNonLiveTradingPayload({
            accountType: body.accountType,
            accountTradeMode: body.accountTradeMode,
            server: body.server || account.server,
            broker: body.broker || account.broker,
        });
        const shouldMarkDemo = isPayloadDemo && account.accountType !== "DEMO";
        if (processedCount > 0 || shouldMarkDemo) {
            await prisma.tradingAccount.update({
                where: { id: account.id },
                data: {
                    ...(processedCount > 0
                        ? {
                              lastSync: new Date(),
                              totalTrades: { increment: newCount },
                          }
                        : {}),
                    ...(shouldMarkDemo ? { accountType: "DEMO" } : {}),
                },
            });
        }

        return NextResponse.json({
            success: true,
            processed: processedCount,
            new: newCount,
            updated: updatedCount,
        });
    } catch (error: unknown) {
        console.error("Sync Error:", error);
        return NextResponse.json(
            { error: "Sync failed" },
            { status: 500 }
        );
    }
}
