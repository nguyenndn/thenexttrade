import type { DashboardTourState } from "@/lib/onboarding/tour-state";

export interface WelcomeGuideModalState {
    seen: boolean;
    seenAt?: string;
}

export const DEFAULT_WELCOME_GUIDE_MODAL_STATE: WelcomeGuideModalState = {
    seen: false,
};

export function getWelcomeGuideModalState(
    settings: unknown
): WelcomeGuideModalState {
    const raw =
        settings && typeof settings === "object"
            ? (settings as Record<string, unknown>).welcomeGuideModal
            : undefined;

    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return { ...DEFAULT_WELCOME_GUIDE_MODAL_STATE };
    }

    const obj = raw as Record<string, unknown>;
    const seen = typeof obj.seen === "boolean" ? obj.seen : false;
    const seenAt = typeof obj.seenAt === "string" ? obj.seenAt : undefined;

    return {
        seen,
        ...(seenAt ? { seenAt } : {}),
    };
}

export interface ShouldShowWelcomeGuideModalParams {
    welcomeState: WelcomeGuideModalState;
    tourState: DashboardTourState;
    accountCount: number;
    tradeCount: number;
    isImpersonated?: boolean;
}

export function shouldShowWelcomeGuideModal({
    welcomeState,
    tourState,
    accountCount,
    tradeCount,
    isImpersonated = false,
}: ShouldShowWelcomeGuideModalParams): boolean {
    if (isImpersonated) return false;
    if (welcomeState.seen) return false;
    if (tourState.completed || tourState.views > 0) return false;
    if (accountCount > 0 || tradeCount > 0) return false;
    return true;
}
