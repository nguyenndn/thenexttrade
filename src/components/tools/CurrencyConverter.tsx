"use client";

import { useState, useCallback, useEffect } from "react";
import { ArrowUpDown, RefreshCw, ChevronDown, Check } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/Button";
import { CurrencyFlag } from "@/components/tools/CurrencyFlag";
import { cn } from "@/lib/utils";

const CURRENCIES = [
    // ── Major Currencies ──
    { code: "USD", name: "US Dollar", group: "Major" },
    { code: "EUR", name: "Euro", group: "Major" },
    { code: "GBP", name: "British Pound", group: "Major" },
    { code: "JPY", name: "Japanese Yen", group: "Major" },
    { code: "CHF", name: "Swiss Franc", group: "Major" },
    // ── Minor Currencies ──
    { code: "AUD", name: "Australian Dollar", group: "Minor" },
    { code: "CAD", name: "Canadian Dollar", group: "Minor" },
    { code: "NZD", name: "New Zealand Dollar", group: "Minor" },
    // ── Exotic Currencies ──
    { code: "SGD", name: "Singapore Dollar", group: "Exotic" },
    { code: "HKD", name: "Hong Kong Dollar", group: "Exotic" },
    { code: "SEK", name: "Swedish Krona", group: "Exotic" },
    { code: "NOK", name: "Norwegian Krone", group: "Exotic" },
    { code: "DKK", name: "Danish Krone", group: "Exotic" },
    { code: "PLN", name: "Polish Zloty", group: "Exotic" },
    { code: "TRY", name: "Turkish Lira", group: "Exotic" },
    { code: "MXN", name: "Mexican Peso", group: "Exotic" },
    { code: "ZAR", name: "South African Rand", group: "Exotic" },
    { code: "BRL", name: "Brazilian Real", group: "Exotic" },
    { code: "CNH", name: "Chinese Yuan", group: "Exotic" },
    { code: "INR", name: "Indian Rupee", group: "Exotic" },
    { code: "KRW", name: "South Korean Won", group: "Exotic" },
];

function getCurrencyInfo(code: string) {
    return CURRENCIES.find((c) => c.code === code);
}

function getCurrencySymbol(code: string) {
    const symbols: Record<string, string> = {
        USD: "$",
        EUR: "€",
        GBP: "£",
        JPY: "¥",
        CHF: "CHF ",
        AUD: "A$",
        CAD: "C$",
        NZD: "NZ$",
        SGD: "S$",
        HKD: "HK$",
        SEK: "kr ",
        NOK: "kr ",
        DKK: "kr ",
        PLN: "zł",
        TRY: "₺",
        MXN: "MX$",
        ZAR: "R",
        BRL: "R$",
        CNH: "¥",
        INR: "₹",
        KRW: "₩",
    };
    return symbols[code] || `${code} `;
}

function CurrencyDropdown({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (code: string) => void;
}) {
    const info = getCurrencyInfo(value);
    return (
        <div className="space-y-2">
            <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                {label}
            </label>
            <DropdownMenu className="block w-full">
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        className="w-full px-4 py-3.5 h-auto rounded-lg bg-gray-50/80 dark:bg-[#151925] border border-gray-200 dark:border-white/10 hover:bg-gray-100/80 dark:hover:bg-white/[0.06] focus:border-gold focus:ring-2 focus:ring-gold/20 transition-all text-gray-700 dark:text-white flex items-center justify-between"
                    >
                        <span className="font-bold text-sm sm:text-base flex items-center gap-2.5 min-w-0">
                            {info && <CurrencyFlag code={info.code} />}
                            <span className="truncate">
                                {info?.code} - {info?.name}
                            </span>
                        </span>
                        <ChevronDown
                            size={16}
                            className="text-gray-600 shrink-0"
                        />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="start"
                    className="max-h-[360px] overflow-y-auto"
                    style={{ minWidth: "280px" }}
                >
                    {(["Major", "Minor", "Exotic"] as const).map((group) => {
                        const groupCurrencies = CURRENCIES.filter(
                            (c) => c.group === group
                        );
                        return (
                            <div key={group}>
                                <div className="px-3 py-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-widest sticky top-0 bg-white dark:bg-[#1E2028] border-b border-gray-200 dark:border-white/10">
                                    {group} Currencies
                                </div>
                                {groupCurrencies.map((c) => (
                                    <DropdownMenuItem
                                        key={c.code}
                                        onClick={() => onChange(c.code)}
                                        className={cn(
                                            "flex items-center justify-between gap-3 px-3 py-2",
                                            value === c.code &&
                                                "bg-gold/10 text-amber-600 dark:text-gold font-semibold"
                                        )}
                                    >
                                        <span className="flex items-center gap-2.5">
                                            <CurrencyFlag code={c.code} size="sm" />
                                            <span>
                                                {c.code} — {c.name}
                                            </span>
                                        </span>
                                        {value === c.code && (
                                            <Check
                                                size={14}
                                                className="text-amber-600 dark:text-gold shrink-0"
                                            />
                                        )}
                                    </DropdownMenuItem>
                                ))}
                            </div>
                        );
                    })}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

export function CurrencyConverter() {
    const [from, setFrom] = useState("USD");
    const [to, setTo] = useState("EUR");
    const [amount, setAmount] = useState(1000);
    const [result, setResult] = useState<{
        rate: number;
        converted: number;
    } | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const convert = useCallback(async () => {
        if (!Number.isFinite(amount) || amount <= 0) {
            setResult(null);
            setError("");
            return;
        }
        if (from === to) {
            setResult({ rate: 1, converted: amount });
            setError("");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const res = await fetch(
                `/api/tools/convert?from=${from}&to=${to}&amount=${amount}`
            );
            const data = await res.json();
            if (data.success) {
                setResult({ rate: data.rate, converted: data.converted });
            } else {
                setError(data.error || "Failed to fetch rate");
            }
        } catch {
            setError("Network error");
        } finally {
            setLoading(false);
        }
    }, [from, to, amount]);

    // Auto-convert on mount + when inputs change
    useEffect(() => {
        const debounce = setTimeout(() => {
            convert();
        }, 300);
        return () => clearTimeout(debounce);
    }, [convert]);

    const swap = () => {
        setFrom(to);
        setTo(from);
        setResult(null);
    };

    const toSymbol = getCurrencySymbol(to);
    const inverseRate = result && result.rate > 0 ? 1 / result.rate : 0;

    return (
        <div className="grid lg:grid-cols-2 gap-6">
            {/* ── Left Panel: Conversion Form ── */}
            <div className="space-y-6">
                <h3 className="text-lg font-black text-gray-800 dark:text-white">
                    Conversion
                </h3>

                {/* Amount */}
                <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                        Amount
                    </label>
                    <input
                        type="number"
                        value={amount}
                        onChange={(e) =>
                            setAmount(parseFloat(e.target.value) || 0)
                        }
                        className="w-full px-4 py-3.5 bg-gray-50/80 dark:bg-[#151925] border border-gray-200 dark:border-white/10 rounded-lg focus:border-gold focus:ring-2 focus:ring-gold/20 outline-none font-mono tabular-nums font-bold text-lg text-gray-700 dark:text-white transition-all hover:border-gray-300 dark:hover:border-white/20"
                    />
                </div>

                {/* From Currency */}
                <CurrencyDropdown
                    label="From Currency"
                    value={from}
                    onChange={(v) => {
                        setFrom(v);
                        setResult(null);
                    }}
                />

                {/* Swap Button */}
                <div className="flex justify-center">
                    <Button
                        type="button"
                        variant="primary"
                        size="icon"
                        onClick={swap}
                        className="h-11 w-11 rounded-lg bg-gold !text-white hover:bg-amber-600 shadow-md shadow-amber-500/20 border-none"
                        aria-label="Swap currencies"
                    >
                        <ArrowUpDown size={20} />
                    </Button>
                </div>

                {/* To Currency */}
                <CurrencyDropdown
                    label="To Currency"
                    value={to}
                    onChange={(v) => {
                        setTo(v);
                        setResult(null);
                    }}
                />
            </div>

            {/* ── Right Panel: Result ── */}
            <div className="relative overflow-hidden rounded-xl bg-gray-50/80 dark:bg-[#151925] border border-gray-200 dark:border-white/10 p-6 md:p-8 flex flex-col justify-between min-h-[400px] shadow-sm">
                {/* Result Content */}
                <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center">
                    <p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em] mb-4">
                        Converted Amount
                    </p>

                    {loading ? (
                        <RefreshCw
                            size={32}
                            className="text-gray-400 animate-spin"
                        />
                    ) : result ? (
                        <>
                            <p className="text-2xl sm:text-5xl break-all max-w-full font-black text-gray-900 dark:text-white tracking-tight font-mono tabular-nums">
                                {toSymbol}
                                {result.converted.toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                })}
                            </p>
                            <p className="text-gray-600 dark:text-gray-400 mt-3 text-sm font-mono tabular-nums font-medium">
                                1 {from} = {result.rate.toFixed(4)} {to}
                            </p>
                            <div className="mt-3 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Live Telemetry Rates
                            </div>
                        </>
                    ) : error ? (
                        <p className="text-red-500 dark:text-red-400 font-bold">{error}</p>
                    ) : (
                        <p className="text-gray-500 dark:text-gray-400 text-lg font-medium">
                            Enter amount to convert
                        </p>
                    )}
                </div>

                {/* Rate Details */}
                {result && (
                    <div className="relative z-10 mt-6 space-y-2">
                        <div className="bg-white dark:bg-white/[0.04] rounded-lg px-5 py-3 flex items-center justify-between border border-gray-200 dark:border-white/[0.08] shadow-sm dark:shadow-none">
                            <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                                Exchange Rate
                            </span>
                            <span className="font-black text-gray-900 dark:text-white text-lg font-mono tabular-nums">
                                {result.rate.toFixed(4)}
                            </span>
                        </div>
                        <div className="bg-white dark:bg-white/[0.04] rounded-lg px-5 py-3 flex items-center justify-between border border-gray-200 dark:border-white/[0.08] shadow-sm dark:shadow-none">
                            <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                                Inverse Rate
                            </span>
                            <span className="font-black text-gray-900 dark:text-white text-lg font-mono tabular-nums">
                                {inverseRate.toFixed(4)}
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
