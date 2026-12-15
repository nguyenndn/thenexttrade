import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SnrSystemMockPanel } from "./SnrSystemMockPanel";

describe("SnrSystemMockPanel", () => {
    it("renders exact screenshot values, 5 modules, 4 action buttons, and no font-mono", () => {
        render(<SnrSystemMockPanel />);
        const panel = screen.getByTestId("snr-system-mock-panel");
        expect(panel.className).not.toContain("font-mono");
        expect(panel.className).toContain("tabular-nums");

        expect(screen.getByText("GOLD SCALPER NINJA - SNR SYSTEM")).toBeDefined();
        expect(screen.getByText("[ HIDE ]")).toBeDefined();
        expect(screen.getByText("BALANCE")).toBeDefined();
        expect(screen.getByText("$102,843.76")).toBeDefined();
        expect(screen.getByText("( +$0.00 Today )")).toBeDefined();
        expect(screen.getByText("EQUITY")).toBeDefined();
        expect(screen.getByText("$104,310.89")).toBeDefined();
        expect(screen.getByText("Max DD : 0.00%")).toBeDefined();
        expect(screen.getByText("PnL Today")).toBeDefined();
        expect(screen.getByText("FLOATING P/L")).toBeDefined();
        expect(screen.getByText("LOTS TOTAL")).toBeDefined();
        expect(screen.getByText("0.00 lot")).toBeDefined();

        expect(screen.getByText("CHART INFORMATION REVIEW")).toBeDefined();
        expect(screen.getByRole("button", { name: "EA ACTIVE : ON" })).toBeDefined();
        expect(screen.getByText("Startrader Financial..")).toBeDefined();
        expect(screen.getByText("1702 pts")).toBeDefined();
        expect(screen.getByText("DEMO | 1:500")).toBeDefined();
        expect(screen.getByRole("button", { name: "CONFLICT" })).toBeDefined();
        expect(screen.getByText("BUY 0 (0.00) | SELL 0 (0.00)")).toBeDefined();
        expect(screen.getByText("BUY 3 | SELL 5")).toBeDefined();
        expect(screen.queryByText(/\[LOCK\]|\[READY\]/)).toBeNull();

        expect(screen.getByText("ENTRY STRATEGY")).toBeDefined();
        expect(screen.getByText("Zones:8 | Fixed Lot | Day:0")).toBeDefined();
        expect(screen.getByRole("button", { name: "MSNR : ON" })).toBeDefined();
        expect(screen.getByRole("button", { name: "SMC/OTE : ON" })).toBeDefined();
        expect(screen.getByRole("button", { name: "SNR : OFF" })).toBeDefined();
        expect(screen.getByRole("button", { name: "S&D : OFF" })).toBeDefined();
        expect(screen.getByRole("button", { name: "QML : OFF" })).toBeDefined();

        expect(screen.getByText("ENTRY & SL/TP CONFIG")).toBeDefined();
        expect(screen.getByText("TP Target : $10.00 (R:R 1:2.00)")).toBeDefined();
        expect((screen.getByLabelText("Base Lot") as HTMLInputElement).value).toBe("0.02");
        expect((screen.getByLabelText("SL Dist ($)") as HTMLInputElement).value).toBe("5.00");
        expect((screen.getByLabelText("R:R Ratio") as HTMLInputElement).value).toBe("2.00");
        expect((screen.getByLabelText("Min Space ($)") as HTMLInputElement).value).toBe("3.50");
        expect((screen.getByLabelText("Max Pending") as HTMLInputElement).value).toBe("6");

        expect(screen.getByRole("button", { name: "DELETE BUY" })).toBeDefined();
        expect(screen.getByRole("button", { name: "DELETE SELL" })).toBeDefined();
        expect(screen.getByRole("button", { name: "CLOSE ALL" })).toBeDefined();
        expect(screen.getByRole("button", { name: "RESCAN CHART" })).toBeDefined();
        expect(screen.queryByRole("button", { name: "APPLY CONFIG" })).toBeNull();
    });

    it("toggles all 5 modules, cycles bias, and updates TP Target dynamically", () => {
        render(<SnrSystemMockPanel />);

        fireEvent.click(screen.getByRole("button", { name: "CONFLICT" }));
        expect(screen.getByRole("button", { name: "H4:BULL H1:BULL" })).toBeDefined();
        fireEvent.click(screen.getByRole("button", { name: "H4:BULL H1:BULL" }));
        expect(screen.getByRole("button", { name: "H4:BEAR H1:BEAR" })).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "MSNR : ON" }));
        expect(screen.getByRole("button", { name: "MSNR : OFF" })).toBeDefined();
        expect(screen.getByText("Zones:3 | Fixed Lot | Day:0")).toBeDefined();
        expect(screen.getByText("BUY 1 | SELL 2")).toBeDefined();

        fireEvent.change(screen.getByLabelText("Max Pending"), { target: { value: "2" } });
        fireEvent.click(screen.getByRole("button", { name: "SNR : OFF" }));
        expect(screen.getByRole("button", { name: "SNR : ON" })).toBeDefined();
        expect(screen.getByText("Zones:7 | Fixed Lot | Day:0")).toBeDefined();
        expect(screen.getByText("BUY 2 | SELL 2")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "S&D : OFF" }));
        fireEvent.click(screen.getByRole("button", { name: "QML : OFF" }));
        expect(screen.getByRole("button", { name: "S&D : ON" })).toBeDefined();
        expect(screen.getByRole("button", { name: "QML : ON" })).toBeDefined();

        fireEvent.change(screen.getByLabelText("SL Dist ($)"), { target: { value: "8.00" } });
        fireEvent.change(screen.getByLabelText("R:R Ratio"), { target: { value: "2.50" } });
        expect(screen.getByText("TP Target : $20.00 (R:R 1:2.50)")).toBeDefined();
    });

    it("handles rescan fills, delete buy/sell, close all, EA toggle, and hide/show", () => {
        render(<SnrSystemMockPanel />);

        fireEvent.click(screen.getByRole("button", { name: "EA ACTIVE : ON" }));
        expect(screen.getByRole("button", { name: "EA ACTIVE : OFF" })).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "RESCAN CHART" }));
        expect(screen.getByText("+$43.00")).toBeDefined();
        expect(screen.getByText("0.04 lot")).toBeDefined();
        expect(screen.getByText("BUY 1 (0.02) | SELL 1 (0.02)")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "DELETE BUY" }));
        expect(screen.getByText("BUY 0 | SELL 5")).toBeDefined();
        fireEvent.click(screen.getByRole("button", { name: "DELETE SELL" }));
        expect(screen.getByText("BUY 0 | SELL 0")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "CLOSE ALL" }));
        expect(screen.getByText("$102,886.76")).toBeDefined();
        expect(screen.getByText("$104,353.89")).toBeDefined();
        expect(screen.getByText("( +$43.00 Today )")).toBeDefined();
        expect(screen.getByText("0.00 lot")).toBeDefined();
        expect(screen.getByText("Zones:8 | Fixed Lot | Day:2")).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "Minimize SNR System panel" }));
        expect(screen.getByText("[ SHOW ]")).toBeDefined();
        expect(screen.queryByText("ENTRY & SL/TP CONFIG")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Expand SNR System panel" }));
        expect(screen.getByText("[ HIDE ]")).toBeDefined();
        expect(screen.getByText("ENTRY & SL/TP CONFIG")).toBeDefined();
    });
});
