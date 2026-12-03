import { Calendar } from "lucide-react";
import type { ToolData } from "@/config/tools-data";
import { ToolSeoSections } from "@/components/tools/ToolSeoSections";

const HIGH_IMPACT_RELEASES = [
    {
        event: "US Non-Farm Payrolls (NFP)",
        currency: "USD",
        cadence: "1st Friday monthly",
        impact: "Spread widening & 50–120 pip bursts on EUR/USD, USD/JPY, and XAU/USD",
    },
    {
        event: "CPI Inflation Report",
        currency: "USD / EUR / GBP",
        cadence: "Monthly",
        impact: "Reprices central bank rate odds; major driver of USD & Gold trends",
    },
    {
        event: "FOMC, ECB & BOE Rate Decisions",
        currency: "USD / EUR / GBP",
        cadence: "Every 6–8 weeks",
        impact: "Two-stage volatility at rate statement and press conference",
    },
    {
        event: "GDP Growth & ISM / Flash PMI",
        currency: "USD / EUR / AUD",
        cadence: "Monthly / Quarterly",
        impact: "Signals expansion or slowdown across major currency crosses",
    },
];

interface EconomicCalendarSeoContentProps {
    tool: ToolData;
    similarTools: ToolData[];
}

export function EconomicCalendarSeoContent({
    tool,
    similarTools,
}: EconomicCalendarSeoContentProps) {
    return (
        <div className="space-y-16">
            <section
                className="bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 rounded-xl p-6 md:p-8 shadow-sm"
                aria-labelledby="economic-releases-heading"
            >
                <div className="flex items-center gap-3 mb-4">
                    <Calendar size={22} className="text-amber-600 dark:text-gold" />
                    <h2
                        id="economic-releases-heading"
                        className="text-xl font-bold text-gray-900 dark:text-white"
                    >
                        High-Impact Forex News Releases to Track Before Trading
                    </h2>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 font-semibold mb-6 leading-relaxed">
                    Macroeconomic surprises move spreads and trigger stop-loss slippage faster than any technical pattern. Check red-folder events below before sizing new MT4 or MT5 positions.
                </p>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left border-collapse text-sm tabular-nums">
                        <thead>
                            <tr className="border-b border-gray-200 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                <th className="py-3 pr-4">Economic Event</th>
                                <th className="py-3 pr-4">Currency</th>
                                <th className="py-3 pr-4">Schedule</th>
                                <th className="py-3">Typical Market Reaction</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                            {HIGH_IMPACT_RELEASES.map((item) => (
                                <tr key={item.event}>
                                    <td className="py-3.5 pr-4 font-bold text-gray-900 dark:text-white whitespace-nowrap">
                                        {item.event}
                                    </td>
                                    <td className="py-3.5 pr-4 text-amber-600 dark:text-gold font-semibold whitespace-nowrap">
                                        {item.currency}
                                    </td>
                                    <td className="py-3.5 pr-4 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                        {item.cadence}
                                    </td>
                                    <td className="py-3.5 text-gray-600 dark:text-gray-300">
                                        {item.impact}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <ToolSeoSections
                tool={tool}
                similarTools={similarTools}
                howToHeading="How to Use the Economic Calendar"
            />
        </div>
    );
}
