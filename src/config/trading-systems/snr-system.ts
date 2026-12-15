import { Layers } from "lucide-react";
import { getMt5WebRequestServers } from "@/lib/sync/sync-urls";
import type { SystemData } from "./types";

export const SNR_SYSTEM_DATA: SystemData = {
    slug: "snr-system",
    webRequestServers: getMt5WebRequestServers(),
    title: "GSN SNR System",
    version: "v1.0",
    thumbnail:
        "https://pub-6af523b315884a09addb7f94658798ac.r2.dev/trading-systems/764eef7e-4400-4411-801d-98a3d1127421/snr-4c86d77c-cfa2-49b0-aed0-c438ca1ff1e2.png",
    description:
        "5-module MT5 Limit Grid EA for XAUUSD. Scans closed candles to place spaced Buy/Sell Limits with hard broker SL/TP and zero DCA.",
    longDescription:
        '<div class="space-y-3"><p class="text-sm font-bold"><strong class="text-gold">Version 1.0: 5-Module Sniper Limit Grid EA</strong></p><p class="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">GSN SNR System v1.0 is an automated 5-module MT5 Expert Advisor built on your broker\'s real OHLC price action and tick volume. Every scan runs on closed candles only (no repainting while a candle is still forming) to place spaced Buy Limit and Sell Limit orders with individual broker-side Stop Loss and Take Profit targets, with zero market chasing and zero DCA recovery.</p><div class="space-y-2 border-l-2 border-gray-200 dark:border-white/15 pl-3.5 py-0.5 text-[13px] leading-relaxed"><p><strong class="font-semibold text-gray-900 dark:text-white">Module 01 (MSNR, Magic 20260900):</strong> Finds fresh candle-body A-peaks, V-valleys, GAP levels, and RBS/SBR flips with touch limits, engulfing tags, and higher-timeframe H4/D1 confirmation.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Module 02 (SMC/OTE + ICT Breaker Blocks, Magic 20260901):</strong> Spots CHoCH and BOS impulse moves, Fibonacci 0.618 to 0.786 OTE pullbacks with FVG and Order Block overlap, plus ICT Breaker Blocks formed after a liquidity sweep.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Module 03 (Dynamic SNR + BB + Sweeps, Magic 20260902):</strong> Tracks unbroken 5-bar swing highs and lows lined up with Bollinger Bands (20, 2.0), guards against equal-high/low traps, and prioritizes levels where price swept liquidity and rejected back.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Module 04 (Multi-TF Supply &amp; Demand, Magic 20260903):</strong> Marks RBD, DBD, DBR, and RBR Supply &amp; Demand zones confirmed by FVG or BOS, and automatically removes H1, H4, and D1 zones that closed candles on your chart have already tested.</p><p><strong class="font-semibold text-gray-900 dark:text-white">Module 05 (5-Point Quasimodo QML, Magic 20260904):</strong> Checks 5-point Over-Under reversals (Origin, Left Shoulder, HL/LH, Head sweep, and CHoCH break within 35 bars) to place Left Shoulder limit orders.</p></div><p class="text-[13px] font-semibold text-gray-800 dark:text-gray-200">Closed-candle signals only, individual broker-side SL/TP on every limit order, and a 0.70x Min Space gap so modules never stack orders at the same price.</p></div>',
    type: "AUTO_TRADE",
    platform: "MT5",
    icon: Layers,
    targetAsset: "XAUUSD (Gold)",
    strategyStyle:
        "5-Module Closed-Bar Sniper Limit Grid (MSNR, SMC/OTE & ICT Breaker Blocks, Dynamic SNR, Multi-TF S&D, 5-Point QML)",
    recommendedLeverage: "1:100 or higher",
    setupDifficulty: "Easy (5 min)",
    specHighlights: [
        {
            label: "Execution Model",
            value: "5-Module Buy/Sell Limit Grid with Hard Broker SL/TP (No DCA)",
        },
        {
            label: "Strategy Modules",
            value: "MSNR, SMC/OTE + ICT Breaker Blocks, Dynamic SNR, Multi-TF S&D, QML",
        },
        {
            label: "Closed-Candle Signals",
            value: "Closed candles only (no repainting) + 0.70x Min Space gap",
        },
        {
            label: "Timeframe Presets",
            value: "M5 ($4 SL) · M15 ($5 SL) · M30 ($7.50 SL) · H1+ ($10 SL) at 1:2 R:R",
        },
        {
            label: "Risk & Sizing",
            value: "Fixed base lot or InpRiskPct % sizing + 1.5x structural SL cap",
        },
        {
            label: "Control Panel",
            value: "On-Chart Control Panel: 5 module toggles, live settings strip, DELETE BUY/SELL",
        },
    ],
    accentRing: "ring-amber-500/15 dark:ring-amber-400/15",
    bullets: [
        "5 closed-candle modules (MSNR, SMC/OTE, SNR, S&D, QML)",
        "Spaced Buy & Sell Limits with hard broker SL/TP (no DCA)",
        "0.70x Min Space gap stops orders stacking at one price",
        "Optional % risk lot sizing, position cap & daily loss stop",
        "Auto M5/M15/M30/H1+ presets & live On-Chart Control Panel",
    ],
    parameters: [
        {
            group: "Source Version",
            name: "EA source version",
            defaultValue: "1.0",
            description:
                "GSN SNR System v1.0 (5-module Sniper Limit Grid EA in GoldScalperNinja_SNR.mq5).",
        },
        {
            group: "Server & Account Sync",
            name: "InpSyncApiUrl",
            defaultValue: "https://thenexttrade.app",
            description:
                "Primary account check and trade sync server URL. Backup WebRequest hosts are https://raw.githubusercontent.com/ and https://api.github.com.",
        },
        {
            group: "Strategy Modules",
            name: "InpEnableMsnr",
            defaultValue: "true",
            description:
                "Turn on Module 1 (MSNR, Magic 20260900): fresh candle-body A/V/GAP levels and RBS/SBR flips.",
        },
        {
            group: "Strategy Modules",
            name: "InpEnableOte",
            defaultValue: "true",
            description:
                "Turn on Module 2 (SMC/OTE, Magic 20260901): Order Blocks, CHoCH/BOS, Fibonacci 0.618 to 0.786 OTE, and FVG zones.",
        },
        {
            group: "Strategy Modules",
            name: "InpEnableSnr",
            defaultValue: "false",
            description:
                "Turn on Module 3 (SNR, Magic 20260902): unbroken 5-bar swing S&R, Bollinger Bands (20, 2.0) overlap, and liquidity sweep rejections.",
        },
        {
            group: "Strategy Modules",
            name: "InpEnableSd",
            defaultValue: "false",
            description:
                "Turn on Module 4 (S&D, Magic 20260903): Supply & Demand zones (RBD, DBD, DBR, RBR) confirmed by FVG or BOS.",
        },
        {
            group: "Strategy Modules",
            name: "InpEnableQml",
            defaultValue: "false",
            description:
                "Turn on Module 5 (QML, Magic 20260904): 5-point Quasimodo (QML) Over-Under Left Shoulder reversal setups.",
        },
        {
            group: "Strategy Modules",
            name: "InpUseHtfMsnr",
            defaultValue: "true",
            description:
                "Include higher-timeframe H4 and D1 Fresh MSNR confirmation inside Module 1 (MSNR).",
        },
        {
            group: "Strategy Modules",
            name: "InpUseBreakerBlocks",
            defaultValue: "true",
            description:
                "Include ICT Breaker Blocks formed after a liquidity sweep inside Module 2 (SMC/OTE).",
        },
        {
            group: "Strategy Modules",
            name: "InpUseHtfSd",
            defaultValue: "true",
            description:
                "Include Multi-TF Supply & Demand zones (H1, H4, D1) inside Module 4 (S&D), automatically removing zones already tested on your chart.",
        },
        {
            group: "Strategy Modules",
            name: "InpLookbackBars",
            defaultValue: "240",
            range: "80..500",
            description:
                "How many closed candles back the EA scans for zones (limited to 80 to 500 bars).",
        },
        {
            group: "Entry & SL/TP Config",
            name: "InpBaseLot",
            defaultValue: "0.02",
            description:
                "Fixed lot size when InpRiskPct is 0.0. Keeping 0.02 applies timeframe presets automatically (M5 0.01, M15 0.02, M30 0.04, H1+ 0.02).",
        },
        {
            group: "Entry & SL/TP Config",
            name: "InpSlPriceDist",
            defaultValue: "5.00",
            description:
                "Base Stop Loss distance in price units. Keeping 5.00 applies timeframe presets automatically (M5 $4.00, M15 $5.00, M30 $7.50, H1+ $10.00).",
        },
        {
            group: "Entry & SL/TP Config",
            name: "InpRrRatio",
            defaultValue: "2.0",
            description:
                "Risk:Reward multiplier (TP = Effective SL * RR, minimum 0.2). Scales up automatically if a wider zone extends SL up to 1.5x.",
        },
        {
            group: "Entry & SL/TP Config",
            name: "InpMinPriceDist",
            defaultValue: "1.50",
            description:
                "Minimum price gap from current market price and between pending orders. Keeping 1.50 applies timeframe presets automatically (M5 $1.50, M15 $3.50, M30 $6.00, H1+ $10.00).",
        },
        {
            group: "Entry & SL/TP Config",
            name: "InpMaxPending",
            defaultValue: "6",
            range: "1..30",
            description:
                "Max combined Buy + Sell pending limit orders per active module (allowed range: 1 to 30).",
        },
        {
            group: "Entry & SL/TP Config",
            name: "InpAutoRescanNewBar",
            defaultValue: "true",
            description:
                "Automatically rescans closed candles on each new bar, removes outdated pending orders when a zone breaks, and places fresh limits.",
        },
        {
            group: "Risk Protection",
            name: "InpRiskPct",
            defaultValue: "0.0",
            description:
                "Dynamic risk % per trade (0.0 = fixed InpBaseLot). Above 0.0, lot size adjusts to the Stop Loss distance so dollar risk per trade stays steady.",
        },
        {
            group: "Risk Protection",
            name: "InpMaxConcurrentPos",
            defaultValue: "0",
            description:
                "Max number of open trades allowed at once across all 5 modules (0 = Off).",
        },
        {
            group: "Risk Protection",
            name: "InpMaxDailyLossPct",
            defaultValue: "0.0",
            description:
                "Daily equity loss % limit (0.0 = Off). When hit, the EA stops placing new orders and cancels all pending orders across all 5 modules.",
        },
        {
            group: "Magic & Dashboard",
            name: "InpMagicBase",
            defaultValue: "20260900",
            description:
                "Starting magic number. The 5 modules use Magic 20260900 to 20260904 (Base through Base+4).",
        },
        {
            group: "Magic & Dashboard",
            name: "InpSlippagePoints",
            defaultValue: "20",
            description:
                "Minimum slippage tolerance in points (adjusts automatically when spread widens).",
        },
        {
            group: "Magic & Dashboard",
            name: "InpEnableDashboard",
            defaultValue: "true",
            description:
                "Shows the interactive On-Chart Control Panel for toggling modules, editing settings live, and managing orders.",
        },
    ],
    logic: [
        "Step 1 (Account Check & Timeframe Presets): Checks your MT5 account status in the background without slowing down chart execution, and applies Gold presets for your chart timeframe when Base Lot (0.02), SL Dist (5.00), or Min Space (1.50) stay at default (M5 0.01/$4/$1.50, M15 0.02/$5/$3.50, M30 0.04/$7.50/$6, H1+ 0.02/$10/$10 at 1:2 R:R).",
        "Step 2 (5-Module Closed-Candle Scan): On each new candle close or manual rescan, checks up to 240 closed candles (allowed range 80 to 500) across active modules (MSNR 20260900, SMC/OTE + ICT Breaker Blocks 20260901, Dynamic SNR + BB + Sweeps 20260902, Multi-TF S&D 20260903, and 5-Point Quasimodo (QML) 20260904) using closed candles only (no repainting while a candle is still forming).",
        "Step 3 (0.70x Min Space Gap & Outdated Order Cleanup): Enforces a 0.70x Min Space gap so modules never stack orders at the same price across all 5 magic numbers, then removes outdated pending orders when a zone breaks or its module is turned off while keeping valid orders active.",
        "Step 4 (Structural SL Extension up to 1.5x & Matching TP): Keeps Stop Loss beyond current spread and widens it cleanly past the outer edge of deeper zones (plus spread buffer) up to a hard 1.5x cap, scaling Take Profit in proportion at Effective SL * InpRrRatio.",
        "Step 5 (Lot Sizing & Pending Order Placement): Uses fixed InpBaseLot (matched to your broker's lot step) when InpRiskPct is 0.0, or scales lot size based on SL distance via InpRiskPct so dollar risk stays steady across 1.5x SL extensions, checking InpMaxConcurrentPos and free margin before placing Buy Limit and Sell Limit orders.",
        "Step 6 (On-Chart Control Panel & Daily Loss Stop): Lets you toggle modules live, auto-apply setting changes, pause Buy or Sell sides with DELETE BUY / DELETE SELL, flatten trades with CLOSE ALL, or trigger RESCAN CHART. If InpMaxDailyLossPct (> 0) is hit, the EA stops new orders and cancels all pending orders across all 5 modules while open trades keep their broker SL/TP.",
    ],
    faqs: [
        {
            question:
                "How does GSN SNR System v1.0 differ from grid or martingale EAs?",
            answer: "GSN SNR System v1.0 is a 5-module Sniper Limit Grid EA that places Buy Limit and Sell Limit orders directly at closed-candle structural zones, with an individual broker-side Stop Loss and Take Profit on every trade. It never averages into losing positions, never uses martingale lot multipliers, and never relies on basket recovery.",
        },
        {
            question:
                "What are the 5 strategy modules and which ones start enabled?",
            answer: "The EA runs 5 independent modules across Magic 20260900 to 20260904: MSNR (Fresh A/V/GAP/RBS/SBR + H4/D1 confirmation) and SMC/OTE (CHoCH/BOS + OTE + FVG + OB + ICT Breaker Blocks) start ON by default, while Dynamic SNR (+ BB + Liquidity Sweeps), Multi-TF S&D (H1/H4/D1), and 5-Point Quasimodo (QML) start OFF and can be toggled in F7 Inputs or on the On-Chart Control Panel.",
        },
        {
            question:
                "How do timeframe presets and 1.5x structural SL extension work?",
            answer: "When InpBaseLot (0.02), InpSlPriceDist (5.00), and InpMinPriceDist (1.50) stay at default, the EA adjusts them to your chart timeframe (M5: 0.01 lot / $4 SL / $1.50 space; M15: 0.02 / $5 / $3.50; M30: 0.04 / $7.50 / $6; H1+: 0.02 / $10 / $10) at 1:2 R:R. If a detected zone needs a wider stop, SL extends cleanly past the zone edge up to 1.5x the base SL and scales TP to match.",
        },
        {
            question:
                "How does % risk sizing (InpRiskPct) work and how are duplicate orders prevented?",
            answer: "When InpRiskPct is 0.0, trades use fixed InpBaseLot. When set above 0.0, lot size adjusts automatically for the actual SL distance (including any 1.5x extension) so your dollar risk per trade stays consistent. A 0.70x Min Space gap also keeps modules from stacking orders near any existing pending order or open trade across all 5 magic numbers.",
        },
        {
            question:
                "Do I need a license key, and what happens if my account is locked while trades are open?",
            answer: "No license key is required. Submit your MT5 account number in your Trading Systems dashboard and add https://thenexttrade.app (plus https://raw.githubusercontent.com/ and https://api.github.com) to MT5 WebRequest URLs. If an account is locked while trades are open, the panel shows EA ACTIVE : LIC LOCKED, cancels all pending orders, and leaves open trades protected by their broker SL/TP.",
        },
        {
            question:
                "Does GSN SNR System v1.0 filter news, and how do DELETE BUY, DELETE SELL, and CLOSE ALL work?",
            answer: "GSN SNR System v1.0 has no built-in news calendar filter, so use InpMaxDailyLossPct or clear pending orders before major USD releases. On the On-Chart Control Panel, DELETE BUY and DELETE SELL cancel pending orders on that side (and pause new ones on that side until you click RESCAN CHART), while CLOSE ALL closes open EA trades across all 5 modules.",
        },
    ],
    colorTheme: "gold",
    functions: [
        {
            title: "MSNR Fresh Body Levels (Module 1)",
            desc: "Finds candle-body A-peaks, V-valleys, GAP levels, and RBS/SBR flips on closed candles only (no repainting while a candle is still forming), with touch limits, engulfing tags, and higher-timeframe H4/D1 confirmation (Magic 20260900, ON by default).",
        },
        {
            title: "SMC/OTE & ICT Breaker Blocks (Module 2)",
            desc: "Maps CHoCH/BOS impulse moves, Fibonacci 0.618 to 0.786 OTE zones with FVG and Order Block overlap, plus ICT Breaker Blocks formed after a liquidity sweep in the last 35 closed bars (Magic 20260901, ON by default).",
        },
        {
            title: "Dynamic SNR, BB & Liquidity Sweeps (Module 3)",
            desc: "Tracks unbroken 5-bar swing highs and lows lined up with Bollinger Bands (20, 2.0), guards against equal-high/low traps, and prioritizes levels where price swept highs or lows and rejected back (Magic 20260902).",
        },
        {
            title: "Multi-TF Supply & Demand H1/H4/D1 (Module 4)",
            desc: "Spots RBD, DBD, DBR, and RBR Supply & Demand zones confirmed by strong FVG or BOS moves, automatically removing H1, H4, and D1 zones already tested by closed candles on your chart (Magic 20260903).",
        },
        {
            title: "5-Point Quasimodo QML (Module 5)",
            desc: "Checks strict 5-point Over-Under reversals (Origin, Left Shoulder, HL/LH, Head sweep, and CHoCH break within 35 bars) with clean swing-leg checks and Left Shoulder limit entries (Magic 20260904).",
        },
        {
            title: "On-Chart Control Panel",
            desc: "Toggle all 5 modules live, edit Base Lot, SL Dist, R:R, Min Space, and Max Pending with instant auto-apply, check H4/H1 trend bias and today's PnL, or click DELETE BUY, DELETE SELL, CLOSE ALL, and RESCAN CHART.",
        },
    ],
    setupSteps: [
        {
            step: "01",
            title: "Copy the EA File to MT5",
            desc: "In MT5, open File -> Open Data Folder -> MQL5 -> Experts, copy GoldScalperNinja_SNR.ex5 into the folder, then right-click Expert Advisors in Navigator and click Refresh.",
        },
        {
            step: "02",
            title: "Allow Algo Trading & WebRequest URLs",
            desc: "Open Tools -> Options -> Expert Advisors, turn on Allow Algorithmic Trading and Allow WebRequest for listed URL, and add https://thenexttrade.app along with backup hosts https://raw.githubusercontent.com/ and https://api.github.com.",
        },
        {
            step: "03",
            title: "Attach to Chart & Verify Account Access",
            desc: "Submit and approve your MT5 account number in your Trading Systems dashboard (no license key required), open an XAUUSD or supported symbol chart (M5, M15, M30, or H1+), and attach GSN SNR System v1.0.",
        },
        {
            step: "04",
            title: "Check Modules & Timeframe Presets",
            desc: "Confirm the On-Chart Control Panel shows EA ACTIVE : ON. MSNR and SMC/OTE start ON by default while SNR, S&D, and QML can be toggled right on the panel; check your active Base Lot, SL Dist, R:R, Min Space, and Max Pending values.",
        },
        {
            step: "05",
            title: "Set Risk Limits & Test on Demo First",
            desc: "InpRiskPct, InpMaxConcurrentPos, and InpMaxDailyLossPct all start at 0 (fixed lot / OFF). Set your daily drawdown limit and position cap as needed, and test DELETE BUY, DELETE SELL, CLOSE ALL, and RESCAN CHART on a Demo account before going live.",
        },
    ],
    riskControls: [
        {
            title: "Rule 1: Size for Up to 1.5x Structural SL Extension",
            desc: "When a deeper zone plus spread buffer is wider than your base SL distance, the EA can widen SL up to 1.5x. Turn on InpRiskPct (> 0) if you want lot size scaled automatically so your dollar risk stays constant per trade.",
        },
        {
            title: "Rule 2: Watch Total Exposure Across 5 Modules",
            desc: "Each active module uses its own magic number (20260900 to 20260904) and can place up to InpMaxPending (default 6, allowed 1 to 30) pending orders. Even with the 0.70x Min Space gap, set InpMaxConcurrentPos (> 0) to cap total open trades across all 5 modules.",
        },
        {
            title: "Rule 3: Turn On Daily Drawdown Stop Before Going Live",
            desc: "InpMaxDailyLossPct starts at 0.0 (OFF). Setting a positive daily loss % stops new orders and cancels all pending orders across all 5 modules if hit, while open trades keep their broker SL/TP.",
        },
        {
            title: "Rule 4: Check Timeframe Presets Before Trading",
            desc: "Leaving InpBaseLot (0.02), InpSlPriceDist (5.00), or InpMinPriceDist (1.50) at default applies Gold presets automatically for your chart timeframe (M5, M15, M30, H1+). Enter custom F7 values or edit the On-Chart Control Panel strip to override them.",
        },
        {
            title: "Rule 5: Clear Pending Orders Manually Before Major USD News",
            desc: "GSN SNR System v1.0 does not have a built-in news pause. Before major USD releases (NFP, CPI, FOMC), click DELETE BUY and DELETE SELL to cancel all pending orders on each side, and use CLOSE ALL if you want to close open trades.",
        },
    ],
};
