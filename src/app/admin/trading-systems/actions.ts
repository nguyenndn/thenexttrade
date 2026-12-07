"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { canSendEmailCategory } from "@/lib/email/preferences";
import {
    createEAProductSchema,
    updateEAProductSchema,
} from "@/lib/validations/ea-license";
import { ErrorCode } from "@/lib/errors/ea-license";
import { CreateEAProductInput, UpdateEAProductInput } from "@/types/ea-license";
import { getCanonicalSystemPageSlug } from "@/config/trading-systems-data";

async function checkAdmin() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return { isAuthorized: false, user: null };
    }

    const { data: aal, error: aalError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (
        aalError ||
        (aal && aal.currentLevel === "aal1" && aal.nextLevel === "aal2")
    ) {
        return { isAuthorized: false, user: null };
    }

    const profile = await prisma.profile.findUnique({
        where: { userId: user.id },
        select: { role: true },
    });

    if (profile?.role !== "ADMIN") {
        return { isAuthorized: false, user };
    }

    return { isAuthorized: true, user };
}

export async function createEAProduct(data: CreateEAProductInput) {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const validated = createEAProductSchema.safeParse(data);
        if (!validated.success) {
            return { success: false, error: validated.error.issues[0].message };
        }

        const existingSlug = await prisma.eAProduct.findUnique({
            where: { slug: validated.data.slug },
            select: { id: true },
        });
        if (existingSlug) {
            return {
                success: false,
                error: `Slug "${validated.data.slug}" is already in use`,
            };
        }

        const newProduct = await prisma.eAProduct.create({
            data: {
                ...validated.data,
                isActive: true,
                totalDownloads: 0,
            },
        });

        await prisma.auditLog.create({
            data: {
                adminId: user.id,
                action: "PRODUCT_CREATED",
                targetType: "EAProduct",
                targetId: newProduct.id,
                details: { name: newProduct.name, type: newProduct.type },
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/products");
        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/trading-systems");
        return { success: true, data: newProduct };
    } catch (error) {
        console.error("createEAProduct error:", error);
        return { success: false, error: ErrorCode.INTERNAL_ERROR };
    }
}

export async function updateEAProduct(
    productId: string,
    data: UpdateEAProductInput
) {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const validated = updateEAProductSchema.safeParse(data);
        if (!validated.success) {
            return { success: false, error: validated.error.issues[0].message };
        }

        const product = await prisma.eAProduct.findUnique({
            where: { id: productId },
        });
        if (!product)
            return { success: false, error: ErrorCode.PRODUCT_NOT_FOUND };

        if (validated.data.slug && validated.data.slug !== product.slug) {
            const existingSlug = await prisma.eAProduct.findFirst({
                where: {
                    slug: validated.data.slug,
                    id: { not: productId },
                },
                select: { id: true },
            });
            if (existingSlug) {
                return {
                    success: false,
                    error: `Slug "${validated.data.slug}" is already in use`,
                };
            }
        }

        const updatedProduct = await prisma.eAProduct.update({
            where: { id: productId },
            data: validated.data,
        });

        await prisma.auditLog.create({
            data: {
                adminId: user.id,
                action: "PRODUCT_UPDATED",
                targetType: "EAProduct",
                targetId: productId,
                details: JSON.parse(JSON.stringify({ changes: validated.data })),
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/products");
        revalidatePath(`/admin/trading-systems/${productId}`);
        revalidatePath(`/admin/trading-systems/${product.slug}`);
        revalidatePath(`/admin/trading-systems/${updatedProduct.slug}`);
        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/trading-systems");
        return { success: true };
    } catch (error) {
        console.error("updateEAProduct error:", error);
        return { success: false, error: ErrorCode.INTERNAL_ERROR };
    }
}

export async function toggleProductStatus(productId: string) {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const product = await prisma.eAProduct.findUnique({
            where: { id: productId },
        });
        if (!product)
            return { success: false, error: ErrorCode.PRODUCT_NOT_FOUND };

        const newStatus = !product.isActive;

        await prisma.eAProduct.update({
            where: { id: productId },
            data: { isActive: newStatus },
        });

        await prisma.auditLog.create({
            data: {
                adminId: user.id,
                action: "PRODUCT_STATUS_CHANGED",
                targetType: "EAProduct",
                targetId: productId,
                details: { isActive: newStatus },
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/products");
        revalidatePath(`/admin/trading-systems/${product.slug}`);
        revalidatePath("/dashboard/trading-systems");
        revalidatePath(`/dashboard/trading-systems/${product.slug}`);
        revalidatePath("/trading-systems");
        revalidatePath(`/trading-systems/${product.slug}`);
        revalidatePath(
            `/trading-systems/${getCanonicalSystemPageSlug(product.slug)}`
        );
        revalidatePath("/sitemap.xml");
        revalidatePath("/llms-full.txt");
        return { success: true, isActive: newStatus };
    } catch (error) {
        console.error("toggleProductStatus error:", error);
        return { success: false, error: ErrorCode.INTERNAL_ERROR };
    }
}

// Helper for file upload path generation
export async function uploadEAFile(
    productId: string,
    platform: "MT5" | "THUMBNAIL",
    formData: FormData
) {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const file = formData.get("file") as File;
        if (!file) return { success: false, error: "No file provided" };

        const safeFileName = file.name
            .split(/[\\/]/)
            .pop()!
            .replace(/[^a-zA-Z0-9._-]/g, "_");
        if (!safeFileName) {
            return { success: false, error: "Invalid file name" };
        }

        const product = await prisma.eAProduct.findUnique({
            where: { id: productId },
        });
        if (!product)
            return { success: false, error: ErrorCode.PRODUCT_NOT_FOUND };

        const {
            uploadPublicAsset,
            uploadProtectedAsset,
            resolveStorageDirectory,
        } = await import("@/lib/storage/object-storage");
        const { validateImageFile } = await import(
            "@/lib/storage/image-validation"
        );
        const crypto = await import("crypto");

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        let path = "";
        let finalUrl = "";

        if (platform === "THUMBNAIL") {
            const validation = validateImageFile(
                buffer,
                safeFileName,
                10 * 1024 * 1024
            );
            if (!validation.valid) {
                return {
                    success: false,
                    error: validation.error || "Invalid thumbnail image",
                };
            }
            const publicUrl = await uploadPublicAsset(
                buffer,
                `trading-systems/${product.id}`,
                safeFileName,
                validation.detectedMime
            );
            if (!publicUrl) {
                return { success: false, error: "Thumbnail upload failed" };
            }
            finalUrl = publicUrl;
        } else {
            if (!safeFileName.toLowerCase().endsWith(".ex5")) {
                return {
                    success: false,
                    error: "Only compiled MetaTrader 5 (.ex5) files are accepted",
                };
            }
            const baseDir = resolveStorageDirectory(
                `trading-systems/${product.id}`
            );
            path = `${baseDir}/mt5/${crypto.randomUUID()}/${safeFileName}`;
            const success = await uploadProtectedAsset(
                buffer,
                path,
                "application/octet-stream"
            );
            if (!success) {
                return { success: false, error: "Protected file upload failed" };
            }
        }

        const updateData: any = {};
        if (platform === "MT5") updateData.fileMT5 = path;
        else if (platform === "THUMBNAIL") updateData.thumbnail = finalUrl;

        await prisma.eAProduct.update({
            where: { id: productId },
            data: updateData,
        });

        revalidatePath(`/admin/trading-systems/${productId}`);
        revalidatePath(`/admin/trading-systems/${product.slug}`);
        revalidatePath("/admin/trading-systems/products");
        revalidatePath("/dashboard/trading-systems");
        revalidatePath(`/dashboard/trading-systems/${product.slug}`);
        revalidatePath("/trading-systems");
        return { success: true, url: path || finalUrl };
    } catch (error) {
        console.error("uploadEAFile error:", error);
        return { success: false, error: ErrorCode.INTERNAL_ERROR };
    }
}

export async function deleteEAProduct(productId: string) {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user) return { success: false, error: ErrorCode.NOT_ADMIN };

        const product = await prisma.eAProduct.findUnique({ where: { id: productId } });
        if (!product) return { success: false, error: ErrorCode.PRODUCT_NOT_FOUND };

        await prisma.eAProduct.delete({ where: { id: productId } });

        await prisma.auditLog.create({
            data: {
                adminId: user.id,
                action: "PRODUCT_DELETED",
                targetType: "EAProduct",
                targetId: productId,
                details: { name: product.name },
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/products");
        revalidatePath("/dashboard/trading-systems");
        revalidatePath(`/dashboard/trading-systems/${product.slug}`);
        revalidatePath("/trading-systems");
        return { success: true };
    } catch (error) {
        console.error("deleteEAProduct error:", error);
        return { success: false, error: ErrorCode.INTERNAL_ERROR };
    }
}

// ─── Release Announcement Studio Actions ───────────────────────────────────

export interface ReleaseAnnouncementInput {
    productId: string;
    version: string;
    subject?: string;
    releaseNotes: string[];
    licenseNote?: string;
    targetAudience: "ACTIVE_HOLDERS" | "PRO_TRADERS" | "ALL_USERS";
    isTest?: boolean;
    testRecipient?: string;
}

export async function previewReleaseAnnouncement(input: {
    productId: string;
    version: string;
    subject?: string;
    releaseNotes: string[];
    licenseNote?: string;
}) {
    try {
        const { isAuthorized } = await checkAdmin();
        if (!isAuthorized) return { success: false, error: "Unauthorized" };

        const product = await prisma.eAProduct.findUnique({
            where: { id: input.productId },
        });
        if (!product) return { success: false, error: "Product not found" };

        const { buildEAUpdateEmailHtml } = await import(
            "@/lib/services/email.service"
        );
        const appUrl =
            process.env.NEXT_PUBLIC_APP_URL || "https://thenexttrade.app";

        const html = buildEAUpdateEmailHtml({
            userName: "Alex Trader",
            eaName: product.name,
            version: input.version || product.version,
            releaseHighlights:
                input.releaseNotes.length > 0
                    ? input.releaseNotes
                    : ["Performance improvements & stability updates."],
            downloadUrl: `${appUrl}/dashboard/trading-systems`,
            changelogUrl: `${appUrl}/trading-systems/${product.slug}`,
        });

        return { success: true, html };
    } catch (error: any) {
        console.error("previewReleaseAnnouncement error:", error);
        return { success: false, error: error?.message || "Failed to preview" };
    }
}

export async function getReleaseAudienceSummary(productId: string) {
    try {
        const { isAuthorized } = await checkAdmin();
        if (!isAuthorized) return { success: false, error: "Unauthorized" };

        // Count active holders (users who have APPROVED EALicenses or GRANTED EAProductAccess)
        const [activeLicensesCount, proUsersCount, totalUsersCount] =
            await Promise.all([
                prisma.eALicense.count({
                    where: { status: "APPROVED" },
                }),
                prisma.user.count({
                    where: {
                        proEntitlements: {
                            some: {
                                status: "ACTIVE",
                            },
                        },
                    },
                }),
                prisma.user.count({
                    where: { email: { not: "" } },
                }),
            ]);

        return {
            success: true,
            counts: {
                ACTIVE_HOLDERS: activeLicensesCount,
                PRO_TRADERS: proUsersCount,
                ALL_USERS: totalUsersCount,
            },
        };
    } catch (error: any) {
        console.error("getReleaseAudienceSummary error:", error);
        return { success: false, error: error?.message || "Failed to fetch audience" };
    }
}

export async function sendReleaseAnnouncementBroadcast(
    input: ReleaseAnnouncementInput
) {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user) return { success: false, error: "Unauthorized" };

        const product = await prisma.eAProduct.findUnique({
            where: { id: input.productId },
        });
        if (!product) return { success: false, error: "Product not found" };

        const { buildEAUpdateEmailHtml, sendEmailWithDetails } = await import(
            "@/lib/services/email.service"
        );
        const appUrl =
            process.env.NEXT_PUBLIC_APP_URL || "https://thenexttrade.app";

        const subject =
            input.subject?.trim() ||
            `Update Available: ${product.name} ${input.version} 🚀`;

        // If this is a test email send
        if (input.isTest) {
            const targetEmail = input.testRecipient?.trim() || user.email;
            if (!targetEmail) {
                return { success: false, error: "No test recipient email provided" };
            }

            const html = buildEAUpdateEmailHtml({
                userName: "Admin Tester",
                eaName: product.name,
                version: input.version || product.version,
                releaseHighlights:
                    input.releaseNotes.length > 0
                        ? input.releaseNotes
                        : ["Algorithmic performance enhancements."],
                downloadUrl: `${appUrl}/dashboard/trading-systems`,
                changelogUrl: `${appUrl}/trading-systems/${product.slug}`,
            });

            const sendResult = await sendEmailWithDetails({
                to: targetEmail,
                subject: `[TEST] ${subject}`,
                html,
            });

            if (!sendResult.success) {
                return {
                    success: false,
                    error: sendResult.error || "SMTP send failed",
                };
            }

            return {
                success: true,
                count: 1,
                message: `Test email successfully sent to ${targetEmail}`,
            };
        }

        // Production Broadcast: Query recipients
        type BroadcastRecipient = {
            id: string;
            name: string | null;
            email: string | null;
            settings?: Prisma.JsonValue | null;
        };
        let targetUsers: BroadcastRecipient[] = [];

        if (input.targetAudience === "ACTIVE_HOLDERS") {
            const licenses = await prisma.eALicense.findMany({
                where: { status: "APPROVED" },
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            settings: true,
                        },
                    },
                },
            });
            const userMap = new Map<string, BroadcastRecipient>();
            for (const lic of licenses) {
                if (lic.user && lic.user.email) {
                    userMap.set(lic.user.id, lic.user);
                }
            }
            targetUsers = Array.from(userMap.values());
        } else if (input.targetAudience === "PRO_TRADERS") {
            const proUsers = await prisma.user.findMany({
                where: {
                    email: { not: "" },
                    proEntitlements: {
                        some: { status: "ACTIVE" },
                    },
                },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    settings: true,
                },
            });
            targetUsers = proUsers;
        } else {
            targetUsers = await prisma.user.findMany({
                where: { email: { not: "" } },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    settings: true,
                },
                take: 500, // Safety boundary per broadcast
            });
        }

        const suppressedEmails = await (
            await import("@/lib/email/unsubscribe")
        ).getSuppressedMarketingEmails();
        const { buildMarketingUnsubscribeUrls } = await import(
            "@/lib/email/unsubscribe"
        );

        const optedInRecipients = targetUsers.filter(
            (recipient) =>
                Boolean(recipient.email) &&
                !suppressedEmails.has(recipient.email!.trim().toLowerCase()) &&
                canSendEmailCategory(recipient.settings, "marketing")
        );
        const skippedPreferencesCount =
            targetUsers.length - optedInRecipients.length;

        if (optedInRecipients.length === 0) {
            return {
                success: false,
                error: "No eligible opted-in recipients found for this audience group.",
            };
        }

        let sentCount = 0;
        let failCount = 0;

        for (const recipient of optedInRecipients) {
            if (!recipient.email) continue;
            const unsubUrls = buildMarketingUnsubscribeUrls(
                recipient.email,
                appUrl
            );
            const html = buildEAUpdateEmailHtml({
                userName: recipient.name || "Trader",
                eaName: product.name,
                version: input.version || product.version,
                releaseHighlights:
                    input.releaseNotes.length > 0
                        ? input.releaseNotes
                        : ["Algorithmic performance enhancements and risk improvements."],
                downloadUrl: `${appUrl}/dashboard/trading-systems`,
                changelogUrl: `${appUrl}/trading-systems/${product.slug}`,
                unsubscribeUrl: unsubUrls.pageUrl,
            });

            const sendRes = await sendEmailWithDetails({
                to: recipient.email,
                subject,
                html,
                headers: {
                    "List-Unsubscribe": `<${unsubUrls.oneClickApiUrl}>, <${unsubUrls.pageUrl}>`,
                    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                },
            });

            if (sendRes.success) {
                sentCount++;
            } else {
                failCount++;
            }
        }

        await prisma.auditLog.create({
            data: {
                adminId: user.id,
                action: "RELEASE_BROADCAST_SENT",
                targetType: "EAProduct",
                targetId: product.id,
                details: {
                    productName: product.name,
                    version: input.version,
                    audience: input.targetAudience,
                    sentCount,
                    failCount,
                    skippedPreferencesCount,
                },
            },
        });

        return {
            success: true,
            count: sentCount,
            message: `Successfully sent release update to ${sentCount} traders${failCount > 0 ? ` (${failCount} failed)` : ""}.`,
        };
    } catch (error: any) {
        console.error("sendReleaseAnnouncementBroadcast error:", error);
        return {
            success: false,
            error: error?.message || "Failed to broadcast release announcement",
        };
    }
}

