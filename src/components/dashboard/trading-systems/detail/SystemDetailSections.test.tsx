import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getSystemBySlug } from "@/config/trading-systems-data";
import { SystemDetailSections } from "./SystemDetailSections";

describe("EA detail documentation", () => {
    it("shows the matched SNR v1.0 5-module documentation instead of a stale database description", () => {
        const snrSystem = getSystemBySlug("gsn-snr-system");
        const overviewHtml = renderToStaticMarkup(
            <SystemDetailSections
                activeTab="overview"
                system={snrSystem}
                productDescription="Obsolete DCA recovery description"
            />
        );
        const riskHtml = renderToStaticMarkup(
            <SystemDetailSections activeTab="risk" system={snrSystem} />
        );
        const faqHtml = renderToStaticMarkup(
            <SystemDetailSections activeTab="faqs" system={snrSystem} />
        );

        expect(overviewHtml).toContain("Version 1.0");
        expect(overviewHtml).toContain("5-Module Sniper Limit Grid");
        expect(overviewHtml).toContain("ICT Breaker Blocks");
        expect(overviewHtml).toContain("5-Point Quasimodo QML");
        expect(overviewHtml).toContain("20260900");
        expect(overviewHtml).toContain("20260904");
        expect(overviewHtml).toContain("0.70x");
        expect(overviewHtml).toContain("1.5x");
        expect(overviewHtml).not.toContain("Obsolete DCA recovery description");

        const combinedHtml = `${overviewHtml} ${riskHtml} ${faqHtml}`;
        expect(combinedHtml).not.toMatch(/v2\.0|v2\.00|2\.00|v3\.0|v3\.00/);
        expect(combinedHtml).not.toContain("DELETE PENDING");
        expect(combinedHtml).not.toContain("profit calendar");
    });

    it("retains a safe database fallback for a product without curated documentation", () => {
        const html = renderToStaticMarkup(
            <SystemDetailSections
                activeTab="overview"
                productDescription="<p>Custom product documentation</p>"
            />
        );

        expect(html).toContain("Custom product documentation");
        expect(html).not.toContain("&lt;p&gt;");
    });

    it("uses the manual-specific WebRequest list without changing the standard list", () => {
        const renderGuide = (slug: string) => renderToStaticMarkup(
            <SystemDetailSections activeTab="guide" system={getSystemBySlug(slug)} />
        );
        const goldGuide = renderGuide("goldscalperninja");
        const goldAliasGuide = renderGuide("goldscalperninja-ea");
        const snrGuide = renderGuide("gsn-snr-system");

        expect(goldGuide).toContain("Copy https://thenexttrade.app");
        expect(goldGuide).toContain("Copy https://script.google.com/");
        expect(goldGuide).toContain("Copy https://script.googleusercontent.com");
        expect(goldGuide).toContain("Backup Server");
        expect(goldGuide).not.toContain("GSN EA Only");
        expect(goldGuide).not.toContain("Copy https://raw.githubusercontent.com/");
        expect(goldAliasGuide).toContain("Copy https://thenexttrade.app");
        expect(goldAliasGuide).toContain("Copy https://script.google.com/");
        expect(goldAliasGuide).toContain("Copy https://script.googleusercontent.com");
        expect(goldAliasGuide).not.toContain("Copy https://raw.githubusercontent.com/");
        expect(snrGuide).toContain("Copy https://thenexttrade.app");
        expect(snrGuide).not.toContain("Copy https://script.google.com");
        expect(snrGuide).toContain("no license key required");
        expect(snrGuide).not.toContain("paste your License Key");
    });
});
