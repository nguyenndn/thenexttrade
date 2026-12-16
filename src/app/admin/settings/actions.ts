"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminSession } from "@/lib/auth-cache";
import { verifyMfaSatisfied } from "@/lib/api-auth";
import { revalidatePath, revalidateTag } from "next/cache";

const optionalHttpUrlOrEmpty = z
    .string()
    .trim()
    .max(500)
    .refine(
        (v) => v === "" || /^https?:\/\//i.test(v),
        "Must be a valid http(s) URL"
    );

const systemConfigSchema = z
    .object({
        maintenanceMode: z.boolean().optional(),
        feedbackEnabled: z.boolean().optional(),
        siteTitle: z.string().trim().max(120).optional(),
        siteDescription: z.string().trim().max(500).optional(),
        supportEmail: z
            .string()
            .trim()
            .max(254)
            .refine(
                (v) => v === "" || z.string().email().safeParse(v).success,
                "Invalid support email"
            )
            .optional(),
        socialTelegram: z.string().trim().max(500).optional(),
        socialFacebook: z.string().trim().max(500).optional(),
        socialYoutube: z.string().trim().max(500).optional(),
        socialInstagram: z.string().trim().max(500).optional(),
        dailyAnalysisUrl: optionalHttpUrlOrEmpty.optional(),
        welcomeEmail: z.boolean().optional(),
        newArticleAlert: z.boolean().optional(),
        systemAnnouncement: z.string().trim().max(2000).optional(),
    })
    .strict();

export type SystemConfigInput = z.infer<typeof systemConfigSchema>;

export async function updateProfile(formData: FormData) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return { error: "Unauthorized" };
    }

    const [mfaOk, profile] = await Promise.all([
        verifyMfaSatisfied(supabase),
        prisma.profile.findUnique({
            where: { userId: user.id },
            select: { role: true },
        }),
    ]);
    if (!mfaOk || profile?.role !== "ADMIN") {
        return { error: "Forbidden — admin access required" };
    }

    const fullName = ((formData.get("fullName") as string) || "").trim();
    const imageFile = formData.get("image") as File;

    try {
        let imageUrl = undefined;

        if (imageFile && imageFile.size > 0) {
            // Server-side validation — the client-side checks are not a trust
            // boundary. Reject oversized uploads and any type we can't serve
            // safely (SVG is excluded: it can carry scripts when opened
            // directly from the public bucket).
            const MAX_SIZE = 2 * 1024 * 1024; // 2 MB
            if (imageFile.size > MAX_SIZE) {
                return { error: "Image too large (max 2 MB)" };
            }

            const allowedTypes: Record<string, string> = {
                "image/jpeg": "jpg",
                "image/png": "png",
                "image/webp": "webp",
                "image/gif": "gif",
            };
            const ext = allowedTypes[imageFile.type];
            if (!ext) {
                return {
                    error: "Unsupported file type (use JPG, PNG, WebP or GIF)",
                };
            }

            // Never trust the client filename — derive a clean key from the
            // verified MIME type so traversal characters or weird names can't
            // leak into the storage path.
            const fileName = `${user.id}-${Date.now()}.${ext}`;
            const { data, error } = await supabase.storage
                .from("avatars")
                .upload(fileName, imageFile, {
                    cacheControl: "3600",
                    upsert: false,
                });

            if (error) {
                console.error("Upload Error:", error);
                // Continue without updating image if upload fails, or throw
            } else if (data) {
                const { data: publicUrlData } = supabase.storage
                    .from("avatars")
                    .getPublicUrl(data.path);
                imageUrl = publicUrlData.publicUrl;
            }
        }

        // Update Prisma User
        await prisma.user.update({
            where: { id: user.id },
            data: {
                name: fullName,
                ...(imageUrl && { image: imageUrl }),
            },
        });

        // Update Supabase Auth User (Optional metadata)
        await supabase.auth.updateUser({
            data: {
                full_name: fullName,
                ...(imageUrl && { avatar_url: imageUrl }),
            },
        });

        revalidateTag("site-config", "max");
        revalidatePath("/admin/settings");
        return { success: true };
    } catch (error) {
        console.error("Profile Update Error:", error);
        return { error: "Failed to update profile" };
    }
}

export async function updateSystemConfig(config: SystemConfigInput) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) {
        return { error: adminCheck.error };
    }

    const parsed = systemConfigSchema.safeParse(config);
    if (!parsed.success) {
        return {
            error:
                parsed.error.issues[0]?.message ||
                "Invalid system configuration",
        };
    }

    const d = parsed.data;
    const sanitizedConfig = {
        ...(d.maintenanceMode !== undefined
            ? { maintenanceMode: d.maintenanceMode }
            : {}),
        ...(d.feedbackEnabled !== undefined
            ? { feedbackEnabled: d.feedbackEnabled }
            : {}),
        ...(d.siteTitle !== undefined ? { siteTitle: d.siteTitle } : {}),
        ...(d.siteDescription !== undefined
            ? { siteDescription: d.siteDescription }
            : {}),
        ...(d.supportEmail !== undefined
            ? { supportEmail: d.supportEmail }
            : {}),
        ...(d.socialTelegram !== undefined
            ? { socialTelegram: d.socialTelegram }
            : {}),
        ...(d.socialFacebook !== undefined
            ? { socialFacebook: d.socialFacebook }
            : {}),
        ...(d.socialYoutube !== undefined
            ? { socialYoutube: d.socialYoutube }
            : {}),
        ...(d.socialInstagram !== undefined
            ? { socialInstagram: d.socialInstagram }
            : {}),
        ...(d.dailyAnalysisUrl !== undefined
            ? { dailyAnalysisUrl: d.dailyAnalysisUrl }
            : {}),
        ...(d.welcomeEmail !== undefined
            ? { welcomeEmail: d.welcomeEmail }
            : {}),
        ...(d.newArticleAlert !== undefined
            ? { newArticleAlert: d.newArticleAlert }
            : {}),
        ...(d.systemAnnouncement !== undefined
            ? { systemAnnouncement: d.systemAnnouncement }
            : {}),
    };

    try {
        await prisma.systemSetting.upsert({
            where: { key: "site_config" },
            update: { value: sanitizedConfig },
            create: {
                key: "site_config",
                value: sanitizedConfig,
            },
        });

        revalidateTag("site-config", "max");
        revalidatePath("/admin/settings");
        return { success: true };
    } catch (error) {
        console.error("System Config Error:", error);
        return { error: "Failed to update system configuration" };
    }
}
