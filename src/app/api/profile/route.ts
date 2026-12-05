import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizeCountryCode } from "@/lib/country-utils";
import { sanitizeInput } from "@/lib/sanitize";
import {
    getOnboardingState,
    updateOnboardingSettings,
} from "@/lib/onboarding/onboarding.server";
import { extractR2KeyFromUrl } from "@/lib/storage/object-storage";
import { verifyMfaSatisfied } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const RESERVED_USERNAMES = new Set([
    "admin",
    "api",
    "auth",
    "dashboard",
    "settings",
    "support",
    "thenexttrade",
    "system",
    "null",
    "undefined",
    "onboarding",
    "trader",
    "legal",
    "tools",
    "academy",
    "community",
    "knowledge",
]);

const httpsAvatarSchema = z.union([
    z
        .string()
        .trim()
        .max(500, "Avatar URL must be at most 500 characters")
        .url("Avatar URL must be a valid URL")
        .refine(
            (val) => val.startsWith("https://"),
            "Avatar URL must start with https://"
        ),
    z.literal(""),
]);

const updateProfileSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Name must be at least 2 characters")
            .max(100, "Name must be at most 100 characters")
            .optional(),
        fullName: z
            .string()
            .trim()
            .min(2, "Full name must be at least 2 characters")
            .max(100, "Full name must be at most 100 characters")
            .optional(),
        username: z
            .string()
            .trim()
            .toLowerCase()
            .min(3, "Username must be at least 3 characters")
            .max(25, "Username must be at most 25 characters")
            .regex(
                /^[a-z0-9_]+$/,
                "Username can only contain lowercase letters, numbers, and underscores"
            )
            .refine((val) => !RESERVED_USERNAMES.has(val), {
                message: "This username is reserved",
            })
            .optional()
            .or(z.literal("")),
        bio: z
            .string()
            .max(500, "Bio must be at most 500 characters")
            .optional(),
        telegramId: z
            .union([
                z
                    .string()
                    .trim()
                    .max(64, "Telegram handle must be at most 64 characters")
                    .regex(
                        /^@?[a-zA-Z0-9_]{3,60}$/,
                        "Telegram handle can only contain letters, numbers, and underscores"
                    ),
                z.literal(""),
            ])
            .optional(),
        country: z
            .union([
                z
                    .string()
                    .trim()
                    .regex(
                        /^[A-Za-z]{2}$/,
                        "Country must be a two-letter country code"
                    ),
                z.literal(""),
            ])
            .optional(),
        image: httpsAvatarSchema.optional(),
        avatarUrl: httpsAvatarSchema.optional(),
        tradingGoal: z
            .string()
            .max(50, "Trading goal must be at most 50 characters")
            .optional(),
    })
    .strict()
    .refine(
        (data) => data.name !== undefined || data.fullName !== undefined,
        {
            path: ["name"],
            message: "Display name is required",
        }
    );

const NO_STORE_HEADERS = {
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function GET() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json(
            { user: null },
            { status: 200, headers: NO_STORE_HEADERS }
        );
    }

    if (!(await verifyMfaSatisfied(supabase))) {
        return NextResponse.json(
            { error: "Forbidden — MFA verification required" },
            { status: 403, headers: NO_STORE_HEADERS }
        );
    }

    try {
        const dbUser = await prisma.user.findUnique({
            where: { id: user.id },
            include: { profile: true },
        });

        if (!dbUser) {
            return NextResponse.json(
                { error: "User not found" },
                { status: 404, headers: NO_STORE_HEADERS }
            );
        }

        const onboarding = await getOnboardingState(user.id);

        return NextResponse.json(
            {
                id: dbUser.id,
                name: dbUser.name,
                email: dbUser.email,
                image: dbUser.image,
                bio: dbUser.profile?.bio || "",
                telegramId: dbUser.profile?.telegramId || "",
                country: dbUser.profile?.country || "",
                role: dbUser.profile?.role || "USER",
                streak: dbUser.streak || 0,
                level: dbUser.level || 1,
                xp: dbUser.xp || 0,
                username: dbUser.profile?.username || "",
                tradingGoal: onboarding?.tradingGoal || "",
            },
            { headers: NO_STORE_HEADERS }
        );
    } catch {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500, headers: NO_STORE_HEADERS }
        );
    }
}

export async function PUT(request: Request) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!(await verifyMfaSatisfied(supabase))) {
        return NextResponse.json(
            { error: "Forbidden — MFA verification required" },
            { status: 403 }
        );
    }

    try {
        const body = await request.json();

        // Reject oversized bio BEFORE sanitization so truncation/entity expansion never masks input bounds
        if (typeof body.bio === "string") {
            if (body.bio.length > 500) {
                return NextResponse.json(
                    {
                        error: [
                            {
                                path: ["bio"],
                                message: "Bio must be at most 500 characters",
                            },
                        ],
                    },
                    { status: 400 }
                );
            }
            body.bio = sanitizeInput(body.bio);
        }

        // Normalize country BEFORE validation: schema accepts ISO-2 codes.
        // Ensures backwards-compatibility for clients sending full country names ("Vietnam" -> "VN").
        if (typeof body.country === "string" && body.country.trim() !== "") {
            body.country = normalizeCountryCode(body.country) ?? body.country;
        }

        // Ignore unchanged legacy data:image/* blobs so saving profile fields never fails 500-char limit
        if (typeof body.image === "string" && body.image.startsWith("data:image/")) {
            delete body.image;
        }
        if (typeof body.avatarUrl === "string" && body.avatarUrl.startsWith("data:image/")) {
            delete body.avatarUrl;
        }

        const validatedData = updateProfileSchema.parse(body);
        const resolvedName = validatedData.name ?? validatedData.fullName;
        const resolvedImage =
            validatedData.image !== undefined
                ? validatedData.image
                : validatedData.avatarUrl;

        // Enforce R2 key ownership when caller supplies an R2 CDN / *.r2.dev image URL
        if (typeof resolvedImage === "string" && resolvedImage.length > 0) {
            const r2Key = extractR2KeyFromUrl(resolvedImage);
            if (r2Key !== null) {
                const isUserScopedKey =
                    r2Key.startsWith(`avatars/${user.id}/`) ||
                    r2Key.startsWith(`dev/avatars/${user.id}/`);
                if (!isUserScopedKey) {
                    const existingUser = await prisma.user.findUnique({
                        where: { id: user.id },
                        select: { image: true },
                    });
                    if (existingUser?.image !== resolvedImage) {
                        return NextResponse.json(
                            { error: "Invalid avatar URL" },
                            { status: 400 }
                        );
                    }
                }
            }
        }
        const hasCountry = Object.prototype.hasOwnProperty.call(
            validatedData,
            "country"
        );
        const normalizedCountry = normalizeCountryCode(validatedData.country);

        const hasUsername = Object.prototype.hasOwnProperty.call(
            validatedData,
            "username"
        );
        const cleanUsername = hasUsername && validatedData.username
            ? validatedData.username.trim().toLowerCase()
            : validatedData.username === ""
                ? null
                : undefined;

        if (cleanUsername) {
            const existingProfile = await prisma.profile.findFirst({
                where: {
                    username: cleanUsername,
                    userId: { not: user.id },
                },
                select: { userId: true },
            });
            if (existingProfile) {
                return NextResponse.json(
                    { error: "Username is already taken by another trader." },
                    { status: 400 }
                );
            }
        }

        if (validatedData.tradingGoal) {
            await updateOnboardingSettings(user.id, {
                tradingGoal: validatedData.tradingGoal,
            });
        }

        // Update User table
        await prisma.user.update({
            where: { id: user.id },
            data: {
                name: resolvedName,
                image: resolvedImage,
            },
        });

        // Sync with Supabase Auth metadata so OAuth metadata does not drift
        try {
            await supabase.auth.updateUser({
                data: {
                    ...(resolvedImage !== undefined ? { avatar_url: resolvedImage } : {}),
                    ...(resolvedName !== undefined ? { full_name: resolvedName } : {}),
                },
            });
        } catch {
            // Non-blocking: Prisma User model is the primary source of truth
        }

        // Country is immutable once registered — cannot be changed after registration
        const currentProfile = await prisma.profile.findUnique({
            where: { userId: user.id },
            select: { country: true },
        });
        const targetCountry = currentProfile?.country
            ? currentProfile.country
            : (hasCountry ? normalizedCountry : undefined);

        // Update or Create Profile
        await prisma.profile.upsert({
            where: { userId: user.id },
            update: {
                bio: validatedData.bio,
                telegramId: validatedData.telegramId,
                country: targetCountry,
                ...(hasUsername ? { username: cleanUsername } : {}),
            },
            create: {
                userId: user.id,
                bio: validatedData.bio,
                telegramId: validatedData.telegramId,
                country: normalizedCountry,
                username: cleanUsername ?? null,
            },
        });

        revalidatePath("/dashboard/settings");
        revalidatePath("/dashboard/settings/profile");
        revalidatePath("/dashboard", "layout");

        return NextResponse.json({ message: "Profile updated successfully" });
    } catch (error: unknown) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: error.issues }, { status: 400 });
        }
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
