"use client";

import React, { useEffect, useState } from "react";
import {
    INITIAL_BALANCE,
    INITIAL_ENGINES,
    INITIAL_ENTRY_CONFIG,
    INITIAL_EQUITY_BASE,
    SNR_BIAS_STATES,
    SNR_MODULES,
    SnrBiasState,
    SnrEngineKey,
    SnrEnginesMap,
    SnrEntryConfigState,
    capModulePendings,
    rescanActiveModules,
    toggleModuleUnit,
} from "./snr-system-data";
import { SnrHeaderBar } from "./SnrHeaderBar";
import { SnrTelemetryBar } from "./SnrTelemetryBar";
import { SnrEngineGrid } from "./SnrEngineGrid";
import { SnrConfigDeck } from "./SnrConfigDeck";
import { SnrActionBar } from "./SnrActionBar";

export function SnrSystemMockPanel() {
    const [minimized, setMinimized] = useState(false);
    const [eaActive, setEaActive] = useState(true);
    const [bias, setBias] = useState<SnrBiasState>("CONFLICT");
    const [balance, setBalance] = useState(INITIAL_BALANCE);
    const [equityBase, setEquityBase] = useState(INITIAL_EQUITY_BASE);
    const [dailyPnl, setDailyPnl] = useState(0);
    const [dailyTrades, setDailyTrades] = useState(0);
    const [config, setConfig] = useState<SnrEntryConfigState>(INITIAL_ENTRY_CONFIG);
    const [engines, setEngines] = useState<SnrEnginesMap>(INITIAL_ENGINES);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    const parsedLot = Math.max(0.01, Number.parseFloat(config.baseLot) || 0.02);
    const units = Object.values(engines);
    const totalZones = units.reduce((s, u) => s + u.zones, 0);
    const openBuyCount = units.reduce((s, u) => s + u.openBuy, 0);
    const openSellCount = units.reduce((s, u) => s + u.openSell, 0);
    const pendBuyCount = units.reduce((s, u) => s + u.pendBuy, 0);
    const pendSellCount = units.reduce((s, u) => s + u.pendSell, 0);
    const totalFloat = units.reduce((s, u) => s + u.moduleFloat, 0);
    const openBuyLots = Number((openBuyCount * parsedLot).toFixed(2));
    const openSellLots = Number((openSellCount * parsedLot).toFixed(2));
    const totalLots = Number((openBuyLots + openSellLots).toFixed(2));

    useEffect(() => {
        if (!toastMsg) return;
        const timer = setTimeout(() => setToastMsg(null), 2200);
        return () => clearTimeout(timer);
    }, [toastMsg]);

    const handleToggleEngine = (key: SnrEngineKey) => setEngines((prev) => toggleModuleUnit(prev, key, config.maxPending));

    const handleConfigChange = (field: keyof SnrEntryConfigState, value: string) => {
        setConfig((c) => ({ ...c, [field]: value }));
        if (field !== "maxPending") return;
        const parsed = Number.parseInt(value, 10);
        if (!Number.isFinite(parsed) || parsed < 1) return;
        const clamped = Math.min(30, parsed);
        setEngines((prev) => {
            const next = { ...prev };
            for (const m of SNR_MODULES) {
                const u = prev[m.key];
                if (u.enabled) next[m.key] = { ...u, ...capModulePendings(u.pendBuy, u.pendSell, clamped) };
            }
            return next;
        });
    };

    const handleCycleBias = () => {
        const nextBias = SNR_BIAS_STATES[(SNR_BIAS_STATES.indexOf(bias) + 1) % SNR_BIAS_STATES.length];
        setBias(nextBias);
        setToastMsg(`H4/H1 Bias: ${nextBias}`);
    };

    const handleRescanChart = () => {
        if (!units.some((u) => u.enabled)) {
            setToastMsg("Enable a strategy module before rescanning");
            return;
        }
        setEngines((prev) => rescanActiveModules(prev, config.maxPending));
        setToastMsg("MT5 Rescan: Fresh Zones & Simulated Limit Fills Active");
    };

    const handleDeleteSide = (side: "BUY" | "SELL") => {
        const key = side === "BUY" ? "pendBuy" : "pendSell";
        const count = side === "BUY" ? pendBuyCount : pendSellCount;
        setEngines((prev) => {
            const next = { ...prev };
            for (const m of SNR_MODULES) next[m.key] = { ...prev[m.key], [key]: 0 };
            return next;
        });
        setToastMsg(`MT5: Deleted ${count} Pending ${side} Limit(s)`);
    };

    const handleCloseAll = () => {
        const openCount = openBuyCount + openSellCount;
        if (openCount > 0) {
            setBalance((prev) => Number((prev + totalFloat).toFixed(2)));
            setEquityBase((prev) => Number((prev + totalFloat).toFixed(2)));
            setDailyPnl((prev) => Number((prev + totalFloat).toFixed(2)));
            setDailyTrades((prev) => prev + openCount);
        }
        setEngines((prev) => {
            const next = { ...prev };
            for (const m of SNR_MODULES) next[m.key] = { ...prev[m.key], openBuy: 0, openSell: 0, moduleFloat: 0 };
            return next;
        });
        setToastMsg(`MT5: Closed ${openCount} Open Position(s)`);
    };

    return (
        <div
            data-testid="snr-system-mock-panel"
            className={`relative mx-auto w-full max-w-[540px] lg:w-[500px] xl:w-[540px] border border-[#b87300] bg-[#06090f] p-2.5 text-left tabular-nums text-[10px] text-white shadow-2xl shadow-black/60 lg:mx-0 ${
                minimized ? "self-start" : "h-full flex flex-col justify-between gap-2"
            }`}
        >
            {toastMsg && (
                <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap border border-[#ffd21f] bg-[#090d16]/95 px-3 py-1 text-[9.5px] font-bold text-[#ffd21f] shadow-lg">
                    {toastMsg}
                </div>
            )}
            <SnrHeaderBar minimized={minimized} onToggleMinimize={() => setMinimized((v) => !v)} />
            {!minimized && (
                <>
                    <SnrTelemetryBar
                        balance={balance} equity={equityBase + totalFloat} dailyPnl={dailyPnl}
                        totalFloat={totalFloat} totalLots={totalLots} eaActive={eaActive} bias={bias}
                        openBuyCount={openBuyCount} openSellCount={openSellCount}
                        openBuyLots={openBuyLots} openSellLots={openSellLots}
                        pendBuyCount={pendBuyCount} pendSellCount={pendSellCount}
                        onToggleEaActive={() => { setEaActive((v) => !v); setToastMsg(!eaActive ? "EA ACTIVE : ON" : "EA ACTIVE : OFF"); }}
                        onCycleBias={handleCycleBias}
                    />
                    <SnrEngineGrid engines={engines} totalZones={totalZones} dailyTrades={dailyTrades} onToggleEngine={handleToggleEngine} />
                    <SnrConfigDeck config={config} onChangeField={handleConfigChange} />
                    <SnrActionBar
                        onDeleteBuy={() => handleDeleteSide("BUY")} onDeleteSell={() => handleDeleteSide("SELL")}
                        onCloseAll={handleCloseAll} onRescanChart={handleRescanChart}
                    />
                </>
            )}
        </div>
    );
}
