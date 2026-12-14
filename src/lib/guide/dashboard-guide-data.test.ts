import { describe, expect, it } from "vitest";
import {
    DASHBOARD_FLOW_STAGES,
    DASHBOARD_GUIDE_FAQS,
    DASHBOARD_GUIDE_MAP,
    DASHBOARD_GUIDE_MODULES,
    TRADER_ROUTINES,
    isValidGuideModuleId,
    resolveGuideModuleForPath,
} from "./dashboard-guide-data";
import type { GuideModuleId, GuideReplayPanel } from "./dashboard-guide-types";

const EXPECTED_MODULE_IDS: GuideModuleId[] = [
    "dashboard",
    "accounts",
    "journal",
    "strategies",
    "analytics",
    "academy",
    "leaderboard",
    "trading-systems",
    "loyalty",
    "header-tools",
    "settings",
];

const BANNED_AI_TERMS = [
    "telemetry",
    "unlock your potential",
    "elevate your trading",
    "your next move",
    "empowering traders",
    "seamlessly",
    "seamlessly integrate",
    "deep dive",
    "deep-dive",
    "delve into",
    "master the art",
    "master the craft",
    "master the markets",
    "brutal clarity",
    "cold risk math",
    "repeatable process",
    "behavioral leak",
    "behavioral leak radar",
    "actionable insights",
    "frictionless",
    "institutional-grade",
    "cutting-edge",
    "supercharge",
    "revolutionize",
    "game-changer",
    "game-changing",
    "beacon of hope",
    "a testament to",
    "holistic",
    "ecosystem",
    "streamline",
    "curated trades",
    "account scope",
    "heartbeat",
    "schematic",
    "guardrails",
    "fix leaks",
    "webrequest whitelist",
    "compliance metrics",
    "drawdown",
];

function panelsOverlap(a: GuideReplayPanel, b: GuideReplayPanel): boolean {
    const separatedX = a.x + a.w <= b.x || b.x + b.w <= a.x;
    const separatedY = a.y + a.h <= b.y || b.y + b.h <= a.y;
    return !(separatedX || separatedY);
}

describe("dashboard-guide-data", () => {
    it("covers all 11 expected modules in DASHBOARD_GUIDE_MODULES and DASHBOARD_GUIDE_MAP", () => {
        expect(DASHBOARD_GUIDE_MODULES).toHaveLength(EXPECTED_MODULE_IDS.length);

        const actualIds = DASHBOARD_GUIDE_MODULES.map((m) => m.id);
        expect(new Set(actualIds).size).toBe(EXPECTED_MODULE_IDS.length);

        for (const id of EXPECTED_MODULE_IDS) {
            expect(actualIds).toContain(id);
            expect(DASHBOARD_GUIDE_MAP[id]).toBeDefined();
            expect(DASHBOARD_GUIDE_MAP[id].id).toBe(id);
        }
    });

    it("validates isValidGuideModuleId for valid and invalid inputs", () => {
        for (const id of EXPECTED_MODULE_IDS) {
            expect(isValidGuideModuleId(id)).toBe(true);
        }
        expect(isValidGuideModuleId(null)).toBe(false);
        expect(isValidGuideModuleId("")).toBe(false);
        expect(isValidGuideModuleId("unknown-module")).toBe(false);
        expect(isValidGuideModuleId("toString")).toBe(false);
    });

    it("resolves dashboard paths accurately with resolveGuideModuleForPath", () => {
        expect(resolveGuideModuleForPath("/dashboard").id).toBe("dashboard");
        expect(resolveGuideModuleForPath("/dashboard/guide").id).toBe("dashboard");
        expect(resolveGuideModuleForPath("/dashboard/guide?tab=menus").id).toBe(
            "dashboard"
        );
        expect(resolveGuideModuleForPath(null).id).toBe("dashboard");
        expect(resolveGuideModuleForPath("/unknown").id).toBe("dashboard");

        expect(resolveGuideModuleForPath("/dashboard/accounts").id).toBe("accounts");
        expect(resolveGuideModuleForPath("/dashboard/journal").id).toBe("journal");
        expect(resolveGuideModuleForPath("/dashboard/strategies").id).toBe(
            "strategies"
        );
        expect(resolveGuideModuleForPath("/dashboard/rules").id).toBe("strategies");
        expect(resolveGuideModuleForPath("/dashboard/strategies/templates/foo").id).toBe(
            "strategies"
        );

        expect(resolveGuideModuleForPath("/dashboard/analytics").id).toBe("analytics");
        expect(resolveGuideModuleForPath("/dashboard/sessions").id).toBe("analytics");
        expect(resolveGuideModuleForPath("/dashboard/intelligence").id).toBe(
            "analytics"
        );
        expect(resolveGuideModuleForPath("/dashboard/reports").id).toBe("analytics");
        expect(resolveGuideModuleForPath("/dashboard/reports/weekly").id).toBe(
            "analytics"
        );

        expect(resolveGuideModuleForPath("/dashboard/academy").id).toBe("academy");
        expect(resolveGuideModuleForPath("/dashboard/learning").id).toBe("academy");
        expect(resolveGuideModuleForPath("/dashboard/leaderboard").id).toBe(
            "leaderboard"
        );
        expect(resolveGuideModuleForPath("/dashboard/trading-systems").id).toBe(
            "trading-systems"
        );
        expect(resolveGuideModuleForPath("/dashboard/loyalty").id).toBe("loyalty");
        expect(resolveGuideModuleForPath("/dashboard/search").id).toBe("header-tools");
        expect(resolveGuideModuleForPath("/dashboard/notifications").id).toBe(
            "header-tools"
        );
        expect(resolveGuideModuleForPath("/dashboard/settings").id).toBe("settings");
        expect(resolveGuideModuleForPath("/dashboard/settings/feedback").id).toBe(
            "settings"
        );
    });

    it("enforces non-empty sections and valid replayScene panels and steps for every module", () => {
        for (const mod of DASHBOARD_GUIDE_MODULES) {
            expect(mod.title.trim().length).toBeGreaterThan(0);
            expect(mod.shortTitle.trim().length).toBeGreaterThan(0);
            expect(mod.summary.trim().length).toBeGreaterThan(0);
            expect(mod.whatItShows.length).toBeGreaterThanOrEqual(2);
            expect(mod.benefits.length).toBeGreaterThanOrEqual(2);
            expect(mod.steps.length).toBeGreaterThanOrEqual(3);
            expect(mod.controls.length).toBeGreaterThanOrEqual(3);
            expect(mod.connections.length).toBeGreaterThanOrEqual(2);

            const { panels, steps, topBarTitle, topBarBadge } = mod.replayScene;
            expect(topBarTitle.trim().length).toBeGreaterThan(0);
            expect(topBarBadge.trim().length).toBeGreaterThan(0);
            expect(panels.length).toBeGreaterThanOrEqual(3);
            expect(panels.length).toBeLessThanOrEqual(5);
            expect(steps).toHaveLength(4);

            const panelIds = new Set<string>();
            for (const panel of panels) {
                expect(panel.x).toBeGreaterThanOrEqual(102);
                expect(panel.y).toBeGreaterThanOrEqual(8);
                expect(panel.w).toBeGreaterThan(0);
                expect(panel.h).toBeGreaterThan(0);
                expect(panel.x + panel.w).toBeLessThanOrEqual(548);
                expect(panel.y + panel.h).toBeLessThanOrEqual(238);
                expect(panelIds.has(panel.id)).toBe(false);
                panelIds.add(panel.id);
            }

            // Ensure panels do not overlap
            for (let i = 0; i < panels.length; i++) {
                for (let j = i + 1; j < panels.length; j++) {
                    expect(panelsOverlap(panels[i], panels[j])).toBe(false);
                }
            }

            for (const step of steps) {
                expect(panelIds.has(step.targetId)).toBe(true);
                expect(step.cursorX).toBeGreaterThanOrEqual(0);
                expect(step.cursorX).toBeLessThanOrEqual(560);
                expect(step.cursorY).toBeGreaterThanOrEqual(0);
                expect(step.cursorY).toBeLessThanOrEqual(246);
                expect(step.calloutText.trim().length).toBeGreaterThan(0);
                expect(step.activePill.trim().length).toBeGreaterThan(0);
            }
        }
    });

    it("provides 3 flow stages, 2 trader routines, and 10-12 practical FAQs", () => {
        expect(DASHBOARD_FLOW_STAGES).toHaveLength(3);
        const mappedIds = DASHBOARD_FLOW_STAGES.flatMap((s) => s.moduleIds);
        for (const id of EXPECTED_MODULE_IDS) {
            expect(mappedIds).toContain(id);
        }

        expect(TRADER_ROUTINES).toHaveLength(2);
        for (const routine of TRADER_ROUTINES) {
            expect(routine.steps.length).toBeGreaterThanOrEqual(3);
            for (const step of routine.steps) {
                expect(isValidGuideModuleId(step.moduleId)).toBe(true);
            }
        }

        expect(DASHBOARD_GUIDE_FAQS.length).toBeGreaterThanOrEqual(10);
        expect(DASHBOARD_GUIDE_FAQS.length).toBeLessThanOrEqual(12);
        expect(
            DASHBOARD_GUIDE_FAQS.some(
                (faq) => faq.actionHref === "/dashboard/settings/feedback"
            )
        ).toBe(true);
    });

    it("contains zero banned AI-slop terms across modules, routines, flow stages, and FAQs", () => {
        const serialized = JSON.stringify({
            DASHBOARD_GUIDE_MODULES,
            DASHBOARD_FLOW_STAGES,
            TRADER_ROUTINES,
            DASHBOARD_GUIDE_FAQS,
        }).toLowerCase();

        for (const term of BANNED_AI_TERMS) {
            expect(serialized).not.toContain(term);
        }
        expect(serialized).not.toContain("—");
    });

    it("enforces product accuracy across trading-systems, accounts, header-tools, dashboard, and journal", () => {
        const guideText = JSON.stringify({
            DASHBOARD_GUIDE_MODULES,
            DASHBOARD_GUIDE_FAQS,
        });
        const guideTextLower = guideText.toLowerCase();

        expect(guideTextLower).not.toContain("ai chart analysis");
        expect(guideTextLower).not.toContain("mt5 expert advisors");
        expect(guideTextLower).not.toContain("up to 3 trading accounts");
        expect(guideTextLower).not.toContain("up to 3 connected accounts");
        expect(guideTextLower).not.toContain("removes the 3-account free cap");
        expect(guideTextLower).not.toContain("remove the 3-account free cap");

        const tradingSystemsText = JSON.stringify(
            DASHBOARD_GUIDE_MAP["trading-systems"]
        );
        expect(tradingSystemsText).toContain("Expert Advisor");
        expect(tradingSystemsText).toContain("Indicators");
        expect(tradingSystemsText).toContain("Authorized MT5 Accounts");

        const journalText = JSON.stringify(DASHBOARD_GUIDE_MAP.journal);
        expect(journalText).toContain("Share Trade");

        const headerTools = DASHBOARD_GUIDE_MAP["header-tools"];
        expect(
            headerTools.replayScene.panels.some((p) => p.id === "sample-toggle")
        ).toBe(false);
        expect(JSON.stringify(headerTools)).not.toContain(
            "Preview with Sample Data"
        );

        expect(
            DASHBOARD_GUIDE_MAP.dashboard.controls.some(
                (c) => c.label === "Add Widget"
            )
        ).toBe(true);

        const accountsTextLower = JSON.stringify(
            DASHBOARD_GUIDE_MAP.accounts
        ).toLowerCase();
        expect(accountsTextLower).toContain("exness");
        expect(accountsTextLower).toContain("automatic approval");
        expect(accountsTextLower).toContain("last 30 days");
        expect(accountsTextLower).toContain("all time");

        const partnerFaq = DASHBOARD_GUIDE_FAQS.find(
            (faq) => faq.id === "faq-partner-ib-pro"
        );
        expect(partnerFaq).toBeDefined();
        expect(partnerFaq?.answer.toLowerCase()).toContain("exness");
        expect(partnerFaq?.answer.toLowerCase()).toContain("vantage");
        expect(partnerFaq?.answer.toLowerCase()).toContain("vt markets");
        expect(partnerFaq?.answer.toLowerCase()).toContain("ultima markets");
        expect(partnerFaq?.answer.toLowerCase()).toContain("automatic approval");
        expect(partnerFaq?.answer.toLowerCase()).toContain("partner api");

        const trialFaq = DASHBOARD_GUIDE_FAQS.find(
            (faq) => faq.id === "faq-7-day-trial"
        );
        expect(trialFaq).toBeDefined();
        const trialAnswerLower = trialFaq?.answer.toLowerCase() ?? "";
        expect(trialAnswerLower).toContain("3 connected mt5 account");
        expect(trialAnswerLower).toContain("trade manager ea");
        expect(trialAnswerLower).toContain("edge leak detector");
        expect(trialAnswerLower).toContain("rule violation tracker");
        expect(trialAnswerLower).toContain("ai weekly coach");
        expect(trialAnswerLower).toContain("cognitive bias profiler");
        expect(trialAnswerLower).toContain("vip telegram");

        const freeLimitFaq = DASHBOARD_GUIDE_FAQS.find(
            (faq) => faq.id === "faq-free-account-limit"
        );
        expect(freeLimitFaq).toBeDefined();
        const freeLimitAnswerLower = freeLimitFaq?.answer.toLowerCase() ?? "";
        expect(freeLimitAnswerLower).toContain("free & 7-day trial both support up to 3 connected mt5 accounts");
        expect(freeLimitAnswerLower).toContain("unlimited live accounts");

        const zeroTradesFaq = DASHBOARD_GUIDE_FAQS.find(
            (faq) => faq.id === "faq-zero-trades-sync"
        );
        expect(zeroTradesFaq).toBeDefined();
        expect(zeroTradesFaq?.category).toBe("sync");
        expect(zeroTradesFaq?.answer.toLowerCase()).toContain("last 30 days");
        expect(zeroTradesFaq?.answer.toLowerCase()).toContain("all time");
    });

    it("matches real top toolbar order and compact button widths across all 11 replayScenes", () => {
        const accountsPanels = DASHBOARD_GUIDE_MAP.accounts.replayScene.panels;
        const tradeSync = accountsPanels.find((p) => p.id === "trade-sync-btn");
        const syncHealth = accountsPanels.find((p) => p.id === "sync-health-btn");
        const addAccount = accountsPanels.find((p) => p.id === "add-account");
        expect(tradeSync).toBeDefined();
        expect(syncHealth).toBeDefined();
        expect(addAccount).toBeDefined();
        expect(tradeSync!.x).toBeLessThan(syncHealth!.x);
        expect(syncHealth!.x).toBeLessThan(addAccount!.x);

        const dashboardPanels = DASHBOARD_GUIDE_MAP.dashboard.replayScene.panels;
        const editGrid = dashboardPanels.find((p) => p.id === "edit-grid");
        const accountFilter = dashboardPanels.find((p) => p.id === "account-filter");
        const dateFilter = dashboardPanels.find((p) => p.id === "date-filter");
        expect(editGrid).toBeDefined();
        expect(accountFilter).toBeDefined();
        expect(dateFilter).toBeDefined();
        expect(editGrid!.x).toBeLessThan(accountFilter!.x);
        expect(accountFilter!.x).toBeLessThan(dateFilter!.x);

        for (const mod of DASHBOARD_GUIDE_MODULES) {
            for (const panel of mod.replayScene.panels) {
                if (panel.kind === "button") {
                    expect(panel.w).toBeLessThanOrEqual(72);
                }
                if (panel.kind === "input") {
                    expect(panel.w).toBeLessThanOrEqual(124);
                }
            }
        }
    });
});
