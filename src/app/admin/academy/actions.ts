"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireAdminAuth } from "@/lib/auth-cache";
import { toPublicErrorMessage } from "@/lib/errors/public-error";

const updateLevelSchema = z
    .object({
        title: z.string().trim().min(1, "Title is required").max(200),
        description: z.string().trim().max(2000).optional(),
    })
    .strict();

export async function isAcademyEnabled(): Promise<boolean> {
    try {
        const setting = await prisma.systemSetting.findUnique({
            where: { key: "feature_academy" },
        });
        if (!setting) return false;
        const val = setting.value as { enabled?: boolean } | null;
        return val?.enabled ?? false;
    } catch {
        return false;
    }
}

export async function toggleAcademyFeature(enabled: boolean): Promise<{
    success: boolean;
    enabled?: boolean;
    error?: string;
}> {
    try {
        await requireAdminAuth();

        await prisma.systemSetting.upsert({
            where: { key: "feature_academy" },
            create: { key: "feature_academy", value: { enabled } },
            update: { value: { enabled } },
        });

        revalidatePath("/admin/academy");
        revalidatePath("/academy", "layout");
        revalidatePath("/dashboard", "layout");
        revalidatePath("/dashboard/academy", "layout");
        revalidatePath("/dashboard/learning");
        revalidatePath("/sitemap.xml");
        revalidatePath("/feed.xml");
        revalidatePath("/llms.txt");

        return { success: true, enabled };
    } catch (error: unknown) {
        console.error("[TOGGLE_ACADEMY_FEATURE]", error);
        return {
            success: false,
            error: toPublicErrorMessage(
                error,
                "Failed to toggle Academy feature"
            ),
        };
    }
}

export async function deleteLevel(levelId: string) {
    try {
        await requireAdminAuth();
        await prisma.$transaction(async (tx) => {
            await tx.comment.updateMany({
                where: { lesson: { module: { levelId } } },
                data: { parentId: null },
            });
            await tx.comment.deleteMany({
                where: { lesson: { module: { levelId } } },
            });
            await tx.quiz.deleteMany({
                where: { module: { levelId } },
            });
            await tx.level.delete({
                where: { id: levelId },
            });
        });
        revalidatePath("/admin/academy");
        return { success: true };
    } catch (error: unknown) {
        console.error("[DELETE_LEVEL]", error);
        return {
            success: false,
            error: toPublicErrorMessage(error, "Failed to delete level"),
        };
    }
}

export async function updateLevel(
    levelId: string,
    data: { title: string; description?: string }
) {
    try {
        await requireAdminAuth();

        const parsedId = z.string().trim().min(1, "Invalid level ID").safeParse(levelId);
        if (!parsedId.success) {
            return { success: false, error: "Invalid level ID" };
        }

        const parsed = updateLevelSchema.safeParse(data);
        if (!parsed.success) {
            return {
                success: false,
                error: parsed.error.issues[0]?.message || "Invalid level data",
            };
        }

        await prisma.level.update({
            where: { id: parsedId.data },
            data: {
                title: parsed.data.title,
                ...(parsed.data.description !== undefined
                    ? { description: parsed.data.description }
                    : {}),
            },
        });
        revalidatePath("/admin/academy");
        return { success: true };
    } catch (error: unknown) {
        console.error("[UPDATE_LEVEL]", error);
        return {
            success: false,
            error: toPublicErrorMessage(error, "Failed to update level"),
        };
    }
}
