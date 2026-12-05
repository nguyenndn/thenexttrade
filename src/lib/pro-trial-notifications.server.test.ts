import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationPriority, NotificationType } from "@prisma/client";

const {
    mockUserFindUnique,
    mockUserFindMany,
    mockUserUpdate,
    mockNotificationCreateMany,
    mockSendEmail,
} = vi.hoisted(() => ({
    mockUserFindUnique: vi.fn(),
    mockUserFindMany: vi.fn(),
    mockUserUpdate: vi.fn(),
    mockNotificationCreateMany: vi.fn(),
    mockSendEmail: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        user: {
            findUnique: mockUserFindUnique,
            findMany: mockUserFindMany,
            update: mockUserUpdate,
        },
        notification: {
            createMany: mockNotificationCreateMany,
        },
    },
}));

vi.mock("@/lib/services/email.service", async (importOriginal) => {
    const orig =
        await importOriginal<typeof import("@/lib/services/email.service")>();
    return {
        ...orig,
        sendEmail: mockSendEmail,
    };
});

import {
    formatTrialEndDate,
    notifyUserOfProTrialStarted,
    processTrialLifecycleReminders,
} from "./pro-trial-notifications.server";

describe("pro-trial-notifications.server", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        delete process.env.VIP_POLICY_ENABLED;
        mockNotificationCreateMany.mockResolvedValue({ count: 1 });
        mockUserUpdate.mockResolvedValue({});
        mockSendEmail.mockResolvedValue(true);
    });

    it("sends Day 0 notification and merged Welcome/Trial email with expiry date, and stays idempotent", async () => {
        const createdAt = new Date("2026-12-01T00:00:00.000Z");
        const expectedExpiry = formatTrialEndDate(
            new Date("2026-12-08T00:00:00.000Z")
        );

        mockUserFindUnique.mockResolvedValueOnce({
            id: "u-trial-1",
            email: "trader@example.com",
            name: "Alex Trader",
            createdAt,
            settings: { existingFlag: true },
            proEntitlements: [],
        });

        const first = await notifyUserOfProTrialStarted("u-trial-1");
        expect(first).toEqual({ notificationSent: true, emailSent: true });

        expect(mockNotificationCreateMany).toHaveBeenCalledWith({
            data: [
                expect.objectContaining({
                    userId: "u-trial-1",
                    type: NotificationType.FEATURE_UPDATE,
                    priority: NotificationPriority.HIGH,
                    title: "7-Day Partner Pro Trial Activated",
                    dedupeKey: "pro-trial-started-u-trial-1",
                }),
            ],
            skipDuplicates: true,
        });
        expect(
            mockNotificationCreateMany.mock.calls[0][0].data[0].message
        ).toContain(expectedExpiry);
        expect(
            mockNotificationCreateMany.mock.calls[0][0].data[0].message
        ).toContain("AI Discipline Coaching");
        expect(
            mockNotificationCreateMany.mock.calls[0][0].data[0].message
        ).not.toContain("50 AI requests/day");
        expect(
            mockNotificationCreateMany.mock.calls[0][0].data[0].message
        ).not.toContain("AI Chart Analysis");

        expect(mockSendEmail).toHaveBeenCalledWith(
            expect.objectContaining({
                to: "trader@example.com",
                html: expect.stringContaining(expectedExpiry),
            })
        );
        expect(mockUserUpdate).toHaveBeenCalledWith({
            where: { id: "u-trial-1" },
            data: {
                settings: {
                    existingFlag: true,
                    trialNotifications: {
                        startedNotiSent: true,
                        welcomeEmailSent: true,
                    },
                },
            },
        });

        vi.clearAllMocks();
        mockUserFindUnique.mockResolvedValueOnce({
            id: "u-trial-1",
            email: "trader@example.com",
            name: "Alex Trader",
            createdAt,
            settings: {
                existingFlag: true,
                trialNotifications: {
                    startedNotiSent: true,
                    welcomeEmailSent: true,
                },
            },
            proEntitlements: [],
        });

        const second = await notifyUserOfProTrialStarted("u-trial-1");
        expect(second).toEqual({ notificationSent: false, emailSent: false });
        expect(mockNotificationCreateMany).not.toHaveBeenCalled();
        expect(mockSendEmail).not.toHaveBeenCalled();
        expect(mockUserUpdate).not.toHaveBeenCalled();
    });

    it("skips Day 0 if user already has a ProEntitlement and respects welcome email opt-out", async () => {
        mockUserFindUnique.mockResolvedValueOnce({
            id: "u-pro-1",
            email: "vip@example.com",
            name: "VIP Trader",
            createdAt: new Date("2026-12-01T00:00:00.000Z"),
            settings: {},
            proEntitlements: [{ id: "ent-1" }],
        });

        const resPro = await notifyUserOfProTrialStarted("u-pro-1");
        expect(resPro).toEqual({ notificationSent: false, emailSent: false });
        expect(mockNotificationCreateMany).not.toHaveBeenCalled();
        expect(mockSendEmail).not.toHaveBeenCalled();

        mockUserFindUnique.mockResolvedValueOnce({
            id: "u-optout-1",
            email: "quiet@example.com",
            name: "Quiet Trader",
            createdAt: new Date("2026-12-01T00:00:00.000Z"),
            settings: { emailPreferences: { welcome: false } },
            proEntitlements: [],
        });

        const resOptOut = await notifyUserOfProTrialStarted("u-optout-1");
        expect(resOptOut).toEqual({ notificationSent: true, emailSent: false });
        expect(mockNotificationCreateMany).toHaveBeenCalledTimes(1);
        expect(mockSendEmail).not.toHaveBeenCalled();
    });

    it("sends Day 6 ending-soon notification and email, setting endingSoonSent", async () => {
        const now = new Date("2026-12-07T12:00:00.000Z"); // 156h after Dec 1 00:00
        const createdAt = new Date("2026-12-01T00:00:00.000Z");

        mockUserFindMany.mockResolvedValueOnce([
            {
                id: "u-day6",
                email: "day6@example.com",
                name: "Day Six",
                createdAt,
                settings: { theme: "dark" },
            },
        ]);

        const res = await processTrialLifecycleReminders(now);
        expect(res).toEqual({
            scannedCount: 1,
            day6NotiCount: 1,
            day6EmailCount: 1,
            day7NotiCount: 0,
            day7EmailCount: 0,
            errors: [],
        });

        expect(mockNotificationCreateMany).toHaveBeenCalledWith({
            data: [
                expect.objectContaining({
                    userId: "u-day6",
                    title: "Your 7-Day Pro Trial Ends Tomorrow",
                    dedupeKey: "pro-trial-ending-soon-u-day6",
                    priority: NotificationPriority.HIGH,
                }),
            ],
            skipDuplicates: true,
        });
        expect(mockSendEmail).toHaveBeenCalledWith(
            expect.objectContaining({
                to: "day6@example.com",
                subject: expect.stringContaining("ends soon"),
                html: expect.stringContaining("Your 7-Day VIP Trial Ends Soon"),
            })
        );
        expect(mockSendEmail.mock.calls[0][0].html).toContain(
            "AI Discipline Coaching"
        );
        expect(mockSendEmail.mock.calls[0][0].html).not.toContain(
            "AI Chart Analysis"
        );
        expect(mockUserUpdate).toHaveBeenCalledWith({
            where: { id: "u-day6" },
            data: {
                settings: {
                    theme: "dark",
                    trialNotifications: { endingSoonSent: true },
                },
            },
        });
    });

    it("sends Day 7+ expired notification and email, setting endedSent", async () => {
        const now = new Date("2026-12-08T12:00:00.000Z"); // 180h after Dec 1 00:00
        const createdAt = new Date("2026-12-01T00:00:00.000Z");

        mockUserFindMany.mockResolvedValueOnce([
            {
                id: "u-day7",
                email: "day7@example.com",
                name: "Day Seven",
                createdAt,
                settings: { trialNotifications: { endingSoonSent: true } },
            },
        ]);

        const res = await processTrialLifecycleReminders(now);
        expect(res).toEqual({
            scannedCount: 1,
            day6NotiCount: 0,
            day6EmailCount: 0,
            day7NotiCount: 1,
            day7EmailCount: 1,
            errors: [],
        });

        expect(mockNotificationCreateMany).toHaveBeenCalledWith({
            data: [
                expect.objectContaining({
                    userId: "u-day7",
                    title: "Your 7-Day Pro Trial Has Ended",
                    dedupeKey: "pro-trial-ended-u-day7",
                    priority: NotificationPriority.NORMAL,
                }),
            ],
            skipDuplicates: true,
        });
        expect(mockSendEmail).toHaveBeenCalledWith(
            expect.objectContaining({
                to: "day7@example.com",
                subject: expect.stringContaining("trial has ended"),
                html: expect.stringContaining("Your VIP Trial Has Ended"),
            })
        );
        expect(mockSendEmail.mock.calls[0][0].html).not.toContain(
            "10 AI requests/day"
        );
        expect(mockUserUpdate).toHaveBeenCalledWith({
            where: { id: "u-day7" },
            data: {
                settings: {
                    trialNotifications: {
                        endingSoonSent: true,
                        endedSent: true,
                    },
                },
            },
        });
    });

    it("skips already-notified users and users outside the Day 6-14 window", async () => {
        const now = new Date("2026-12-16T00:00:00.000Z");

        mockUserFindMany.mockResolvedValueOnce([
            {
                id: "u-already",
                email: "already@example.com",
                name: "Already Sent",
                createdAt: new Date("2026-12-08T00:00:00.000Z"), // Day 8
                settings: { trialNotifications: { endedSent: true } },
            },
            {
                id: "u-too-early",
                email: "early@example.com",
                name: "Too Early",
                createdAt: new Date("2026-12-11T00:00:00.000Z"), // 120h (Day 5)
                settings: {},
            },
            {
                id: "u-too-old",
                email: "old@example.com",
                name: "Too Old",
                createdAt: new Date("2026-12-01T00:00:00.000Z"), // 360h (>14d)
                settings: {},
            },
        ]);

        const res = await processTrialLifecycleReminders(now);
        expect(res).toEqual({
            scannedCount: 3,
            day6NotiCount: 0,
            day6EmailCount: 0,
            day7NotiCount: 0,
            day7EmailCount: 0,
            errors: [],
        });
        expect(mockNotificationCreateMany).not.toHaveBeenCalled();
        expect(mockSendEmail).not.toHaveBeenCalled();
        expect(mockUserUpdate).not.toHaveBeenCalled();
    });
});
