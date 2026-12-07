import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";
import { getAdminUserTradesPerformance } from "@/lib/admin/users/user-performance.server";
import type {
    AdminUserTradesQueryParams,
    PerformancePeriod,
    PerformanceScope,
    TradeResultFilter,
    TradeSideFilter,
    TradeSlFilter,
    TradeStatusFilter,
} from "@/lib/admin/users/user-performance.types";

export const dynamic = "force-dynamic";

const userIdSchema = z.string().uuid();

const querySchema = z.object({
    scope: z.enum(["real", "demo", "all"]).optional(),
    accountId: z.string().trim().max(100).optional(),
    period: z.enum(["7d", "30d", "90d", "all"]).optional(),
    status: z.enum(["CLOSED", "OPEN", "ALL"]).optional(),
    result: z.enum(["WIN", "LOSS", "BREAKEVEN"]).optional(),
    type: z.enum(["BUY", "SELL"]).optional(),
    symbol: z.string().trim().max(50).optional(),
    syncSource: z.string().trim().max(40).optional(),
    sl: z.enum(["all", "missing", "present"]).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).max(100_000).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    summaryOnly: z.boolean().optional(),
});

function normalizeResultParam(raw: string | null): string | undefined {
    if (!raw) return undefined;
    const upper = raw.trim().toUpperCase();
    if (!upper || upper === "ALL") return undefined;
    if (upper === "BE" || upper === "BREAK_EVEN") return "BREAKEVEN";
    return upper;
}

function normalizeOptionalUpper(raw: string | null): string | undefined {
    if (!raw) return undefined;
    const upper = raw.trim().toUpperCase();
    return upper || undefined;
}

function normalizeOptionalLower(raw: string | null): string | undefined {
    if (!raw) return undefined;
    const lower = raw.trim().toLowerCase();
    return lower || undefined;
}

function normalizeSlParam(searchParams: URLSearchParams): string | undefined {
    const sl = normalizeOptionalLower(searchParams.get("sl"));
    if (sl) return sl;
    const hasSl = normalizeOptionalLower(searchParams.get("hasSl"));
    if (hasSl === "false") return "missing";
    if (hasSl === "true") return "present";
    return undefined;
}

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const auth = await requireAdmin();
        if (auth instanceof NextResponse) return auth;

        const { id } = await context.params;
        const parsedId = userIdSchema.safeParse(id);
        if (!parsedId.success) {
            return NextResponse.json(
                { error: "Invalid user ID format" },
                { status: 400 }
            );
        }

        const sp = request.nextUrl.searchParams;
        const rawAccountId = sp.get("accountId")?.trim();
        const rawType = normalizeOptionalUpper(sp.get("type"));
        const rawSyncSource = sp.get("syncSource")?.trim();

        const rawSummaryOnly = normalizeOptionalLower(sp.get("summaryOnly"));

        const rawQuery = {
            scope: normalizeOptionalLower(sp.get("scope")),
            accountId:
                rawAccountId && rawAccountId.toLowerCase() !== "all"
                    ? rawAccountId
                    : undefined,
            period: normalizeOptionalLower(sp.get("period")),
            status: normalizeOptionalUpper(sp.get("status")),
            result: normalizeResultParam(sp.get("result")),
            type: rawType && rawType !== "ALL" ? rawType : undefined,
            symbol: sp.get("symbol")?.trim() || undefined,
            syncSource:
                rawSyncSource && rawSyncSource.toUpperCase() !== "ALL"
                    ? rawSyncSource
                    : undefined,
            sl: normalizeSlParam(sp),
            search: sp.get("search")?.trim() || undefined,
            page: sp.get("page") ?? undefined,
            limit: sp.get("limit") ?? undefined,
            summaryOnly:
                rawSummaryOnly === "1" || rawSummaryOnly === "true"
                    ? true
                    : undefined,
        };

        const parsedQuery = querySchema.safeParse(rawQuery);
        if (!parsedQuery.success) {
            return NextResponse.json(
                {
                    error: "Invalid query parameters",
                    details: parsedQuery.error.flatten().fieldErrors,
                },
                { status: 400 }
            );
        }

        const targetUser = await prisma.user.findUnique({
            where: { id: parsedId.data },
            select: { id: true },
        });
        if (!targetUser) {
            return NextResponse.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        const queryParams: AdminUserTradesQueryParams = {
            scope: parsedQuery.data.scope as PerformanceScope | undefined,
            accountId: parsedQuery.data.accountId,
            period: parsedQuery.data.period as PerformancePeriod | undefined,
            status: parsedQuery.data.status as TradeStatusFilter | undefined,
            result: parsedQuery.data.result as TradeResultFilter | undefined,
            type: parsedQuery.data.type as TradeSideFilter | undefined,
            symbol: parsedQuery.data.symbol,
            syncSource: parsedQuery.data.syncSource,
            sl: parsedQuery.data.sl as TradeSlFilter | undefined,
            search: parsedQuery.data.search,
            page: parsedQuery.data.page,
            limit: parsedQuery.data.limit,
            summaryOnly: parsedQuery.data.summaryOnly,
        };

        const payload = await getAdminUserTradesPerformance(
            parsedId.data,
            queryParams
        );

        return NextResponse.json(payload, { status: 200 });
    } catch (error) {
        console.error("[GET /api/admin/users/[id]/trades] Error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
