import type { SystemData } from "./trading-systems/types";
import { GOLDSCALPERNINJA_SYSTEM_DATA } from "./trading-systems/goldscalperninja";
import { TRADE_MANAGER_SYSTEM_DATA } from "./trading-systems/trade-manager";
import { SHADOW_MATRIX_SYSTEM_DATA } from "./trading-systems/shadow-matrix";
import { SNR_SYSTEM_DATA } from "./trading-systems/snr-system";

export type {
    SystemParameter,
    SystemFaq,
    SystemMetrics,
    SystemFunction,
    SystemSetupStep,
    SystemRiskControl,
    SystemSpecHighlight,
    SystemData,
} from "./trading-systems/types";

export const TRADING_SYSTEMS_DATA: SystemData[] = [
    GOLDSCALPERNINJA_SYSTEM_DATA,
    TRADE_MANAGER_SYSTEM_DATA,
    SHADOW_MATRIX_SYSTEM_DATA,
    SNR_SYSTEM_DATA,
];

export function getSystemBySlug(slug: string): SystemData | undefined {
    const normalized = slug.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (
        normalized === "goldscalperninja" ||
        normalized === "goldscalperninjaea" ||
        normalized === "gsnea"
    ) {
        return TRADING_SYSTEMS_DATA.find(
            (s) => s.slug === "goldscalperninja"
        );
    }
    if (normalized === "gsntrademanager") {
        return TRADING_SYSTEMS_DATA.find((s) => s.slug === "trade-manager");
    }
    if (normalized === "gsnsnrsystem") {
        return TRADING_SYSTEMS_DATA.find((s) => s.slug === "snr-system");
    }
    if (
        normalized === "gsnphoenixgrid" ||
        normalized === "gsnshadowmatrix" ||
        normalized === "gsnshadownmatrix" ||
        normalized === "shadowmatrix" ||
        normalized === "shadownmatrix"
    ) {
        return TRADING_SYSTEMS_DATA.find(
            (s) => s.slug === "shadow-matrix"
        );
    }
    return TRADING_SYSTEMS_DATA.find(
        (s) => s.slug.toLowerCase().replace(/[^a-z0-9]/g, "") === normalized
    );
}

export function getCanonicalSystemPageSlug(slug: string): string {
    const matched = getSystemBySlug(slug);
    return matched ? matched.slug : slug.trim().toLowerCase();
}
