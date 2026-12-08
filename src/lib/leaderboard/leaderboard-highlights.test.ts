import { describe, expect, it } from "vitest";
import { getTier } from "@/lib/gamification";
import type { LeaderboardEntry } from "./leaderboard-preload.server";
import {
    computeLeaderboardHighlights,
    computePerformanceBarPercent,
    formatEntryPrimaryMetric,
    getEntryMetricNumber,
    getTraderMonogram,
} from "./leaderboard-highlights";

function makeEntry(overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry {
    return {
        rank: 1,
        userId: "user-1",
        name: "Alpha Trader",
        avatar: null,
        tier: getTier(500),
        value: 42.5,
        label: "%",
        level: 4,
        lessonsCompleted: 5,
        studyTimeMinutes: 120,
        percentile: 10,
        totalTrades: 25,
        pnl: 850,
        winRate: 64.2,
        returnPct: 42.5,
        broker: "Exness",
        countryCode: "VN",
        countryName: "Vietnam",
        ...overrides,
    };
}

describe("getTraderMonogram", () => {
    it("extracts 3-letter initials for names with 3 or more words", () => {
        expect(getTraderMonogram("Nguyen Van A")).toBe("NVA");
        expect(getTraderMonogram("Nguyễn Văn An")).toBe("NVA");
        expect(getTraderMonogram("John Middle Doe Jr")).toBe("JMD");
    });

    it("uses first 3 uppercase alphanumeric characters for 1-2 word names", () => {
        expect(getTraderMonogram("Seven86")).toBe("SEV");
        expect(getTraderMonogram("Alex Smith")).toBe("ALE");
        expect(getTraderMonogram("FX")).toBe("FX");
    });

    it("falls back to TRD for blank or non-alphanumeric names", () => {
        expect(getTraderMonogram("")).toBe("TRD");
        expect(getTraderMonogram("   ")).toBe("TRD");
        expect(getTraderMonogram("***")).toBe("TRD");
    });
});

describe("getEntryMetricNumber & formatEntryPrimaryMetric", () => {
    it("formats trading return %, currency P&L, and win rate cleanly", () => {
        const entry = makeEntry({
            returnPct: 42.5,
            pnl: -120.5,
            winRate: 64.2,
        });

        expect(getEntryMetricNumber(entry, "return", "trading")).toBe(42.5);
        expect(formatEntryPrimaryMetric(entry, "return", "trading")).toBe("+42.5%");

        expect(getEntryMetricNumber(entry, "currency", "trading")).toBe(-120.5);
        expect(formatEntryPrimaryMetric(entry, "currency", "trading")).toBe(
            "-$120.50"
        );

        expect(getEntryMetricNumber(entry, "percentage", "sprint")).toBe(64.2);
        expect(formatEntryPrimaryMetric(entry, "percentage", "sprint")).toBe(
            "64.2%"
        );
    });

    it("handles negative return %, missing return %, and Hidden privacy states", () => {
        expect(
            formatEntryPrimaryMetric(
                makeEntry({ returnPct: -8.3 }),
                "return",
                "trading"
            )
        ).toBe("-8.3%");

        expect(
            formatEntryPrimaryMetric(
                makeEntry({ returnPct: null }),
                "return",
                "trading"
            )
        ).toBe("—");

        expect(
            formatEntryPrimaryMetric(
                makeEntry({ pnl: null, label: "%" }),
                "currency",
                "trading"
            )
        ).toBe("Hidden");

        const hiddenEntry = makeEntry({ label: "Hidden", returnPct: null });
        expect(getEntryMetricNumber(hiddenEntry, "return", "trading")).toBeNull();
        expect(formatEntryPrimaryMetric(hiddenEntry, "return", "trading")).toBe(
            "Hidden"
        );
    });

    it("formats streak, academy, and xp modes", () => {
        expect(
            formatEntryPrimaryMetric(
                makeEntry({ value: 14, label: "days" }),
                "return",
                "streak"
            )
        ).toBe("14 days");

        expect(
            formatEntryPrimaryMetric(
                makeEntry({ value: 1, label: "days" }),
                "return",
                "streak"
            )
        ).toBe("1 day");

        expect(
            formatEntryPrimaryMetric(
                makeEntry({ value: 9, label: "lessons" }),
                "return",
                "academy"
            )
        ).toBe("9 lessons");

        expect(
            formatEntryPrimaryMetric(
                makeEntry({ value: 1250, label: "Edge" }),
                "return",
                "xp"
            )
        ).toBe("1,250 Edge");
    });
});

describe("computeLeaderboardHighlights", () => {
    it("computes profitable count, Top 3 podium cutoff, verified trades, and top country for trading return mode", () => {
        const entries = [
            makeEntry({
                rank: 1,
                name: "Leader One",
                returnPct: 45.6,
                pnl: 1200,
                totalTrades: 30,
                countryCode: "VN",
                countryName: "Vietnam",
            }),
            makeEntry({
                rank: 2,
                name: "Runner Two",
                returnPct: 33.2,
                pnl: 750,
                totalTrades: 22,
                countryCode: "vn",
                countryName: "Vietnam",
            }),
            makeEntry({
                rank: 3,
                name: "Red Three",
                returnPct: -5.4,
                pnl: -150,
                totalTrades: 18,
                countryCode: "DE",
                countryName: "Germany",
            }),
        ];

        const highlights = computeLeaderboardHighlights(
            entries,
            "return",
            "trading"
        );

        expect(highlights).toEqual({
            totalTraders: 3,
            profitableCount: 2,
            podiumCutoffText: "-5.4%",
            podiumCutoffValue: -5.4,
            podiumSpotsOpen: 0,
            totalVerifiedTrades: 70,
            topCountryCode: "VN",
            topCountryName: "Vietnam",
            topCountryCount: 2,
            distinctCountriesCount: 2,
        });
    });

    it("computes podium cutoff for currency and streak modes, handles < 3 entries and hidden #3", () => {
        const currencyEntries = [
            makeEntry({ name: "A", pnl: 900, returnPct: 10, countryCode: "SG", countryName: "Singapore" }),
            makeEntry({ name: "B", pnl: 450, returnPct: 5, countryCode: "JP", countryName: "Japan" }),
            makeEntry({ name: "C", pnl: 320.5, returnPct: 3.2, countryCode: "US", countryName: "United States" }),
        ];
        const currencyHighlights = computeLeaderboardHighlights(currencyEntries, "currency", "sprint");
        expect(currencyHighlights.podiumCutoffText).toBe("+$320.50");
        expect(currencyHighlights.podiumCutoffValue).toBe(320.5);
        expect(currencyHighlights.podiumSpotsOpen).toBe(0);
        expect(currencyHighlights.topCountryCode).toBe("SG");
        expect(currencyHighlights.topCountryCount).toBe(1);
        expect(currencyHighlights.distinctCountriesCount).toBe(3);

        const streakEntries = [
            makeEntry({ name: "A", value: 19, label: "days", countryCode: null, countryName: null }),
            makeEntry({ name: "B", value: 14, label: "days", countryCode: null, countryName: null }),
            makeEntry({ name: "C", value: 9, label: "days", countryCode: null, countryName: null }),
        ];
        const streakHighlights = computeLeaderboardHighlights(streakEntries, "return", "streak");
        expect(streakHighlights.podiumCutoffText).toBe("9 days");
        expect(streakHighlights.podiumCutoffValue).toBe(9);

        const twoEntries = computeLeaderboardHighlights(currencyEntries.slice(0, 2), "return", "trading");
        expect(twoEntries.podiumCutoffText).toBeNull();
        expect(twoEntries.podiumCutoffValue).toBeNull();
        expect(twoEntries.podiumSpotsOpen).toBe(1);

        const hiddenThird = computeLeaderboardHighlights(
            [
                makeEntry({ name: "A", returnPct: 20 }),
                makeEntry({ name: "B", returnPct: 10 }),
                makeEntry({ name: "C", label: "Hidden", returnPct: null }),
            ],
            "return",
            "trading"
        );
        expect(hiddenThird.podiumCutoffText).toBeNull();
        expect(hiddenThird.podiumCutoffValue).toBeNull();
        expect(hiddenThird.podiumSpotsOpen).toBe(0);

        expect(
            computeLeaderboardHighlights([], "return", "trading")
        ).toEqual({
            totalTraders: 0,
            profitableCount: 0,
            podiumCutoffText: null,
            podiumCutoffValue: null,
            podiumSpotsOpen: 3,
            totalVerifiedTrades: 0,
            topCountryCode: null,
            topCountryName: null,
            topCountryCount: 0,
            distinctCountriesCount: 0,
        });
    });
});

describe("computePerformanceBarPercent", () => {
    it("scales positive and negative bars independently with 8% floor and 100% cap", () => {
        expect(computePerformanceBarPercent(180, 180, 12)).toEqual({
            widthPct: 100,
            isPositive: true,
        });
        expect(computePerformanceBarPercent(1.5, 180, 12)).toEqual({
            widthPct: 8,
            isPositive: true,
        });
        // Negative value scales against maxAbsNegative (12), avoiding tiny-bar distortion
        expect(computePerformanceBarPercent(-12, 180, 12)).toEqual({
            widthPct: 100,
            isPositive: false,
        });
        expect(computePerformanceBarPercent(-6, 180, 12)).toEqual({
            widthPct: 50,
            isPositive: false,
        });
        expect(computePerformanceBarPercent(-0.2, 180, 12)).toEqual({
            widthPct: 8,
            isPositive: false,
        });
    });

    it("returns 0 width for null or zero values", () => {
        expect(computePerformanceBarPercent(null, 100, 50)).toEqual({
            widthPct: 0,
            isPositive: true,
        });
        expect(computePerformanceBarPercent(0, 100, 50)).toEqual({
            widthPct: 0,
            isPositive: true,
        });
    });
});
