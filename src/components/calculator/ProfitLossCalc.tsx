"use client";

import { useState } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { motion } from "framer-motion";
import {
    calculatePipValue,
    calculateProfitLoss,
    DEFAULT_PAIR_PRICES,
} from "@/lib/calculators";
import { CurrencyPairSelect } from "./CurrencyPairSelect";
import {
    AccountCurrencySelect,
    formatAccountCurrencyAmount,
} from "./AccountCurrencySelect";
import { CalcInput } from "./CalcInput";
import { CalcResultCard } from "./CalcResult";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export function ProfitLossCalc() {
    const [inputs, setInputs] = useState({
        entryPrice: 1.085,
        exitPrice: 1.09,
        lotSize: 1,
        direction: "LONG" as "LONG" | "SHORT",
        pair: "EURUSD",
        accountCurrency: "USD",
    });

    const result = calculateProfitLoss(inputs);
    const isProfit = result.profitLoss >= 0;
    const pipValueInAccountCurrency =
        Math.abs(result.pips) > 0
            ? Math.abs(result.profitLoss) / Math.abs(result.pips)
            : calculatePipValue({
                  pair: inputs.pair,
                  lotSize: inputs.lotSize,
                  accountCurrency: inputs.accountCurrency,
              });

    return (
        <div className="grid lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
                <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-lg gap-1">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                            setInputs({ ...inputs, direction: "LONG" })
                        }
                        className={cn(
                            "relative flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-bold transition-colors h-auto z-10",
                            inputs.direction === "LONG"
                                ? "text-white hover:text-white"
                                : "text-gray-600 dark:text-gray-300 hover:text-gray-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
                        )}
                    >
                        {inputs.direction === "LONG" && (
                            <motion.div
                                layoutId="activePLDirection"
                                className="absolute inset-0 bg-green-500 rounded-lg shadow-lg shadow-green-500/25 -z-10"
                                transition={{
                                    type: "spring",
                                    bounce: 0.2,
                                    duration: 0.5,
                                }}
                            />
                        )}
                        <ArrowUp size={18} /> LONG
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                            setInputs({ ...inputs, direction: "SHORT" })
                        }
                        className={cn(
                            "relative flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-bold transition-colors h-auto z-10",
                            inputs.direction === "SHORT"
                                ? "text-white hover:text-white"
                                : "text-gray-600 dark:text-gray-300 hover:text-gray-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
                        )}
                    >
                        {inputs.direction === "SHORT" && (
                            <motion.div
                                layoutId="activePLDirection"
                                className="absolute inset-0 bg-red-500 rounded-lg shadow-lg shadow-red-500/25 -z-10"
                                transition={{
                                    type: "spring",
                                    bounce: 0.2,
                                    duration: 0.5,
                                }}
                            />
                        )}
                        <ArrowDown size={18} /> SHORT
                    </Button>
                </div>

                <div className="grid sm:grid-cols-2 gap-6">
                    <CalcInput
                        label="Entry Price"
                        value={inputs.entryPrice}
                        onChange={(v) =>
                            setInputs({
                                ...inputs,
                                entryPrice: parseFloat(v) || 0,
                            })
                        }
                        step="0.0001"
                    />
                    <CalcInput
                        label="Exit Price"
                        value={inputs.exitPrice}
                        onChange={(v) =>
                            setInputs({
                                ...inputs,
                                exitPrice: parseFloat(v) || 0,
                            })
                        }
                        step="0.0001"
                    />
                    <CalcInput
                        label="Lot Size"
                        value={inputs.lotSize}
                        onChange={(v) =>
                            setInputs({
                                ...inputs,
                                lotSize: parseFloat(v) || 0,
                            })
                        }
                    />
                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                            Currency Pair
                        </label>
                        <CurrencyPairSelect
                            value={inputs.pair}
                            onChange={(v) => {
                                const defaults =
                                    DEFAULT_PAIR_PRICES[v.toUpperCase()];
                                setInputs({
                                    ...inputs,
                                    pair: v,
                                    entryPrice: defaults
                                        ? defaults.price
                                        : inputs.entryPrice,
                                    exitPrice: defaults
                                        ? defaults.exitLong
                                        : inputs.exitPrice,
                                });
                            }}
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                        Account Currency
                    </label>
                    <AccountCurrencySelect
                        value={inputs.accountCurrency || "USD"}
                        onChange={(v) =>
                            setInputs({ ...inputs, accountCurrency: v })
                        }
                    />
                </div>
            </div>

            <div className="lg:col-span-5">
                <div
                    className={cn(
                        "border p-6 rounded-xl h-full flex flex-col justify-center text-center shadow-lg transition-colors duration-300",
                        isProfit
                            ? "bg-green-500/10 border-green-500/20 dark:bg-green-900/10"
                            : "bg-red-500/10 border-red-500/20 dark:bg-red-900/10"
                    )}
                >
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
                        Projected P/L ({inputs.accountCurrency})
                    </p>
                    <p
                        className={cn(
                            "text-3xl sm:text-5xl break-all font-black font-mono tabular-nums mb-2",
                            isProfit
                                ? "text-green-600 dark:text-green-400"
                                : "text-red-600 dark:text-red-400"
                        )}
                    >
                        {formatAccountCurrencyAmount(
                            result.profitLoss,
                            inputs.accountCurrency
                        )}
                    </p>
                    <p className="text-lg font-medium font-mono tabular-nums text-gray-600 dark:text-gray-300">
                        {result.pips} pips
                    </p>

                    <div className="mt-4 pt-4 border-t border-dashboard grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <CalcResultCard
                            label="Pip Value"
                            value={formatAccountCurrencyAmount(
                                pipValueInAccountCurrency,
                                inputs.accountCurrency
                            )}
                        />
                        <CalcResultCard
                            label="Price Change"
                            value={`${inputs.entryPrice > 0 ? ((Math.abs(inputs.exitPrice - inputs.entryPrice) / inputs.entryPrice) * 100).toFixed(3) : "0.000"}%`}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
