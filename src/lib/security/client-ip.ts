import net from "node:net";
import { safeCompareSecret } from "@/lib/security/proxy-auth-hmac";

/**
 * Trusted client IP resolution.
 *
 * Production sits behind Cloudflare, which overwrites `cf-connecting-ip` at the
 * edge. `cf-connecting-ip` is ONLY trusted when `CF_ORIGIN_SECRET` is configured
 * and `x-cf-origin-secret` matches in constant time (preventing direct-to-origin
 * spoofing). When `CF_ORIGIN_SECRET` is unset, `cf-connecting-ip` is ignored.
 * Every candidate is validated with `net.isIP`.
 *
 * Order: (verified cf-connecting-ip) -> x-real-ip -> x-vercel-forwarded-for (rightmost
 * trusted hop) -> x-forwarded-for (rightmost trusted hop) -> fallback.
 */

export interface IpHeaderReader {
    get(name: string): string | null | undefined;
}

function getTrustedProxyHops(): number {
    const parsed = Number.parseInt(process.env.TRUSTED_PROXY_HOPS || "1", 10);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

function normalizeValidatedIp(raw: string | null | undefined): string | undefined {
    if (!raw) return undefined;
    let candidate = raw.trim();
    if (!candidate) return undefined;

    // Strip optional :port on bracketed IPv6 ([2001:db8::1]:1234) or IPv4 (1.2.3.4:1234)
    if (candidate.startsWith("[") && candidate.includes("]")) {
        candidate = candidate.slice(1, candidate.indexOf("]"));
    } else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(candidate)) {
        candidate = candidate.split(":")[0];
    }

    return net.isIP(candidate) ? candidate : undefined;
}

function rightmostTrustedEntry(
    value: string | null | undefined,
    trustedHops: number
): string | undefined {
    if (!value) return undefined;
    const parts = value
        .split(",")
        .map((entry) => normalizeValidatedIp(entry))
        .filter((entry): entry is string => Boolean(entry));
    if (parts.length === 0) return undefined;
    return parts[Math.max(0, parts.length - trustedHops)];
}

export function getClientIpFromHeaders(
    headerReader: IpHeaderReader,
    fallback = "127.0.0.1"
): string {
    const cfOriginSecret = process.env.CF_ORIGIN_SECRET?.trim();
    const isCfVerified = cfOriginSecret
        ? safeCompareSecret(
              headerReader.get("x-cf-origin-secret")?.trim() || "",
              cfOriginSecret
          )
        : false;

    if (cfOriginSecret && !isCfVerified) {
        return fallback;
    }

    const trustedHops = getTrustedProxyHops();

    return (
        (isCfVerified
            ? normalizeValidatedIp(headerReader.get("cf-connecting-ip"))
            : undefined) ||
        normalizeValidatedIp(headerReader.get("x-real-ip")) ||
        rightmostTrustedEntry(
            headerReader.get("x-vercel-forwarded-for"),
            trustedHops
        ) ||
        rightmostTrustedEntry(
            headerReader.get("x-forwarded-for"),
            trustedHops
        ) ||
        fallback
    );
}
