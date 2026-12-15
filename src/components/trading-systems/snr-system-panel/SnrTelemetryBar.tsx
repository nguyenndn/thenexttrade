"use client";

import React from "react";
import { Button } from "@/components/ui/Button";
import { SnrBiasState, formatSignedDollar, formatUsdAmount } from "./snr-system-data";

interface SnrTelemetryBarProps {
    balance: number;
    equity: number;
    dailyPnl: number;
    totalFloat: number;
    totalLots: number;
    eaActive: boolean;
    bias: SnrBiasState;
    openBuyCount: number;
    openSellCount: number;
    openBuyLots: number;
    openSellLots: number;
    pendBuyCount: number;
    pendSellCount: number;
    onToggleEaActive: () => void;
    onCycleBias: () => void;
}

const LEFT_INFO_ROWS = [
    ["Broker :", "Startrader Financial.."],
    ["Spread :", "1702 pts"],
    ["Account :", "DEMO | 1:500"],
] as const;

export function SnrTelemetryBar(props: SnrTelemetryBarProps) {
    const { balance, equity, dailyPnl, totalFloat, totalLots, eaActive, bias } = props;
    const { openBuyCount, openSellCount, openBuyLots, openSellLots, pendBuyCount, pendSellCount } = props;
    const biasColor =
        bias === "H4:BULL H1:BULL" ? "text-[#00e676]" : bias === "H4:BEAR H1:BEAR" ? "text-[#ff4d4f]" : "text-[#f59e0b]";
    const kpiCards = [
        { label: "PnL Today", value: formatSignedDollar(dailyPnl), color: dailyPnl >= 0 ? "text-[#00e676]" : "text-[#ff4d4f]" },
        { label: "FLOATING P/L", value: formatSignedDollar(totalFloat), color: totalFloat >= 0 ? "text-[#00e676]" : "text-[#ff4d4f]" },
        { label: "LOTS TOTAL", value: `${totalLots.toFixed(2)} lot`, color: "text-white" },
    ];

    return (
        <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
                <div className="border border-[#b87300] bg-[#090d14] px-3 py-1.5 text-center">
                    <div className="text-[10px] font-bold uppercase text-white">BALANCE</div>
                    <div className="mt-0.5 text-[14px] sm:text-[15px] font-bold text-white tabular-nums">{`$${formatUsdAmount(balance)}`}</div>
                    <div className="text-[9.5px] font-semibold text-[#9fb3c8] tabular-nums">{`( ${formatSignedDollar(dailyPnl)} Today )`}</div>
                </div>
                <div className="border border-[#b87300] bg-[#090d14] px-3 py-1.5 text-center">
                    <div className="text-[10px] font-bold uppercase text-white">EQUITY</div>
                    <div className="mt-0.5 text-[14px] sm:text-[15px] font-bold text-white tabular-nums">{`$${formatUsdAmount(equity)}`}</div>
                    <div className="text-[9.5px] font-semibold text-[#28c76f] tabular-nums">Max DD : 0.00%</div>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
                {kpiCards.map((card) => (
                    <div key={card.label} className="border border-[#b87300] bg-[#090d14] px-2 py-1.5 text-center">
                        <div className="text-[9.5px] font-bold text-white">{card.label}</div>
                        <div className={`mt-0.5 text-[13px] sm:text-[13.5px] font-bold tabular-nums ${card.color}`}>{card.value}</div>
                    </div>
                ))}
            </div>

            <div className="flex items-center justify-between px-0.5 pt-0.5 text-[10.5px] font-bold uppercase">
                <span className="text-[#f59e0b]">CHART INFORMATION REVIEW</span>
                <Button
                    type="button"
                    variant="ghost"
                    onClick={props.onToggleEaActive}
                    aria-pressed={eaActive}
                    className={`h-auto rounded-none border-none bg-transparent p-0 text-[10.5px] font-bold uppercase hover:bg-transparent ${
                        eaActive ? "text-[#00e676] hover:text-[#4ade80]" : "text-[#ff4d4f] hover:text-[#fca5a5]"
                    }`}
                >
                    {`EA ACTIVE : ${eaActive ? "ON" : "OFF"}`}
                </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[0.9fr_1.1fr] gap-x-4 gap-y-1 px-0.5 text-[9.5px] font-semibold">
                <div className="space-y-0.5">
                    {LEFT_INFO_ROWS.map(([label, val]) => (
                        <div key={label} className="grid grid-cols-[56px_1fr]">
                            <span className="text-white">{label}</span>
                            <span className="truncate text-[#f59e0b]">{val}</span>
                        </div>
                    ))}
                </div>
                <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-white">H4/H1 Bias :</span>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={props.onCycleBias}
                            title="Click to cycle H4/H1 Bias"
                            className={`h-auto rounded-none border-none bg-transparent p-0 text-[9.5px] font-bold hover:bg-transparent ${biasColor}`}
                        >
                            {bias}
                        </Button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-white">Positions :</span>
                        <span className="text-[#00d4ff] tabular-nums whitespace-nowrap">
                            {`BUY ${openBuyCount} (${openBuyLots.toFixed(2)}) | SELL ${openSellCount} (${openSellLots.toFixed(2)})`}
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-white">Pendings :</span>
                        <span className="text-[#00d4ff] tabular-nums whitespace-nowrap">
                            {`BUY ${pendBuyCount} | SELL ${pendSellCount}`}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
