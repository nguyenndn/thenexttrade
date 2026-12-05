"use server";

import { cookies } from "next/headers";
import { getAuthUser, verifyAdminSession } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import {
    signImpersonationCookie,
    verifyImpersonationCookie,
} from "@/lib/security/proxy-auth-hmac";

export async function impersonateUserAction(targetUserId: string) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) {
        return { error: adminCheck.error };
    }
    const adminUserId = adminCheck.id;

    if (adminUserId === targetUserId) {
        return { error: "Cannot impersonate yourself" };
    }

    const targetUser = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: {
            id: true,
            name: true,
            email: true,
            profile: { select: { role: true } },
        },
    });
    if (!targetUser) {
        return { error: "Target trader account not found" };
    }
    if (targetUser.profile?.role === "ADMIN") {
        return { error: "Forbidden: Cannot impersonate another administrator" };
    }

    const IMPERSONATION_TTL_MS = 60 * 60 * 2 * 1000;
    const signedCookieValue = signImpersonationCookie(
        targetUserId,
        adminUserId,
        Date.now() + IMPERSONATION_TTL_MS
    );
    if (!signedCookieValue) {
        return { error: "Impersonation signing is unavailable" };
    }

    // Fail closed if audit log creation fails — never allow unaudited impersonation
    try {
        await prisma.auditLog.create({
            data: {
                adminId: adminUserId,
                action: "IMPERSONATE_USER_START",
                targetType: "USER",
                targetId: targetUserId,
                details: {
                    targetEmail: targetUser.email,
                    targetName: targetUser.name,
                },
            },
        });
    } catch {
        return { error: "Failed to record impersonation audit log" };
    }

    const cookieStore = await cookies();
    cookieStore.set("impersonate_user_id", signedCookieValue, {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 2, // 2 hours
    });

    revalidatePath("/", "layout");
    return { success: true, targetName: targetUser.name || targetUser.email };
}

export async function stopImpersonatingAction() {
    const user = await getAuthUser();
    const cookieStore = await cookies();
    const impersonatedId = cookieStore.get("impersonate_user_id")?.value;

    cookieStore.delete("impersonate_user_id");

    if (user?.originalAdminId && impersonatedId) {
        const verified = verifyImpersonationCookie(
            impersonatedId,
            user.originalAdminId
        );
        const targetUserId = verified.valid
            ? verified.targetUserId
            : user.id;

        try {
            await prisma.auditLog.create({
                data: {
                    adminId: user.originalAdminId,
                    action: "IMPERSONATE_USER_STOP",
                    targetType: "USER",
                    targetId: targetUserId,
                },
            });
        } catch {
            // Non-critical
        }
    }

    revalidatePath("/", "layout");
    return { success: true };
}
