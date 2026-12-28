import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveIbDateFilter } from "./date-filter";

describe("resolveIbDateFilter", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("defaults to current month to date when no range is requested", () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 11, 28, 15, 30, 0));

        const filter = resolveIbDateFilter({
            range: undefined,
            from: undefined,
            to: undefined,
        });

        expect(filter.label).toBe("this month");
        expect(filter.start).toEqual(new Date(2026, 11, 1, 0, 0, 0, 0));
        expect(filter.end).toEqual(new Date(2026, 11, 28, 15, 30, 0));
    });

    it("keeps explicit 30d range as trailing 30 days", () => {
        vi.useFakeTimers();
        const now = new Date(2026, 11, 28, 15, 30, 0);
        vi.setSystemTime(now);

        const filter = resolveIbDateFilter({ range: "30d" });

        expect(filter.label).toBe("last 30 days");
        expect(filter.start).toEqual(
            new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        );
        expect(filter.end).toEqual(now);
    });

    it("resolves 7d, all-time and custom from/to ranges", () => {
        vi.useFakeTimers();
        const now = new Date(2026, 11, 28, 15, 30, 0);
        vi.setSystemTime(now);

        const week = resolveIbDateFilter("7d");
        expect(week.label).toBe("last 7 days");
        expect(week.start).toEqual(
            new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        );

        const all = resolveIbDateFilter({ range: "all" });
        expect(all).toEqual({ start: null, end: null, label: "all time" });

        const custom = resolveIbDateFilter({
            from: "2026-12-01",
            to: "2026-12-15",
        });
        expect(custom.start?.getDate()).toBe(1);
        expect(custom.start?.getHours()).toBe(0);
        expect(custom.end?.getDate()).toBe(15);
        expect(custom.end?.getHours()).toBe(23);
        expect(custom.label).toBe("Dec 1, 2026 - Dec 15, 2026");
    });
});
