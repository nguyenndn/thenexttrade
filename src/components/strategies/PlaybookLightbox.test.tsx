import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PlaybookLightbox } from "./PlaybookLightbox";
import { TradeDetailSheet, type JournalDetailEntry } from "@/components/journal/TradeDetailSheet";

vi.mock("next/navigation", () => ({
    useRouter: () => ({
        refresh: vi.fn(),
        push: vi.fn(),
        replace: vi.fn(),
    }),
}));

vi.mock("sonner", () => ({
    toast: { success: vi.fn(), error: vi.fn() },
}));

describe("PlaybookLightbox & TradeDetailSheet screenshot zoom", () => {
    it("renders in a portal, supports click-to-zoom, toolbar zoom, and multi-image navigation", () => {
        const onClose = vi.fn();
        render(
            <PlaybookLightbox
                isOpen={true}
                images={["https://example.com/chart-1.png", "/uploads/chart-2.png"]}
                title="XAUUSD BUY"
                onClose={onClose}
            />
        );

        expect(screen.getAllByText("XAUUSD BUY").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("1 / 2")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Reset zoom" }).textContent).toBe("100%");

        const img = screen.getByAltText("XAUUSD BUY 1");
        fireEvent.click(img);
        expect(screen.getByRole("button", { name: "Reset zoom" }).textContent).toBe("175%");

        fireEvent.click(img);
        expect(screen.getByRole("button", { name: "Reset zoom" }).textContent).toBe("100%");

        fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
        expect(screen.getByRole("button", { name: "Reset zoom" }).textContent).toBe("125%");

        fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
        expect(screen.getByRole("button", { name: "Reset zoom" }).textContent).toBe("100%");

        fireEvent.click(screen.getByRole("button", { name: "Next image" }));
        expect(screen.getByText("2 / 2")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("opens trade screenshots inside zoom lightbox without target=_blank and keeps sheet open when closing lightbox", () => {
        const onSheetClose = vi.fn();
        const sampleEntry: JournalDetailEntry = {
            id: "sample-1",
            entryDate: "2026-12-01T05:07:00.000Z",
            exitDate: "2026-12-01T05:37:00.000Z",
            symbol: "XAUUSD",
            type: "BUY",
            pnl: 8.31,
            status: "CLOSED",
            result: "WIN",
            entryPrice: 3618.97,
            exitPrice: 3621.74,
            stopLoss: null,
            takeProfit: null,
            lotSize: 0.03,
            strategy: null,
            tags: [],
            mistakes: [],
            emotionBefore: null,
            accountId: null,
            images: [
                "https://example.com/shot1.png",
                "https://example.com/shot2.png",
            ],
        };

        render(
            <TradeDetailSheet
                isOpen={true}
                onClose={onSheetClose}
                entry={sampleEntry}
            />
        );

        expect(document.querySelector('a[target="_blank"]')).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Zoom trade screenshot 1" }));
        expect(screen.getAllByText("XAUUSD BUY — Trade Screenshot").length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText("1 / 2")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
        expect(screen.queryByText("XAUUSD BUY — Trade Screenshot")).toBeNull();
        expect(onSheetClose).not.toHaveBeenCalled();
    });
});
