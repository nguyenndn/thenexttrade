import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockQueryRaw } = vi.hoisted(() => ({
    mockQueryRaw: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        $queryRaw: mockQueryRaw,
        profile: {
            findMany: vi.fn().mockResolvedValue([]),
        },
        tradingAccount: {
            findFirst: vi.fn().mockResolvedValue(null),
        },
        competitionParticipant: {
            findUnique: vi.fn().mockResolvedValue(null),
        },
    },
}));

import { loadLeaderboardForUser } from "./leaderboard-preload.server";

function flattenSqlFragment(sqlInput: unknown): string {
    if (Array.isArray(sqlInput)) {
        return sqlInput.join("");
    }
    if (!sqlInput || typeof sqlInput !== "object") {
        return String(sqlInput ?? "");
    }

    const fragment = sqlInput as {
        strings?: readonly string[];
        values?: readonly unknown[];
    };
    const parts: string[] = [];
    const strings = fragment.strings ?? [];
    const values = fragment.values ?? [];

    for (let i = 0; i < strings.length; i += 1) {
        parts.push(strings[i]);
        if (i < values.length) {
            const val = values[i];
            if (
                val &&
                typeof val === "object" &&
                "strings" in (val as Record<string, unknown>)
            ) {
                parts.push(flattenSqlFragment(val));
            } else {
                parts.push("?");
            }
        }
    }

    return parts.join("");
}

function flattenTaggedQueryCall(callArgs: unknown[]): string {
    const strings = callArgs[0];
    if (!Array.isArray(strings)) {
        return flattenSqlFragment(strings);
    }

    const values = callArgs.slice(1);
    const parts: string[] = [];
    for (let i = 0; i < strings.length; i += 1) {
        parts.push(String(strings[i]));
        if (i < values.length) {
            const val = values[i];
            if (
                val &&
                typeof val === "object" &&
                "strings" in (val as Record<string, unknown>)
            ) {
                parts.push(flattenSqlFragment(val));
            } else {
                parts.push("?");
            }
        }
    }
    return parts.join("");
}

describe("loadLeaderboardForUser — trading SQL column mapping", () => {
    beforeEach(() => {
        mockQueryRaw.mockReset();
        mockQueryRaw.mockResolvedValue([]);
    });

    it("joins ea_licenses against mapped column ta.account_number instead of ta.\"accountNumber\"", async () => {
        await loadLeaderboardForUser("trading", 50, "currency", "30D", null, null);

        expect(mockQueryRaw).toHaveBeenCalledTimes(1);
        const sqlText = flattenTaggedQueryCall(mockQueryRaw.mock.calls[0] ?? []);

        expect(sqlText).toContain('el."accountNumber" = ta.account_number');
        expect(sqlText).not.toContain('ta."accountNumber"');
    });

    it("uses mapped ta.account_number in sprint leaderboard mode as well", async () => {
        await loadLeaderboardForUser(
            "sprint",
            50,
            "currency",
            "30D",
            {
                id: "comp-1",
                title: "Sprint",
                description: null,
                startDate: new Date("2026-12-01T00:00:00Z"),
                endDate: new Date("2026-12-31T00:00:00Z"),
                minTrades: 10,
                scoringMetric: "currency",
                eligibleBrokers: "ALL",
                prizePool: null,
            } as unknown as Parameters<typeof loadLeaderboardForUser>[4],
            null
        );

        expect(mockQueryRaw).toHaveBeenCalledTimes(1);
        const sqlText = flattenTaggedQueryCall(mockQueryRaw.mock.calls[0] ?? []);

        expect(sqlText).toContain('el."accountNumber" = ta.account_number');
        expect(sqlText).not.toContain('ta."accountNumber"');
    });
});
