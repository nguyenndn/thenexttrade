import { describe, expect, it } from "vitest";
import {
    getCanonicalSystemPageSlug,
    getSystemBySlug,
    TRADING_SYSTEMS_DATA,
} from "./trading-systems-data";

describe("trading system documentation lookup", () => {
    it.each([
        ["goldscalperninja-ea", "goldscalperninja"],
        ["GSN EA", "goldscalperninja"],
        ["gsn-snr-system", "snr-system"],
        [" GSN SNR System ", "snr-system"],
        ["gsn-shadow-matrix", "shadow-matrix"],
        ["gsn-shadown-matrix", "shadow-matrix"],
        ["gsn-phoenix-grid", "shadow-matrix"],
    ])("resolves the product alias %s to its documentation", (alias, slug) => {
        expect(getSystemBySlug(alias)).toBe(getSystemBySlug(slug));
        expect(getCanonicalSystemPageSlug(alias)).toBe(slug);
    });

    it("does not silently show another EA's documentation for an unknown slug", () => {
        expect(getSystemBySlug("unknown-ea")).toBeUndefined();
    });

    it("provides version, thumbnail, rich HTML description, and webRequestServers for every system", () => {
        expect(TRADING_SYSTEMS_DATA).toHaveLength(4);
        for (const sys of TRADING_SYSTEMS_DATA) {
            expect(sys.version).toBeTruthy();
            expect(sys.thumbnail).toMatch(/^https:\/\//);
            expect(sys.longDescription).toContain("text-gold");
            expect(sys.webRequestServers?.length).toBeGreaterThan(0);
        }
    });

    it("resolves gsn-trade-manager to trade-manager", () => {
        expect(getSystemBySlug("gsn-trade-manager")).toBe(
            getSystemBySlug("trade-manager")
        );
        expect(getCanonicalSystemPageSlug("gsn-trade-manager")).toBe(
            "trade-manager"
        );
    });

    it("matches manual facts for each EA specification", () => {
        const gsn = getSystemBySlug("goldscalperninja")!;
        const mobileFaq = gsn.faqs.find((f) => /phone|mobile/i.test(f.question));
        expect(mobileFaq?.answer).toContain("999.00");
        expect(mobileFaq?.answer).not.toContain("888.00");

        const tm = getSystemBySlug("trade-manager")!;
        expect(tm.longDescription).toContain("S&amp;D ZONE");
        expect(tm.longDescription).not.toContain("GOLD ZONE");
        expect(tm.bullets.join(" ")).not.toContain("GOLD ZONE");
        expect(
            tm.parameters.find((p) => p.name === "Max Risk (%)")?.defaultValue
        ).toBe("15.00%");

        const sm = getSystemBySlug("shadow-matrix")!;
        expect(sm.version).toBe("v3.34");

        const snr = getSystemBySlug("snr-system")!;
        const snrSerialized = JSON.stringify(snr);
        expect(snr.version).toBe("v1.0");
        expect(snr.type).toBe("AUTO_TRADE");
        expect(snr.specHighlights).toHaveLength(6);
        expect(snr.bullets).toHaveLength(5);
        expect(snr.logic).toHaveLength(6);
        expect(snr.functions).toHaveLength(6);
        expect(snr.setupSteps).toHaveLength(5);
        expect(snr.riskControls).toHaveLength(5);
        expect(snr.faqs).toHaveLength(6);

        expect(
            snr.parameters.find((p) => p.name === "EA source version")
                ?.defaultValue
        ).toBe("1.0");

        const expectedF7Inputs = [
            "InpSyncApiUrl",
            "InpEnableMsnr",
            "InpEnableOte",
            "InpEnableSnr",
            "InpEnableSd",
            "InpEnableQml",
            "InpUseHtfMsnr",
            "InpUseBreakerBlocks",
            "InpUseHtfSd",
            "InpLookbackBars",
            "InpBaseLot",
            "InpSlPriceDist",
            "InpRrRatio",
            "InpMinPriceDist",
            "InpMaxPending",
            "InpAutoRescanNewBar",
            "InpRiskPct",
            "InpMaxConcurrentPos",
            "InpMaxDailyLossPct",
            "InpMagicBase",
            "InpSlippagePoints",
            "InpEnableDashboard",
        ];
        expect(snr.parameters).toHaveLength(expectedF7Inputs.length + 1);
        for (const inputName of expectedF7Inputs) {
            expect(snr.parameters.some((p) => p.name === inputName)).toBe(true);
        }
        for (const obsoleteInput of [
            "InpSyncApiKey",
            "InpAutoBreakeven",
            "InpEnforceTrend",
        ]) {
            expect(snr.parameters.some((p) => p.name === obsoleteInput)).toBe(
                false
            );
        }

        expect(snrSerialized).toContain("20260900");
        expect(snrSerialized).toContain("20260904");
        expect(snrSerialized).toContain("0.70");
        expect(snrSerialized).toContain("1.5x");
        expect(snrSerialized).not.toMatch(/v2\.0|v2\.00|2\.00|v3\.0|v3\.00/);
        expect(snrSerialized).not.toContain("DELETE PENDING");
        expect(snrSerialized).not.toContain("profit calendar");
        expect(snrSerialized).not.toMatch(
            /institutional-grade|execution telemetry|\btelemetry\b|seamlessly|cutting-edge|\belevate\b|cold risk math|frictionless|\bdelve\b|supercharge/i
        );
    });

    it("uses account-number-only EA authorization copy while keeping Trade Manager Sync Key instructions", () => {
        for (const slug of ["goldscalperninja", "shadow-matrix", "snr-system"]) {
            const sys = getSystemBySlug(slug)!;
            const setupAndFaqText = [
                ...sys.setupSteps.map((s) => `${s.title} ${s.desc}`),
                ...sys.faqs.map((f) => `${f.question} ${f.answer}`),
            ].join(" ");
            expect(setupAndFaqText).not.toMatch(/paste your License Key|License Key is entered/i);
            expect(setupAndFaqText).toMatch(/no license key required|no license key is required/i);
        }

        const tm = getSystemBySlug("trade-manager")!;
        const tmText = [
            tm.longDescription,
            ...tm.setupSteps.map((s) => `${s.title} ${s.desc}`),
            ...tm.faqs.map((f) => `${f.question} ${f.answer}`),
        ].join(" ");
        expect(tmText).toContain("Sync Key");
        expect(tmText).toMatch(/no license key required/i);
    });

    it("uses plain trader-friendly copy without banned AI clichés or coder jargon for audited systems", () => {
        const bannedAiWords =
            /\b(telemetry|institutional|cold risk math|frictionless|seamlessly|cutting-edge|supercharge|delve|utilizes|deduplication|ratchet)\b/i;
        const bannedCodeJargon =
            /shift\s*(?:>=|&gt;=)\s*1|\bj\s*>=\s*1\b|\bOnTimer\b|\bOnTick\b|Deploy EA Binary|600x414/i;

        for (const slug of ["goldscalperninja", "trade-manager", "snr-system"]) {
            const sys = getSystemBySlug(slug)!;
            const serialized = JSON.stringify(sys);
            expect(serialized).not.toMatch(bannedAiWords);
            expect(serialized).not.toMatch(bannedCodeJargon);
        }
    });
});
