import { afterEach, describe, expect, it, vi } from "vitest";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";

describe("getClientIpFromHeaders (SEC-14 anti-spoofing)", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("ignores spoofed leftmost X-Forwarded-For entries and picks rightmost trusted hop by default", () => {
        vi.stubEnv("CF_ORIGIN_SECRET", "");
        vi.stubEnv("TRUSTED_PROXY_HOPS", "");

        const h = new Headers({
            "x-forwarded-for": "1.2.3.4, 203.0.113.50, 198.51.100.7",
        });

        expect(getClientIpFromHeaders(h)).toBe("198.51.100.7");
    });

    it("respects TRUSTED_PROXY_HOPS when multiple trusted proxies append hops", () => {
        vi.stubEnv("CF_ORIGIN_SECRET", "");
        vi.stubEnv("TRUSTED_PROXY_HOPS", "2");

        const h = new Headers({
            "x-forwarded-for": "9.9.9.9, 203.0.113.50, 10.0.0.5",
        });

        expect(getClientIpFromHeaders(h)).toBe("203.0.113.50");
    });

    it("clamps TRUSTED_PROXY_HOPS safely to index 0 when chain is shorter than hop count", () => {
        vi.stubEnv("CF_ORIGIN_SECRET", "");
        vi.stubEnv("TRUSTED_PROXY_HOPS", "5");

        const h = new Headers({
            "x-forwarded-for": "203.0.113.42, 10.0.0.5",
        });

        expect(getClientIpFromHeaders(h)).toBe("203.0.113.42");
    });

    it("supports x-real-ip cleanly when CF_ORIGIN_SECRET is unset (e.g. test headers)", () => {
        vi.stubEnv("CF_ORIGIN_SECRET", "");

        const h = new Headers({
            "cf-connecting-ip": "1.1.1.1",
            "x-real-ip": "10.0.3.1",
        });

        expect(getClientIpFromHeaders(h)).toBe("10.0.3.1");
    });

    it("fails closed to fallback when CF_ORIGIN_SECRET is configured without matching x-cf-origin-secret", () => {
        vi.stubEnv("CF_ORIGIN_SECRET", "cf-origin-secret-123");

        const h = new Headers({
            "cf-connecting-ip": "203.0.113.8",
            "x-real-ip": "10.0.3.1",
            "x-forwarded-for": "198.51.100.9",
        });

        expect(getClientIpFromHeaders(h)).toBe("127.0.0.1");
    });

    it("trusts cf-connecting-ip when CF_ORIGIN_SECRET matches x-cf-origin-secret", () => {
        vi.stubEnv("CF_ORIGIN_SECRET", "cf-origin-secret-123");

        const h = new Headers({
            "x-cf-origin-secret": "cf-origin-secret-123",
            "cf-connecting-ip": "203.0.113.8",
            "x-forwarded-for": "1.2.3.4, 198.51.100.9",
        });

        expect(getClientIpFromHeaders(h)).toBe("203.0.113.8");
    });
});
