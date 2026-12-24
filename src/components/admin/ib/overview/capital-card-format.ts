import {
    convertToUsdEquivalent,
    getCurrencyInfo,
} from "@/lib/utils/cent-account";

export const formatUsd = (value: number | null | undefined) =>
    value === null || value === undefined
        ? "$0.00"
        : `$${value.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
          })}`;

export function formatAccountCount(count?: number): string | null {
    if (count === undefined || count === null) return null;
    return `${count} ${count === 1 ? "acc" : "accs"}`;
}

function formatRawCentAmount(value: number): string {
    return value.toLocaleString("en-US", {
        minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
        maximumFractionDigits: 2,
    });
}

export function formatCentBreakdown(centByCurrency: Record<string, number>): string {
    const entries = Object.entries(centByCurrency).filter(
        ([, val]) => val !== 0
    );
    if (entries.length === 0) return "0 USC";
    return entries
        .map(([curr, val]) => `${formatRawCentAmount(val)} ${curr}`)
        .join(" · ");
}

export function deriveCapitalSplitFallback(
    currencyBreakdown?: Record<string, number>
): {
    standardCapitalUSD: number;
    centCapitalUSD: number;
    centByCurrency: Record<string, number>;
    nonUsdStandardCurrencies: string[];
} {
    let standardSum = 0;
    let centSum = 0;
    const centByCurrency: Record<string, number> = {};
    const nonUsdStandardCurrencies: string[] = [];

    for (const [curr, val] of Object.entries(currencyBreakdown ?? {})) {
        if (curr === "UNKNOWN") continue;
        const usdEq = convertToUsdEquivalent(val, curr);
        if (getCurrencyInfo(curr).isCent) {
            centSum += usdEq;
            if (val !== 0) {
                centByCurrency[curr] = (centByCurrency[curr] || 0) + val;
            }
        } else {
            standardSum += usdEq;
            if (curr !== "USD" && val !== 0) {
                const formatted = val.toLocaleString("en-US", {
                    maximumFractionDigits: 2,
                });
                nonUsdStandardCurrencies.push(`${formatted} ${curr}`);
            }
        }
    }

    return {
        standardCapitalUSD: Number(standardSum.toFixed(2)),
        centCapitalUSD: Number(centSum.toFixed(2)),
        centByCurrency,
        nonUsdStandardCurrencies,
    };
}
