import { Clock } from "lucide-react";
import type { ToolData } from "@/config/tools-data";
import { ToolSeoSections } from "@/components/tools/ToolSeoSections";

const SESSION_SCHEDULE = [
    {
        session: "Sydney Session",
        utcHours: "21:00 – 06:00 UTC",
        estHours: "16:00 – 01:00 EST",
        liquidity: "Moderate",
        pairs: "AUD/USD, NZD/USD",
    },
    {
        session: "Tokyo Session",
        utcHours: "00:00 – 09:00 UTC",
        estHours: "19:00 – 04:00 EST",
        liquidity: "Moderate",
        pairs: "USD/JPY, EUR/JPY, AUD/JPY",
    },
    {
        session: "London Session",
        utcHours: "07:00 – 16:00 UTC",
        estHours: "02:00 – 11:00 EST",
        liquidity: "High",
        pairs: "EUR/USD, GBP/USD, XAU/USD",
    },
    {
        session: "New York Session",
        utcHours: "12:00 – 21:00 UTC",
        estHours: "07:00 – 16:00 EST",
        liquidity: "Peak (12:00–16:00 UTC Overlap)",
        pairs: "EUR/USD, XAU/USD, US30, NAS100",
    },
];

interface MarketHoursSeoContentProps {
    tool: ToolData;
    similarTools: ToolData[];
}

export function MarketHoursSeoContent({
    tool,
    similarTools,
}: MarketHoursSeoContentProps) {
    return (
        <div className="mt-16 space-y-16">
            <section
                className="bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 rounded-xl p-6 md:p-8 shadow-sm"
                aria-labelledby="session-schedule-heading"
            >
                <div className="flex items-center gap-3 mb-4">
                    <Clock size={22} className="text-amber-600 dark:text-gold" />
                    <h2
                        id="session-schedule-heading"
                        className="text-xl font-bold text-gray-900 dark:text-white"
                    >
                        Global Forex Market Hours Schedule (UTC &amp; EST)
                    </h2>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 font-semibold mb-6 leading-relaxed">
                    Peak trading volume and tightest spreads occur during the{" "}
                    <strong className="text-gray-800 dark:text-gray-200">
                        London–New York overlap (12:00–16:00 UTC / 07:00–11:00 EST)
                    </strong>
                    , accounting for most daily pip expansion on EUR/USD, GBP/USD, and XAU/USD Gold.
                </p>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left border-collapse text-sm tabular-nums">
                        <thead>
                            <tr className="border-b border-gray-200 dark:border-white/10 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                <th className="py-3 pr-4">Trading Session</th>
                                <th className="py-3 pr-4">Open – Close (UTC)</th>
                                <th className="py-3 pr-4">Open – Close (EST)</th>
                                <th className="py-3 pr-4">Liquidity</th>
                                <th className="py-3">Most Active Pairs</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-white/10">
                            {SESSION_SCHEDULE.map((row) => (
                                <tr key={row.session}>
                                    <td className="py-3.5 pr-4 font-bold text-gray-900 dark:text-white whitespace-nowrap">
                                        {row.session}
                                    </td>
                                    <td className="py-3.5 pr-4 text-gray-700 dark:text-gray-300 font-medium whitespace-nowrap">
                                        {row.utcHours}
                                    </td>
                                    <td className="py-3.5 pr-4 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                        {row.estHours}
                                    </td>
                                    <td className="py-3.5 pr-4 text-amber-600 dark:text-gold font-semibold whitespace-nowrap">
                                        {row.liquidity}
                                    </td>
                                    <td className="py-3.5 text-gray-600 dark:text-gray-300">
                                        {row.pairs}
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
                howToHeading="How to Use the Forex Market Hours Monitor"
            />
        </div>
    );
}
