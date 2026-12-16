import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyMfaSatisfied } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import {
    createErrorResponse,
    createSuccessResponse,
} from "@/lib/errors/response";
import { ErrorCode } from "@/lib/errors/ea-license";

// GET /api/user/notifications?limit=10&page=1
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                createErrorResponse(ErrorCode.UNAUTHORIZED),
                { status: 401 }
            );
        }

        if (!(await verifyMfaSatisfied(supabase))) {
            return NextResponse.json(
                { error: "Forbidden — MFA verification required" },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);
        const parsedLimit = Number.parseInt(
            searchParams.get("limit") || "10",
            10
        );
        const parsedPage = Number.parseInt(
            searchParams.get("page") || "1",
            10
        );
        const limit = Number.isFinite(parsedLimit)
            ? Math.min(50, Math.max(1, parsedLimit))
            : 10;
        const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
        const skip = (page - 1) * limit;

        const [notifications, unreadCount, total] = await Promise.all([
            prisma.notification.findMany({
                where: { userId: user.id },
                orderBy: { createdAt: "desc" },
                take: limit,
                skip: skip,
            }),
            prisma.notification.count({
                where: { userId: user.id, isRead: false },
            }),
            prisma.notification.count({
                where: { userId: user.id },
            }),
        ]);

        return NextResponse.json(
            createSuccessResponse({
                notifications,
                unreadCount,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            })
        );
    } catch (error) {
        console.error("GET Notifications Error:", error);
        return NextResponse.json(
            createErrorResponse(ErrorCode.INTERNAL_ERROR),
            { status: 500 }
        );
    }
}

// PATCH /api/user/notifications (Mark as read)
// Body: { id: "notification_id" | "ALL" }
export async function PATCH(request: NextRequest) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                createErrorResponse(ErrorCode.UNAUTHORIZED),
                { status: 401 }
            );
        }

        if (!(await verifyMfaSatisfied(supabase))) {
            return NextResponse.json(
                { error: "Forbidden — MFA verification required" },
                { status: 403 }
            );
        }

        const body = await request.json();
        const { id } = body;

        if (!id) {
            return NextResponse.json(
                createErrorResponse(ErrorCode.ID_REQUIRED),
                { status: 400 }
            );
        }

        if (id === "ALL") {
            const result = await prisma.notification.updateMany({
                where: { userId: user.id, isRead: false },
                data: { isRead: true, readAt: new Date() },
            });
            return NextResponse.json(
                createSuccessResponse({
                    success: true,
                    updatedCount: result.count,
                })
            );
        }

        const result = await prisma.notification.updateMany({
            where: { id: String(id), userId: user.id },
            data: { isRead: true, readAt: new Date() },
        });

        if (result.count === 0) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Notification not found",
                    errorCode: "NOT_FOUND",
                },
                { status: 404 }
            );
        }

        return NextResponse.json(
            createSuccessResponse({ success: true, updatedCount: result.count })
        );
    } catch (error) {
        console.error("PATCH Notifications Error:", error);
        return NextResponse.json(
            createErrorResponse(ErrorCode.INTERNAL_ERROR),
            { status: 500 }
        );
    }
}

// DELETE /api/user/notifications (Delete all notifications)
export async function DELETE() {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json(
                createErrorResponse(ErrorCode.UNAUTHORIZED),
                { status: 401 }
            );
        }

        if (!(await verifyMfaSatisfied(supabase))) {
            return NextResponse.json(
                { error: "Forbidden — MFA verification required" },
                { status: 403 }
            );
        }

        const { count } = await prisma.notification.deleteMany({
            where: { userId: user.id },
        });

        return NextResponse.json(createSuccessResponse({ deleted: count }));
    } catch (error) {
        console.error("DELETE Notifications Error:", error);
        return NextResponse.json(
            createErrorResponse(ErrorCode.INTERNAL_ERROR),
            { status: 500 }
        );
    }
}
