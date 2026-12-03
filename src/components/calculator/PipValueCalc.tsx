"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { calculatePipValue } from "@/lib/calculators";
import { CurrencyPairSelect } from "./CurrencyPairSelect";
import {
    AccountCurrencySelect,
    formatAccountCurrencyAmount,
} from "./AccountCurrencySelect";
import { CalcInput } from "./CalcInput";
import { CalcResultPrimary } from "./CalcResult";

export function PipValueCalc() {
    const [pair, setPair] = useState("EURUSD");
    const [lotSize, setLotSize] = useState(1);
    const [accountCurrency, setAccountCurrency] = useState("USD");

    const safeLotSize = Math.max(
        0,
        isNaN(lotSize) ? 0 : Number(lotSize.toFixed(4))
    );
    const totalValue = calculatePipValue({
        pair,
        lotSize: safeLotSize,
        accountCurrency,
    });

    const isLotTypeActive = (val: number) => Math.abs(lotSize - val) < 0.0001;

    const quickPips = [1, 5, 10, 50, 100];

    return (
        <div className="grid lg:grid-cols-2 gap-8">
            <div className="space-y-6">
                <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                        Currency Pair
                    </label>
                    <CurrencyPairSelect value={pair} onChange={setPair} />
                </div>

                <div className="grid sm:grid-cols-2 gap-6">
                    <CalcInput
                        label="Lot Size"
                        value={lotSize}
                        onChange={(v) => {
                            const parsed = parseFloat(v);
                            setLotSize(
                                isNaN(parsed) ? 0 : Number(parsed.toFixed(4))
                            );
                        }}
                    />
                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                            Lot Type
                        </label>
                        <div className="flex bg-gray-100 dark:bg-white/5 p-1 rounded-lg gap-1">
                            {[
                                { label: "Standard", val: 1 },
                                { label: "Mini", val: 0.1 },
                                { label: "Micro", val: 0.01 },
                            ].map((lt) => (
                                <Button
                                    key={lt.label}
                                    type="button"
                                    variant="ghost"
                                    role="tab"
                                    aria-selected={isLotTypeActive(lt.val)}
                                    onClick={() => setLotSize(lt.val)}
                                    className={`relative flex-1 py-2.5 px-2 min-w-0 rounded-lg text-xs font-bold transition-colors z-10 h-auto border-0 ${
                                        isLotTypeActive(lt.val)
                                            ? "text-white hover:text-white"
                                            : "text-gray-600 dark:text-gray-500 hover:text-gray-700 dark:hover:text-white"
                                    }`}
                                >
                                    {isLotTypeActive(lt.val) && (
                                        <motion.div
                                            layoutId="activeLotType"
                                            className="absolute inset-0 bg-gradient-to-r from-gold to-amber-600 rounded-lg shadow-sm shadow-amber-500/20 -z-10"
                                            transition={{
                                                type: "spring",
                                                bounce: 0.2,
                                                duration: 0.5,
                                            }}
                                        />
                                    )}
                                    {lt.label}
                                </Button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                        Account Currency
                    </label>
                    <AccountCurrencySelect
                        value={accountCurrency}
                        onChange={setAccountCurrency}
                    />
                </div>
            </div>

            <div className="space-y-4">
                <CalcResultPrimary
                    label={`Pip Value (${accountCurrency})`}
                    value={formatAccountCurrencyAmount(
                        totalValue,
                        accountCurrency
                    )}
                />
                <p className="text-center text-sm text-gray-600 dark:text-gray-300 -mt-1">
                    For{" "}
                    <span className="font-bold text-gray-700 dark:text-white">
                        {Number(safeLotSize.toFixed(4))}
                    </span>{" "}
                    lot(s) of {pair}
                </p>

                {/* Quick Reference Table */}
                <div className="bg-white dark:bg-white/5 rounded-xl border border-dashboard overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-dashboard">
                        <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                            Quick Reference
                        </p>
                    </div>
                    <div className="divide-y divide-dashboard">
                        {quickPips.map((pips) => (
                            <div
                                key={pips}
                                className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                            >
                                <span className="text-sm text-gray-600 dark:text-gray-500">
                                    {pips} pip{pips > 1 ? "s" : ""}
                                </span>
                                <span className="font-bold font-mono tabular-nums text-sm text-gray-700 dark:text-white">
                                    {formatAccountCurrencyAmount(
                                        totalValue * pips,
                                        accountCurrency
                                    )}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
