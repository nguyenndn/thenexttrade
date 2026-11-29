import { describe, expect, it } from "vitest";
import { buildIntradayChart } from "./intraday-chart";

const start = new Date("2024-01-01T00:00:00Z");
const end = new Date("2024-01-01T23:59:59.999Z");

describe("intraday dashboard chart", () => {
    it("bounds a historical day even when viewed years later", () => {
        const points = buildIntradayChart([{date: "2024-01-01T10:00:00Z", pnl: 42}], start, end, Date.parse("2026-11-29T12:00:00Z"));
        expect(points).toHaveLength(97);
        expect(points.at(-1)).toEqual({date: end.toISOString(), balance: 42});
        expect(points.every(p => Date.parse(p.date) <= end.getTime())).toBe(true);
    });

    it("preserves cumulative profit, flat buckets, simultaneous closes and the live endpoint", () => {
        const points = buildIntradayChart([
            {date: "2024-01-01T00:10:00Z", pnl: 10.125},
            {date: "2024-01-01T00:20:00Z", pnl: -3.115},
            {date: "2024-01-01T00:20:00Z", pnl: 1},
        ], start, end, Date.parse("2024-01-01T00:37:00Z"));
        expect(points.map(p => p.balance)).toEqual([0, 10.13, 8.01, 8.01]);
        expect(points.at(-1)?.date).toBe("2024-01-01T00:37:00.000Z");
    });

    it("respects broker boundaries and DST days", () => {
        const brokerStart = new Date("2024-03-10T05:00:00Z");
        const brokerEnd = new Date("2024-03-11T03:59:59.999Z");
        const points = buildIntradayChart([{date: "2024-03-10T06:00:00Z", pnl: 5}], brokerStart, brokerEnd, end.getTime() + 365 * 86400000);
        expect(points).toHaveLength(93);
        expect(points[0].date).toBe(brokerStart.toISOString());
        expect(points.at(-1)).toEqual({date: brokerEnd.toISOString(), balance: 5});
    });

    it("keeps empty days flat and future days empty", () => {
        const points = buildIntradayChart([], start, end, end.getTime());
        expect(points).toHaveLength(96);
        expect(points.every(p => p.balance === 0)).toBe(true);
        expect(buildIntradayChart([], start, end, start.getTime() - 1)).toEqual([]);
    });

    it("does not include closes outside the requested interval or after now", () => {
        const points = buildIntradayChart([
            {date: "2023-12-31T23:00:00Z", pnl: 100},
            {date: "2024-01-01T00:10:00Z", pnl: 5},
            {date: "2024-01-01T12:00:00Z", pnl: 20},
        ], start, end, Date.parse("2024-01-01T00:30:00Z"));
        expect(points.at(-1)?.balance).toBe(5);
    });
});
