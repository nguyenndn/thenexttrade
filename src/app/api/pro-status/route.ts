import { NextRequest, NextResponse } from "next/server";
import { getUserProAccess, getAccountProAccess } from "@/lib/pro-access";
import { requireAuth } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";

export const dynamic = "force-dynamic";

const proStatusLimiter = rateLimit({
    uniqueTokenPerInterval: 500,
    interval: 60_000,
});

export async function GET(request: NextRequest) {
    const clientIp = getClientIpFromHeaders(request.headers, "anon");
    try {
        await proStatusLimiter.check(180, `pro-status-ip:${clientIp}`);
    } catch {
        return NextResponse.json(
            { error: "Too many requests" },
            { status: 429 }
        );
    }

    const auth = await requireAuth();
    if (auth instanceof NextResponse) return auth;

    try {
        await proStatusLimiter.check(120, `pro-status-user:${auth.user.id}`);
    } catch {
        return NextResponse.json(
            { error: "Too many requests" },
            { status: 429 }
        );
    }

    const accountId = request.nextUrl.searchParams.get("accountId");

    // Single account check
    if (accountId) {
        const result = await getAccountProAccess(auth.user.id, accountId);
        return NextResponse.json({
            isPro: result.isPro,
            status: result.status,
            source: result.source,
            expiresAt: result.expiresAt?.toISOString() || null,
            policyState: result.policyState || "ACTIVE",
            trialInfo: result.trialInfo || null,
            activityInfo: result.activityInfo || null,
            fundingInfo: result.fundingInfo || null,
        });
    }

    // User aggregate + accounts list
    const [result, profile] = await Promise.all([
        getUserProAccess(auth.user.id),
        prisma.profile.findUnique({
            where: { userId: auth.user.id },
            select: { mainTradingAccountId: true },
        }),
    ]);

    return NextResponse.json({
        isPro: result.isPro,
        status: result.status,
        source: result.source,
        expiresAt: result.expiresAt?.toISOString() || null,
        policyState: result.policyState || "ACTIVE",
        trialInfo: result.trialInfo || null,
        activityInfo: result.activityInfo || null,
        fundingInfo: result.fundingInfo || null,
        activeAccountCount: result.activeAccountCount,
        mainAccountId: profile?.mainTradingAccountId || null,
        accounts: result.accounts.map((a) => ({
            tradingAccountId: a.tradingAccountId,
            accountName: a.accountName,
            broker: a.broker,
            status: a.status,
            isPro: a.isPro,
            source: a.source,
            expiresAt: a.expiresAt?.toISOString() || null,
            policyState: a.policyState || "ACTIVE",
            rolling30dLots: a.rolling30dLots ?? 0,
            daysSinceLastTrade: a.daysSinceLastTrade ?? null,
            fundingVerified: a.fundingVerified ?? false,
        })),
    });
}
