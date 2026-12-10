import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import {
    APPROVED_LICENSE_NOTE_PREFIX,
    formatApprovedLicenseNote,
    formatSheetDisplayName,
    normalizeHandle,
    resolveLicenseUserIdentitiesMap,
    resolveLicenseUserIdentity,
} from "./license-note.server";

vi.mock("@/lib/prisma", () => ({
    prisma: {
        profile: {
            findUnique: vi.fn(),
            findMany: vi.fn(),
        },
        vipRequest: {
            findFirst: vi.fn(),
            findMany: vi.fn(),
        },
    },
}));

describe("license-note.server", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("normalizeHandle", () => {
        it("returns null for empty, nullish, or punctuation-only inputs", () => {
            expect(normalizeHandle(undefined)).toBeNull();
            expect(normalizeHandle(null)).toBeNull();
            expect(normalizeHandle("")).toBeNull();
            expect(normalizeHandle("   \n\t  ")).toBeNull();
            expect(normalizeHandle("@")).toBeNull();
            expect(normalizeHandle("@@@")).toBeNull();
            expect(normalizeHandle("https://t.me/")).toBeNull();
            expect(normalizeHandle("https://www.t.me///")).toBeNull();
        });

        it("strips leading @, t.me URLs (case-insensitive), and trailing slashes", () => {
            expect(normalizeHandle("@trader_one")).toBe("trader_one");
            expect(normalizeHandle("@@trader_two")).toBe("trader_two");
            expect(normalizeHandle("https://t.me/foo_tg")).toBe("foo_tg");
            expect(normalizeHandle("http://www.t.me/foo_tg/")).toBe("foo_tg");
            expect(normalizeHandle("HTTPS://WWW.T.ME/FooBar///")).toBe("FooBar");
            expect(normalizeHandle("  https://t.me/@nested_at/  ")).toBe(
                "nested_at"
            );
        });

        it("replaces commas and newlines with spaces and collapses whitespace", () => {
            expect(normalizeHandle("@foo,\nbar\r\n  baz")).toBe("foo bar baz");
            expect(normalizeHandle("  foo ,  ,  bar  ")).toBe("foo bar");
        });
    });

    describe("formatApprovedLicenseNote", () => {
        it("formats all 4 combinations of TG and User handles", () => {
            expect(
                formatApprovedLicenseNote({
                    telegramId: "https://t.me/foo/",
                    username: "@bar",
                })
            ).toBe(`${APPROVED_LICENSE_NOTE_PREFIX} | TG: @foo | User: @bar`);

            expect(
                formatApprovedLicenseNote({
                    telegramId: "@foo",
                    username: null,
                })
            ).toBe(`${APPROVED_LICENSE_NOTE_PREFIX} | TG: @foo`);

            expect(
                formatApprovedLicenseNote({
                    telegramId: "",
                    username: "bar",
                })
            ).toBe(`${APPROVED_LICENSE_NOTE_PREFIX} | User: @bar`);

            expect(formatApprovedLicenseNote(null)).toBe(
                APPROVED_LICENSE_NOTE_PREFIX
            );
            expect(formatApprovedLicenseNote(undefined)).toBe(
                APPROVED_LICENSE_NOTE_PREFIX
            );
            expect(formatApprovedLicenseNote({})).toBe(
                APPROVED_LICENSE_NOTE_PREFIX
            );
        });

        it("includes REAL or DEMO directly after prefix when accountType is provided", () => {
            expect(
                formatApprovedLicenseNote({
                    accountType: "REAL",
                    telegramId: "@anaube",
                    username: "jumbo",
                })
            ).toBe(
                `${APPROVED_LICENSE_NOTE_PREFIX} | REAL | TG: @anaube | User: @jumbo`
            );

            expect(
                formatApprovedLicenseNote({
                    accountType: "DEMO",
                    telegramId: "keeloren1",
                    username: null,
                })
            ).toBe(`${APPROVED_LICENSE_NOTE_PREFIX} | DEMO | TG: @keeloren1`);

            expect(
                formatApprovedLicenseNote({
                    accountType: "DEMO",
                })
            ).toBe(`${APPROVED_LICENSE_NOTE_PREFIX} | DEMO`);
        });
    });

    describe("formatSheetDisplayName", () => {
        it("prefers normalized @telegramId and falls back cleanly to name, email, or fallback", () => {
            expect(
                formatSheetDisplayName({
                    telegramId: "https://t.me/@anaube/",
                    name: "Ahmed Naushad",
                    email: "ahmed@example.com",
                })
            ).toBe("@anaube");

            expect(
                formatSheetDisplayName({
                    telegramId: null,
                    name: "Ahmed Naushad",
                    email: "ahmed@example.com",
                })
            ).toBe("Ahmed Naushad");

            expect(
                formatSheetDisplayName({
                    telegramId: "",
                    name: "   ",
                    email: "trader@example.com",
                })
            ).toBe("trader@example.com");

            expect(
                formatSheetDisplayName({
                    telegramId: null,
                    name: null,
                    email: null,
                    fallback: "VIP Trader",
                })
            ).toBe("VIP Trader");
        });
    });

    describe("resolveLicenseUserIdentity", () => {
        it("uses pre-loaded profile without querying prisma.profile", async () => {
            const result = await resolveLicenseUserIdentity({
                userId: "user-1",
                profile: {
                    telegramId: "https://t.me/alice_tg/",
                    username: "@alice_web",
                },
                fallbackTelegramId: "@ignored_fallback",
            });

            expect(result).toEqual({
                telegramId: "alice_tg",
                username: "alice_web",
            });
            expect(prisma.profile.findUnique).not.toHaveBeenCalled();
            expect(prisma.vipRequest.findFirst).not.toHaveBeenCalled();
        });

        it("queries prisma.profile when profile is not provided", async () => {
            vi.mocked(prisma.profile.findUnique).mockResolvedValueOnce({
                telegramId: "@bob_tg",
                username: "bob_user",
            } as never);

            const result = await resolveLicenseUserIdentity({
                userId: "user-2",
            });

            expect(result).toEqual({
                telegramId: "bob_tg",
                username: "bob_user",
            });
            expect(prisma.profile.findUnique).toHaveBeenCalledWith({
                where: { userId: "user-2" },
                select: { telegramId: true, username: true },
            });
            expect(prisma.vipRequest.findFirst).not.toHaveBeenCalled();
        });

        it("uses fallbackTelegramId when profile lacks telegramId", async () => {
            const result = await resolveLicenseUserIdentity({
                userId: "user-3",
                profile: { telegramId: null, username: "charlie" },
                fallbackTelegramId: "https://t.me/charlie_tg",
            });

            expect(result).toEqual({
                telegramId: "charlie_tg",
                username: "charlie",
            });
            expect(prisma.vipRequest.findFirst).not.toHaveBeenCalled();
        });

        it("prefers accountNumber-matched VipRequest and falls back to latest user VipRequest", async () => {
            vi.mocked(prisma.profile.findUnique).mockResolvedValueOnce({
                telegramId: null,
                username: "dave",
            } as never);
            vi.mocked(prisma.vipRequest.findFirst).mockResolvedValueOnce({
                telegramId: "@dave_acct_tg",
            } as never);

            const acctMatch = await resolveLicenseUserIdentity({
                userId: "user-4",
                accountNumber: " 12345678 ",
            });

            expect(acctMatch).toEqual({
                telegramId: "dave_acct_tg",
                username: "dave",
            });
            expect(prisma.vipRequest.findFirst).toHaveBeenCalledTimes(1);
            expect(prisma.vipRequest.findFirst).toHaveBeenCalledWith({
                where: {
                    userId: "user-4",
                    accountNumber: "12345678",
                    telegramId: { not: "" },
                },
                select: { telegramId: true },
                orderBy: { createdAt: "desc" },
            });

            vi.clearAllMocks();
            vi.mocked(prisma.profile.findUnique).mockResolvedValueOnce({
                telegramId: null,
                username: "eve",
            } as never);
            vi.mocked(prisma.vipRequest.findFirst)
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({
                    telegramId: "https://t.me/eve_latest/",
                } as never);

            const userFallback = await resolveLicenseUserIdentity({
                userId: "user-5",
                accountNumber: "999999",
            });

            expect(userFallback).toEqual({
                telegramId: "eve_latest",
                username: "eve",
            });
            expect(prisma.vipRequest.findFirst).toHaveBeenCalledTimes(2);
            expect(prisma.vipRequest.findFirst).toHaveBeenNthCalledWith(2, {
                where: {
                    userId: "user-5",
                    telegramId: { not: "" },
                },
                select: { telegramId: true },
                orderBy: { createdAt: "desc" },
            });
        });

        it("is resilient to partial prisma mocks and query errors", async () => {
            const prismaMutable = prisma as unknown as {
                profile?: unknown;
                vipRequest?: unknown;
            };
            const originalProfile = prismaMutable.profile;
            const originalVipRequest = prismaMutable.vipRequest;

            try {
                prismaMutable.profile = undefined;
                prismaMutable.vipRequest = undefined;

                const missingModelsResult = await resolveLicenseUserIdentity({
                    userId: "user-6",
                    accountNumber: "111222",
                    fallbackTelegramId: "@safe_fallback",
                });
                expect(missingModelsResult).toEqual({
                    telegramId: "safe_fallback",
                    username: null,
                });

                prismaMutable.profile = {
                    findUnique: vi
                        .fn()
                        .mockRejectedValueOnce(new Error("DB error")),
                };
                prismaMutable.vipRequest = {
                    findFirst: vi
                        .fn()
                        .mockRejectedValueOnce(new Error("DB error")),
                };

                const throwingModelsResult = await resolveLicenseUserIdentity({
                    userId: "user-7",
                    accountNumber: "333444",
                });
                expect(throwingModelsResult).toEqual({
                    telegramId: null,
                    username: null,
                });
            } finally {
                prismaMutable.profile = originalProfile;
                prismaMutable.vipRequest = originalVipRequest;
            }
        });
    });

    describe("resolveLicenseUserIdentitiesMap", () => {
        it("deduplicates users, batches missing profile queries, and falls back to VipRequest", async () => {
            vi.mocked(prisma.profile.findMany).mockResolvedValueOnce([
                {
                    userId: "u2",
                    telegramId: null,
                    username: "user_two",
                },
            ] as never);

            vi.mocked(prisma.vipRequest.findMany).mockResolvedValueOnce([
                { userId: "u2", telegramId: "@u2_latest_tg" },
                { userId: "u2", telegramId: "@u2_older_tg" },
                { userId: "u3", telegramId: "https://t.me/u3_tg/" },
            ] as never);

            const map = await resolveLicenseUserIdentitiesMap({
                users: [
                    // u1 has complete preloaded profile (duplicated twice)
                    {
                        userId: "u1",
                        profile: {
                            telegramId: "@u1_tg",
                            username: "u1_user",
                        },
                    },
                    { userId: "u1", profile: undefined },
                    // u2 has no preloaded profile -> batch profile.findMany -> missing tg -> vipRequest.findMany
                    { userId: "u2" },
                    { userId: "u2" },
                    // u3 has profile: null (already queried via relation) -> skips profile.findMany -> vipRequest.findMany
                    { userId: "u3", profile: null },
                ],
            });

            expect(prisma.profile.findMany).toHaveBeenCalledTimes(1);
            expect(prisma.profile.findMany).toHaveBeenCalledWith({
                where: { userId: { in: ["u2"] } },
                select: { userId: true, telegramId: true, username: true },
            });

            expect(prisma.vipRequest.findMany).toHaveBeenCalledTimes(1);
            expect(prisma.vipRequest.findMany).toHaveBeenCalledWith({
                where: {
                    userId: { in: ["u2", "u3"] },
                    telegramId: { not: "" },
                },
                select: { userId: true, telegramId: true },
                orderBy: { createdAt: "desc" },
            });

            expect(map.get("u1")).toEqual({
                telegramId: "u1_tg",
                username: "u1_user",
            });
            expect(map.get("u2")).toEqual({
                telegramId: "u2_latest_tg",
                username: "user_two",
            });
            expect(map.get("u3")).toEqual({
                telegramId: "u3_tg",
                username: null,
            });
        });

        it("skips all DB queries when users list is empty or all identities are complete", async () => {
            const emptyMap = await resolveLicenseUserIdentitiesMap({
                users: [],
            });
            expect(emptyMap.size).toBe(0);

            const completeMap = await resolveLicenseUserIdentitiesMap({
                users: [
                    {
                        userId: "u1",
                        profile: { telegramId: "tg1", username: "user1" },
                    },
                ],
            });
            expect(completeMap.get("u1")).toEqual({
                telegramId: "tg1",
                username: "user1",
            });
            expect(prisma.profile.findMany).not.toHaveBeenCalled();
            expect(prisma.vipRequest.findMany).not.toHaveBeenCalled();
        });

        it("handles partial prisma mocks safely", async () => {
            const prismaMutable = prisma as unknown as {
                profile?: unknown;
                vipRequest?: unknown;
            };
            const originalProfile = prismaMutable.profile;
            const originalVipRequest = prismaMutable.vipRequest;

            try {
                prismaMutable.profile = undefined;
                prismaMutable.vipRequest = undefined;

                const map = await resolveLicenseUserIdentitiesMap({
                    users: [{ userId: "u-missing" }],
                });
                expect(map.get("u-missing")).toEqual({
                    telegramId: null,
                    username: null,
                });
            } finally {
                prismaMutable.profile = originalProfile;
                prismaMutable.vipRequest = originalVipRequest;
            }
        });
    });
});
