import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
    AUTH_USER_ID_HEADER,
    AUTH_AAL_HEADER,
    AUTH_TS_HEADER,
    AUTH_SIG_HEADER,
    type ProxyAalState,
    signProxyAuth,
} from "@/lib/security/proxy-auth-hmac";
import { sanitizeNextPath } from "@/lib/security/redirect";

// =============================================================================
// MAINTENANCE CONFIG CACHE (module-level, per process, 30s TTL)
// Avoids hitting /api/system/config on every single middleware invocation.
// Maintenance mode toggles may take up to 30s to propagate — acceptable tradeoff.
// =============================================================================
type MaintenanceConfigCache = {
    maintenanceMode: boolean;
    checkedAt: number;
};

let maintenanceConfigCache: MaintenanceConfigCache | null = null;
const MAINTENANCE_CONFIG_TTL_MS = 30_000;

async function getMaintenanceConfig(
    request: NextRequest
): Promise<MaintenanceConfigCache> {
    const now = Date.now();
    if (
        maintenanceConfigCache &&
        now - maintenanceConfigCache.checkedAt < MAINTENANCE_CONFIG_TTL_MS
    ) {
        return maintenanceConfigCache;
    }

    try {
        const internalOrigin =
            process.env.NEXT_PUBLIC_APP_URL || "https://thenexttrade.app";
        const configUrl = new URL("/api/system/config", internalOrigin);
        const configRes = await fetch(configUrl.toString(), {
            cache: "no-store",
            headers: { "x-internal": "1" },
        });

        if (configRes.ok) {
            const config = await configRes.json();
            maintenanceConfigCache = {
                maintenanceMode: config.maintenanceMode === true,
                checkedAt: now,
            };
        } else {
            // Fetch succeeded but non-ok — fail open, cache the "off" state briefly
            maintenanceConfigCache = maintenanceConfigCache ?? {
                maintenanceMode: false,
                checkedAt: now,
            };
        }
    } catch {
        // Network error — fail open, don't block users
        maintenanceConfigCache = maintenanceConfigCache ?? {
            maintenanceMode: false,
            checkedAt: now,
        };
    }

    return maintenanceConfigCache;
}

// =============================================================================
// SESSION + ROUTE PROTECTION
// =============================================================================
export async function updateSession(
    request: NextRequest,
    extraRequestHeaders?: Record<string, string>
) {
    // Cookies refreshed by Supabase during getUser() can only be applied to a
    // response built after the user is known, because that response is the one
    // that must also carry the verified identity header.
    let refreshedCookies: {
        name: string;
        value: string;
        options?: Parameters<NextResponse["cookies"]["set"]>[2];
    }[] = [];

    const buildForwardedResponse = (
        userId: string | null,
        aalState: ProxyAalState
    ) => {
        // Rebuild the forwarded request headers on every NextResponse.next() so
        // the proxy-provided nonce/CSP survive cookie refreshes, and so a
        // client-supplied identity header can never pass through: it is always
        // replaced by the session we just verified and signed via HMAC-SHA256.
        const headers = new Headers(request.headers);
        headers.delete(AUTH_USER_ID_HEADER);
        headers.delete(AUTH_AAL_HEADER);
        headers.delete(AUTH_TS_HEADER);
        headers.delete(AUTH_SIG_HEADER);

        const ts = String(Date.now());
        const normalizedId = userId ?? "";
        const sig = signProxyAuth({
            userId: normalizedId,
            aal: aalState,
            ts,
        });

        headers.set(AUTH_USER_ID_HEADER, normalizedId);
        headers.set(AUTH_AAL_HEADER, aalState);
        headers.set(AUTH_TS_HEADER, ts);
        headers.set(AUTH_SIG_HEADER, sig);

        if (extraRequestHeaders) {
            for (const [name, value] of Object.entries(extraRequestHeaders)) {
                headers.set(name, value);
            }
        }
        const next = NextResponse.next({ request: { headers } });
        for (const { name, value, options } of refreshedCookies) {
            next.cookies.set(name, value, options);
        }
        return next;
    };

    // Skip Supabase network round-trip on anonymous requests with no `sb-*` auth
    // cookies (keeps public routes such as `/` instant while still stamping
    // signed `x-auth-user-id: ""` so RSC `getAuthUser()` trusts the empty session).
    const hasSupabaseAuthCookie = request.cookies
        .getAll()
        .some((cookie) => cookie.name.startsWith("sb-"));

    let supabase: ReturnType<typeof createServerClient> | null = null;
    let user: { id: string; app_metadata?: Record<string, unknown> } | null =
        null;

    if (hasSupabaseAuthCookie) {
        supabase = createServerClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            {
                cookieOptions: {
                    secure: process.env.NODE_ENV === "production",
                },
                cookies: {
                    getAll() {
                        return request.cookies.getAll();
                    },
                    setAll(cookiesToSet) {
                        cookiesToSet.forEach(({ name, value }) =>
                            request.cookies.set(name, value)
                        );
                        refreshedCookies = cookiesToSet;
                    },
                },
            }
        );

        const {
            data: { user: authUser },
        } = await supabase.auth.getUser();
        user = authUser;
    }

    const path = request.nextUrl.pathname;
    const isMfaExemptPath =
        path.startsWith("/auth/verify-2fa") ||
        path.startsWith("/auth/signout") ||
        path.startsWith("/auth/callback") ||
        path.startsWith("/auth/confirm") ||
        path.startsWith("/auth/update-password") ||
        path.startsWith("/api/auth/");
    const isProtectedPage =
        path.startsWith("/dashboard") ||
        path.startsWith("/onboarding") ||
        path.startsWith("/admin");
    const isLegacyAdminLoginPath =
        path === "/admin/login" || path.startsWith("/admin/login/");
    const isAuthenticatedApi = path.startsWith("/api/") && !isMfaExemptPath;

    // 1. Protected Routes (Dashboard, Onboarding, Admin)
    if (!user && isProtectedPage) {
        const loginUrl = new URL("/auth/login", request.url);
        if (path.startsWith("/admin")) {
            loginUrl.searchParams.set(
                "next",
                isLegacyAdminLoginPath ? "/admin" : path
            );
        }
        return NextResponse.redirect(loginUrl);
    }

    let aalState: ProxyAalState = user ? "unchecked" : "anon";

    if (user && supabase && (isProtectedPage || isAuthenticatedApi)) {
        const { data: aal, error } =
            await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (
            error ||
            !aal ||
            (aal.currentLevel === "aal1" && aal.nextLevel === "aal2")
        ) {
            if (isAuthenticatedApi) {
                return NextResponse.json(
                    { error: "Forbidden — MFA verification required" },
                    { status: 403 }
                );
            }
            const verifyUrl = new URL("/auth/verify-2fa", request.url);
            verifyUrl.searchParams.set(
                "next",
                isLegacyAdminLoginPath ? "/admin" : path
            );
            return NextResponse.redirect(verifyUrl);
        }
        aalState = "mfa_ok";
    }

    // Response forwarded to the app, stamped with the HMAC-signed verified
    // identity so Server Components / Actions (`src/lib/auth-cache.ts`) do
    // not pay duplicate Supabase network round-trips.
    const response = buildForwardedResponse(user?.id ?? null, aalState);

    // 2. Legacy Admin Login bookmark — redirect authenticated users to admin dashboard
    if (user && isLegacyAdminLoginPath) {
        return NextResponse.redirect(new URL("/admin", request.url));
    }

    // 3. Auth Routes (Login/Register) - If logged in, redirect to safe relative target or Dashboard
    if (
        user &&
        (path.startsWith("/auth/login") || path.startsWith("/auth/signup"))
    ) {
        const rawRedirect =
            request.nextUrl.searchParams.get("next") ||
            request.nextUrl.searchParams.get("returnUrl") ||
            request.nextUrl.searchParams.get("redirect");
        const safeRedirect = sanitizeNextPath(rawRedirect);
        return NextResponse.redirect(new URL(safeRedirect, request.url));
    }

    // 4. Maintenance Mode Check (uses 30s TTL cache to avoid repeated /api/system/config calls)
    const needsMaintenanceCheck =
        path === "/maintenance" ||
        (!path.startsWith("/admin") &&
            !path.startsWith("/api") &&
            !path.startsWith("/auth") &&
            !path.startsWith("/_next"));

    if (needsMaintenanceCheck) {
        const config = await getMaintenanceConfig(request);
        const isMaintenanceOn = config.maintenanceMode;

        if (isMaintenanceOn && path !== "/maintenance") {
            // Maintenance ON → redirect non-admin users to /maintenance
            const userRole = user?.app_metadata?.role;
            const isAdmin = userRole === "ADMIN";
            if (!isAdmin) {
                return NextResponse.redirect(
                    new URL("/maintenance", request.url)
                );
            }
        } else if (!isMaintenanceOn && path === "/maintenance") {
            // Maintenance OFF → redirect away from /maintenance
            return NextResponse.redirect(new URL("/", request.url));
        }
    }

    return response;
}
