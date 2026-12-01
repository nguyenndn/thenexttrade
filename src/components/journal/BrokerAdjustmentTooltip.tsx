"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { formatDashboardCurrency } from "@/lib/utils/cent-account";
import type { BrokerAdjustmentItem } from "@/lib/broker-adjustments";

interface BrokerAdjustmentTooltipProps {
    tradingNetPnL: number;
    brokerAdjustments: number;
    mt5TotalPnL: number;
    breakdown?: BrokerAdjustmentItem[];
    currency?: string;
    side?: "top" | "right" | "bottom" | "left";
}

function BreakdownBody({
    tradingNetPnL,
    brokerAdjustments,
    mt5TotalPnL,
    breakdown = [],
    currency = "USD",
}: Omit<BrokerAdjustmentTooltipProps, "side">) {
    const formatSigned = (val: number) =>
        formatDashboardCurrency(val, currency, { signDisplay: "always" });

    return (
        <div className="space-y-2 text-xs">
            <div className="space-y-1">
                <div className="flex items-center justify-between gap-4">
                    <span className="opacity-80">Trading Net Profit</span>
                    <span className="font-semibold tabular-nums">
                        {formatSigned(tradingNetPnL)}
                    </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                    <span className="opacity-80">Broker Adjustments</span>
                    <span className="font-semibold tabular-nums">
                        {formatSigned(brokerAdjustments)}
                    </span>
                </div>
                {breakdown.length > 0 && (
                    <div className="pl-2.5 pt-0.5 space-y-0.5 border-l border-amber-400/60 dark:border-amber-500/35">
                        {breakdown.map((item) => (
                            <div
                                key={item.type}
                                className="flex items-center justify-between gap-3 text-[11px] opacity-80"
                            >
                                <span className="truncate">{item.label}</span>
                                <span className="tabular-nums shrink-0">
                                    {formatSigned(item.amount)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-amber-400/60 dark:border-amber-500/35 pt-1.5 font-bold">
                <span>MT5 Account Profit</span>
                <span className="tabular-nums">{formatSigned(mt5TotalPnL)}</span>
            </div>

            <p className="text-[10px] leading-snug opacity-70">
                Tracked separately so Win Rate and trade metrics reflect pure execution.
            </p>
        </div>
    );
}

export function BrokerAdjustmentTooltip({
    tradingNetPnL,
    brokerAdjustments,
    mt5TotalPnL,
    breakdown = [],
    currency = "USD",
    side = "top",
}: BrokerAdjustmentTooltipProps) {
    const [popoverOpen, setPopoverOpen] = useState(false);

    return (
        <>
            <span className="hidden md:inline-flex align-middle">
                <TooltipProvider delayDuration={150}>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="inline-flex h-4 w-4 min-h-0 items-center justify-center rounded-full text-amber-500 p-0 border-0 transition-colors hover:bg-amber-500/10 hover:text-amber-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 dark:text-amber-400 dark:hover:bg-amber-500/15 dark:hover:text-amber-300"
                                aria-label="View Net Profit breakdown with broker adjustments"
                            >
                                <Info size={12} aria-hidden="true" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent
                            side={side}
                            align="center"
                            className="max-w-[290px] bg-amber-100 border border-amber-300 px-3.5 py-3 text-amber-950 shadow-xl dark:bg-[#2B2110] dark:border-amber-500/40 dark:text-amber-50 rounded-lg"
                        >
                            <BreakdownBody
                                tradingNetPnL={tradingNetPnL}
                                brokerAdjustments={brokerAdjustments}
                                mt5TotalPnL={mt5TotalPnL}
                                breakdown={breakdown}
                                currency={currency}
                            />
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            </span>

            <span className="inline-flex md:hidden align-middle">
                <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="inline-flex h-4 w-4 min-h-0 items-center justify-center rounded-full text-amber-500 p-0 border-0 transition-colors hover:bg-amber-500/10 hover:text-amber-600 active:bg-amber-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 dark:text-amber-400 dark:hover:bg-amber-500/15 dark:hover:text-amber-300"
                            aria-label="View Net Profit breakdown with broker adjustments"
                        >
                            <Info size={12} aria-hidden="true" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        side={side}
                        align="center"
                        className="w-72 bg-amber-100 border border-amber-300 text-amber-950 dark:bg-[#2B2110] dark:border-amber-500/40 dark:text-amber-50 rounded-lg shadow-xl p-3.5"
                    >
                        <BreakdownBody
                            tradingNetPnL={tradingNetPnL}
                            brokerAdjustments={brokerAdjustments}
                            mt5TotalPnL={mt5TotalPnL}
                            breakdown={breakdown}
                            currency={currency}
                        />
                    </PopoverContent>
                </Popover>
            </span>
        </>
    );
}
