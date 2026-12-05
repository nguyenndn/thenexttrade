import dns from "dns";
import net from "net";
import { URL } from "url";

function ipv6SegmentsToBigInt(segments: number[]): bigint {
    let result = 0n;
    for (const seg of segments) {
        result = (result << 16n) | BigInt(seg);
    }
    return result;
}

function parseIPv6ToSegments(rawAddr: string): number[] | null {
    let addr = rawAddr;
    if (addr.includes(".")) {
        const lastColon = addr.lastIndexOf(":");
        if (lastColon === -1) return null;
        const v4Tail = addr.slice(lastColon + 1);
        if (!net.isIPv4(v4Tail)) return null;
        const octets = v4Tail.split(".").map((n) => parseInt(n, 10));
        if (octets.length !== 4 || octets.some((o) => Number.isNaN(o))) {
            return null;
        }
        const hi = ((octets[0] << 8) | octets[1]).toString(16);
        const lo = ((octets[2] << 8) | octets[3]).toString(16);
        addr = `${addr.slice(0, lastColon + 1)}${hi}:${lo}`;
    }

    const halves = addr.split("::");
    if (halves.length > 2) return null;

    let groups: string[];
    if (halves.length === 2) {
        const left = halves[0] === "" ? [] : halves[0].split(":");
        const right = halves[1] === "" ? [] : halves[1].split(":");
        const missing = 8 - (left.length + right.length);
        if (missing < 1) return null;
        groups = [...left, ...Array<string>(missing).fill("0"), ...right];
    } else {
        groups = addr.split(":");
        if (groups.length !== 8) return null;
    }

    const segments: number[] = [];
    for (const group of groups) {
        if (!/^[0-9a-f]{1,4}$/i.test(group)) {
            return null;
        }
        segments.push(parseInt(group, 16));
    }
    return segments;
}

function isInCidrV6(ip: bigint, prefix: bigint, maskBits: number): boolean {
    const shift = BigInt(128 - maskBits);
    return ip >> shift === prefix >> shift;
}

const IPV4_MAPPED_PREFIX = ipv6SegmentsToBigInt([0, 0, 0, 0, 0, 0xffff, 0, 0]);

const IPV6_BLOCKED_CIDRS: ReadonlyArray<{ prefix: bigint; maskBits: number }> = [
    // ::/128, ::1/128, and deprecated ::/96 IPv4-compatible addresses
    { prefix: 0n, maskBits: 96 },
    // 64:ff9b::/96 (NAT64 well-known prefix)
    { prefix: ipv6SegmentsToBigInt([0x0064, 0xff9b, 0, 0, 0, 0, 0, 0]), maskBits: 96 },
    // 64:ff9b:1::/48 (NAT64 local-use prefix)
    { prefix: ipv6SegmentsToBigInt([0x0064, 0xff9b, 0x0001, 0, 0, 0, 0, 0]), maskBits: 48 },
    // 2002::/16 (6to4 tunneling)
    { prefix: ipv6SegmentsToBigInt([0x2002, 0, 0, 0, 0, 0, 0, 0]), maskBits: 16 },
    // fc00::/7 (Unique Local Addresses)
    { prefix: ipv6SegmentsToBigInt([0xfc00, 0, 0, 0, 0, 0, 0, 0]), maskBits: 7 },
    // fe80::/10 (Link-local)
    { prefix: ipv6SegmentsToBigInt([0xfe80, 0, 0, 0, 0, 0, 0, 0]), maskBits: 10 },
    // ff00::/8 (Multicast)
    { prefix: ipv6SegmentsToBigInt([0xff00, 0, 0, 0, 0, 0, 0, 0]), maskBits: 8 },
    // 100::/64 (Discard-only)
    { prefix: ipv6SegmentsToBigInt([0x0100, 0, 0, 0, 0, 0, 0, 0]), maskBits: 64 },
    // 2001:db8::/32 (Documentation)
    { prefix: ipv6SegmentsToBigInt([0x2001, 0x0db8, 0, 0, 0, 0, 0, 0]), maskBits: 32 },
];

export function isPrivateIP(ip: string): boolean {
    let normalized = ip.trim().toLowerCase();
    if (normalized.startsWith("[") && normalized.endsWith("]")) {
        normalized = normalized.slice(1, -1);
    }
    const zoneIdx = normalized.indexOf("%");
    if (zoneIdx !== -1) {
        normalized = normalized.slice(0, zoneIdx);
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

    const segments = parseIPv6ToSegments(normalized);
    if (!segments) {
        return true;
    }

    const ipBigInt = ipv6SegmentsToBigInt(segments);

    // ::ffff:0:0/96 (IPv4-mapped IPv6) -> check mapped IPv4 recursively
    if (isInCidrV6(ipBigInt, IPV4_MAPPED_PREFIX, 96)) {
        const hi = segments[6];
        const lo = segments[7];
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateIP(ipv4);
    }

    return IPV6_BLOCKED_CIDRS.some(({ prefix, maskBits }) =>
        isInCidrV6(ipBigInt, prefix, maskBits)
    );
}

interface ResolvedEndpoint {
    host: string;
    addresses: Array<{ address: string; family: 4 | 6 }>;
}

function stripIpv6Brackets(hostname: string): string {
    return hostname.startsWith("[") && hostname.endsWith("]")
        ? hostname.slice(1, -1)
        : hostname;
}

async function resolveAndValidateUrl(
    urlString: string
): Promise<ResolvedEndpoint | null> {
    try {
        const parsed = new URL(urlString);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return null;
        }

        const host = stripIpv6Brackets(parsed.hostname);
        if (!host) return null;

        // Direct IP address check
        const directFamily = net.isIP(host);
        if (directFamily === 4 || directFamily === 6) {
            if (isPrivateIP(host)) return null;
            return {
                host: host.toLowerCase(),
                addresses: [{ address: host, family: directFamily }],
            };
        }

        // Resolve DNS once to verify all potential IP addresses
        const lookup = await dns.promises.lookup(host, { all: true });
        if (lookup.length === 0) {
            return null;
        }

        const addresses: Array<{ address: string; family: 4 | 6 }> = [];
        for (const entry of lookup) {
            if (isPrivateIP(entry.address)) {
                return null;
            }
            const family =
                entry.family === 6 || net.isIPv6(entry.address) ? 6 : 4;
            addresses.push({ address: entry.address, family });
        }

        return { host: host.toLowerCase(), addresses };
    } catch {
        return null;
    }
}

export async function isSafeUrl(urlString: string): Promise<boolean> {
    return (await resolveAndValidateUrl(urlString)) !== null;
}

type UndiciDispatcher = { close?: () => Promise<void> | void };
type LookupCallback = (
    err: NodeJS.ErrnoException | null,
    address: string | Array<{ address: string; family: number }>,
    family?: number
) => void;
type UndiciAgentConstructor = new (options: {
    connect?: {
        lookup?: (
            hostname: string,
            options: { all?: boolean },
            callback: LookupCallback
        ) => void;
    };
}) => UndiciDispatcher;

async function createPinnedDispatcher(
    endpoint: ResolvedEndpoint
): Promise<UndiciDispatcher | undefined> {
    try {
        const undiciPkg = "undici";
        const mod = (await import(/* webpackIgnore: true */ undiciPkg)) as {
            Agent?: UndiciAgentConstructor;
        };
        if (typeof mod?.Agent !== "function") {
            return undefined;
        }

        return new mod.Agent({
            connect: {
                lookup: (hostname, options, callback) => {
                    const reqHost = stripIpv6Brackets(hostname).toLowerCase();
                    if (reqHost !== endpoint.host) {
                        callback(
                            new Error(
                                `Unexpected hostname in SSRF-pinned lookup: ${hostname}`
                            ),
                            ""
                        );
                        return;
                    }
                    if (options?.all) {
                        callback(null, endpoint.addresses);
                        return;
                    }
                    const primary = endpoint.addresses[0];
                    callback(null, primary.address, primary.family);
                },
            },
        });
    } catch {
        return undefined;
    }
}

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

/**
 * Fetch a URL with manual redirect handling and DNS-pinned socket connections
 * so every redirect hop is validated against SSRF rules and immune to DNS
 * rebinding TOCTOU while preserving TLS SNI and the HTTP Host header.
 */
export async function safeFetchWithRedirects(
    urlString: string,
    init?: RequestInit,
    maxRedirects = 3
): Promise<Response> {
    let currentUrl = urlString;

    for (let hop = 0; hop <= maxRedirects; hop++) {
        const endpoint = await resolveAndValidateUrl(currentUrl);
        if (!endpoint) {
            throw new Error(`Unsafe URL blocked by SSRF guard: ${currentUrl}`);
        }

        const dispatcher = await createPinnedDispatcher(endpoint);
        let res: Response;
        try {
            const fetchInit: RequestInit & { dispatcher?: UndiciDispatcher } = {
                ...init,
                redirect: "manual",
                ...(dispatcher ? { dispatcher } : {}),
            };
            res = await fetch(currentUrl, fetchInit);
        } finally {
            if (dispatcher && typeof dispatcher.close === "function") {
                try {
                    await dispatcher.close();
                } catch {
                    // Best-effort dispatcher cleanup
                }
            }
        }

        if (!REDIRECT_STATUS_CODES.has(res.status)) {
            return res;
        }

        await res.body?.cancel().catch(() => {});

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
