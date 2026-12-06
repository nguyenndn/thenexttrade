import { describe, it, expect } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { SpreadsheetComparisonSection } from "./SpreadsheetComparisonSection";
import { StartByGoalSection } from "./StartByGoalSection";
import { TradeJournalPreviewSection } from "./TradeJournalPreviewSection";
import { BrokerRankingsSection } from "./BrokerRankingsSection";
import { HomeFAQSection } from "./HomeFAQSection";
import { AboutUsSection } from "./AboutUsSection";
import { WorkflowConsolePreview } from "./journal-preview/WorkflowConsolePreview";
import { WORKFLOW_STEPS } from "./journal-preview/journal-preview-steps";

describe("HomeSections SSR Suite (Modular Sections Verification)", () => {
    describe("1. SpreadsheetComparisonSection", () => {
        it("renders core capital preservation contrast and essence cards", () => {
            const html = renderToString(<SpreadsheetComparisonSection isLoggedIn={false} />);

            // Header contrast (single-line desktop lock)
            expect(html).toContain("Spreadsheets log history.");
            expect(html).toContain("TheNextTrade protects your capital.");
            expect(html).toContain("lg:whitespace-nowrap");
            expect(html).toContain("Excel tells you that you lost money on Thursday.");

            // 4 Essence Cards
            expect(html).toContain("Zero Manual Entry");
            expect(html).toContain("Tilt &amp; Leak Radar");
            expect(html).toContain("Playbooks &amp; Rulebook");
            expect(html).toContain("10-Trade Sprints");

            // Comparison Table (Excel & CSV Imports vs Proprietary Cloud Sync)
            expect(html).toContain("Excel &amp; Manual CSV Journals");
            expect(html).toContain("TheNextTrade OS");
            expect(html).toContain("45 mins wasted copy-pasting MT5 tickets into Excel");
            expect(html).toContain("Clunky CSV/HTML file imports that break formatting");
            expect(html).toContain("Proprietary MT5 Cloud Sync — sync in 1 click from mobile or web (no VPS needed)");
            expect(html).toContain("28 SMC, ICT &amp; Price Action playbooks + auditable rule checklists &amp; A+ setup compliance rates");

            // Logged-out CTA
            expect(html).toContain("Start Free Journal");
            expect(html).toContain('href="/auth/signup?source=feature_comparison"');
        });

        it("switches CTA button to Open My Journal when user is logged in", () => {
            const html = renderToString(<SpreadsheetComparisonSection isLoggedIn={true} />);
            expect(html).toContain("Open My Journal");
            expect(html).toContain('href="/dashboard"');
        });
    });

    describe("2. TradeJournalPreviewSection", () => {
        it.each([0, 1, 2, 3])("mounts only the selected preview content for step %i", (activeStep) => {
            const html = renderToString(
                <WorkflowConsolePreview
                    steps={WORKFLOW_STEPS}
                    activeStep={activeStep}
                    onSelectStep={() => {}}
                />
            );
            const document = new DOMParser().parseFromString(html, "text/html");
            const panel = document.querySelector('[role="tabpanel"]');
            const contentMarkers = ["Trade Manager EA", "Strategy Templates (28)", "Equity Curve", "High Priority Rule Fix"];

            expect(document.querySelectorAll('[role="tabpanel"]')).toHaveLength(1);
            contentMarkers.forEach((marker, index) => {
                expect(panel?.textContent?.includes(marker)).toBe(index === activeStep);
            });
        });

        it("renders Strategy Library schematics and 1-Click Clone preview on step 1", () => {
            const html = renderToString(
                <WorkflowConsolePreview
                    steps={WORKFLOW_STEPS}
                    activeStep={1}
                    onSelectStep={() => {}}
                />
            );

            expect(html).toContain("Strategy Templates (28)");
            expect(html).toContain("1-Click Clone");
            expect(html).toContain("<svg");
        });

        it("renders workflow steps and live MT5 EA stream preview", () => {
            const loggedOutHtml = renderToString(<TradeJournalPreviewSection isLoggedIn={false} />);

            expect(loggedOutHtml).toContain("From raw MT5 execution to");
            expect(loggedOutHtml).toContain("funded consistency");
            expect(loggedOutHtml).toContain("Zero manual journaling. Connect your MT5 account");

            // Workflow Step items
            expect(loggedOutHtml).toContain("1. Sync Your Trades");
            expect(loggedOutHtml).toContain("2. Strategy Library");
            expect(loggedOutHtml).toContain("3. Audit Playbooks &amp; Leaks");
            expect(loggedOutHtml).toContain("4. Execute The Fix");

            // Footer sample mode note without top SAMPLE TELEMETRY header pill
            expect(loggedOutHtml).not.toContain("SAMPLE TELEMETRY");
            expect(loggedOutHtml).toContain("Illustrative sample data");
            expect(loggedOutHtml).toContain("1-Click Sample Mode");

            // Console Preview elements
            expect(loggedOutHtml).toContain("Trade Manager EA");
            expect(loggedOutHtml).toContain("Vantage Live Server");
            expect(loggedOutHtml).toContain("XAUUSD");
            expect(loggedOutHtml).toContain("EURUSD");
            expect(loggedOutHtml).toContain("Works with almost any MT5 broker");
            expect(loggedOutHtml).toContain("+1,000 MT5 Servers");
            expect(loggedOutHtml).toContain("100% Real-time");

            // Logged-out CTA
            expect(loggedOutHtml).toContain("Start Free Journal");
            expect(loggedOutHtml).toContain('href="/auth/signup?source=home_product_preview"');
            expect(loggedOutHtml).toContain("View Setup Path");
            expect(loggedOutHtml).toContain('href="/get-started"');
        });

        it("renders Go to Dashboard CTA when logged in", () => {
            const loggedInHtml = renderToString(<TradeJournalPreviewSection isLoggedIn={true} />);
            expect(loggedInHtml).toContain("Go to Dashboard");
            expect(loggedInHtml).toContain('href="/dashboard"');
        });

        it("enforces single-line mobile step titles without mini badges and clean unnumbered console tabs", () => {
            const html = renderToString(<TradeJournalPreviewSection isLoggedIn={false} />);
            const doc = new DOMParser().parseFromString(html, "text/html");

            const stepTablist = doc.querySelector('[aria-label="Trading workflow steps"]');
            expect(stepTablist).not.toBeNull();
            const headings = stepTablist?.querySelectorAll("h4") ?? [];
            expect(headings).toHaveLength(4);
            headings.forEach((h4) => {
                expect(h4.className).toContain("whitespace-nowrap");
                expect(h4.className).toContain("truncate");
                const pill = h4.closest("button")?.querySelector("span.rounded-full");
                expect(pill).toBeNull();
            });

            const consoleTablist = doc.querySelector('[aria-label="Workflow preview view tabs"]');
            expect(consoleTablist).not.toBeNull();
            expect(consoleTablist?.className).toContain("order-last");
            expect(consoleTablist?.className).toContain("w-full");
            expect(consoleTablist?.className).toContain("sm:w-auto");

            const consoleTabs = consoleTablist?.querySelectorAll('[role="tab"]') ?? [];
            expect(consoleTabs).toHaveLength(4);
            consoleTabs.forEach((tab, index) => {
                expect(tab.className).toContain("grow");
                expect(tab.className).toContain("basis-auto");
                expect(tab.className).toContain("whitespace-nowrap");
                expect(tab.textContent?.trim()).toBe(WORKFLOW_STEPS[index]?.tag);
            });
        });
    });

    describe("3. BrokerRankingsSection", () => {
        it("renders partner broker rankings and CFD/Crypto tabs", () => {
            const html = renderToString(<BrokerRankingsSection />);

            expect(html).toContain("Partner");
            expect(html).toContain("Brokers");
            expect(html).toContain("CFD Brokers");
            expect(html).toContain("Crypto Exchanges");
            expect(html).toContain("Compare all");
            expect(html).toContain('href="/brokers?tab=brokers"');
        });
    });

    describe("4. HomeFAQSection", () => {
        it("renders schema.org FAQPage structured data and FAQ categories", () => {
            const html = renderToString(<HomeFAQSection />);

            // Structured data script tag
            expect(html).toContain('type="application/ld+json"');
            expect(html).toContain('"@type":"FAQPage"');

            // Headings and Accordion sections
            expect(html).toContain("Frequently Asked");
            expect(html).toContain("Questions");
            expect(html).toContain("About TheNextTrade");
            expect(html).toContain("Platform &amp; Systems");

            // View all FAQs link
            expect(html).toContain("View all FAQs");
            expect(html).toContain('href="/faq"');
        });
    });

    describe("5. AboutUsSection", () => {
        it("renders founder story, capital protection thesis, and action buttons", () => {
            const html = renderToString(<AboutUsSection />);

            // Story copy
            expect(html).toContain("Hard lessons from blown accounts,");
            expect(html).toContain("engineered to protect your capital.");
            expect(html).toContain("manual discipline always breaks under market pressure");

            // Quote block
            expect(html).toContain("Stop relying on memory and willpower. Build a system that makes discipline inevitable.");

            // CTAs
            expect(html).toContain("Read My Story");
            expect(html).toContain('href="/about"');
            expect(html).toContain("Create Free Account");
            expect(html).toContain('href="/auth/signup"');
            expect(html).toContain("Join Telegram");

            // Trust strip
            expect(html).toContain("Free account");
            expect(html).toContain("Setup in minutes");
            expect(html).toContain("Official community");
        });

        it("switches strip CTA to Open My Journal when user is logged in", () => {
            const html = renderToString(<AboutUsSection isLoggedIn={true} />);
            expect(html).toContain("Jump back into your journal");
            expect(html).toContain("Open My Journal");
            expect(html).toContain('href="/dashboard"');
        });
    });

    describe("6. StartByGoalSection", () => {
        it("renders all 4 independent ecosystem cards without small category eyebrow labels", () => {
            const html = renderToString(<StartByGoalSection isLoggedIn={false} />);

            expect(html).toContain("More than a journal.");
            expect(html).toContain("real MT5 execution.");
            expect(html).not.toContain("STEP 01");
            expect(html).not.toContain("SELF-ASSESSMENT");

            expect(html).toContain("Trading Style Audit");
            expect(html).toContain("Risk &amp; Lot Calculators");
            expect(html).toContain("MT5 Trading Systems");
            expect(html).toContain("Partner Pro Access");

            expect(html).toContain("Take 3-Min Audit");
            expect(html).toContain('href="/trading-style"');
            expect(html).toContain("Open 17 Calculators");
            expect(html).toContain('href="/tools"');
            expect(html).toContain("Explore MT5 EAs");
            expect(html).toContain('href="/trading-systems"');
            expect(html).toContain("See Partner Brokers");
            expect(html).toContain('href="/brokers"');
            expect(html).not.toContain("$0 Software Fee");
        });
    });
});
