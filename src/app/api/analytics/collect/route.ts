import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { safeCompareSecret } from "@/lib/security/proxy-auth-hmac";

export const dynamic = "force-dynamic";

/**
 * Internal endpoint — called by middleware to record pageviews.
 * Protected by x-internal header check.
 */
export async function POST(request: NextRequest) {
    // Only accept internal requests verified by a non-empty secret configured in environment
    const internalHeader = request.headers.get("x-internal-analytics") || "";
    const secret = process.env.ANALYTICS_SECRET || "";
    if (!secret || !safeCompareSecret(internalHeader, secret)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const body = await request.json();
        const {
            pathname,
            referrer,
            country,
            city,
            region,
            device,
            browser,
            os,
            sessionId,
            utmSource,
            utmMedium,
            utmCampaign,
        } = body;

        if (!pathname || !sessionId) {
            return NextResponse.json(
                { error: "Missing required fields" },
                { status: 400 }
            );
        }

        await prisma.pageView.create({
            data: {
                pathname,
                referrer: referrer || null,
                country: country || null,
                city: city || null,
                region: region || null,
                device: device || null,
                browser: browser || null,
                os: os || null,
                sessionId,
                utmSource: utmSource || null,
                utmMedium: utmMedium || null,
                utmCampaign: utmCampaign || null,
            },
        });

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("Analytics collect error:", error);
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}
