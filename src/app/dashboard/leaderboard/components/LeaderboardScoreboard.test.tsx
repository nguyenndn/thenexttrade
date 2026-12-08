import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LeaderboardKpiStrip } from "./LeaderboardKpiStrip";
import { LeaderboardHighlightsStrip } from "./LeaderboardHighlightsStrip";
import { LeaderboardPodium } from "./LeaderboardPodium";
import { LeaderboardScoreboardTable } from "./LeaderboardScoreboardTable";
import type { LeaderboardEntry } from "../actions";
import type { LeaderboardHighlights } from "@/lib/leaderboard/leaderboard-highlights";

afterEach(() => {
    cleanup();
});

function makeEntry(overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry {
    return {
        rank: 1,
        userId: "user-1",
        name: "Alpha Trader",
        avatar: null,
        tier: {
            name: "Gold",
            label: "Gold",
            color: "#F59E0B",
            icon: "trophy",
            minXp: 1000,
        },
        value: 42.5,
        label: "%",
        level: 8,
        lessonsCompleted: 12,
        studyTimeMinutes: 180,
        percentile: 5,
        totalTrades: 34,
        pnl: 4250,
        winRate: 64.7,
        returnPct: 42.5,
        broker: "Exness",
        countryCode: "VN",
        countryName: "Vietnam",
        ...overrides,
    };
}

describe("LeaderboardKpiStrip", () => {
    it("renders all 4 KPI cards with LIVE status, min trades, and user rank", () => {
        const { container } = render(
            <LeaderboardKpiStrip
                periodLabel="2 – 22 Nov 2026"
                periodSubLabel="Monthly Sprint"
                statusTag="LIVE"
                totalTraders={28}
                minTrades={10}
                leaderMetricText="+42.5%"
                leaderName="Alpha Trader"
                leaderCountryCode="VN"
                leaderCountryName="Vietnam"
                leaderIsPositive={true}
                myRank={4}
                myPercentile={15}
                myMetricText="+18.5%"
            />
        );

        expect(screen.getByText("Active Window")).toBeTruthy();
        expect(screen.getByText("2 – 22 Nov 2026")).toBeTruthy();
        expect(screen.getByText("LIVE")).toBeTruthy();
        expect(screen.getByText("28")).toBeTruthy();
        expect(screen.getByText("Min. 10 closed trades")).toBeTruthy();
        expect(screen.getByText("+42.5%")).toBeTruthy();
        expect(screen.getByText("Alpha Trader")).toBeTruthy();
        expect(screen.getByRole("img", { name: "Vietnam" })).toBeTruthy();
        expect(screen.getByText("#4")).toBeTruthy();
        expect(screen.getByText("+18.5% · Top 15%")).toBeTruthy();
        expect(container.innerHTML).not.toContain("font-mono");
        expect(container.innerHTML).not.toContain("font-serif");
    });

    it("renders unranked and empty leader fallbacks cleanly", () => {
        render(
            <LeaderboardKpiStrip
                periodLabel="Last 30 Days"
                periodSubLabel="Verified live trades"
                statusTag="FINAL"
                totalTraders={0}
                leaderMetricText="—"
                leaderName={null}
                myRank={null}
            />
        );

        expect(screen.getByText("FINAL")).toBeTruthy();
        expect(screen.getByText("Qualified participants")).toBeTruthy();
        expect(screen.getByText("No leader yet")).toBeTruthy();
        expect(screen.getByText("Unranked")).toBeTruthy();
    });
});

describe("LeaderboardHighlightsStrip", () => {
    const baseHighlights: LeaderboardHighlights = {
        totalTraders: 12,
        profitableCount: 7,
        podiumCutoffText: "+28.5%",
        podiumCutoffValue: 28.5,
        podiumSpotsOpen: 0,
        totalVerifiedTrades: 420,
        topCountryCode: "VN",
        topCountryName: "Vietnam",
        topCountryCount: 5,
        distinctCountriesCount: 4,
    };

    it("renders profitable ratio, Top 3 podium cutoff, and top country with flag", () => {
        const { container } = render(
            <LeaderboardHighlightsStrip
                highlights={baseHighlights}
                isFinal={false}
                isTradingMode={true}
            />
        );

        expect(screen.getByText("Board Snapshot")).toBeTruthy();
        expect(screen.getByText("420 verified trades")).toBeTruthy();
        expect(screen.getByText("7 / 12")).toBeTruthy();
        expect(screen.getByText("58%")).toBeTruthy();
        expect(container.querySelector('[data-profit-ratio-bar="true"]')).toBeTruthy();
        expect(screen.getByText("in profit")).toBeTruthy();
        expect(screen.getByText("5 negative")).toBeTruthy();
        expect(screen.getByText("Podium Cut-off")).toBeTruthy();
        expect(screen.getByText("+28.5%")).toBeTruthy();
        expect(screen.getByText("needed for Top 3 podium")).toBeTruthy();
        expect(screen.getByText("Leading Nation")).toBeTruthy();
        expect(screen.getByText("Vietnam")).toBeTruthy();
        expect(screen.getByRole("img", { name: "Vietnam" })).toBeTruthy();
        expect(screen.getByText("5 traders · 4 countries")).toBeTruthy();
        expect(container.innerHTML).not.toContain("font-mono");
        expect(container.innerHTML).not.toContain("font-serif");
    });

    it("renders final wording, open podium spot fallback, and verified trades fallback when country is absent", () => {
        const { rerender } = render(
            <LeaderboardHighlightsStrip
                highlights={{
                    ...baseHighlights,
                    podiumCutoffText: "+14.2%",
                    podiumCutoffValue: 14.2,
                }}
                isFinal={true}
                isTradingMode={true}
            />
        );

        expect(screen.getByText("closed in profit")).toBeTruthy();
        expect(screen.getByText("final Top 3 podium cut-off")).toBeTruthy();

        rerender(
            <LeaderboardHighlightsStrip
                highlights={{
                    ...baseHighlights,
                    podiumCutoffText: null,
                    podiumCutoffValue: null,
                    podiumSpotsOpen: 1,
                    topCountryCode: null,
                    topCountryName: null,
                    topCountryCount: 0,
                    distinctCountriesCount: 0,
                }}
                isFinal={false}
                isTradingMode={true}
            />
        );

        expect(screen.getByText("Open")).toBeTruthy();
        expect(screen.getByText("1 podium spot still open")).toBeTruthy();
        expect(screen.getByText("420")).toBeTruthy();
        expect(screen.getByText("verified live trades logged")).toBeTruthy();
    });
});

describe("LeaderboardPodium", () => {
    const top3: LeaderboardEntry[] = [
        makeEntry({
            rank: 1,
            userId: "u1",
            name: "First Place",
            returnPct: 55.2,
            broker: "Exness",
            countryCode: "VN",
            countryName: "Vietnam",
        }),
        makeEntry({
            rank: 2,
            userId: "u2",
            name: "Second Place",
            avatar: "https://broken.local/avatar.png",
            returnPct: 31.4,
            broker: "Vantage",
            countryCode: "SG",
            countryName: "Singapore",
        }),
        makeEntry({
            rank: 3,
            userId: "u3",
            name: "Third Place",
            returnPct: 19.8,
            broker: "IC Markets",
            countryCode: "DE",
            countryName: "Germany",
        }),
    ];

    it("renders Olympic 2-1-3 order with country flags, hides broker, falls back broken avatar, and fires click/keyboard handlers", () => {
        const onUserClick = vi.fn();
        const { container } = render(
            <LeaderboardPodium
                entries={top3}
                currentUserId="u2"
                onUserClick={onUserClick}
                type="trading"
                sortBy="return"
                isFinal={true}
                disclaimerText="Verified closed live trades only."
            />
        );

        const slots = Array.from(container.querySelectorAll("[data-podium-rank]"));
        expect(slots.map((el) => el.getAttribute("data-podium-rank"))).toEqual([
            "2",
            "1",
            "3",
        ]);
        expect(screen.getByText("Podium Leaders")).toBeTruthy();
        expect(screen.getByText("FINAL")).toBeTruthy();
        expect(screen.getByText("Verified closed live trades only.")).toBeTruthy();
        expect(screen.getByText("Second Place (You)")).toBeTruthy();
        expect(screen.getByText("Vietnam")).toBeTruthy();
        expect(screen.getByText("Singapore")).toBeTruthy();
        expect(screen.getByText("Germany")).toBeTruthy();
        expect(screen.queryByText("Exness")).toBeNull();
        expect(screen.queryByText("Vantage")).toBeNull();
        expect(screen.queryByText("IC Markets")).toBeNull();

        const brokenAvatar = screen.getByRole("img", { name: "Second Place" });
        fireEvent.error(brokenAvatar);
        expect(screen.getByText("SEC")).toBeTruthy();

        fireEvent.click(slots[1]);
        expect(onUserClick).toHaveBeenCalledWith(top3[0]);

        fireEvent.keyDown(slots[2], { key: "Enter" });
        expect(onUserClick).toHaveBeenCalledWith(top3[2]);

        expect(screen.getByTestId("podium-crown")).toBeTruthy();
        expect(screen.getByTestId("laurel-rank-1")).toBeTruthy();
        expect(screen.getByTestId("laurel-rank-2")).toBeTruthy();
        expect(screen.getByTestId("laurel-rank-3")).toBeTruthy();
        expect(container.querySelectorAll("[data-podium-lid]")).toHaveLength(3);
        expect(container.innerHTML).not.toContain("font-mono");
        expect(container.innerHTML).not.toContain("font-serif");
    });

    it("renders open spot placeholder for sparse top 3 and empty state when empty", () => {
        const { rerender } = render(
            <LeaderboardPodium
                entries={[top3[0]]}
                type="sprint"
                sortBy="return"
                disclaimerText="Min. 10 closed trades."
            />
        );

        expect(screen.getAllByText("Open spot").length).toBe(2);

        rerender(
            <LeaderboardPodium
                entries={[]}
                type="sprint"
                sortBy="return"
                disclaimerText="Min. 10 closed trades."
            />
        );

        expect(screen.getByText("No podium leaders yet")).toBeTruthy();
    });
});

describe("LeaderboardScoreboardTable", () => {
    const restEntries: LeaderboardEntry[] = Array.from({ length: 12 }, (_, idx) => {
        const rank = idx + 4;
        const returnPct = rank === 10 ? -8.4 : Number((25 - idx * 2).toFixed(1));
        return makeEntry({
            rank,
            userId: `user-${rank}`,
            name: `Trader ${rank}`,
            avatar: rank === 5 ? "https://broken.local/me.png" : null,
            returnPct,
            pnl: returnPct * 100,
            winRate: 58.5,
            totalTrades: 20 + idx,
            broker: "Exness",
            countryCode: rank === 5 ? "JP" : "VN",
            countryName: rank === 5 ? "Japan" : "Vietnam",
        });
    });

    it("defaults to 7 rows, shows Country column without broker, falls back broken avatar, and toggles See all", () => {
        const { container } = render(
            <LeaderboardScoreboardTable
                entries={restEntries}
                allEntriesCount={15}
                type="trading"
                sortBy="return"
                isFinal={false}
            />
        );

        expect(screen.getByText("Standings #4–#10")).toBeTruthy();
        expect(screen.getByText("Country")).toBeTruthy();
        expect(screen.getByText("Progress")).toBeTruthy();
        expect(screen.getByText("Trader 4")).toBeTruthy();
        expect(screen.getByText("Trader 10")).toBeTruthy();
        expect(screen.queryByText("Trader 11")).toBeNull();
        expect(screen.queryByText(/Exness/)).toBeNull();
        expect(screen.getAllByText("Vietnam").length).toBeGreaterThan(0);
        expect(screen.getAllByText("Japan").length).toBeGreaterThan(0);

        expect(screen.getAllByText("TRA").length).toBe(6);
        const brokenAvatar = screen.getByRole("img", { name: "Trader 5" });
        fireEvent.error(brokenAvatar);
        expect(screen.queryByRole("img", { name: "Trader 5" })).toBeNull();
        expect(screen.getAllByText("TRA").length).toBe(7);

        const bars = container.querySelectorAll('[data-performance-bar="true"]');
        expect(bars.length).toBe(7);

        const toggleBtn = screen.getByRole("button", { name: "View Full Board (15)" });
        fireEvent.click(toggleBtn);

        expect(screen.getByText("Standings #4–#15")).toBeTruthy();
        expect(screen.getByText("Trader 11")).toBeTruthy();
        expect(screen.getByText("Trader 15")).toBeTruthy();

        const collapseBtn = screen.getByRole("button", { name: "Collapse to Top 10" });
        fireEvent.click(collapseBtn);

        expect(screen.getByText("Standings #4–#10")).toBeTruthy();
        expect(screen.queryByText("Trader 11")).toBeNull();
    });

    it("renders pinned myEntry row when current user is outside visible rows", () => {
        const myEntry = makeEntry({
            rank: 18,
            userId: "me-18",
            name: "Current User",
            returnPct: -3.2,
            pnl: -320,
            totalTrades: 14,
        });

        render(
            <LeaderboardScoreboardTable
                entries={restEntries}
                allEntriesCount={20}
                currentUserId="me-18"
                myEntry={myEntry}
                type="trading"
                sortBy="return"
            />
        );

        expect(screen.getByText("Current User")).toBeTruthy();
        expect(screen.getByText("(You)")).toBeTruthy();
        expect(screen.getByText("18")).toBeTruthy();
    });
});
