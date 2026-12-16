import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserQuotaUsage } from "@/lib/ai-gateway/quota-service";
import { normalizeSyncApiKey } from "@/lib/utils/api-key";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";

const aiUsageIpLimiter = rateLimit({
    uniqueTokenPerInterval: 500,
    interval: 60_000,
});

export async function GET(request: NextRequest) {
    try {
        const clientIp = getClientIpFromHeaders(request.headers, "anon");
        try {
            await aiUsageIpLimiter.check(120, `ai-usage-ip:${clientIp}`);
        } catch {
            return NextResponse.json(
                {
                    ok: false,
                    error_code: "RATE_LIMIT_EXCEEDED",
                    message: "Too many requests. Please try again shortly.",
                },
                { status: 429 }
            );
        }

        const authHeader = request.headers.get("Authorization");
        if (!authHeader?.startsWith("Bearer ")) {
            return NextResponse.json(
                {
                    ok: false,
                    error_code: "INVALID_LICENSE",
                    message: "Missing or invalid token",
                },
                { status: 401 }
            );
        }
        const rawToken = authHeader.slice("Bearer ".length).trim();
        const token = normalizeSyncApiKey(rawToken);
        let user = token
            ? await prisma.user.findUnique({
                  where: { syncApiKey: token },
                  select: { id: true },
              })
            : null;

        if (!user && rawToken && rawToken !== token) {
            user = await prisma.user.findUnique({
                where: { syncApiKey: rawToken },
                select: { id: true },
            });
        }
        if (!user) {
            return NextResponse.json(
                {
                    ok: false,
                    error_code: "INVALID_LICENSE",
                    message: "License key is invalid or expired.",
                },
                { status: 401 }
            );
        }

        const quota = await getUserQuotaUsage(user.id);
        return NextResponse.json({
            ok: true,
            plan: quota.isPro ? "pro" : "free",
            daily_limit: quota.dailyLimit,
            used_today: quota.usedToday,
            remaining_today: quota.remainingToday,
        });
    } catch {
        return NextResponse.json(
            {
                ok: false,
                error_code: "SERVER_ERROR",
                message: "Internal server error",
            },
            { status: 500 }
        );
    }
}
