import { describe, expect, it } from "vitest";
import { resolveBrokerLogoConfig } from "@/config/brokers";

describe("resolveBrokerLogoConfig", () => {
    it("resolves core partner brokers across casing and suffix variants", () => {
        expect(resolveBrokerLogoConfig("EXNESS")?.logo).toBe(
            "/images/brokers/exness.png"
        );
        expect(resolveBrokerLogoConfig("Exness")?.logo).toBe(
            "/images/brokers/exness.png"
        );
        expect(resolveBrokerLogoConfig("VANTAGE")?.logo).toBe(
            "/images/brokers/vantage.png"
        );
        expect(resolveBrokerLogoConfig("Vantage Markets")?.logo).toBe(
            "/images/brokers/vantage.png"
        );
        expect(resolveBrokerLogoConfig("VTMARKETS")?.logo).toBe(
            "/images/brokers/vtmarkets.png"
        );
        expect(resolveBrokerLogoConfig("VT Markets")?.logo).toBe(
            "/images/brokers/vtmarkets.png"
        );
    });

    it("resolves active /brokers CFD brokers and crypto exchanges", () => {
        expect(resolveBrokerLogoConfig("ROBOFOREX")?.logo).toBe(
            "/images/brokers/roboforex.png"
        );
        expect(resolveBrokerLogoConfig("RoboForex")?.logo).toBe(
            "/images/brokers/roboforex.png"
        );
        expect(resolveBrokerLogoConfig("RoboForex Ltd")?.logo).toBe(
            "/images/brokers/roboforex.png"
        );
        expect(resolveBrokerLogoConfig("ULTIMAMARKETS")?.logo).toBe(
            "/images/brokers/ultima.png"
        );
        expect(resolveBrokerLogoConfig("Ultima Markets")?.logo).toBe(
            "/images/brokers/ultima.png"
        );
        expect(resolveBrokerLogoConfig("JustMarkets")?.logo).toBe(
            "/images/brokers/jm.png"
        );
        expect(resolveBrokerLogoConfig("PU Prime")?.logo).toBe(
            "/images/brokers/pu.png"
        );
        expect(resolveBrokerLogoConfig("Dupoin")?.logo).toBe(
            "/images/brokers/dupoin.png"
        );
        expect(resolveBrokerLogoConfig("XM")?.logo).toBe(
            "/images/brokers/xm.png"
        );
        expect(resolveBrokerLogoConfig("XM Global")?.logo).toBe(
            "/images/brokers/xm.png"
        );
        expect(resolveBrokerLogoConfig("Binance")?.logo).toBe(
            "/images/brokers/binance.png"
        );
        expect(resolveBrokerLogoConfig("Bybit")?.logo).toBe(
            "/images/brokers/bybit.png"
        );
        expect(resolveBrokerLogoConfig("OKX")?.logo).toBe(
            "/images/brokers/okx.png"
        );
    });

    it("returns a valid CSS hex fallback color for partner items", () => {
        const cfg = resolveBrokerLogoConfig("RoboForex");
        expect(cfg?.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    });

    it("prevents false positives and skips inactive/unknown brokers", () => {
        expect(resolveBrokerLogoConfig("MAXMARKETS")).toBeNull();
        expect(resolveBrokerLogoConfig("FXTM")).toBeNull();
        expect(resolveBrokerLogoConfig("StarTrader")).toBeNull();
        expect(resolveBrokerLogoConfig("AMarkets")).toBeNull();
        expect(resolveBrokerLogoConfig("CXM Trading")).toBeNull();
        expect(resolveBrokerLogoConfig("")).toBeNull();
        expect(resolveBrokerLogoConfig(null)).toBeNull();
    });
});
