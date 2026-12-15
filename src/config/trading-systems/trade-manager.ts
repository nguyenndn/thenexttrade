import { SlidersHorizontal } from "lucide-react";
import { getMt5WebRequestServers } from "@/lib/sync/sync-urls";
import type { SystemData } from "./types";

export const TRADE_MANAGER_SYSTEM_DATA: SystemData = {
    slug: "trade-manager",
    webRequestServers: getMt5WebRequestServers(),
    title: "GSN Trade Manager",
    version: "v2.0",
    thumbnail:
        "https://pub-6af523b315884a09addb7f94658798ac.r2.dev/trading-systems/trade-manager/xauusdm15-16cf78df-3e79-4b13-a12e-25979e38c555.png",
    description:
        "5-tab MT5 chart panel for 1-click split-TP trades, Daily Volume Profile (POC/VAH/VAL), multi-TF trend checks, and Smart DCA.",
    longDescription:
        '<div class="space-y-3"><p class="text-sm font-bold"><strong class="text-gold">Version 2.0: 5-Tab MT5 Trading &amp; Risk Panel</strong></p><p class="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">GSN Trade Manager v2.0 puts manual split-target entries, Daily Volume Profile levels, multi-timeframe trend checks, and rule-based DCA recovery into one fast MT5 chart panel.</p><div class="space-y-2 border-l-2 border-gray-200 dark:border-white/15 pl-3.5 py-0.5 text-[13px] leading-relaxed"><p><strong class="font-semibold text-gray-900 dark:text-white">Tab 1 (TRADE, Split-TP &amp; Live R:R):</strong> Draggable Entry, SL, and TP1-TP3 lines (3:3:3 split) with a live dollar risk/reward preview, Auto-BE, and smart TP % partial closes.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Tab 2 (S&amp;D ZONE, Volume Profile &amp; Zones):</strong> Daily high-volume price area (POC), upper edge (VAH), and lower edge (VAL) plus untouched M1-H4 Supply/Demand zones so you can place limit orders or snap TP to POC in 1 click.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Tab 3 (TREND, Multi-Timeframe Strength):</strong> Checks 6 popular indicators (Sonic R, Structure, SuperTrend, MACD, ADX, VOL-MOM) across 7 timeframes (M1 to D1) and shows overall Buy vs. Sell strength %.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Tab 4 (SEMI, Smart DCA, BE Lot &amp; Shield):</strong> Choose fixed Martingale or MODE: BE LOT (calculates the exact lot size needed so a set pip bounce closes the whole basket at breakeven + $1.00) inside a draggable Zone Box with phone-trade DCA and Smart Shield protection.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Tab 5 (SYNC, On-Demand Journal Sync):</strong> Uploads your closed trades to your Web Journal only when you click sync (using your personal Sync Key), so it never slows down MT5 ticks. Your EA license activates automatically by MT5 account number (no license key required).</p></div><p class="text-[13px] font-semibold text-gray-800 dark:text-gray-200">Built for fast chart entries, clear dollar risk control, and structured manual recovery.</p></div>',
    type: "MANUAL_ASSIST",
    platform: "MT5",
    icon: SlidersHorizontal,
    targetAsset: "XAUUSD (Gold) & All MT5 Symbols",
    strategyStyle: "5-Tab Manual Split-TP, Volume Profile & Smart DCA Panel",
    recommendedLeverage: "1:100 or higher",
    setupDifficulty: "Easy (10 min)",
    specHighlights: [
        { label: "Panel Layout", value: "5 Tabs (TRADE, S&D ZONE, TREND, SEMI, SYNC)" },
        { label: "Volume Profile", value: "Daily POC, VAH/VAL & M1-H4 Supply/Demand Zones" },
        { label: "Trend Check", value: "6 Popular Indicators x 7 Timeframes (M1 to D1)" },
        { label: "Recovery & Protection", value: "BE Lot Mode, Draggable Zone Box & Smart Shield" },
    ],
    accentRing: "ring-blue-500/15 dark:ring-blue-400/15",
    bullets: [
        "1-click Split-TP (TP1-TP3) with live dollar risk/reward",
        "Daily Volume Profile (POC, VAH, VAL) & S&D Zone orders",
        "Multi-TF trend strength across 6 indicators (M1 to D1)",
        "Smart DCA (Martingale or BE Lot) & Smart Shield hedge",
        "Phone-trade DCA pickup & on-demand Web Journal sync",
    ],
    parameters: [
        // Tab 1: TRADE
        {
            group: "Tab 1: Manual Split-TP & Risk",
            name: "Lot Size",
            defaultValue: "0.07",
            description:
                "Total manual lot size adjusted with [-]/[+] and split across your active TP1, TP2, and TP3 weight boxes.",
        },
        {
            group: "Tab 1: Manual Split-TP & Risk",
            name: "TP1 / TP2 / TP3 Weight Split",
            defaultValue: "3 | 3 | 3",
            description:
                "Splits your total lot across up to 3 take-profit targets (3:3:3 equals 33.3% each; set any box to 0 to skip that target).",
        },
        {
            group: "Tab 1: Manual Split-TP & Risk",
            name: "Zone (pips)",
            defaultValue: "70",
            description:
                "Default planning zone width in pips (on 2-decimal XAUUSD, 10 pips equals 100 points or a $1.00 price move).",
        },
        {
            group: "Tab 1: Manual Split-TP & Risk",
            name: "Max Risk (%)",
            defaultValue: "15.00%",
            description:
                "Maximum account equity risk % allowed per trade, checked against your live SL Loss % before opening an order.",
        },
        {
            group: "Tab 1: Manual Split-TP & Risk",
            name: "BE Offset (pips)",
            defaultValue: "0",
            description:
                "Extra profit pips added past entry when moving your Stop Loss to breakeven with SL -> BE or Auto-BE.",
        },
        {
            group: "Tab 1: Manual Split-TP & Risk",
            name: "TP % (Smart Partial Trim)",
            defaultValue: "20",
            description:
                "Percentage of open volume to close when you click TP BUY or TP SELL, starting with the biggest loser or smallest winner first.",
        },
        // Tab 4: SEMI
        {
            group: "Tab 4: Smart DCA, BE Lot & Shield",
            name: "DCA Recovery Mode",
            defaultValue: "MODE: MARTINGALE MULTIPLIER / MODE: BE LOT",
            description:
                "Switches between fixed Martingale lot multipliers and MODE: BE LOT, which calculates the exact lot size needed so a set pip bounce closes the whole basket at breakeven + $1.00.",
        },
        {
            group: "Tab 4: Smart DCA, BE Lot & Shield",
            name: "Starting Lot",
            defaultValue: "0.05 (0.01 Safe Start)",
            description:
                "First order lot size in a Semi-Auto DCA sequence. All follow-up recovery orders scale from this base.",
        },
        {
            group: "Tab 4: Smart DCA, BE Lot & Shield",
            name: "Multiplier / BE Retrace Pips",
            defaultValue: "1.50 (1.20x-1.35x Recommended)",
            description:
                "Lot multiplier in Martingale mode, or the bounce distance in pips used to calculate the next lot in MODE: BE LOT.",
        },
        {
            group: "Tab 4: Smart DCA, BE Lot & Shield",
            name: "DCA Step (Pips)",
            defaultValue: "30",
            description:
                "Minimum distance price must move against you in pips ($3.00 on Gold) before opening the next recovery order.",
        },
        {
            group: "Tab 4: Smart DCA, BE Lot & Shield",
            name: "Zone Range (Pips)",
            defaultValue: "142",
            description:
                "Height in pips of the draggable on-chart TRADE BY ZONE box where DCA orders are allowed to open.",
        },
        {
            group: "Tab 4: Smart DCA, BE Lot & Shield",
            name: "Target TP / Target SL (0=Off)",
            defaultValue: "30 / 100",
            description:
                "Combined basket Take-Profit in pips (yellow Combined TP line) and hard Stop-Loss limit in pips from your first entry.",
        },
        {
            group: "Tab 4: Smart DCA, BE Lot & Shield",
            name: "Max Single Lot & Max Basket Lot",
            defaultValue: "0.50 / 2.00",
            description:
                "Hard safety caps limiting the size of any single recovery trade (0.50) and the total open lot size of the whole basket (2.00).",
        },
        // Part III: F7 Inputs
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Enable Hotkeys (B, S, X, E)",
            defaultValue: "true",
            description:
                "Turns on single-key chart shortcuts: B = BUY NOW, S = SELL NOW, X = CLOSE ALL, E = Move SL to Breakeven.",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Auto BE when TP1 hit",
            defaultValue: "true",
            description:
                "Automatically moves the Stop Loss on remaining TP2 and TP3 trades to entry (+ BE Offset) as soon as TP1 hits profit.",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Auto Close Pending Orders on TP1 hit",
            defaultValue: "true",
            description:
                "Deletes any unfilled pending orders from the same setup once price hits TP1, so leftover orders do not fill late on a reversal.",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Auto Move SL to TP1 when TP2 hit",
            defaultValue: "false",
            description:
                "When turned on, moves the Stop Loss of your final TP3 runner up to the TP1 level as soon as TP2 closes in profit.",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Enable Daily Trading Limits (Max Loss / Gain %)",
            defaultValue: "false (2.0% Loss / 3.0% Gain)",
            description:
                "Daily safety stop that tracks account equity change from broker midnight (defaults to 2.0% Max Daily Loss and 3.0% Max Daily Gain when ON).",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Enable Trail SL by Candle High/Low",
            defaultValue: "false (Lookback = 1, Buffer = 3p)",
            description:
                "Trails the Stop Loss on manual trades behind the previous closed candle's High or Low plus a 3-pip safety buffer.",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Enable Lock Profit (step trailing)",
            defaultValue: "false",
            description:
                "4-step profit lock for strong news moves: at +30 pips locks +10p; at +60p locks +30p; at +100p locks +60p; at +150p locks +100p.",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Default SL / TP1 / TP2 / TP3 (pips)",
            defaultValue: "110 / 50 / 100 / 200",
            description:
                "Default pip distances drawn on the chart when you click GET BUY or GET SELL on Tab 1.",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Semi Auto DCA: Magic Number vs. Magic Number",
            defaultValue: "123457 / 123456",
            description:
                "Keeps Tab 4 Semi-Auto DCA baskets (123457) separate from Tab 1 Manual trades (123456), so manual partial closes never mix up DCA calculations.",
        },
        {
            group: "F7 Inputs: Automation & Protection",
            name: "Enable Trailing TP for Semi-Auto Grid",
            defaultValue: "false (5.0 pips)",
            description:
                "Instead of closing the DCA basket the moment it touches Target TP, trails the basket exit by 5.0 pips to catch extra profit on strong bounces.",
        },
    ],
    logic: [
        "Tab 1 (TRADE) Split-TP & Live Dollar R:R: Draws draggable ENTRY, SL, and TP1-TP3 lines on the chart, shows exact dollar risk and reward before you click, splits your lot across 3|3|3 weights, and moves remaining stops to breakeven when TP1 closes.",
        "Smart Partial Close (TP %): Clicking TP BUY or TP SELL sorts open orders on that side from biggest loss to biggest profit and trims your chosen percentage starting with the heaviest loser or smallest winner, freeing margin while letting strong runners ride.",
        "Tab 2 (S&D ZONE) Daily Volume Profile & Supply/Demand Zones: Maps the Daily high-volume price area (POC), upper edge (VAH), and lower edge (VAL) plus untouched M1-H4 Supply/Demand zones so you can place limit orders or snap TP to POC in 1 click.",
        "Tab 3 (TREND) Multi-Timeframe Trend Strength: Checks 6 popular indicators (Sonic R, Structure, SuperTrend, MACD, ADX, VOL-MOM) across 7 timeframes (M1 to D1) and shows overall Buy vs. Sell strength % plus D1 direction.",
        "Tab 4 (SEMI) Dual-Mode DCA & Yellow Combined TP Line: Tracks your whole basket's breakeven with a yellow Combined TP line on the chart. In MODE: BE LOT, it calculates the exact lot size needed so a set pip bounce closes the whole basket at breakeven + $1.00.",
        "Draggable Zone Box, Phone DCA & Smart Shield: Limits DCA entries inside your draggable TRADE BY ZONE box, manages manual MT5 phone trades (Magic 0) when MOBILE DCA is ON, and places a protective opposite Stop order at the edge of your Zone Box (SMART SHIELD: ON) to lock exposure on a breakout and close the basket at +$1.00 net profit.",
    ],
    faqs: [
        {
            question: "How does Smart Partial Close (TP %) choose which trades to trim first?",
            answer: "When you enter a percentage (like 20%) and click TP BUY or TP SELL on Tab 1, the EA sorts open trades on that side by floating profit and closes volume starting from the biggest loser or smallest winner first. This frees up margin while keeping your best winning runners open.",
        },
        {
            question: "Why is MODE: BE LOT safer than a fixed 1.5x Martingale multiplier?",
            answer: "Fixed multipliers (like 1.5x to 2.0x) grow lot sizes very fast after order #8. In MODE: BE LOT, the Multiplier field becomes BE Retrace Pips and calculates the exact lot size needed so a set pip bounce (for example, 60 pips) closes the whole basket at breakeven + $1.00.",
        },
        {
            question: "How do TRADE BY ZONE and SMART SHIELD protect my basket during strong Gold trends?",
            answer: "Clicking TRADE BY ZONE draws a draggable price box on your chart, and DCA recovery orders can only open inside that box. When SMART SHIELD: ON is active, the EA places a protective opposite Stop order at the edge of your Zone Box to lock exposure on a breakout and close the whole BUY + SELL basket as soon as net profit hits +$1.00 (after spread, swap, and commission).",
        },
        {
            question: "How should I use the Daily POC, VAH, and VAL levels on Tab 2 (S&D ZONE)?",
            answer: "Avoid opening fresh trades right on top of the Daily high-volume price area (POC), and use SNAP TP TO POC to set it as your main Take-Profit target instead. Look for Buy setups where an untouched M15 or H1 Demand zone lines up with VAL (lower edge), and Sell setups where an untouched Supply zone lines up with VAH (upper edge) using LIMIT AT VALUE AREA.",
        },
        {
            question: "Why is Tab 5 (SYNC) manual-only, and what is the $200 balance requirement?",
            answer: "Tab 5 uploads your closed trades to your Web Journal only when you click one of the 8 sync buttons (Today, Last 3 Days, Last Week, Last Month, 3M, 6M, Entire History, or Sync Selected Range) using your personal Sync Key. Because nothing uploads in the background, it never slows down MT5 ticks during fast scalping. Real accounts need a $200+ balance to unlock cloud sync (Demo accounts have no minimum).",
        },
        {
            question: "What happens to my open trades if the internet drops or account verification fails?",
            answer: "The EA checks your MT5 account number through the main server, GitHub backup, and a 72-hour local offline cache (no license key required). Even if the panel shows EXPIRED or NETWORK ERROR, it never abandons open trades. It only blocks new first entries while continuing to manage your existing positions and active recovery baskets safely.",
        },
    ],
    colorTheme: "blue",
    functions: [
        {
            title: "3-Target Split Entries & Partial Close",
            desc: "Draw draggable Entry, SL, and TP1-TP3 lines (3:3:3 split) with a live dollar R:R bar, Auto-BE on TP1 hit, and smart TP % partial closes.",
        },
        {
            title: "Daily Volume Profile & Supply/Demand",
            desc: "See the Daily high-volume price area (POC), upper edge (VAH), lower edge (VAL), and untouched M1-H4 Supply/Demand zones to place limit orders or snap TP to POC in 1 click.",
        },
        {
            title: "Multi-Timeframe Trend Strength",
            desc: "Check 6 popular indicators (Sonic R, Structure, SuperTrend, MACD, ADX, VOL-MOM) across 7 timeframes (M1 to D1) and see overall Buy vs. Sell strength %.",
        },
        {
            title: "Smart DCA & BE Lot Mode",
            desc: "Switch between fixed Martingale Multiplier and MODE: BE LOT to calculate the exact lot size needed so a set pip bounce closes the whole basket at breakeven + $1.00.",
        },
        {
            title: "Draggable Zone Box & Smart Shield",
            desc: "Keep DCA trades inside an on-chart Zone Box and place a protective opposite Stop order at the edge of your Zone Box to lock exposure on a breakout and close at +$1.00 net profit.",
        },
        {
            title: "Phone-Trade DCA & On-Demand Sync",
            desc: "Manage manual MT5 phone trades automatically on your VPS with MOBILE DCA, and upload closed trades to your Web Journal only when you click sync on Tab 5.",
        },
    ],
    setupSteps: [
        {
            step: "01",
            title: "Copy the EA File",
            desc: "In MT5, click File -> Open Data Folder -> MQL5 -> Experts. Paste the compiled GoldScalperNinja - TradeManager.ex5 file, then right-click Expert Advisors in Navigator and click Refresh.",
        },
        {
            step: "02",
            title: "Allow WebRequest URLs",
            desc: "Open Tools -> Options -> Expert Advisors. Tick Allow Algorithmic Trading and Allow WebRequest for listed URL, then add Main Server https://thenexttrade.app along with Backup Servers https://raw.githubusercontent.com/ and https://api.github.com.",
        },
        {
            step: "03",
            title: "Open a Clean XAUUSD Chart",
            desc: "Open a clean XAUUSD chart (M5 or M15 works well). Keep only one Trade Manager panel per symbol and Magic number pair.",
        },
        {
            step: "04",
            title: "Attach to Chart & Check Inputs",
            desc: "Drag GoldScalperNinja - TradeManager onto the chart. In the Common tab, tick Allow Algorithmic Trading. In the Inputs tab, keep the defaults (Magic 123456 / Semi-Auto Magic 123457) and click OK.",
        },
        {
            step: "05",
            title: "Turn On Master Algo Trading",
            desc: "Make sure the Algo Trading button on the top MT5 toolbar is green.",
        },
        {
            step: "06",
            title: "Check 5 Tabs & Optional Sync Key",
            desc: "Make sure all 5 tabs (TRADE, S&D ZONE, TREND, SEMI, SYNC) switch smoothly. EA access works automatically via your approved MT5 account number (no license key required). If you want to upload closed trades to your Web Journal on Tab 5 (SYNC), paste your personal Sync Key from Trading Accounts / Settings.",
        },
        {
            step: "07",
            title: "Run on a 24/7 Windows VPS",
            desc: "Whenever using Tab 4 (SEMI) DCA, MOBILE DCA for phone trades, or SMART SHIELD breakout protection, run MT5 on a 24/7 VPS near your broker's server.",
        },
    ],
    riskControls: [
        {
            title: "Rule 1: Set Max Single & Basket Lot Caps",
            desc: "Never leave Max Single Lot (0.50) or Max Basket Lot (2.00) set to 0 (unlimited) on Tab 4. Hard volume limits keep deep recovery chains safely inside your margin.",
        },
        {
            title: "Rule 2: Always Use Target SL or Smart Shield",
            desc: "Never run an open-ended DCA chain with Target SL = 0 and SMART SHIELD: OFF. Always pair your TRADE BY ZONE box with a hard Stop Loss or Smart Shield protection.",
        },
        {
            title: "Rule 3: Use BE Lot or Small Multipliers",
            desc: "Large multipliers (1.8x to 2.0x) grow lot sizes rapidly after order #8. Use MODE: BE LOT or keep multipliers around 1.20x to 1.35x with 30 to 50 pip steps.",
        },
        {
            title: "Rule 4: Never Close Just One Hedged Side",
            desc: "When SMART SHIELD or a recovery basket is working toward the yellow Combined TP line, closing only the winning side leaves the losing side exposed. Use CLOSE ALL DCA instead.",
        },
        {
            title: "Rule 5: Daily Loss Limits & Quiet Rollover Hours",
            desc: "Turn on F7 Daily Trading Limits (2.0% Loss / 3.0% Gain), avoid starting new DCA baskets during wide-spread rollover hours (21:00 to 01:00 UTC), and test for 4 weeks on Demo before trading real money.",
        },
    ],
};
