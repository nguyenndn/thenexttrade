import { Bot } from "lucide-react";
import type { SystemData } from "./types";

export const SHADOW_MATRIX_SYSTEM_DATA: SystemData = {
    slug: "shadow-matrix",
    webRequestServers: [
        { id: "license-raw", role: "MAIN", label: "License Endpoint", url: "https://raw.githubusercontent.com" },
        { id: "license-api", role: "BACKUP", label: "License API", url: "https://api.github.com" },
    ],
    title: "GSN Shadow Matrix",
    version: "v3.34",
    thumbnail:
        "https://pub-6af523b315884a09addb7f94658798ac.r2.dev/trading-systems/gsn-phoenix-grid/matrix-41112e4f-e4d2-4548-8f39-9327cf65b2b6.png",
    description:
        "Asymmetric Dual Grid & Counter-Hedge XAUUSD engine with 6 M5 seed filters, EMA-34 trend reversal lot braking, Dynamic ATR spacing, and Same-Side Smart Pruning.",
    longDescription:
        '<div class="space-y-3"><p class="text-sm font-bold"><strong class="text-gold">Version 3.34: Asymmetric Dual Grid, Counter-Hedge &amp; Smart Pruning Architecture</strong></p><p class="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">GSN Shadow Matrix v3.34 is an asymmetric dual-grid and counter-hedge XAUUSD engine built to neutralize one-way gold trends, combining closed-bar M5 seed filters, automatic counter-hedging, and EMA-34 lot braking so counter-trend drawdowns stay flat while trend-aligned positions compound.</p><div class="space-y-2 border-l-2 border-gray-200 dark:border-white/15 pl-3.5 py-0.5 text-[13px] leading-relaxed"><p><strong class="font-semibold text-gray-900 dark:text-white">Weapon 01 (6 M5 Seed Filters &amp; Fast First-Order Scalp):</strong> Evaluates closed M5 candle signals across 6 selectable engines (MA, SuperTrend, Ichimoku, ADX+RSI, Bollinger Bands, MACD Trend) and banks fast +90-point ($0.90) single-order scalps before grid expansion.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Weapon 02 (Counter-Hedge &amp; M15 Dual Grid):</strong> Locks initial seed drawdown at -250 points (-$2.50) with an opposite Hedge Start position, then expands simultaneous BUY + SELL pairs on new M15 bars every 150 points ($1.50) or adaptive ATR(14) steps.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Weapon 03 (Asymmetric Ladder &amp; EMA-34 Reversal Brake):</strong> Scales winning trend orders by 1.05x while halving counter-trend multipliers (×0.50 = 0.80x) against M5 EMA-34, clamping losing counter-trend lots flat at the 0.02 base lot across all 8 tiers.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Weapon 04 (Same-Side Smart Pruning, Tier &gt;= 5):</strong> Pairs newest winners with oldest same-side losers from Tier 5 at +$1.00 net surplus (closing the losing leg first and verifying broker fill) to continuously recycle the 8-tier ceiling.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Weapon 05 (3-View Obsidian HUD &amp; Async Basket Exit):</strong> Features live account status, direct on-chart Strategy &amp; Risk editing persisted via GlobalVariables, a Monthly Profit Calendar, and parallel OrderSendAsync closure at $50.00 TP.</p></div><p class="text-[13px] font-semibold text-gray-800 dark:text-gray-200">Built for asymmetric trend compounding, flat counter-trend exposure, and sub-3% equity drawdown.</p></div>',
    type: "AUTO_TRADE",
    platform: "MT5",
    icon: Bot,
    targetAsset: "XAUUSD (Gold)",
    strategyStyle:
        "M5 Seeded Asymmetric Dual Grid, Counter-Hedge & Same-Side Smart Pruning",
    recommendedLeverage: "1:200 or higher",
    setupDifficulty: "Easy (10 min)",
    specHighlights: [
        {
            label: "Seed & Fast Scalp",
            value: "6 M5 Strategy Filters + 90-pt ($0.90) First-Order TP",
        },
        {
            label: "Hedge & Dual Grid",
            value: "250-pt ($2.50) Counter-Hedge + 150-pt M15 Dual Pairs",
        },
        {
            label: "Lot Brake Engine",
            value: "1.05x Win / 1.60x Lose + 50% M5 EMA-34 Reversal Brake",
        },
        {
            label: "Pruning & Ceiling",
            value: "Hard 8-Tier Cap + Tier 5 Same-Side Pruning (+$1.00)",
        },
        {
            label: "Volatility Guard",
            value: "M15 New-Bar Gate + Optional Dynamic ATR(14) Spacing",
        },
        {
            label: "Obsidian 3-View UI",
            value: "Live Telemetry, On-Chart Strategy Edit & Profit Calendar",
        },
    ],
    accentRing: "ring-emerald-500/15 dark:ring-emerald-400/15",
    bullets: [
        "6 selectable M5 seed filters & +90-pt ($0.90) fast first-order scalp",
        "250-pt counter-hedge & 150-pt M15 simultaneous BUY + SELL grid",
        "EMA-34 Trend Reversal Brake keeps counter-trend lots flat at 0.02",
        "Same-Side Smart Pruning (Tier >= 5) & $50.00 OrderSendAsync exit",
        "3-View Obsidian HUD: Live Telemetry, Direct Strategy Edit & Profit Calendar",
    ],
    parameters: [
        // Section 1: General & Persistent On-Chart Controls
        {
            group: "1: General & On-Chart Controls",
            name: "Magic Number (InpMagicNumber)",
            defaultValue: "6868686",
            description:
                "Unique order identification tag stamped onto every Shadow Matrix position.",
        },
        {
            group: "1: General & On-Chart Controls",
            name: "Entry Signal Strategy (InpFilterType)",
            defaultValue: "MA (EMA/SMA) [0..5]",
            description:
                "Selectable live on View 1 (2x3 Grid): MA (EMA/SMA), SuperTrend, Ichimoku, ADX + RSI, Bollinger Bands, or MACD Trend. Persisted in MT5 GlobalVariables.",
        },
        {
            group: "1: General & On-Chart Controls",
            name: "Base Lot Size (InpBaseLot)",
            defaultValue: "0.02",
            description:
                "Tier 1 seed lot size adjustable live on View 1 (±0.01 steppers, range 0.01 – 100.0).",
        },
        {
            group: "1: General & On-Chart Controls",
            name: "Grid Step Distance (InpGridStep)",
            defaultValue: "150",
            description:
                "Distance in points ($1.50 on Gold) between M15 dual grid tiers, adjustable live on View 1 (±10 pts).",
        },
        {
            group: "1: General & On-Chart Controls",
            name: "Dynamic ATR Grid Spacing (InpUseDynamicATR)",
            defaultValue: "false (OFF / FIXED)",
            description:
                "Toggles between deterministic 150-point fixed spacing and adaptive volatility spacing (150 + ATR(14) × 1.0).",
        },
        {
            group: "1: General & On-Chart Controls",
            name: "Basket Take Profit $ (InpTPTotal)",
            defaultValue: "50.0",
            description:
                "Combined floating USD profit target ($50.00) that triggers instant parallel OrderSendAsync basket closure.",
        },
        // Section 2: Money Management
        {
            group: "2: Money Management & EMA-34 Brake",
            name: "Winning Side Multiplier (InpMultWin)",
            defaultValue: "1.05",
            description:
                "Gentle multiplier applied when price is in profit relative to the newest open order of that direction (rounded up via MathCeil).",
        },
        {
            group: "2: Money Management & EMA-34 Brake",
            name: "Losing Side Multiplier (InpMultLose)",
            defaultValue: "1.60",
            description:
                "Base multiplier when price is in loss relative to the newest order of that direction, prior to EMA-34 reversal braking.",
        },
        {
            group: "2: Money Management & EMA-34 Brake",
            name: "Reduce Lot on Trend Reversal (InpUseTrendRev)",
            defaultValue: "true",
            description:
                "Activates the M5 EMA-34 Trend Reversal Brake. Halves the multiplier whenever an order is placed against the M5 EMA-34 trend.",
        },
        {
            group: "2: Money Management & EMA-34 Brake",
            name: "Reversal Reduction Ratio (InpTrendRevMult)",
            defaultValue: "0.50",
            description:
                "Multiplier reduction factor (50%) when counter-trend: 1.60 × 0.50 = 0.80x, clamping counter-trend losing lots back to Base Lot (0.02).",
        },
        // Section 3: Grid & Hedge Engine
        {
            group: "3: Grid & Hedge Engine",
            name: "Grid Bar Timeframe (InpGridTF)",
            defaultValue: "15 Minutes (PERIOD_M15)",
            description:
                "New-bar gate for regular dual grid expansion. Prevents opening multiple grid pairs inside a single 60-second news spike candle.",
        },
        {
            group: "3: Grid & Hedge Engine",
            name: "Hedge Distance Points (InpHedgeDist)",
            defaultValue: "250",
            description:
                "Adverse distance in points ($2.50 on Gold) before a solitary seed order locks drawdown with an opposite 'Hedge Start' position.",
        },
        {
            group: "3: Grid & Hedge Engine",
            name: "Max Grid Tiers Per Direction (InpMaxGridTiers)",
            defaultValue: "8",
            description:
                "Hard per-side ceiling (max 8 BUY and 8 SELL orders). Blocks further expansion until Same-Side Smart Pruning frees tier capacity.",
        },
        // Section 4: Smart Pruning Defense
        {
            group: "4: Same-Side Smart Pruning",
            name: "Enable Smart Pruning (InpEnablePruning)",
            defaultValue: "true",
            description:
                "Activates Same-Side Smart Pruning (BUY with BUY, SELL with SELL) to trim tail risk without unbalancing hedge delta.",
        },
        {
            group: "4: Same-Side Smart Pruning",
            name: "Danger Tier Threshold (InpPruneDangerTier)",
            defaultValue: "5",
            description:
                "Minimum open orders on a single side (>= 5) before pairing the newest winning order with the oldest losing order of that same side.",
        },
        {
            group: "4: Same-Side Smart Pruning",
            name: "Pruning Surplus Profit $ (InpPruneMinProfit)",
            defaultValue: "1.0",
            description:
                "Minimum combined net profit ($1.00 USD including swap and commission) required to close the oldest loser first and newest winner second.",
        },
        // Section 5: First Order TP
        {
            group: "5: First Order Fast Scalp",
            name: "First Order TP Points (InpTPFirstPoints)",
            defaultValue: "90",
            description:
                "When only the initial seed order is open (total_orders == 1), closes it immediately at +90 points ($0.90) profit and re-arms the next cycle.",
        },
        // Section 6: Strategy Filters & Sessions
        {
            group: "6: M5 Seed Filters & Sessions",
            name: "6 Built-In M5 Strategy Engines",
            defaultValue: "MA(34) / ST(10,3.0) / Ichi(9,26,52) / ADX+RSI / BB(20,2) / MACD(12,26,9)",
            description:
                "Closed-bar (shift=1) M5 entry engines selectable directly from the on-chart Strategy Settings panel.",
        },
        {
            group: "6: M5 Seed Filters & Sessions",
            name: "Server & 4 Custom Intraday Sessions",
            defaultValue: "07:30–23:59 (Server) / 4 Intraday Slots",
            description:
                "Optional time gates restricting when a new seed cycle (total_orders == 0) may start while keeping active basket management running 24/5.",
        },
    ],
    logic: [
        "Stage 1 (Gate & License Check): Verifies online/cached license state, checks the on-chart EA ACTIVE: ON toggle, and validates trading session windows before starting a new cycle.",
        "Stage 2 (M5 Seed Entry & +90-Pt Fast Scalp): When total_orders == 0, evaluates closed M5 candle signals on the active Strategy Filter (1..6) to open a 0.02 lot seed trade. If it reaches +90 points ($0.90) before hedging, CheckFirstOrderTP() banks the scalp immediately.",
        "Stage 3 (Initial Counter-Hedge at -250 Pts): If the solitary seed order moves -250 points (-$2.50) against entry, CheckHedgeLogic() opens an opposite 'Hedge Start' order, locking the basket into hedged mode (is_hedged = true).",
        "Stage 4 (M15 Dual Grid Expansion): Once hedged, opens simultaneous BUY + SELL pairs ('Grid Buy' + 'Grid Sell') on new M15 bars whenever price moves 150 points ($1.50) beyond boundary orders (or 150 + ATR(14) when Dynamic ATR Spacing is ON), capped at 8 tiers per side.",
        "Stage 5 (Asymmetric Lot Ladder & EMA-34 Reversal Brake): Winning trend sides scale gently by 1.05x (0.02 -> 0.03 -> 0.04...), while losing counter-trend sides against M5 EMA-34 have their 1.60x multiplier halved (×0.50 = 0.80x) and clamped back to 0.02 lot.",
        "Stage 6 (Same-Side Smart Pruning & Async Exit): When either side reaches >= 5 orders, PruneSideSequence() pairs the newest winner with the oldest same-side loser at >= +$1.00 net profit (closing the losing leg first). When total basket profit hits $50.00, CloseAll() flattens all positions in parallel via OrderSendAsync.",
    ],
    faqs: [
        {
            question:
                "How does the EMA-34 Trend Reversal Brake prevent runaway Martingale lot sizes?",
            answer: "In an unprotected 1.60x grid, a violent one-way Gold trend accumulates 2.13 lots on the losing side by Tier 8. Shadow Matrix checks the M5 EMA-34 on every new order: whenever a losing side is counter-trend (e.g., SELL while Close > EMA-34), its 1.60x multiplier is multiplied by 0.50 (= 0.80x) and clamped back to the 0.02 base lot. By Tier 8, the losing side holds only 0.16 lots total while the winning trend side holds 0.44 lots, driving the basket naturally to its $50.00 Take Profit.",
        },
        {
            question:
                "What is Same-Side Smart Pruning and why does it close the losing leg first?",
            answer: "Once either BUY or SELL accumulates 5 or more open positions (Danger Tier Threshold = 5), the EA pairs the newest profitable order on that side with the oldest losing order of that exact same direction. When their combined net profit reaches +$1.00 (including commission and swap), it closes the oldest losing leg first and only closes the winning leg after broker confirmation—ensuring a requote never leaves a deep loser stranded without its winning pair.",
        },
        {
            question:
                "Why does the dual grid wait for a new M15 bar and how does Dynamic ATR Spacing work?",
            answer: "Waiting for the opening tick of a new M15 candle prevents the EA from firing multiple grid levels inside a single 60-second news spike candle. When Dynamic ATR Grid Spacing is toggled [ON], the EA adds M15 ATR(14) × 1.0 on top of the 150-point base step to automatically widen spacing during extreme volatility.",
        },
        {
            question:
                "Can I switch strategies or change Base Lot, Grid Step, and Basket TP directly on the chart?",
            answer: "Yes. Clicking [ STRATEGY SETTINGS ] on the Obsidian panel opens View 1, where you can switch between all 6 M5 seed filters (MA, SuperTrend, Ichimoku, ADX+RSI, Bollinger Bands, MACD Trend) and edit Base Lot Size, Grid Step Distance, Dynamic ATR Spacing, and Basket Take Profit ($). All 5 settings persist automatically in MT5 Terminal GlobalVariables across chart reloads and restarts.",
        },
        {
            question:
                "How should I use the [ LAST ROUND ] button before high-impact USD news?",
            answer: "Two hours before FOMC, NFP, or US CPI releases (or before Friday market close), click [ LAST ROUND ] on the main dashboard. The EA will continue managing, pruning, and hedging your currently open basket until it hits the $50.00 target and closes—and will then pause without opening any new cycles until you toggle [ LAST ROUND ] off.",
        },
        {
            question:
                "What happens if my license expires while a grid basket is still open?",
            answer: "Shadow Matrix uses Graceful License Protection. It never abandons or force-closes open trades in drawdown. If a license check fails while positions are open, the EA blocks new seed cycles (total_orders == 0) while continuing full dual-grid hedging, Same-Side Smart Pruning, and $50.00 basket take-profit closure until your chart is completely flat.",
        },
    ],
    colorTheme: "emerald",
    functions: [
        {
            title: "6 M5 Seed Filters & +90-Pt Fast Scalp",
            desc: "Select from MA (EMA 34), SuperTrend, Ichimoku, ADX+RSI, Bollinger Bands, or MACD Trend on M5, banking quick +90-point ($0.90) single-order scalps.",
        },
        {
            title: "250-Pt Counter-Hedge & M15 Dual Grid",
            desc: "Caps initial seed drawdown at -250 points ($2.50) with an opposite hedge, then expands simultaneous BUY + SELL pairs on M15 every 150 points ($1.50).",
        },
        {
            title: "Asymmetric Ladder & EMA-34 Lot Brake",
            desc: "Compounds with-trend winners by 1.05x while halving counter-trend multipliers (×0.50) against M5 EMA-34 to keep losing counter-trend lots flat at 0.02.",
        },
        {
            title: "M15 New-Bar Gate & Dynamic ATR Spacing",
            desc: "Prevents multi-order clustering during 1-minute news spikes and optionally widens grid steps dynamically using M15 ATR(14) volatility buffers.",
        },
        {
            title: "Same-Side Smart Pruning (Tier >= 5)",
            desc: "Pairs the newest winner with the oldest loser of the same direction at +$1.00 net surplus—closing the losing leg first to recycle the 8-tier ceiling.",
        },
        {
            title: "3-View Obsidian HUD & Async Basket Exit",
            desc: "Includes Live Telemetry, direct on-chart Strategy & Risk Settings, a Monthly Profit Calendar heatmap, and parallel OrderSendAsync closure at $50.00 TP.",
        },
    ],
    setupSteps: [
        {
            step: "01",
            title: "Copy the Compiled EA File",
            desc: "In MT5, click File -> Open Data Folder -> MQL5 -> Experts, paste GoldScalperNinja - Shadow Matrix.ex5, then refresh Expert Advisors in Navigator.",
        },
        {
            step: "02",
            title: "Authorize License WebRequest URLs",
            desc: "Open Tools -> Options -> Expert Advisors, enable Allow Algorithmic Trading and Allow WebRequest for listed URL, and add Main Server https://thenexttrade.app plus Backup Servers https://raw.githubusercontent.com/ and https://api.github.com.",
        },
        {
            step: "03",
            title: "Attach to Clean XAUUSD Chart",
            desc: "Approve your MT5 account number in Dashboard → allow WebRequest URLs → open an XAUUSD (GOLD) chart on M5 or M15 and drag Shadow Matrix onto the chart (no license key required; signal M5 and grid M15 timeframes are locked internally).",
        },
        {
            step: "04",
            title: "Verify Obsidian Panel & EA ACTIVE: ON",
            desc: "Confirm the Obsidian Control Panel renders on the chart and the top-right status indicator reads EA ACTIVE : ON in bright green.",
        },
        {
            step: "05",
            title: "Configure On-Chart Strategy & Risk (View 1)",
            desc: "Click [ STRATEGY SETTINGS ] on the panel to choose your M5 Seed Filter (1..6), Base Lot Size (0.02), Grid Step (150), ATR Spacing, and Basket TP ($50.0).",
        },
        {
            step: "06",
            title: "Run 24/5 on a Low-Latency VPS",
            desc: "Deploy on a dedicated Windows VPS (<15ms latency to broker) so dual-grid management and OrderSendAsync basket exits execute without interruption.",
        },
    ],
    riskControls: [
        {
            title: "Rule 1: Respect Capital Per 0.02 Base Lot",
            desc: "Use $3,000–$5,000 minimum ($10,000 recommended for <3% max DD) per 0.01–0.02 base lot on Standard accounts (1:200+ leverage), or $300 USD (30,000 USC) on Cent accounts.",
        },
        {
            title: "Rule 2: Keep EMA-34 Trend Reversal Brake ON",
            desc: "Always leave Reduce Lot on Trend Reversal = true (0.50 ratio). It prevents counter-trend martingale lot inflation by clamping counter-trend tiers to 0.02 lot.",
        },
        {
            title: "Rule 3: Arm [ LAST ROUND ] Before High-Impact News",
            desc: "Click [ LAST ROUND ] 2 hours before FOMC, NFP, or US CPI releases so the active basket closes cleanly at $50.00 TP and pauses before the news spike.",
        },
        {
            title: "Rule 4: Never Manually Close Only the Winning Side",
            desc: "The winning trend ladder (0.02 -> 0.03 -> 0.04...) funds Same-Side Smart Pruning and the $50.00 Basket TP. Never strip green positions while leaving red tiers open.",
        },
        {
            title: "Rule 5: Hard 8-Tier Ceiling & Scheduled Withdrawals",
            desc: "Keep Max Grid Tiers Per Direction at 7–8 with Danger Tier Threshold at 4–5, and withdraw realized profits on a regular weekly or monthly schedule.",
        },
    ],
};
