import dns from "dns";
import net from "net";
import { URL } from "url";

export function isPrivateIP(ip: string): boolean {
    let normalized = ip.trim().toLowerCase();

    // Normalize dotted or hex IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1, ::ffff:7f00:1)
    if (normalized.startsWith("::ffff:")) {
        const tail = normalized.slice(7);
        if (tail.includes(".")) {
            normalized = tail;
        } else {
            const parts = tail.split(":");
            if (parts.length === 2) {
                const hi = parseInt(parts[0], 16);
                const lo = parseInt(parts[1], 16);
                if (
                    Number.isInteger(hi) &&
                    Number.isInteger(lo) &&
                    hi >= 0 &&
                    hi <= 0xffff &&
                    lo >= 0 &&
                    lo <= 0xffff
                ) {
                    const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
                    return isPrivateIP(ipv4);
                }
            }
        }
    }

    if (net.isIPv4(normalized)) {
        const octets = normalized.split(".").map((n) => parseInt(n, 10));
        if (octets.length !== 4 || octets.some((o) => Number.isNaN(o))) {
            return true;
        }
        const [a, b] = octets;

        // 0.0.0.0/8 ("this host" / bogon), 10.0.0.0/8 (RFC1918), 127.0.0.0/8 (loopback)
        if (a === 0 || a === 10 || a === 127) return true;
        // 100.64.0.0/10 (Carrier-Grade NAT RFC6598)
        if (a === 100 && b >= 64 && b <= 127) return true;
        // 169.254.0.0/16 (Link-local / cloud metadata)
        if (a === 169 && b === 254) return true;
        // 172.16.0.0/12 (RFC1918)
        if (a === 172 && b >= 16 && b <= 31) return true;
        // 192.168.0.0/16 (RFC1918)
        if (a === 192 && b === 168) return true;
        // 198.18.0.0/15 (Benchmarking)
        if (a === 198 && (b === 18 || b === 19)) return true;
        // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved / Broadcast 255.255.255.255)
        if (a >= 224) return true;

        return false;
    }

    // IPv6 Unspecified / Loopback
    if (
        normalized === "::" ||
        normalized === "::1" ||
        normalized === "0:0:0:0:0:0:0:0" ||
        normalized === "0:0:0:0:0:0:0:1"
    ) {
        return true;
    }

    // Expand full 0:0:0:0:0:ffff:... form
    if (normalized.startsWith("0:0:0:0:0:ffff:")) {
        return isPrivateIP(`::ffff:${normalized.slice("0:0:0:0:0:ffff:".length)}`);
    }

    // IPv6 Unique Local (fc00::/7 -> fc.. or fd..)
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) {
        return true;
    }

    // IPv6 Link-local (fe80::/10 -> fe8., fe9., fea., feb.)
    if (/^fe[89ab]/i.test(normalized)) {
        return true;
    }

    return false;
}

export async function isSafeUrl(urlString: string): Promise<boolean> {
    try {
        const parsed = new URL(urlString);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return false;
        }

        const host = parsed.hostname;
        if (!host) return false;

        // Direct IP address check
        if (net.isIP(host)) {
            return !isPrivateIP(host);
        }

        // Resolve DNS to verify all potential IP addresses
        const lookup = await dns.promises.lookup(host, { all: true });
        for (const entry of lookup) {
            if (isPrivateIP(entry.address)) {
                return false;
            }
        }

        return true;
    } catch {
        return false;
    }
}

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

/**
 * Fetch a URL with manual redirect handling so every redirect hop is validated
 * against SSRF rules (preventing 301/302 redirects from a public URL to
 * 127.0.0.1, 169.254.169.254, or RFC1918 private networks).
 */
export async function safeFetchWithRedirects(
    urlString: string,
    init?: RequestInit,
    maxRedirects = 3
): Promise<Response> {
    let currentUrl = urlString;

    for (let hop = 0; hop <= maxRedirects; hop++) {
        const safe = await isSafeUrl(currentUrl);
        if (!safe) {
            throw new Error(`Unsafe URL blocked by SSRF guard: ${currentUrl}`);
        }

        const res = await fetch(currentUrl, {
            ...init,
            redirect: "manual",
        });

        if (!REDIRECT_STATUS_CODES.has(res.status)) {
            return res;
        }

        if (hop === maxRedirects) {
            throw new Error(`Too many redirects (>${maxRedirects}) for ${urlString}`);
        }

        const location = res.headers.get("location");
        if (!location) {
            throw new Error(`Redirect response (${res.status}) missing Location header`);
        }

        currentUrl = new URL(location, currentUrl).toString();
    }

    throw new Error(`Too many redirects for ${urlString}`);
}
