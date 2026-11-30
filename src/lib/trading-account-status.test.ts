import { describe, expect, it } from "vitest";
import {
    hasAccountSyncedTelemetry,
    isAccountIncludedInTotalBalance,
    isAccountPendingApproval,
} from "./trading-account-status";

describe("trading-account-status", () => {
    it("excludes an unsynced pending Partner Pro account even when default syncSource is EA", () => {
        const account = {
            syncSource: "EA",
            lastSync: null,
            lastHeartbeat: null,
            appLastHeartbeat: null,
            vipStatus: "PENDING",
            proStatus: "NONE",
        };

        expect(hasAccountSyncedTelemetry(account)).toBe(false);
        expect(isAccountPendingApproval(account)).toBe(true);
        expect(isAccountIncludedInTotalBalance(account)).toBe(false);
    });

    it("excludes a synced Partner Pro account while it is still pending Admin approval", () => {
        const account = {
            syncSource: "CLOUD_WORKER",
            lastSync: "2026-11-30T07:00:00.000Z",
            vipStatus: "PENDING",
            proStatus: "NONE",
            eligibility: { status: "PENDING_REVIEW" },
        };

        expect(hasAccountSyncedTelemetry(account)).toBe(true);
        expect(isAccountPendingApproval(account)).toBe(true);
        expect(isAccountIncludedInTotalBalance(account)).toBe(false);
    });

    it("excludes an approved Partner Pro account until first MT5 telemetry sync arrives", () => {
        const account = {
            syncSource: "EA",
            lastSync: null,
            lastHeartbeat: null,
            vipStatus: "APPROVED",
            proStatus: "ACTIVE",
        };

        expect(hasAccountSyncedTelemetry(account)).toBe(false);
        expect(isAccountPendingApproval(account)).toBe(false);
        expect(isAccountIncludedInTotalBalance(account)).toBe(false);
    });

    it("includes approved or free accounts after MT5 telemetry sync", () => {
        const approvedPro = {
            syncSource: "CLOUD_WORKER",
            lastSync: "2026-11-30T07:00:00.000Z",
            vipStatus: "APPROVED",
            proStatus: "ACTIVE",
        };
        const freeAccount = {
            syncSource: "EA_SYNC",
            lastSync: null,
            lastHeartbeat: "2026-11-30T07:00:00.000Z",
            vipStatus: null,
            proStatus: "NONE",
        };

        expect(isAccountIncludedInTotalBalance(approvedPro)).toBe(true);
        expect(isAccountIncludedInTotalBalance(freeAccount)).toBe(true);
    });

    it("handles server Prisma query row shapes accurately", () => {
        const pendingRow = {
            lastSync: null,
            lastHeartbeat: null,
            appLastHeartbeat: null,
            syncSource: "EA",
            proEntitlement: null,
            vipRequests: [{ status: "PENDING" }],
        };
        const approvedRow = {
            lastSync: new Date("2026-11-30T07:00:00.000Z"),
            lastHeartbeat: null,
            appLastHeartbeat: null,
            syncSource: "CLOUD_WORKER",
            proEntitlement: { status: "ACTIVE" },
            vipRequests: [{ status: "APPROVED" }],
        };

        expect(isAccountPendingApproval(pendingRow)).toBe(true);
        expect(isAccountIncludedInTotalBalance(pendingRow)).toBe(false);
        expect(isAccountPendingApproval(approvedRow)).toBe(false);
        expect(isAccountIncludedInTotalBalance(approvedRow)).toBe(true);
    });
});
