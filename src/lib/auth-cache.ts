import { cache } from "react";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { AuthUser } from "@/lib/auth-types";
import {
    verifyProxyAuth,
    verifyImpersonationCookie,
} from "@/lib/security/proxy-auth-hmac";

async function isAal2Satisfied(
    supabase: Awaited<ReturnType<typeof createClient>>
): Promise<boolean> {
    if (
        typeof supabase.auth.mfa?.getAuthenticatorAssuranceLevel !== "function"
    ) {
        return process.env.NODE_ENV === "test";
    }

    const { data: aal, error: aalError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (
        aalError ||
        !aal ||
        (aal.currentLevel === "aal1" && aal.nextLevel === "aal2")
    ) {
        return false;
    }

    return true;
}

export const getAuthUser = cache(async (): Promise<AuthUser | null> => {
    let headerStore: Awaited<ReturnType<typeof headers>> | null = null;
    let rawImpersonationCookie: string | undefined;

    try {
        const [resolvedHeaders, cookieStore] = await Promise.all([
            headers(),
            cookies(),
        ]);
        headerStore = resolvedHeaders;
        rawImpersonationCookie = cookieStore.get("impersonate_user_id")?.value;
    } catch {
        // Outside a request scope (e.g. build-time render) — fall back below.
    }

    const proxyProof = headerStore
        ? verifyProxyAuth(headerStore)
        : ({ valid: false } as const);

    let userId: string;
    if (proxyProof.valid && !rawImpersonationCookie) {
        // Proxy already verified Supabase session and stamped an HMAC signature.
        if (!proxyProof.userId) return null;
        if (proxyProof.aal !== "mfa_ok") {
            const supabase = await createClient();
            if (!(await isAal2Satisfied(supabase))) {
                return null;
            }
        }
        userId = proxyProof.userId;
    } else {
        // Missing/invalid/expired proxy HMAC, or impersonation active: verify
        // session directly with Supabase so spoofed headers never bypass auth.
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) return null;

        if (!(await isAal2Satisfied(supabase))) {
            return null;
        }
        userId = user.id;
    }

    let effectiveUserId = userId;
    let isImpersonated = false;

    try {
        if (rawImpersonationCookie) {
            const verifiedCookie = verifyImpersonationCookie(
                rawImpersonationCookie,
                userId
            );
            if (verifiedCookie.valid && verifiedCookie.targetUserId !== userId) {
                const [adminCheck, targetUser] = await Promise.all([
                    prisma.profile.findUnique({
                        where: { userId },
                        select: { role: true },
                    }),
                    prisma.user.findUnique({
                        where: { id: verifiedCookie.targetUserId },
                        select: {
                            id: true,
                            profile: { select: { role: true } },
                        },
                    }),
                ]);

                if (
                    adminCheck?.role === "ADMIN" &&
                    targetUser &&
                    targetUser.profile?.role !== "ADMIN"
                ) {
                    effectiveUserId = verifiedCookie.targetUserId;
                    isImpersonated = true;
                }
            }
        }
    } catch {
        // Safe fallback if cookies/DB check fails
    }

    // Additional user data from Prisma (Optimized fetch)
    const userData = await prisma.user.findUnique({
        where: { id: effectiveUserId },
        select: {
            id: true,
            name: true,
            email: true,
            image: true,
            createdAt: true, // Useful for new user checks
            streak: true,
            level: true,
            xp: true,
            profile: {
                select: {
                    role: true,
                    bio: true,
                    username: true,
                },
            },
            _count: {
                select: {
                    progress: { where: { isCompleted: true } },
                },
            },
        },
    });

    if (!userData) return null;

    // Transform to match AuthUser interface
    // spread userData but override profile to include flattened fields
    return {
        ...userData,
        isImpersonated,
        originalAdminId: isImpersonated ? userId : undefined,
        profile: userData.profile
            ? {
                  ...userData.profile,
                  streak: userData.streak,
                  level: userData.level,
                  xp: userData.xp,
              }
            : null,
    };
});

export const getUserProfile = cache(async (userId: string) => {
    if (!userId) return null;
    return await prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
    });
});

export const requireAdminAuth = cache(async () => {
    let headerStore: Awaited<ReturnType<typeof headers>> | null = null;
    let rawImpersonationCookie: string | undefined;

    try {
        const [resolvedHeaders, cookieStore] = await Promise.all([
            headers(),
            cookies(),
        ]);
        headerStore = resolvedHeaders;
        rawImpersonationCookie = cookieStore.get("impersonate_user_id")?.value;
    } catch {
        // Unrouted / test context — fall back to direct Supabase checks below.
    }

    const proxyProof = headerStore
        ? verifyProxyAuth(headerStore)
        : ({ valid: false } as const);

    // Fast path: proxy already verified Supabase session AND passed AAL2 check.
    if (
        !rawImpersonationCookie &&
        proxyProof.valid &&
        proxyProof.userId &&
        proxyProof.aal === "mfa_ok"
    ) {
        const profile = await prisma.profile.findUnique({
            where: { userId: proxyProof.userId },
            select: { role: true },
        });

        if (profile?.role !== "ADMIN") {
            throw new Error("Forbidden");
        }

        return { id: proxyProof.userId };
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Unauthorized");

    // Enforce MFA (AAL2) and fetch admin role in parallel (eliminates 1 sequential RTT)
    const [mfaOk, profile] = await Promise.all([
        isAal2Satisfied(supabase),
        prisma.profile.findUnique({
            where: { userId: user.id },
            select: { role: true },
        }),
    ]);

    if (!mfaOk) {
        throw new Error("MFA Required");
    }

    if (profile?.role !== "ADMIN") {
        throw new Error("Forbidden");
    }

    return user;
});

export type VerifyAdminSessionResult =
    | { ok: true; id: string }
    | { ok: false; status: 401 | 403; error: string };

/**
 * Non-throwing equivalent of `requireAdminAuth()` for Server Actions that return
 * structured `{ error }` / `{ success: false }` responses. Enforces AAL2 MFA + ADMIN role.
 */
export const verifyAdminSession = cache(
    async (): Promise<VerifyAdminSessionResult> => {
        try {
            const admin = await requireAdminAuth();
            return { ok: true, id: admin.id };
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "";
            if (msg === "Unauthorized") {
                return { ok: false, status: 401, error: "Unauthorized" };
            }
            if (msg === "MFA Required") {
                return {
                    ok: false,
                    status: 403,
                    error: "Forbidden: MFA verification required",
                };
            }
            return {
                ok: false,
                status: 403,
                error: "Forbidden: Admin access required",
            };
        }
    }
);
