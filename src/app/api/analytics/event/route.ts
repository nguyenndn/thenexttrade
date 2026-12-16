import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getGeoFromHeaders, generateSessionId } from "@/lib/analytics";
import { getAuthUser } from "@/lib/auth-cache";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";

export const dynamic = "force-dynamic";

// Rate limit: 30 events/min per session, bounded to prevent unbounded RAM growth
const MAX_EVENT_RATE_KEYS = 10_000;
const eventRateMap = new Map<string, { count: number; windowStart: number }>();

const analyticsEventSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, "Event name required")
        .max(100, "Event name too long"),
    pathname: z.string().max(500).optional().nullable(),
    data: z
        .record(
            z.string().max(64),
            z.union([
                z.string().max(1000),
                z.number().finite(),
                z.boolean(),
                z.null(),
            ])
        )
        .optional()
        .nullable()
        .refine(
            (val) => !val || Buffer.byteLength(JSON.stringify(val), "utf8") <= 4096,
            "Event data exceeds 4096 bytes"
        ),
});

/**
 * Public endpoint for client-side custom event tracking.
 * POST /api/analytics/event
 * Body: { name: string, data?: Record<string, string>, pathname?: string }
 */
export async function POST(request: NextRequest) {
    try {
        const rawBody = await request.json().catch(() => null);
        const parsed = analyticsEventSchema.safeParse(rawBody);

        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid event payload" },
                { status: 400 }
            );
        }

        const { name, data, pathname } = parsed.data;

        const ip = getClientIpFromHeaders(request.headers);
        const ua = request.headers.get("user-agent") ?? "";
        const sessionId = generateSessionId(ip, ua);

        // Rate limit check
        const now = Date.now();
        const rateKey = `event:${sessionId}`;
        const entry = eventRateMap.get(rateKey);

        if (entry && now - entry.windowStart < 60_000) {
            entry.count++;
            if (entry.count > 30) {
                return NextResponse.json(
                    { error: "Rate limited" },
                    { status: 429 }
                );
            }
        } else {
            if (!eventRateMap.has(rateKey) && eventRateMap.size >= MAX_EVENT_RATE_KEYS) {
                const oldestKey = eventRateMap.keys().next().value;
                if (oldestKey !== undefined) {
                    eventRateMap.delete(oldestKey);
                }
            }
            eventRateMap.set(rateKey, { count: 1, windowStart: now });
        }

        const geo = getGeoFromHeaders(request.headers);

        // Attach userId when logged in (non-blocking, never fail)
        const user = await getAuthUser().catch(() => null);

        await prisma.analyticsEvent.create({
            data: {
                name,
                data: data || undefined,
                pathname: pathname || null,
                country: geo.country,
                sessionId,
                userId: user?.id ?? null,
            },
        });

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("Analytics event error:", error);
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}
