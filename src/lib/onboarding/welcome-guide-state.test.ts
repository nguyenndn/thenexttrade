import { describe, it, expect } from "vitest";
import {
    DEFAULT_WELCOME_GUIDE_MODAL_STATE,
    getWelcomeGuideModalState,
    shouldShowWelcomeGuideModal,
} from "./welcome-guide-state";

describe("welcome-guide-state", () => {
    it("returns default state for missing or malformed settings", () => {
        expect(getWelcomeGuideModalState(undefined)).toEqual(
            DEFAULT_WELCOME_GUIDE_MODAL_STATE
        );
        expect(getWelcomeGuideModalState(null)).toEqual(
            DEFAULT_WELCOME_GUIDE_MODAL_STATE
        );
        expect(
            getWelcomeGuideModalState({ welcomeGuideModal: "invalid" })
        ).toEqual(DEFAULT_WELCOME_GUIDE_MODAL_STATE);
        expect(
            getWelcomeGuideModalState({ welcomeGuideModal: ["bad"] })
        ).toEqual(DEFAULT_WELCOME_GUIDE_MODAL_STATE);
    });

    it("parses valid persisted welcomeGuideModal state", () => {
        expect(
            getWelcomeGuideModalState({
                welcomeGuideModal: {
                    seen: true,
                    seenAt: "2026-12-10T10:00:00.000Z",
                },
            })
        ).toEqual({
            seen: true,
            seenAt: "2026-12-10T10:00:00.000Z",
        });
    });

    it("shows modal only for brand-new users with no prior tour, accounts, or trades", () => {
        const freshBase = {
            welcomeState: { seen: false },
            tourState: { completed: false, views: 0 },
            accountCount: 0,
            tradeCount: 0,
            isImpersonated: false,
        };

        expect(shouldShowWelcomeGuideModal(freshBase)).toBe(true);
        expect(
            shouldShowWelcomeGuideModal({ ...freshBase, isImpersonated: true })
        ).toBe(false);
        expect(
            shouldShowWelcomeGuideModal({
                ...freshBase,
                welcomeState: { seen: true },
            })
        ).toBe(false);
        expect(
            shouldShowWelcomeGuideModal({
                ...freshBase,
                tourState: { completed: true, views: 0 },
            })
        ).toBe(false);
        expect(
            shouldShowWelcomeGuideModal({
                ...freshBase,
                tourState: { completed: false, views: 1 },
            })
        ).toBe(false);
        expect(
            shouldShowWelcomeGuideModal({ ...freshBase, accountCount: 1 })
        ).toBe(false);
        expect(
            shouldShowWelcomeGuideModal({ ...freshBase, tradeCount: 3 })
        ).toBe(false);
    });
});
