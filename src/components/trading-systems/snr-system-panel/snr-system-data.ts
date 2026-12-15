export type SnrBiasState = "CONFLICT" | "H4:BULL H1:BULL" | "H4:BEAR H1:BEAR";

export type SnrEngineKey = "msnr" | "ote" | "snr" | "sd" | "qml";

export interface SnrEngineUnitState {
    enabled: boolean;
    zones: number;
    pendBuy: number;
    pendSell: number;
    openBuy: number;
    openSell: number;
    moduleFloat: number;
}

export interface SnrEntryConfigState {
    baseLot: string;
    slDist: string;
    rrRatio: string;
    minSpace: string;
    maxPending: string;
}

export interface SnrModulePreset {
    key: SnrEngineKey;
    label: string;
    zones: number;
    pendBuy: number;
    pendSell: number;
    fillOpenBuy: number;
    fillOpenSell: number;
    fillFloat: number;
}

export type SnrEnginesMap = Record<SnrEngineKey, SnrEngineUnitState>;

export const INITIAL_BALANCE = 102843.76;
export const INITIAL_EQUITY_BASE = 104310.89;

export const SNR_MODULES: readonly SnrModulePreset[] = [
    { key: "msnr", label: "MSNR", zones: 5, pendBuy: 2, pendSell: 3, fillOpenBuy: 1, fillOpenSell: 0, fillFloat: 18.4 },
    { key: "ote", label: "SMC/OTE", zones: 3, pendBuy: 1, pendSell: 2, fillOpenBuy: 0, fillOpenSell: 1, fillFloat: 24.6 },
    { key: "snr", label: "SNR", zones: 4, pendBuy: 2, pendSell: 2, fillOpenBuy: 1, fillOpenSell: 0, fillFloat: 12.5 },
    { key: "sd", label: "S&D", zones: 3, pendBuy: 2, pendSell: 1, fillOpenBuy: 0, fillOpenSell: 1, fillFloat: 15.0 },
    { key: "qml", label: "QML", zones: 2, pendBuy: 1, pendSell: 1, fillOpenBuy: 1, fillOpenSell: 0, fillFloat: 9.5 },
];

export const INITIAL_ENGINES: SnrEnginesMap = {
    msnr: { enabled: true, zones: 5, pendBuy: 2, pendSell: 3, openBuy: 0, openSell: 0, moduleFloat: 0 },
    ote: { enabled: true, zones: 3, pendBuy: 1, pendSell: 2, openBuy: 0, openSell: 0, moduleFloat: 0 },
    snr: { enabled: false, zones: 0, pendBuy: 0, pendSell: 0, openBuy: 0, openSell: 0, moduleFloat: 0 },
    sd: { enabled: false, zones: 0, pendBuy: 0, pendSell: 0, openBuy: 0, openSell: 0, moduleFloat: 0 },
    qml: { enabled: false, zones: 0, pendBuy: 0, pendSell: 0, openBuy: 0, openSell: 0, moduleFloat: 0 },
};

export const INITIAL_ENTRY_CONFIG: SnrEntryConfigState = {
    baseLot: "0.02",
    slDist: "5.00",
    rrRatio: "2.00",
    minSpace: "3.50",
    maxPending: "6",
};

export const SNR_BIAS_STATES: readonly SnrBiasState[] = [
    "CONFLICT",
    "H4:BULL H1:BULL",
    "H4:BEAR H1:BEAR",
];

export function parseMaxPending(raw: string): number {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return 6;
    return Math.min(30, parsed);
}

export function capModulePendings(
    pendBuy: number,
    pendSell: number,
    maxPending: number
): { pendBuy: number; pendSell: number } {
    let buy = Math.max(0, pendBuy);
    let sell = Math.max(0, pendSell);
    while (buy + sell > maxPending) {
        if (sell >= buy && sell > 0) sell -= 1;
        else if (buy > 0) buy -= 1;
        else break;
    }
    return { pendBuy: buy, pendSell: sell };
}

export function toggleModuleUnit(prev: SnrEnginesMap, key: SnrEngineKey, maxPendingRaw: string): SnrEnginesMap {
    const current = prev[key];
    if (current.enabled) {
        return { ...prev, [key]: { ...current, enabled: false, zones: 0, pendBuy: 0, pendSell: 0 } };
    }
    const meta = SNR_MODULES.find((m) => m.key === key)!;
    const capped = capModulePendings(meta.pendBuy, meta.pendSell, parseMaxPending(maxPendingRaw));
    return { ...prev, [key]: { ...current, enabled: true, zones: meta.zones, ...capped } };
}

export function rescanActiveModules(prev: SnrEnginesMap, maxPendingRaw: string): SnrEnginesMap {
    const maxPend = parseMaxPending(maxPendingRaw);
    const next = { ...prev };
    for (const m of SNR_MODULES) {
        if (!prev[m.key].enabled) continue;
        const capped = capModulePendings(m.pendBuy, m.pendSell, maxPend);
        next[m.key] = {
            enabled: true,
            zones: m.zones,
            ...capped,
            openBuy: m.fillOpenBuy,
            openSell: m.fillOpenSell,
            moduleFloat: m.fillFloat,
        };
    }
    return next;
}

export function formatUsdAmount(value: number): string {
    return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatSignedDollar(value: number): string {
    if (!Number.isFinite(value) || Object.is(value, -0) || value === 0) return "+$0.00";
    return value > 0 ? `+$${value.toFixed(2)}` : `-$${Math.abs(value).toFixed(2)}`;
}

export function computeTpTargetSummary(slDist: string, rrRatio: string): { tpDollar: string; rrFormatted: string } {
    const sl = Number.parseFloat(slDist);
    const rr = Number.parseFloat(rrRatio);
    const validSl = Number.isFinite(sl) && sl >= 0 ? sl : 0;
    const validRr = Number.isFinite(rr) && rr >= 0 ? rr : 0;
    return { tpDollar: (validSl * validRr).toFixed(2), rrFormatted: validRr.toFixed(2) };
}
