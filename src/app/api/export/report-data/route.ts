import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import {
    format,
    parseISO,
    startOfMonth,
    endOfMonth,
    eachDayOfInterval,
    isSameDay,
    endOfDay,
} from "date-fns";
import { utcTime } from "@/lib/utils";
import {
    convertToUsdEquivalent,
    normalizeCurrencyCode,
} from "@/lib/utils/cent-account";

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const searchParams = request.nextUrl.searchParams;
        const startDateParam = searchParams.get("startDate");
        const endDateParam = searchParams.get("endDate");
        const accountIdParam = searchParams.get("accountId");

        const now = new Date();
        const startDate = startDateParam
            ? parseISO(startDateParam)
            : startOfMonth(now);
        const endDate = endDateParam
            ? endOfDay(parseISO(endDateParam))
            : endOfMonth(now);

        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
            return NextResponse.json(
                { error: "Invalid startDate or endDate" },
                { status: 400 }
            );
        }
        if (startDate > endDate) {
            return NextResponse.json(
                { error: "startDate must be on or before endDate" },
                { status: 400 }
            );
        }
        const maxRangeMs = 366 * 24 * 60 * 60 * 1000;
        if (endDate.getTime() - startDate.getTime() > maxRangeMs) {
            return NextResponse.json(
                { error: "Date range cannot exceed 366 days" },
                { status: 400 }
            );
        }

        const normalizedAccountId =
            accountIdParam && accountIdParam !== "all"
                ? accountIdParam
                : undefined;

        let currency = "USD";
        if (normalizedAccountId) {
            const targetAcc = await prisma.tradingAccount.findFirst({
                where: {
                    userId: user.id,
                    id: normalizedAccountId,
                },
                select: { currency: true, server: true },
            });
            currency = normalizeCurrencyCode(
                targetAcc?.currency,
                targetAcc?.server
            );
        }

        // Fetch closed trades by exitDate (falling back to entryDate when exitDate is null)
        const trades = await prisma.journalEntry.findMany({
            where: {
                userId: user.id,
                ...(normalizedAccountId
                    ? { accountId: normalizedAccountId }
                    : {}),
                status: "CLOSED",
                OR: [
                    { exitDate: { gte: startDate, lte: endDate } },
                    {
                        exitDate: null,
                        entryDate: { gte: startDate, lte: endDate },
                    },
                ],
            },
            select: {
                entryDate: true,
                exitDate: true,
                symbol: true,
                type: true,
                pnl: true,
                commission: true,
                swap: true,
                result: true,
                strategy: true,
                account: {
                    select: {
                        currency: true,
                        server: true,
                    },
                },
            },
            orderBy: [{ exitDate: "desc" }, { entryDate: "desc" }],
        });

        const getNetPnl = (t: {
            pnl: number | null;
            commission?: number | null;
            swap?: number | null;
            account?: {
                currency?: string | null;
                server?: string | null;
            } | null;
        }) => {
            const rawNet = (t.pnl || 0) + (t.commission || 0) + (t.swap || 0);
            return !normalizedAccountId
                ? convertToUsdEquivalent(
                      rawNet,
                      t.account?.currency,
                      t.account?.server
                  )
                : rawNet;
        };

        // Calculate summary stats
        const wins = trades.filter((t) => t.result === "WIN");
        const losses = trades.filter((t) => t.result === "LOSS");
        const breakEven = trades.filter((t) => t.result === "BREAK_EVEN");

        const winningPnLs = wins.map((t) => getNetPnl(t));
        const losingPnLs = losses.map((t) => getNetPnl(t));

        const grossProfit = winningPnLs.reduce(
            (sum, p) => sum + (p > 0 ? p : 0),
            0
        );
        const grossLoss = Math.abs(
            losingPnLs.reduce((sum, p) => sum + (p < 0 ? p : 0), 0)
        );
        const netPnL = trades.reduce((sum, t) => sum + getNetPnl(t), 0);

        const avgWin =
            wins.length > 0
                ? winningPnLs.reduce((s, p) => s + p, 0) / wins.length
                : 0;
        const avgLoss =
            losses.length > 0
                ? Math.abs(losingPnLs.reduce((s, p) => s + p, 0) / losses.length)
                : 0;

        const largestWin =
            winningPnLs.length > 0 ? Math.max(...winningPnLs) : 0;
        const largestLoss =
            losingPnLs.length > 0 ? Math.min(...losingPnLs) : 0;

        // By pair
        const pairMap = new Map<
            string,
            { pnl: number; wins: number; total: number }
        >();
        for (const trade of trades) {
            const symbol = trade.symbol;
            const current = pairMap.get(symbol) || {
                pnl: 0,
                wins: 0,
                total: 0,
            };
            current.pnl += getNetPnl(trade);
            current.total++;
            if (trade.result === "WIN") current.wins++;
            pairMap.set(symbol, current);
        }

        const byPair = Array.from(pairMap.entries())
            .map(([symbol, data]) => ({
                symbol,
                trades: data.total,
                pnl: data.pnl,
                winRate: data.total > 0 ? (data.wins / data.total) * 100 : 0,
            }))
            .sort((a, b) => b.pnl - a.pnl);

        // By strategy
        const stratMap = new Map<
            string,
            { pnl: number; wins: number; total: number }
        >();
        for (const trade of trades) {
            const name = trade.strategy || "No Strategy";
            const current = stratMap.get(name) || { pnl: 0, wins: 0, total: 0 };
            current.pnl += getNetPnl(trade);
            current.total++;
            if (trade.result === "WIN") current.wins++;
            stratMap.set(name, current);
        }

        const byStrategy = Array.from(stratMap.entries())
            .map(([name, data]) => ({
                name,
                trades: data.total,
                pnl: data.pnl,
                winRate: data.total > 0 ? (data.wins / data.total) * 100 : 0,
            }))
            .sort((a, b) => b.pnl - a.pnl);

        // By day
        const days = eachDayOfInterval({ start: startDate, end: endDate });
        const byDay = days.map((day) => {
            const dayTrades = trades.filter((t) =>
                isSameDay(new Date(t.exitDate ?? t.entryDate), day)
            );
            return {
                date: format(day, "MMM dd"),
                trades: dayTrades.length,
                pnl: dayTrades.reduce((sum, t) => sum + getNetPnl(t), 0),
            };
        });

        // Recent trades (last 10)
        const recentTrades = trades.slice(0, 10).map((t) => ({
            date: utcTime(new Date(t.exitDate ?? t.entryDate), "MMM dd"),
            symbol: t.symbol,
            type: t.type,
            pnl: Number(getNetPnl(t).toFixed(2)),
            result: t.result || "",
        }));

        const reportData = {
            period: `${format(startDate, "MMM dd")} - ${format(endDate, "MMM dd, yyyy")}`,
            startDate: format(startDate, "yyyy-MM-dd"),
            endDate: format(endDate, "yyyy-MM-dd"),
            generatedAt: format(new Date(), "yyyy-MM-dd HH:mm"),
            userName: user.name || user.email || "Trader",
            currency,
            summary: {
                totalTrades: trades.length,
                winningTrades: wins.length,
                losingTrades: losses.length,
                breakEvenTrades: breakEven.length,
                winRate:
                    trades.length > 0 ? (wins.length / trades.length) * 100 : 0,
                netPnL,
                grossProfit,
                grossLoss,
                profitFactor: grossLoss > 0 ? grossProfit / grossLoss : 0,
                avgWin,
                avgLoss,
                largestWin,
                largestLoss,
            },
            byPair,
            byStrategy,
            byDay,
            recentTrades,
        };

        return NextResponse.json(reportData);
    } catch (error) {
        console.error("Report data error:", error);
        return NextResponse.json(
            { error: "Failed to generate report data" },
            { status: 500 }
        );
    }
}
