import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import {
    createErrorResponse,
    createSuccessResponse,
} from "@/lib/errors/response";
import { ErrorCode } from "@/lib/errors/ea-license";
import { loadAdminNotificationFeed } from "@/lib/admin/admin-notification-center.server";

export async function GET(request: NextRequest) {
    try {
        const auth = await requireAdmin();
        if (auth instanceof NextResponse) {
            return auth;
        }
        const { user } = auth;

        const { searchParams } = new URL(request.url);
        const feed = await loadAdminNotificationFeed({
            adminUserId: user.id,
            filter: searchParams.get("filter"),
            limit: searchParams.get("limit"),
            cursor: searchParams.get("cursor"),
        });

        return NextResponse.json(
            createSuccessResponse({
                notifications: feed.notifications,
                pendingLicenses: feed.pendingLicenses,
                pendingVipRequests: feed.pendingVipRequests,
                // Backward-compatible name: real unread notifications only.
                unreadDbCount: feed.unreadCount,
                unreadCount: feed.unreadCount,
                nextCursor: feed.nextCursor,
            })
        );
    } catch (error) {
        console.error("GET Admin Notifications Error:", error);
        return NextResponse.json(
            createErrorResponse(ErrorCode.INTERNAL_ERROR),
            { status: 500 }
        );
    }
}
