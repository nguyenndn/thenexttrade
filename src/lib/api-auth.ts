import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import {
    safeCompareSecret,
    verifyProxyAuth,
} from "@/lib/security/proxy-auth-hmac";

// =============================================================================
// API AUTH HELPERS — Reusable guards for API routes
// =============================================================================

interface AuthResult {
    user: {
        id: string;
        email: string;
        role: string;
    };
}

/**
 * Require authenticated user. Returns user or 401 response.
 * Usage:
 * ```ts
 * const auth = await requireAuth();
 * if (auth instanceof NextResponse) return auth;
 * const { user } = auth;
 * ```
 */
export async function requireAuth(): Promise<AuthResult | NextResponse> {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only trust server-controlled app_metadata (never client-editable user_metadata)
    const role = (user.app_metadata?.role as string | undefined) || "USER";

    return {
        user: {
            id: user.id,
            email: user.email || "",
            role,
        },
    };
}

/**
 * Verify whether an authenticated Supabase client satisfies AAL2 MFA requirements
 * whenever 2FA is enrolled on the account.
 */
export async function verifyMfaSatisfied(
    supabase: Awaited<ReturnType<typeof createClient>>
): Promise<boolean> {
    try {
        const headerStore = await headers();
        const proxyProof = verifyProxyAuth(headerStore);
        if (proxyProof.valid && proxyProof.aal === "mfa_ok") {
            return true;
        }
    } catch {
        // Outside Next request headers scope — verify directly via Supabase below.
    }

    const { data: aal, error: aalError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (
        aalError ||
        (aal && aal.currentLevel === "aal1" && aal.nextLevel === "aal2")
    ) {
        return false;
    }
    return true;
}

/**
 * Require admin/editor role. Returns user or 401/403 response.
 * Uses signed proxy HMAC fast-path when available (0 Supabase RTTs) and parallelizes
 * MFA + DB role queries on direct fallback.
 */
export async function requireAdmin(): Promise<AuthResult | NextResponse> {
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
        // Unrouted / test context — fall back to Supabase checks below.
    }

    const proxyProof = headerStore
        ? verifyProxyAuth(headerStore)
        : ({ valid: false } as const);

    if (
        !rawImpersonationCookie &&
        proxyProof.valid &&
        proxyProof.userId &&
        proxyProof.aal === "mfa_ok"
    ) {
        const { prisma } = await import("@/lib/prisma");
        const dbUser = await prisma.user.findUnique({
            where: { id: proxyProof.userId },
            select: {
                email: true,
                profile: { select: { role: true } },
            },
        });
        const role = dbUser?.profile?.role || "USER";
        if (role !== "ADMIN") {
            return NextResponse.json(
                { error: "Forbidden — admin access required" },
                { status: 403 }
            );
        }
        return {
            user: {
                id: proxyProof.userId,
                email: dbUser?.email || "",
                role,
            },
        };
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { prisma } = await import("@/lib/prisma");
    const [{ data: aal, error: aalError }, profile] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        prisma.profile.findUnique({
            where: { userId: user.id },
            select: { role: true },
        }),
    ]);

    if (
        aalError ||
        (aal && aal.currentLevel === "aal1" && aal.nextLevel === "aal2")
    ) {
        return NextResponse.json(
            { error: "Forbidden — MFA verification required" },
            { status: 403 }
        );
    }

    const role = profile?.role || "USER";

    if (role !== "ADMIN") {
        return NextResponse.json(
            { error: "Forbidden — admin access required" },
            { status: 403 }
        );
    }

    return {
        user: {
            id: user.id,
            email: user.email || "",
            role,
        },
    };
}

/**
 * Require super admin role (strictly ADMIN, no EDITOR).
 */
export async function requireSuperAdmin(): Promise<AuthResult | NextResponse> {
    const auth = await requireAdmin();
    if (auth instanceof NextResponse) return auth;

    if (auth.user.role !== "ADMIN") {
        return NextResponse.json(
            { error: "Forbidden — super admin access required" },
            { status: 403 }
        );
    }

    return auth;
}

/**
 * Validate CRON_SECRET from Authorization header.
 * Usage in CRON routes:
 * ```ts
 * const cronAuth = requireCronSecret(request);
 * if (cronAuth instanceof NextResponse) return cronAuth;
 * ```
 */
export function requireCronSecret(request: Request): true | NextResponse {
    const cronSecret = process.env.CRON_SECRET;

    // If CRON_SECRET not configured, allow in dev, block in prod
    if (!cronSecret) {
        if (process.env.NODE_ENV === "production") {
            return NextResponse.json(
                { error: "CRON_SECRET not configured" },
                { status: 500 }
            );
        }
        return true;
    }

    const authHeader = request.headers.get("authorization") || "";
    if (!safeCompareSecret(authHeader, `Bearer ${cronSecret}`)) {
        return NextResponse.json(
            { error: "Unauthorized — invalid CRON_SECRET" },
            { status: 401 }
        );
    }

    return true;
}
