import {
    isDemoTradingAccount,
    isLiveTradingPayload,
} from "@/lib/trading-account-classification";

export type CloudSyncAccountType = "REAL" | "DEMO";

export type AccountTradeModeSource = "MT5_NATIVE" | "SERVER_HEURISTIC" | string;

export interface CloudSyncAccountTypeInput {
    accountTradeMode?: string | number | null;
    accountTradeModeSource?: AccountTradeModeSource | null;
    server?: string | null;
    broker?: string | null;
}

const NON_LIVE_EXTRA_MARKERS = ["practice", "paper"];

function hasNonLiveMarker(value: string | null | undefined): boolean {
    const normalized = (value || "").toLowerCase();
    return NON_LIVE_EXTRA_MARKERS.some((marker) => normalized.includes(marker));
}

/**
 * Resolves REAL vs DEMO for Cloud Sync results.
 * - Any Demo/Trial/Contest/Evaluation/Practice/Paper marker in server or broker always yields DEMO.
 * - When the native MT5 bridge reports `MT5_NATIVE`, its broker-sourced REAL/DEMO flag is authoritative.
 * - For legacy payloads lacking `MT5_NATIVE` (which previously defaulted external accounts to DEMO
 *   because they were missing from local accounts.dat.json), classify by server/broker markers.
 */
export function resolveCloudSyncAccountType(
    input: CloudSyncAccountTypeInput
): CloudSyncAccountType {
    const { accountTradeMode, accountTradeModeSource, server, broker } = input;

    if (
        isDemoTradingAccount({ server, broker }) ||
        hasNonLiveMarker(server) ||
        hasNonLiveMarker(broker)
    ) {
        return "DEMO";
    }

    const source = String(accountTradeModeSource ?? "")
        .trim()
        .toUpperCase();

    if (source === "MT5_NATIVE") {
        return isLiveTradingPayload({
            accountTradeMode,
            server,
            broker,
        })
            ? "REAL"
            : "DEMO";
    }

    if (String(server ?? "").trim().length > 0) {
        return "REAL";
    }

    return isLiveTradingPayload({
        accountTradeMode,
        server,
        broker,
    })
        ? "REAL"
        : "DEMO";
}
