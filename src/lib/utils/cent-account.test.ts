import { describe, it, expect } from "vitest";
import {
    isCentAccount,
    isCentSymbol,
    isInferredBrokerCentAccount,
    normalizeCurrencyCode,
    normalizeLotSize,
    parseLeverageNumber,
    resolveEffectiveCurrencyCode,
} from "./cent-account";

describe("cent-account utilities", () => {
    describe("isCentAccount", () => {
        it("detects cent account by currency USC or CENT while excluding USDC/crypto", () => {
            expect(isCentAccount({ currency: "USC" })).toBe(true);
            expect(isCentAccount({ currency: "usc" })).toBe(true);
            expect(isCentAccount({ currency: "CENT" })).toBe(true);
            expect(isCentAccount({ currency: "EU_CENT" })).toBe(true);
            expect(isCentAccount({ currency: "USD" })).toBe(false);
            expect(isCentAccount({ currency: "USDC" })).toBe(false);
            expect(isCentAccount({ currency: "USDT" })).toBe(false);
            expect(isCentAccount({ currency: "BTC" })).toBe(false);
        });

        it("detects cent account by server name containing cent", () => {
            expect(isCentAccount({ server: "Exness-MT5Cent" })).toBe(true);
            expect(isCentAccount({ server: "Exness-RealCent2" })).toBe(true);
            expect(isCentAccount({ server: "Exness-Real15" })).toBe(false);
        });

        it("detects cent account by accountType containing cent", () => {
            expect(isCentAccount({ accountType: "CENT" })).toBe(true);
            expect(isCentAccount({ accountType: "PRO_CENT" })).toBe(true);
            expect(isCentAccount({ accountType: "STANDARD" })).toBe(false);
        });
    });

    describe("isCentSymbol", () => {
        it("identifies cent symbol suffixes", () => {
            expect(isCentSymbol("XAUUSDc")).toBe(true);
            expect(isCentSymbol("EURUSDc")).toBe(true);
            expect(isCentSymbol("GBPUSD.c")).toBe(true);
            expect(isCentSymbol("USDJPY_c")).toBe(true);
        });

        it("does not falsely identify non-cent or crypto USDC symbols", () => {
            expect(isCentSymbol("XAUUSD")).toBe(false);
            expect(isCentSymbol("EURUSD")).toBe(false);
            expect(isCentSymbol("USDC")).toBe(false);
            expect(isCentSymbol("USDCUSD")).toBe(false);
            expect(isCentSymbol("BTCUSDC")).toBe(false);
            expect(isCentSymbol("ETHUSDC")).toBe(false);
            expect(isCentSymbol("BTCUSDc")).toBe(true);
            expect(isCentSymbol(null)).toBe(false);
            expect(isCentSymbol("")).toBe(false);
        });
    });

    describe("normalizeLotSize", () => {
        it("converts 100 cent lots to 1 standard lot", () => {
            expect(normalizeLotSize(100, { isCent: true })).toBe(1);
            expect(normalizeLotSize(1063.65, { isCent: true })).toBe(10.6365);
            expect(normalizeLotSize(50, { symbol: "XAUUSDc" })).toBe(0.5);
            expect(normalizeLotSize(100, { currency: "USC" })).toBe(1);
        });

        it("leaves standard lots untouched", () => {
            expect(normalizeLotSize(1.5, { isCent: false })).toBe(1.5);
            expect(normalizeLotSize(10, { symbol: "XAUUSD" })).toBe(10);
            expect(normalizeLotSize(0, { isCent: true })).toBe(0);
        });
    });

    describe("normalizeCurrencyCode", () => {
        it("normalizes space and plural cent currency strings before 3-char slicing", () => {
            expect(normalizeCurrencyCode("USD_CENT")).toBe("USC");
            expect(normalizeCurrencyCode("US CENTS")).toBe("USC");
            expect(normalizeCurrencyCode("USD CENTS")).toBe("USC");
            expect(normalizeCurrencyCode("USDCENTS")).toBe("USC");
            expect(normalizeCurrencyCode("USCENTS")).toBe("USC");
            expect(normalizeCurrencyCode("CENTS")).toBe("USC");

            expect(normalizeCurrencyCode("EUR CENTS")).toBe("EUC");
            expect(normalizeCurrencyCode("EU CENTS")).toBe("EUC");
            expect(normalizeCurrencyCode("EURCENTS")).toBe("EUC");
            expect(normalizeCurrencyCode("EUCENTS")).toBe("EUC");

            expect(normalizeCurrencyCode("GBP CENTS")).toBe("GBC");
            expect(normalizeCurrencyCode("GB CENTS")).toBe("GBC");
            expect(normalizeCurrencyCode("GBPCENTS")).toBe("GBC");
            expect(normalizeCurrencyCode("GBCENTS")).toBe("GBC");

            expect(normalizeCurrencyCode("AUD CENT")).toBe("AUC");
            expect(normalizeCurrencyCode("AUD CENTS")).toBe("AUC");
            expect(normalizeCurrencyCode("AUDCENT")).toBe("AUC");

            expect(normalizeCurrencyCode("CAD CENT")).toBe("CAC");
            expect(normalizeCurrencyCode("CAD CENTS")).toBe("CAC");
            expect(normalizeCurrencyCode("CADCENT")).toBe("CAC");

            expect(normalizeCurrencyCode("CHF CENT")).toBe("CHC");
            expect(normalizeCurrencyCode("CHF CENTS")).toBe("CHC");
            expect(normalizeCurrencyCode("CHFCENT")).toBe("CHC");

            expect(normalizeCurrencyCode("NZD CENT")).toBe("NZC");
            expect(normalizeCurrencyCode("NZD CENTS")).toBe("NZC");
            expect(normalizeCurrencyCode("NZDCENT")).toBe("NZC");
        });

        it("keeps standard USD/USDC/USDT unchanged on non-cent servers", () => {
            expect(normalizeCurrencyCode("USD", "Exness-MT5Real")).toBe("USD");
            expect(normalizeCurrencyCode("USDC", "ICMarkets-Live")).toBe("USDC");
            expect(normalizeCurrencyCode("USDT", "Binance-Live")).toBe("USDT");
        });
    });

    describe("parseLeverageNumber", () => {
        it("parses numeric, plain string, and ratio leverage formats", () => {
            expect(parseLeverageNumber(2000)).toBe(2000);
            expect(parseLeverageNumber("2000")).toBe(2000);
            expect(parseLeverageNumber("1:2000")).toBe(2000);
            expect(parseLeverageNumber("1:2,000")).toBe(2000);
            expect(parseLeverageNumber("1:500")).toBe(500);
        });

        it("returns null for non-positive or invalid leverage values", () => {
            expect(parseLeverageNumber(0)).toBeNull();
            expect(parseLeverageNumber(-500)).toBeNull();
            expect(parseLeverageNumber("0")).toBeNull();
            expect(parseLeverageNumber("1:0")).toBeNull();
            expect(parseLeverageNumber("abc")).toBeNull();
            expect(parseLeverageNumber(null)).toBeNull();
            expect(parseLeverageNumber(undefined)).toBeNull();
        });
    });

    describe("RoboForex-Pro 1:2000 cent inference", () => {
        it("infers Cent for non-demo RoboForex-Pro with leverage >= 2000 and balance/equity > 10000", () => {
            expect(
                isInferredBrokerCentAccount({
                    currency: "USD",
                    server: "RoboForex-Pro",
                    broker: "RoboForex",
                    leverage: "1:2000",
                    balance: 32944.04,
                    equity: 32944.04,
                    accountType: "REAL",
                })
            ).toBe(true);

            expect(
                resolveEffectiveCurrencyCode({
                    currency: "USD",
                    server: "RoboForex-Pro",
                    broker: "RoboForex",
                    leverage: 2000,
                    balance: 32944.04,
                    equity: 32944.04,
                    accountType: "REAL",
                })
            ).toBe("USC");

            expect(
                resolveEffectiveCurrencyCode({
                    currency: "EUR",
                    server: "RoboForex-Pro",
                    leverage: "1:2000",
                    balance: 15000,
                    accountType: "REAL",
                })
            ).toBe("EUC");

            expect(
                resolveEffectiveCurrencyCode({
                    currency: "GBP",
                    broker: "RoboForex Ltd",
                    server: "",
                    leverage: "2000",
                    equity: 12000,
                    accountType: "REAL",
                })
            ).toBe("GBC");
        });

        it("does not infer Cent when balance/equity <= 10000, leverage < 2000, or account is demo", () => {
            expect(
                isInferredBrokerCentAccount({
                    currency: "USD",
                    server: "RoboForex-Pro",
                    broker: "RoboForex",
                    leverage: "1:2000",
                    balance: 10000,
                    equity: 10000,
                    accountType: "REAL",
                })
            ).toBe(false);

            expect(
                isInferredBrokerCentAccount({
                    currency: "USD",
                    server: "RoboForex-Pro",
                    broker: "RoboForex",
                    leverage: "1:500",
                    balance: 50000,
                    equity: 50000,
                    accountType: "REAL",
                })
            ).toBe(false);

            expect(
                isInferredBrokerCentAccount({
                    currency: "USD",
                    server: "RoboForex-Pro",
                    broker: "RoboForex",
                    leverage: "1:2000",
                    balance: 50000,
                    equity: 50000,
                    accountType: "DEMO",
                })
            ).toBe(false);

            expect(
                isInferredBrokerCentAccount({
                    currency: "USD",
                    server: "RoboForex-Demo",
                    broker: "RoboForex",
                    leverage: "1:2000",
                    balance: 50000,
                    equity: 50000,
                    accountType: "REAL",
                })
            ).toBe(false);

            expect(
                resolveEffectiveCurrencyCode({
                    currency: "USD",
                    server: "Exness-MT5Real",
                    broker: "Exness",
                    leverage: "1:2000",
                    balance: 50000,
                    equity: 50000,
                    accountType: "REAL",
                })
            ).toBe("USD");
        });
    });
});
