"use server";

import { z } from "zod";
import { verifyAdminSession } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import {
    grantUserProductAccess,
    revokeUserProductAccess,
} from "@/lib/admin/ib/product-usage.server";
import { ToolAccessSource } from "@prisma/client";
import { toPublicErrorMessage } from "@/lib/errors/public-error";

const bulkExtendGraceSchema = z
    .object({
        userIds: z
            .array(z.string().trim().min(1))
            .min(1, "No users selected")
            .max(500, "Too many users selected"),
        days: z
            .number()
            .int("Days must be a whole number")
            .min(1, "Days must be between 1 and 365")
            .max(365, "Days must be between 1 and 365"),
    })
    .strict();

async function verifyAdmin() {
    const res = await verifyAdminSession();
    return res.ok ? { id: res.id } : null;
}

export async function adminGrantProductAccessAction(params: {
    targetUserId: string;
    productSlug: string;
    tradingAccountId?: string | null;
    source?: "IB_VERIFIED" | "MANUAL_ADMIN" | "PROMO" | "LEGACY_PRO";
}) {
    const admin = await verifyAdmin();
    if (!admin) return { error: "Unauthorized / Forbidden" };

    try {
        await grantUserProductAccess({
            adminUserId: admin.id,
            targetUserId: params.targetUserId,
            productSlug: params.productSlug,
            tradingAccountId: params.tradingAccountId,
            source: (params.source as ToolAccessSource) || ToolAccessSource.MANUAL_ADMIN,
        });

        revalidatePath("/admin/ib");
        revalidatePath("/admin/ib/pipeline");
        revalidatePath("/admin/ib/traders");
        return { success: true };
    } catch (err: unknown) {
        console.error("adminGrantProductAccessAction error:", err);
        return {
            error: toPublicErrorMessage(err, "Failed to grant product access"),
        };
    }
}

export async function adminRevokeProductAccessAction(params: {
    targetUserId: string;
    productSlug: string;
    tradingAccountId?: string | null;
}) {
    const admin = await verifyAdmin();
    if (!admin) return { error: "Unauthorized / Forbidden" };

    try {
        await revokeUserProductAccess({
            adminUserId: admin.id,
            targetUserId: params.targetUserId,
            productSlug: params.productSlug,
            tradingAccountId: params.tradingAccountId,
        });

        revalidatePath("/admin/ib");
        revalidatePath("/admin/ib/pipeline");
        revalidatePath("/admin/ib/traders");
        return { success: true };
    } catch (err: unknown) {
        console.error("adminRevokeProductAccessAction error:", err);
        return {
            error: toPublicErrorMessage(err, "Failed to revoke product access"),
        };
    }
}

export async function adminSendSetupReminderAction(params: {
    targetUserId: string;
    productSlug: string;
}) {
    const admin = await verifyAdmin();
    if (!admin) return { error: "Unauthorized / Forbidden" };

    try {
        await prisma.notification.create({
            data: {
                userId: params.targetUserId,
                type: "VIP_APPROVED",
                title: "EA Setup Reminder",
                message: `Don't forget to complete setting up ${params.productSlug} on MetaTrader 5 to start automated tracking.`,
                link: `/trading-systems/${params.productSlug}`,
            },
        });

        await prisma.auditLog.create({
            data: {
                adminId: admin.id,
                action: "SEND_SETUP_REMINDER",
                targetType: "USER",
                targetId: params.targetUserId,
                details: { productSlug: params.productSlug },
            },
        });

        return { success: true };
    } catch (err: unknown) {
        console.error("adminSendSetupReminderAction error:", err);
        return {
            error: toPublicErrorMessage(err, "Failed to send setup reminder"),
        };
    }
}

export async function adminBulkExtendGracePeriodAction(params: {
    userIds: string[];
    days: number;
}) {
    const admin = await verifyAdmin();
    if (!admin) return { error: "Unauthorized / Forbidden" };

    const parsed = bulkExtendGraceSchema.safeParse(params);
    if (!parsed.success) {
        return {
            error: parsed.error.issues[0]?.message || "Invalid parameters",
        };
    }

    const userIds = Array.from(new Set(parsed.data.userIds));
    const days = parsed.data.days;

    try {
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + days);

        for (const userId of userIds) {
            // Check trading accounts for this user
            const accounts = await prisma.tradingAccount.findMany({
                where: { userId },
                select: { id: true },
            });

            if (accounts.length > 0) {
                for (const acc of accounts) {
                    await prisma.proEntitlement.upsert({
                        where: { tradingAccountId: acc.id },
                        create: {
                            userId,
                            tradingAccountId: acc.id,
                            status: "GRACE",
                            source: "MANUAL_ADMIN",
                            startsAt: new Date(),
                            expiresAt,
                            lastReviewedAt: new Date(),
                            reviewedBy: admin.id,
                        },
                        update: {
                            status: "GRACE",
                            startsAt: new Date(),
                            expiresAt,
                            lastReviewedAt: new Date(),
                            reviewedBy: admin.id,
                        },
                    });
                }
            } else {
                const existing = await prisma.proEntitlement.findFirst({
                    where: { userId, tradingAccountId: null },
                    orderBy: { createdAt: "desc" },
                });
                if (existing) {
                    await prisma.proEntitlement.update({
                        where: { id: existing.id },
                        data: {
                            status: "GRACE",
                            startsAt: new Date(),
                            expiresAt,
                            lastReviewedAt: new Date(),
                            reviewedBy: admin.id,
                        },
                    });
                } else {
                    await prisma.proEntitlement.create({
                        data: {
                            userId,
                            status: "GRACE",
                            source: "MANUAL_ADMIN",
                            startsAt: new Date(),
                            expiresAt,
                            lastReviewedAt: new Date(),
                            reviewedBy: admin.id,
                        },
                    });
                }
            }

            // Notification
            await prisma.notification.create({
                data: {
                    userId,
                    type: "VIP_APPROVED",
                    title: "Grace Period Extended",
                    message: `Your VIP grace period has been extended by ${days} days by Administrator.`,
                    link: "/dashboard/accounts",
                },
            });
        }

        await prisma.auditLog.create({
            data: {
                adminId: admin.id,
                action: "BULK_EXTEND_GRACE_PERIOD",
                targetType: "USER_BATCH",
                targetId: userIds.join(","),
                details: { count: userIds.length, days },
            },
        });

        revalidatePath("/admin/ib");
        revalidatePath("/admin/ib/pipeline");
        revalidatePath("/admin/ib/traders");
        revalidatePath("/dashboard");
        revalidatePath("/dashboard/accounts");
        revalidatePath("/dashboard/trading-systems");
        return { success: true, count: userIds.length };
    } catch (err: unknown) {
        console.error("adminBulkExtendGracePeriodAction error:", err);
        return {
            error: toPublicErrorMessage(
                err,
                "Failed to extend grace period in bulk"
            ),
        };
    }
}

export async function adminBulkSendSetupReminderAction(params: {
    userIds: string[];
    productSlug?: string;
}) {
    const admin = await verifyAdmin();
    if (!admin) return { error: "Unauthorized / Forbidden" };
    if (!params.userIds || params.userIds.length === 0) {
        return { error: "No users selected" };
    }

    const slug = params.productSlug || "goldscalperninja";

    try {
        for (const userId of params.userIds) {
            await prisma.notification.create({
                data: {
                    userId,
                    type: "VIP_APPROVED",
                    title: "EA Setup Reminder",
                    message: `Don't forget to complete setting up ${slug} on MetaTrader 5 to start automated tracking.`,
                    link: `/trading-systems/${slug}`,
                },
            });
        }

        await prisma.auditLog.create({
            data: {
                adminId: admin.id,
                action: "BULK_SEND_SETUP_REMINDER",
                targetType: "USER_BATCH",
                targetId: params.userIds.join(","),
                details: { count: params.userIds.length, productSlug: slug },
            },
        });

        return { success: true, count: params.userIds.length };
    } catch (err: unknown) {
        console.error("adminBulkSendSetupReminderAction error:", err);
        return {
            error: toPublicErrorMessage(
                err,
                "Failed to send setup reminders in bulk"
            ),
        };
    }
}

