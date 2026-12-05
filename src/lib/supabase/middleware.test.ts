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

    it("redirects protected `/dashboard` requests to `/auth/verify-2fa` when AAL1->AAL2 is pending", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "user-123", app_metadata: {} } },
        });
        mockGetAal.mockResolvedValue({
            data: { currentLevel: "aal1", nextLevel: "aal2" },
            error: null,
        });
        const req = new NextRequest("https://thenexttrade.app/dashboard/trades", {
            headers: { cookie: "sb-project-auth-token=fake-jwt" },
        });

        const res = await updateSession(req);

        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toBe(
            "https://thenexttrade.app/auth/verify-2fa?next=%2Fdashboard%2Ftrades"
        );
    });

    it("fails closed on `/admin` when getAuthenticatorAssuranceLevel returns an error or null", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "admin-1", app_metadata: { role: "ADMIN" } } },
        });
        mockGetAal.mockResolvedValue({
            data: null,
            error: { message: "AAL lookup failed" },
        });
        const req = new NextRequest("https://thenexttrade.app/admin", {
            headers: { cookie: "sb-project-auth-token=fake-jwt" },
        });

        const res = await updateSession(req);

        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toBe(
            "https://thenexttrade.app/auth/verify-2fa?next=%2Fadmin"
        );
    });

    it("returns 403 JSON on authenticated `/api/*` when AAL1->AAL2 is pending or AAL lookup fails", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "user-123", app_metadata: {} } },
        });
        mockGetAal.mockResolvedValueOnce({
            data: { currentLevel: "aal1", nextLevel: "aal2" },
            error: null,
        });
        const reqPending = new NextRequest("https://thenexttrade.app/api/profile", {
            headers: { cookie: "sb-project-auth-token=fake-jwt" },
        });

        const resPending = await updateSession(reqPending);
        expect(resPending.status).toBe(403);
        expect(await resPending.json()).toEqual({
            error: "Forbidden — MFA verification required",
        });

        mockGetAal.mockResolvedValueOnce({
            data: null,
            error: { message: "fail-closed" },
        });
        const reqErr = new NextRequest("https://thenexttrade.app/api/sync/api-key", {
            headers: { cookie: "sb-project-auth-token=fake-jwt" },
        });

        const resErr = await updateSession(reqErr);
        expect(resErr.status).toBe(403);
    });

    it("allows `/api/*` and `/dashboard` when AAL is satisfied and stamps `mfa_ok`", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "user-123", app_metadata: {} } },
        });
        mockGetAal.mockResolvedValue({
            data: { currentLevel: "aal2", nextLevel: "aal2" },
            error: null,
        });
        const req = new NextRequest("https://thenexttrade.app/api/profile", {
            headers: { cookie: "sb-project-auth-token=fake-jwt" },
        });

        const res = await updateSession(req);

        expect(res.status).toBe(200);
        expect(res.headers.get("x-middleware-request-x-auth-aal")).toBe(
            "mfa_ok"
        );
    });

    it("does not enforce AAL check on MFA-exempt paths like `/api/auth/session`", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "user-123", app_metadata: {} } },
        });
        const req = new NextRequest("https://thenexttrade.app/api/auth/session", {
            headers: { cookie: "sb-project-auth-token=fake-jwt" },
        });

        const res = await updateSession(req);

        expect(mockGetAal).not.toHaveBeenCalled();
        expect(res.status).toBe(200);
    });

    it("sanitizes open redirect targets on `/auth/login` for authenticated users", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "user-123", app_metadata: {} } },
        });
        const evilReq = new NextRequest(
            "https://thenexttrade.app/auth/login?next=//evil.com",
            { headers: { cookie: "sb-project-auth-token=fake-jwt" } }
        );
        const evilRes = await updateSession(evilReq);
        expect(evilRes.status).toBe(307);
        expect(evilRes.headers.get("location")).toBe(
            "https://thenexttrade.app/dashboard"
        );

        const safeReq = new NextRequest(
            "https://thenexttrade.app/auth/login?next=/dashboard/journal?tab=1",
            { headers: { cookie: "sb-project-auth-token=fake-jwt" } }
        );
        const safeRes = await updateSession(safeReq);
        expect(safeRes.status).toBe(307);
        expect(safeRes.headers.get("location")).toBe(
            "https://thenexttrade.app/dashboard/journal?tab=1"
        );
    });

    it("redirects anonymous `/admin/login` requests to `/auth/login?next=%2Fadmin` without calling createServerClient", async () => {
        const req = new NextRequest("https://thenexttrade.app/admin/login");
        const res = await updateSession(req);

        expect(createServerClient).not.toHaveBeenCalled();
        expect(mockGetUser).not.toHaveBeenCalled();
        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toBe(
            "https://thenexttrade.app/auth/login?next=%2Fadmin"
        );
    });

    it("redirects anonymous `/admin/ib/pipeline` requests to `/auth/login?next=%2Fadmin%2Fib%2Fpipeline` without calling createServerClient", async () => {
        const req = new NextRequest("https://thenexttrade.app/admin/ib/pipeline");
        const res = await updateSession(req);

        expect(createServerClient).not.toHaveBeenCalled();
        expect(mockGetUser).not.toHaveBeenCalled();
        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toBe(
            "https://thenexttrade.app/auth/login?next=%2Fadmin%2Fib%2Fpipeline"
        );
    });

    it("redirects authenticated `/admin/login` requests with satisfied AAL to `/admin`", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "admin-1", app_metadata: { role: "ADMIN" } } },
        });
        mockGetAal.mockResolvedValue({
            data: { currentLevel: "aal2", nextLevel: "aal2" },
            error: null,
        });
        const req = new NextRequest("https://thenexttrade.app/admin/login", {
            headers: { cookie: "sb-project-auth-token=fake-jwt" },
        });

        const res = await updateSession(req);

        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toBe(
            "https://thenexttrade.app/admin"
        );
    });

    it("redirects authenticated `/admin/login` requests with pending MFA to `/auth/verify-2fa?next=%2Fadmin`", async () => {
        mockGetUser.mockResolvedValue({
            data: { user: { id: "admin-1", app_metadata: { role: "ADMIN" } } },
        });
        mockGetAal.mockResolvedValue({
            data: { currentLevel: "aal1", nextLevel: "aal2" },
            error: null,
        });
        const req = new NextRequest("https://thenexttrade.app/admin/login", {
            headers: { cookie: "sb-project-auth-token=fake-jwt" },
        });

        const res = await updateSession(req);

        expect(res.status).toBe(307);
        expect(res.headers.get("location")).toBe(
            "https://thenexttrade.app/auth/verify-2fa?next=%2Fadmin"
        );
    });
});
