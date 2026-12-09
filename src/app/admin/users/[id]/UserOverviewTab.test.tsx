import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { UserOverviewTab } from "./UserOverviewTab";

type UserProp = React.ComponentProps<typeof UserOverviewTab>["user"];

function makeUser(overrides: Partial<UserProp> = {}): UserProp {
    const recent = new Date().toISOString();

    return {
        id: "user-1",
        email: "trader@example.com",
        name: "Test Trader",
        image: null,
        createdAt: "2026-12-01T00:00:00.000Z",
        level: 1,
        xp: 0,
        streak: 0,
        profile: {
            username: "trader1",
            role: "USER",
            country: "VN",
        },
        tradingAccounts: [
            {
                id: "acc-cloud-1",
                name: "Cloud Sync Account",
                broker: "Exness",
                balance: 5000,
                equity: 5000,
                currency: "USD",
                status: "CONNECTED",
                platform: "MT5",
                accountNumber: "452022125",
                accountType: "REAL",
                server: "Exness-MT5Real48",
                lastHeartbeat: recent,
                lastSync: recent,
                createdAt: "2026-12-01T00:00:00.000Z",
            },
        ],
        eaDownloads: [],
        eaProductAccesses: [],
        eaProductUsageEvents: [],
        progress: [],
        comments: [],
        EALicenses: [],
        badges: [],
        sessions: [],
        settings: null,
        _count: {
            tradingAccounts: 1,
            EALicenses: 0,
            progress: 0,
            quizAttempts: 0,
            comments: 0,
            eaDownloads: 0,
            badges: 0,
            sessions: 0,
            journalEntries: 0,
        },
        ...overrides,
    };
}

describe("UserOverviewTab", () => {
    it("renders 0 Active EAs and hides Active Trading Systems (EAs) for IB-granted access with null telemetry on a Cloud-Synced account", () => {
        const recent = new Date().toISOString();

        render(
            <UserOverviewTab
                user={makeUser({
                    eaProductAccesses: [
                        {
                            id: "access-ib-1",
                            productId: "prod-1",
                            tradingAccountId: "acc-cloud-1",
                            status: "GRANTED",
                            lastHeartbeatAt: null,
                            lastUsedAt: null,
                            product: {
                                id: "prod-1",
                                name: "Alpha Scalper EA",
                                slug: "alpha-scalper-ea",
                                version: "3.92",
                                type: "EA",
                            },
                            tradingAccount: {
                                id: "acc-cloud-1",
                                accountNumber: "452022125",
                                broker: "Exness",
                                server: "Exness-MT5Real48",
                                platform: "MT5",
                                accountType: "REAL",
                                balance: 5000,
                                equity: 5000,
                                currency: "USD",
                                status: "CONNECTED",
                                lastHeartbeat: recent,
                                lastSync: recent,
                            },
                        },
                    ],
                    EALicenses: [
                        {
                            id: "lic-1",
                            broker: "Exness",
                            accountNumber: "452022125",
                            status: "APPROVED",
                            startDate: "2026-12-01T00:00:00.000Z",
                            expiryDate: null,
                            createdAt: "2026-12-01T00:00:00.000Z",
                        },
                    ],
                    eaProductUsageEvents: [],
                    _count: {
                        tradingAccounts: 1,
                        EALicenses: 1,
                        progress: 0,
                        quizAttempts: 0,
                        comments: 0,
                        eaDownloads: 0,
                        badges: 0,
                        sessions: 0,
                        journalEntries: 0,
                    },
                })}
            />
        );

        expect(screen.getByText("0 Active EAs")).toBeTruthy();
        expect(screen.queryByText("Active Trading Systems (EAs)")).toBeNull();
        expect(screen.queryByText("Alpha Scalper EA")).toBeNull();
    });

    it("renders 1 Active EAs and Active Trading Systems (EAs) when a real eaProductUsageEvent is recorded", () => {
        const recent = new Date().toISOString();

        render(
            <UserOverviewTab
                user={makeUser({
                    eaProductAccesses: [
                        {
                            id: "access-ib-1",
                            productId: "prod-1",
                            tradingAccountId: "acc-cloud-1",
                            status: "GRANTED",
                            lastHeartbeatAt: null,
                            lastUsedAt: null,
                            product: {
                                id: "prod-1",
                                name: "Alpha Scalper EA",
                                slug: "alpha-scalper-ea",
                                version: "3.92",
                                type: "EA",
                            },
                        },
                    ],
                    eaProductUsageEvents: [
                        {
                            id: "ev-1",
                            productId: "prod-1",
                            tradingAccountId: "acc-cloud-1",
                            eventType: "HEARTBEAT",
                            occurredAt: recent,
                            productVersion: "3.92",
                            product: {
                                id: "prod-1",
                                name: "Alpha Scalper EA",
                                slug: "alpha-scalper-ea",
                                version: "3.92",
                            },
                            tradingAccount: {
                                id: "acc-cloud-1",
                                accountNumber: "452022125",
                            },
                        },
                    ],
                })}
            />
        );

        expect(screen.getByText("1 Active EAs")).toBeTruthy();
        expect(screen.getByText("Active Trading Systems (EAs)")).toBeTruthy();
        expect(screen.getByText("1 deployment")).toBeTruthy();
        expect(screen.getByText("Alpha Scalper EA")).toBeTruthy();
    });

    it("renders 1 Active EAs and Active Trading Systems (EAs) when eaProductAccess has lastHeartbeatAt", () => {
        const recent = new Date().toISOString();

        render(
            <UserOverviewTab
                user={makeUser({
                    eaProductAccesses: [
                        {
                            id: "access-hb-1",
                            productId: "prod-2",
                            tradingAccountId: "acc-cloud-1",
                            status: "GRANTED",
                            lastHeartbeatAt: recent,
                            lastUsedAt: null,
                            product: {
                                id: "prod-2",
                                name: "Sentinel Grid EA",
                                slug: "sentinel-grid-ea",
                                version: "1.40",
                                type: "EA",
                            },
                        },
                    ],
                    eaProductUsageEvents: [],
                })}
            />
        );

        expect(screen.getByText("1 Active EAs")).toBeTruthy();
        expect(screen.getByText("Active Trading Systems (EAs)")).toBeTruthy();
        expect(screen.getByText("1 deployment")).toBeTruthy();
        expect(screen.getByText("Sentinel Grid EA")).toBeTruthy();
    });
});
