"use server";

import { verifyAdminSession } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function saveAdminNotes(userId: string, notes: string) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) {
        return { success: false, error: adminCheck.error };
    }

    // user.settings is the shared store for onboarding state, milestones,
    // activation-reminder logs and notification preferences. Writing only
    // { adminNotes } here would REPLACE the whole column and silently wipe all
    // of that state — merge into the existing object instead.
    const existing = (await prisma.user.findUnique({
        where: { id: userId },
        select: { settings: true },
    }))?.settings as Record<string, unknown> | null;

    await prisma.user.update({
        where: { id: userId },
        data: {
            settings: {
                ...(existing ?? {}),
                adminNotes: notes,
            },
        },
    });

    revalidatePath(`/admin/users/${userId}`);
    return { success: true };
}
