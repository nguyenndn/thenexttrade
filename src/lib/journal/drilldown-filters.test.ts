import { describe, it, expect } from "vitest";
import {
    buildJournalDrilldownUrl,
    dayIndexToDrilldownDay,
    filterTradesByDrilldown,
    getDrilldownFilterPills,
    parseDrilldownFilters,
    type DrilldownTradeLike,
} from "./drilldown-filters";

interface TestTrade extends DrilldownTradeLike {
    id: string;
    symbol: string;
}

const SAMPLE_SET: TestTrade[] = [
    {
        id: "t1",
        symbol: "EURUSD",
        entryDate: "2026-09-21T02:30:00Z", // Mon 02:30 UTC (Sydney / Asian)
        exitDate: "2026-09-21T04:00:00Z",
    },
    {
        id: "t2",
        symbol: "USDJPY",
        entryDate: "2026-09-22T07:15:00Z", // Tue 07:15 UTC (Tokyo / Asian)
        exitDate: "2026-09-22T08:45:00Z",
    },
    {
        id: "t3",
        symbol: "XAUUSD",
        entryDate: "2026-09-22T14:20:00Z", // Tue 14:20 UTC (London)
        exitDate: "2026-09-22T15:50:00Z",
    },
    {
        id: "t4",
        symbol: "GBPUSD",
        entryDate: "2026-09-23T18:10:00Z", // Wed 18:10 UTC (New York)
        exitDate: "2026-09-23T19:40:00Z",
    },
    {
        id: "t5",
        symbol: "XAUUSD",
        entryDate: "2026-09-24T23:30:00Z", // Thu 23:30 UTC (Sydney)
        exitDate: "2026-09-25T01:15:00Z", // Fri 01:15 UTC
    },
];

describe("drilldown-filters", () => {
    describe("parseDrilldownFilters", () => {
        it("parses valid URLSearchParams cleanly", () => {
            const params = new URLSearchParams("day=tue&session=london&hour=14");
            expect(parseDrilldownFilters(params)).toEqual({
                day: "tue",
                session: "london",
                hour: 14,
            });
        });

        it("normalizes aliases, case, and numeric day indices", () => {
            expect(
                parseDrilldownFilters("?day=Tuesday&session=New+York&hour=08:00")
            ).toEqual({
                day: "tue",
                session: "new_york",
                hour: 8,
            });

            expect(
                parseDrilldownFilters({
                    day: "5",
                    session: "new-york",
                    hour: "0",
                })
            ).toEqual({
                day: "fri",
                session: "new_york",
                hour: 0,
            });
        });

        it("falls back safely on invalid params without throwing", () => {
            expect(
                parseDrilldownFilters({
                    day: "funday",
                    session: "mars",
                    hour: "25",
                })
            ).toEqual({});

            expect(
                parseDrilldownFilters("day=&session=&hour=-1")
            ).toEqual({});

            expect(
                parseDrilldownFilters("hour=14.5")
            ).toEqual({});

            expect(parseDrilldownFilters(null)).toEqual({});
            expect(parseDrilldownFilters(undefined)).toEqual({});
        });
    });

    describe("buildJournalDrilldownUrl", () => {
        it("serializes single and combined filters to /dashboard/journal", () => {
            expect(buildJournalDrilldownUrl({ day: "tue" })).toBe(
                "/dashboard/journal?day=tue"
            );
            expect(
                buildJournalDrilldownUrl({
                    day: "wed",
                    session: "new_york",
                    hour: 18,
                })
            ).toBe("/dashboard/journal?day=wed&session=new_york&hour=18");
            expect(buildJournalDrilldownUrl({})).toBe("/dashboard/journal");
        });

        it("preserves account and date scope params while replacing drilldown keys", () => {
            const current = new URLSearchParams(
                "accountId=acc-1&from=2026-09-01&to=2026-09-30&range=all&day=mon&page=3"
            );
            expect(
                buildJournalDrilldownUrl({ day: "thu", hour: 14 }, current)
            ).toBe(
                "/dashboard/journal?accountId=acc-1&from=2026-09-01&to=2026-09-30&range=all&day=thu&hour=14"
            );
        });

        it("maps dayIndex 0..6 accurately and rejects out-of-range indices", () => {
            expect(dayIndexToDrilldownDay(1)).toBe("mon");
            expect(dayIndexToDrilldownDay(5)).toBe("fri");
            expect(dayIndexToDrilldownDay(0)).toBe("sun");
            expect(dayIndexToDrilldownDay(7)).toBeUndefined();
            expect(dayIndexToDrilldownDay(-1)).toBeUndefined();
        });
    });

    describe("filterTradesByDrilldown", () => {
        it("returns all trades when no drilldown filters are active", () => {
            expect(filterTradesByDrilldown(SAMPLE_SET, {})).toHaveLength(
                SAMPLE_SET.length
            );
        });

        it("filters by day using UTC exitDate (matching getDayOfWeekPerformance)", () => {
            const tue = filterTradesByDrilldown(SAMPLE_SET, { day: "tue" });
            expect(tue.map((t) => t.id)).toEqual(["t2", "t3"]);

            const fri = filterTradesByDrilldown(SAMPLE_SET, { day: "fri" });
            expect(fri.map((t) => t.id)).toEqual(["t5"]);
        });

        it("filters by trading session using UTC entryDate hour", () => {
            expect(
                filterTradesByDrilldown(SAMPLE_SET, { session: "sydney" }).map(
                    (t) => t.id
                )
            ).toEqual(["t1", "t5"]);

            expect(
                filterTradesByDrilldown(SAMPLE_SET, { session: "tokyo" }).map(
                    (t) => t.id
                )
            ).toEqual(["t2"]);

            expect(
                filterTradesByDrilldown(SAMPLE_SET, { session: "london" }).map(
                    (t) => t.id
                )
            ).toEqual(["t3"]);

            expect(
                filterTradesByDrilldown(SAMPLE_SET, { session: "new_york" }).map(
                    (t) => t.id
                )
            ).toEqual(["t4"]);

            expect(
                filterTradesByDrilldown(SAMPLE_SET, { session: "asian" }).map(
                    (t) => t.id
                )
            ).toEqual(["t1", "t2"]);
        });

        it("filters by UTC hour and combined day + hour (heatmap cell)", () => {
            expect(
                filterTradesByDrilldown(SAMPLE_SET, { hour: 14 }).map(
                    (t) => t.id
                )
            ).toEqual(["t3"]);

            // t5 entered Thu 23:30 UTC and exited Fri 01:15 UTC — heatmap cell is Thu 23h
            expect(
                filterTradesByDrilldown(SAMPLE_SET, {
                    day: "thu",
                    hour: 23,
                }).map((t) => t.id)
            ).toEqual(["t5"]);

            expect(
                filterTradesByDrilldown(SAMPLE_SET, {
                    day: "fri",
                    hour: 23,
                })
            ).toEqual([]);
        });

        it("combines day + session + hour filters", () => {
            expect(
                filterTradesByDrilldown(SAMPLE_SET, {
                    day: "tue",
                    session: "london",
                    hour: 14,
                }).map((t) => t.id)
            ).toEqual(["t3"]);

            expect(
                filterTradesByDrilldown(SAMPLE_SET, {
                    day: "tue",
                    session: "tokyo",
                    hour: 14,
                })
            ).toEqual([]);
        });

        it("respects explicit account timezone for standalone day filtering", () => {
            const zonedTrade: TestTrade = {
                id: "z1",
                symbol: "EURUSD",
                entryDate: "2026-09-23T01:00:00Z", // Wed 01:00 UTC = Tue 21:00 EDT
                exitDate: "2026-09-23T02:00:00Z", // Wed 02:00 UTC = Tue 22:00 EDT
                account: { timezone: "America/New_York" },
            };

            expect(
                filterTradesByDrilldown([zonedTrade], { day: "tue" })
            ).toHaveLength(1);
            expect(
                filterTradesByDrilldown(
                    [zonedTrade],
                    { day: "wed" },
                    { timezone: "Etc/UTC" }
                )
            ).toHaveLength(1);
        });
    });

    describe("getDrilldownFilterPills", () => {
        it("builds human-readable pills for active filters", () => {
            expect(
                getDrilldownFilterPills({
                    day: "tue",
                    session: "london",
                    hour: 14,
                })
            ).toEqual([
                { key: "day", label: "Day: Tue", value: "tue" },
                { key: "session", label: "Session: London", value: "london" },
                { key: "hour", label: "Hour: 14:00", value: "14" },
            ]);

            expect(
                getDrilldownFilterPills({ session: "new_york", hour: 5 })
            ).toEqual([
                {
                    key: "session",
                    label: "Session: New York",
                    value: "new_york",
                },
                { key: "hour", label: "Hour: 05:00", value: "5" },
            ]);
        });
    });
});
