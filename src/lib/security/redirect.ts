const TRUSTED_ORIGIN = "https://thenexttrade.invalid";

export interface SanitizeNextPathOptions {
    allowAuthPaths?: readonly string[];
}

/**
 * Validate and normalize an internal post-auth redirect target.
 * Rejects protocol-relative URLs, backslashes, ASCII control/whitespace
 * prefixes, external origins, and `/auth/*` loops (unless explicitly allowlisted).
 */
export function sanitizeNextPath(
    raw?: string | null,
    fallback = "/dashboard",
    options?: SanitizeNextPathOptions
): string {
    if (typeof raw !== "string" || raw.length === 0) {
        return fallback;
    }

    if (
        /[\x00-\x1f\x7f]/.test(raw) ||
        /^\s/.test(raw) ||
        !raw.startsWith("/") ||
        raw.includes("\\") ||
        raw.includes("//")
    ) {
        return fallback;
    }

    try {
        const parsed = new URL(raw, TRUSTED_ORIGIN);
        if (
            parsed.origin !== TRUSTED_ORIGIN ||
            !parsed.pathname.startsWith("/") ||
            parsed.pathname.startsWith("//")
        ) {
            return fallback;
        }

        if (parsed.pathname.startsWith("/auth/")) {
            const isAllowlisted = options?.allowAuthPaths?.includes(
                parsed.pathname
            );
            if (!isAllowlisted) {
                return fallback;
            }
        }

        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
        return fallback;
    }
}
