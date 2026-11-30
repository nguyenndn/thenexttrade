import { describe, it, expect } from "vitest";
import {
    formatSyncErrorMessage,
    getAccountEffectiveSyncLabel,
    getSyncSourceLabel,
    normalizeSyncSource,
} from "./sync-source";

describe("sync-source formatting & error handling", () => {
    it("formats JOB_TIMEOUT as concise and friendly", () => {
        const msg = formatSyncErrorMessage({
            errorCode: "JOB_TIMEOUT",
            errorMessage: "Sync timed out: No worker available to pick up request. Click Sync to try again or request Support Sync.",
        });
        expect(msg).toBe("Unable to sync trade history. Please try again or request sync support.");
    });

    it("sanitizes legacy strings with worker/timeout jargon even without JOB_TIMEOUT errorCode", () => {
        const msg = formatSyncErrorMessage({
            errorMessage: "Waiting for background worker to pick up request.",
        });
        expect(msg).toBe("Unable to sync trade history. Please try again or request sync support.");
    });

    it("formats INVALID_CREDENTIALS cleanly", () => {
        const msg = formatSyncErrorMessage({
            errorCode: "INVALID_CREDENTIALS",
            errorMessage: "MetaTrader5 connection authorization failed with code 4001",
        });
        expect(msg).toBe("Invalid server or investor password. Please verify your credentials.");
    });

    it("formats USER_CANCELLED cleanly", () => {
        const msg = formatSyncErrorMessage({
            errorCode: "USER_CANCELLED",
        });
        expect(msg).toBe("Sync was cancelled.");
    });

    it("handles null / undefined / empty gracefully", () => {
        expect(formatSyncErrorMessage(null)).toBe("Sync failed. Please try again.");
        expect(formatSyncErrorMessage(undefined)).toBe("Sync failed. Please try again.");
        expect(formatSyncErrorMessage({ errorMessage: "" })).toBe("Unable to sync trade history. Please try again or request sync support.");
    });

    it("never leaks raw Prisma / DB / CLI error messages to UI", () => {
        expect(
            formatSyncErrorMessage({
                errorCode: "SYNC_EXECUTION_ERROR",
                errorMessage:
                    "Invalid `prisma.mt5ImportJob.update()` invocation: The provided value for the column is too long for the column's type.",
            })
        ).toBe("Unable to sync trade history. Please try again or request sync support.");
    });

    it("normalizes canonical sync sources correctly", () => {
        expect(normalizeSyncSource("CLOUD_WORKER")).toBe("CLOUD_SYNC");
        expect(normalizeSyncSource("CLOUD_SYNC")).toBe("CLOUD_SYNC");
        expect(normalizeSyncSource("EA_SYNC")).toBe("EA_SYNC");
        expect(normalizeSyncSource("APP")).toBe("APP");
        expect(normalizeSyncSource("MANUAL")).toBe("MANUAL");
        expect(normalizeSyncSource("WINDOWS_IMPORT")).toBe("WINDOWS_IMPORT");
        expect(normalizeSyncSource("UNKNOWN_METHOD")).toBe("UNKNOWN");

        expect(getSyncSourceLabel("CLOUD_SYNC")).toBe("Cloud Sync");
    });

    it("resolves effective sync labels accurately for waiting, cloud sync, and EA accounts", () => {
        expect(
            getAccountEffectiveSyncLabel({
                syncSource: "EA",
                lastSync: null,
                lastHeartbeat: null,
            })
        ).toBe("Waiting Sync");

        expect(
            getAccountEffectiveSyncLabel({
                syncSource: "CLOUD_WORKER",
                lastSync: new Date(),
                lastHeartbeat: null,
            })
        ).toBe("Cloud Sync");

        expect(
            getAccountEffectiveSyncLabel({
                syncSource: "EA",
                lastSync: new Date(),
                lastHeartbeat: new Date(),
                eaVersion: "2.1.0",
            })
        ).toBe("Trade Manager");

        expect(
            getAccountEffectiveSyncLabel({
                syncSource: "MANUAL",
                lastSync: null,
                lastHeartbeat: null,
            })
        ).toBe("Manual Entry");
    });
});
