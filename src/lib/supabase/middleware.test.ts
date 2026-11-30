import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { updateSession } from "./middleware";

const mockGetUser = vi.fn();
const mockGetAal = vi.fn();

vi.mock("@supabase/ssr", () => ({
    createServerClient: vi.fn(() => ({
        auth: {
            getUser: mockGetUser,
            mfa: {
                getAuthenticatorAssuranceLevel: mockGetAal,
            },
        },
    })),
}));

describe("updateSession middleware auth short-circuit", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
        global.fetch = vi.fn().mockResolvedValue(
            new Response(JSON.stringify({ maintenanceMode: false }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            })
        );
    });

    it("skips createServerClient on anonymous `/` requests without sb-* cookies and stamps empty x-auth-user-id", async () => {
        const req = new NextRequest("https://thenexttrade.app/");
        const res = await updateSession(req, { "x-nonce": "nonce-1" });

        expect(createServerClient).not.toHaveBeenCalled();
        expect(mockGetUser).not.toHaveBeenCalled();
        expect(res.status).toBe(200);
        expect(res.headers.get("x-middleware-request-x-auth-user-id")).toBe("");
        expect(res.headers.get("x-middleware-request-x-nonce")).toBe("nonce-1");
    });

    it("redirects anonymous `/dashboard` requests to `/auth/login` without calling createServerClient", async () => {
        const req = new NextRequest("https://thenexttrade.app/dashboard");
        const res = await updateSession(req);

        expect(createServerClient).not.toHaveBeenCalled();
        expect(mockGetUser).not.toHaveBeenCalled();
        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toBe(
            "https://thenexttrade.app/auth/login"
        );
    });

    it("calls createServerClient and auth.getUser() when an sb-* cookie is present", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "user-123", app_metadata: {} } },
        });
        const req = new NextRequest("https://thenexttrade.app/", {
            headers: {
                cookie: "sb-project-auth-token=fake-jwt",
            },
        });

        const res = await updateSession(req);

        expect(createServerClient).toHaveBeenCalledTimes(1);
        expect(mockGetUser).toHaveBeenCalledTimes(1);
        expect(res.status).toBe(200);
        expect(res.headers.get("x-middleware-request-x-auth-user-id")).toBe(
            "user-123"
        );
    });
});
