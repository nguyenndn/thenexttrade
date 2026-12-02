import type { RuleCategory, RuleSeverity } from "./playbook-presets";

export type TradingSopPillarId =
    | "sr-drawing"
    | "entry-execution"
    | "risk-management"
    | "backtest-sop";

export interface TradingTipRuleDraft {
    title: string;
    description: string;
    category: RuleCategory;
    severity: RuleSeverity;
}

export interface TradingSopItem {
    id: string;
    title: string;
    detail: string;
    ruleDraft?: TradingTipRuleDraft;
}

export interface TradingSopPillar {
    id: TradingSopPillarId;
    title: string;
    subtitle: string;
    badgeLabel: string;
    items: TradingSopItem[];
}

export const TRADING_SOP_PILLARS: TradingSopPillar[] = [
    {
        id: "sr-drawing",
        title: "Key Levels & Chart Setup",
        subtitle: "Mark clean support, resistance, and supply/demand zones across Price Action and SMC.",
        badgeLabel: "10 Chart Rules",
        items: [
            {
                id: "sr-1",
                title: "Use Line Chart (Alt+3) to Find Exact Body Levels",
                detail: "Press Alt+3 on MT5 to hide noisy broker wicks and mark exact Open/Close turning points on H4 and H1.",
            },
            {
                id: "sr-2",
                title: "Prioritize Higher Timeframes (D1 > H4 > H1)",
                detail: "Fresh H4/D1 zones override M5/M15 setups—never buy directly into H4 resistance/supply or short into H4 support.",
            },
            {
                id: "sr-3",
                title: "Trade Only 100% Fresh (Untouched) Zones",
                detail: "Focus on S/R, Order Blocks, and FVGs with zero prior body or wick touches since they formed.",
                ruleDraft: {
                    title: "Verify S/R zone is 100% Fresh (zero prior wick or body touches)",
                    description: "Skip any support, resistance, or supply/demand zone that already absorbed orders on an earlier visit.",
                    category: "ENTRY",
                    severity: "HIGH",
                },
            },
            {
                id: "sr-4",
                title: "Mark Zones Used After the First Retest",
                detail: "Once price touches a level and reacts, mark it used—avoid buying support or selling resistance on a 3rd or 4th visit.",
            },
            {
                id: "sr-5",
                title: "Require a Full Candle-Body Close for Structure Breaks",
                detail: "Wicks poking past a swing high or low are sweeps, not breaks; wait for a full body close to confirm BOS, CHoCH, or SBR/RBS.",
            },
            {
                id: "sr-6",
                title: "Flip Broken Support Into Resistance (SBR / RBS)",
                detail: "When a strong momentum candle closes through support, wait for the first pullback to short it as resistance (and vice-versa).",
            },
            {
                id: "sr-7",
                title: "Mark Equal Highs & Lows as Stop-Loss Orders",
                detail: "Clean double-tops and double-bottoms hold pending stop orders; wait for price to sweep them before looking for reversals.",
            },
            {
                id: "sr-8",
                title: "Measure Asian Range Before London Open",
                detail: "Check XAUUSD Asian range (00:00–06:30 UTC): tight sideways boxes (< 100 pips / $10) favor breakouts; wide ranges (> 150 pips) often move sideways.",
            },
            {
                id: "sr-9",
                title: "Check Daily ADR Before Chasing Late Moves",
                detail: "Skip late-session trend entries when Gold has already moved 85–100% of its 14-day Average Daily Range (ADR).",
            },
            {
                id: "sr-10",
                title: "Keep Maximum 2–3 Active Zones on Your Chart",
                detail: "Plot only the nearest Fresh H4/D1 supply, Fresh H4/D1 demand, and session high/low so your bias stays clear and uncluttered.",
            },
        ],
    },
    {
        id: "entry-execution",
        title: "Entry & Session Timing",
        subtitle: "Trade liquid sessions, avoid news slippage, and wait for price to reach your zone.",
        badgeLabel: "10 Entry Rules",
        items: [
            {
                id: "entry-1",
                title: "Map H4 / D1 Direction Before Opening M5/M15",
                detail: "Always know your higher-timeframe trend bias and target zone before dropping down to lower timeframes to look for triggers.",
                ruleDraft: {
                    title: "Define H4/D1 direction and target zone before checking M5/M15 charts",
                    description: "Align every intraday or scalp setup with clear higher-timeframe structure.",
                    category: "SESSION",
                    severity: "HIGH",
                },
            },
            {
                id: "entry-2",
                title: "Focus on Liquid Windows (London & NY Overlap)",
                detail: "Trade London Open (07:00–10:00 UTC) and London/NY Overlap (12:30–16:00 UTC) when spreads are tight and moves follow through.",
                ruleDraft: {
                    title: "Trade during high-liquidity London and New York session windows",
                    description: "Avoid thin off-session sideways drift where fakeouts and wide spreads hurt performance.",
                    category: "SESSION",
                    severity: "MEDIUM",
                },
            },
            {
                id: "entry-3",
                title: "Stand Aside 15–30 Mins Around Red-Folder USD News",
                detail: "Cancel pending limits and avoid opening trades right before CPI, NFP, FOMC, or Fed speeches where stops can slip 30–80 pips.",
                ruleDraft: {
                    title: "Stand aside and cancel limits 15–30 minutes before high-impact USD news",
                    description: "Protect accounts from news spread spikes and slippage across Stop-Loss orders.",
                    category: "SESSION",
                    severity: "HIGH",
                },
            },
            {
                id: "entry-4",
                title: "Avoid Rollover Spread Traps (21:00–01:00 UTC)",
                detail: "Spreads widen 5x–10x at daily close/open; press F8 on MT5 to show the Ask Price Line so wide spreads do not clip Short stops.",
                ruleDraft: {
                    title: "Avoid opening trades during rollover spread spikes (21:00–01:00 UTC)",
                    description: "Check live Bid/Ask spread on MT5 before entering or leaving tight stops active at rollover.",
                    category: "SESSION",
                    severity: "HIGH",
                },
            },
            {
                id: "entry-5",
                title: "Never Open Trades Mid-Range Between Two Zones",
                detail: "Entering halfway between support and resistance forces wide stop-losses and ruins your Risk-to-Reward ratio.",
                ruleDraft: {
                    title: "Never open trades mid-range between two opposite S/R levels",
                    description: "Do not enter unless price is testing a pre-marked structural boundary.",
                    category: "PSYCHOLOGY",
                    severity: "HIGH",
                },
            },
            {
                id: "entry-6",
                title: "Wait for a Closed M15 / M5 Rejection Candle",
                detail: "When price approaches fast, wait for a closed Pinbar wick or Engulfing candle at your H4/D1 zone instead of placing unconfirmed limits.",
                ruleDraft: {
                    title: "Wait for closed M15/M5 Pinbar or Engulfing rejection at H4/D1 S/R",
                    description: "Never step in front of strong momentum without candle-close confirmation.",
                    category: "ENTRY",
                    severity: "HIGH",
                },
            },
            {
                id: "entry-7",
                title: "Never Chase Extended Breakout Candles",
                detail: "Let price pull back to the broken S/R, FVG, or Order Block instead of buying the top of a big green bar.",
            },
            {
                id: "entry-8",
                title: "Cancel Unfilled Limits If Target Hits First",
                detail: "If price reaches your Take-Profit target before touching your Limit order, delete the leftover pending order immediately.",
                ruleDraft: {
                    title: "Cancel unfilled pending limit orders if price hits TP1 before entry",
                    description: "Do not let old limit orders fill on late opposite reversals.",
                    category: "MANAGEMENT",
                    severity: "MEDIUM",
                },
            },
            {
                id: "entry-9",
                title: "Set Price Alerts 10–15 Pips Ahead of Your Zone",
                detail: "Let TradingView or MT5 price alerts call you to the desk instead of staring at M1 candles and forcing boredom clicks.",
                ruleDraft: {
                    title: "Set price alerts at key zones instead of watching M1/M5 charts all day",
                    description: "Open charts only after price alerts confirm zone arrival.",
                    category: "PSYCHOLOGY",
                    severity: "MEDIUM",
                },
            },
            {
                id: "entry-10",
                title: "No Clean Setup = Stay in Cash",
                detail: "Staying out on messy, sideways days protects both your equity and mental focus for A+ sessions.",
                ruleDraft: {
                    title: "Stay in cash with zero trades when no A+ setup forms",
                    description: "Preserving capital is an active position.",
                    category: "PSYCHOLOGY",
                    severity: "HIGH",
                },
            },
        ],
    },
    {
        id: "risk-management",
        title: "Risk & Capital Protection",
        subtitle: "Clear position sizing math, accurate Gold buffers, correlation limits, and daily stops.",
        badgeLabel: "10 Risk Rules",
        items: [
            {
                id: "risk-1",
                title: "Risk 0.5%–1% Per Trade (Max 2%)",
                detail: "On a $10,000 account, 1% risk is $100 per trade—even 5 straight losses still leave 95% of your account intact.",
                ruleDraft: {
                    title: "Cap total risk strictly at 1% (max 2%) account equity per trade",
                    description: "Fixed % risk keeps any losing streak small and easy to recover from.",
                    category: "RISK",
                    severity: "HIGH",
                },
            },
            {
                id: "risk-2",
                title: "Size Lots From Stop Distance ($ Risk ÷ SL Pips)",
                detail: "Example on $10,000 at 1% ($100 risk): a 50-pip ($5.00) Gold stop uses 0.20 lot; a 100-pip ($10.00) stop uses 0.10 lot.",
                ruleDraft: {
                    title: "Calculate exact position lot size from stop-loss distance and equity %",
                    description: "Adjust lots dynamically so wide stops carry smaller size and identical dollar risk.",
                    category: "RISK",
                    severity: "HIGH",
                },
            },
            {
                id: "risk-3",
                title: "Allow Both Wick Buffer & Real Bid/Ask Spread on Gold",
                detail: "Normal XAUUSD spread is 1–3 pips (10–30 points), while stop-hunt wicks poke 10–15 pips ($1.00–$1.50) past swings—allow both behind your SL.",
                ruleDraft: {
                    title: "Place SL beyond swing high or low plus XAUUSD wick & spread buffer",
                    description: "Account for both real Bid/Ask spread (10–30 points) and routine wick noise.",
                    category: "RISK",
                    severity: "HIGH",
                },
            },
            {
                id: "risk-4",
                title: "Attach a Hard Server Stop-Loss on Every Order",
                detail: "Every market or limit order must carry a server-side Stop Loss from second zero—mental stops fail during fast Gold spikes.",
                ruleDraft: {
                    title: "Attach a hard server Stop Loss before submitting any entry order",
                    description: "Never hold an open position without a server-side Stop Loss in place.",
                    category: "RISK",
                    severity: "HIGH",
                },
            },
            {
                id: "risk-5",
                title: "Cap Combined Risk on Correlated USD Pairs",
                detail: "Going Long XAUUSD, EURUSD, and GBPUSD at 1% each equals a 3% bet against USD—cap total correlated risk at 1.5%–2%.",
                ruleDraft: {
                    title: "Cap total open risk across correlated USD pairs below 2% equity",
                    description: "Avoid multiplying the same USD directional bet across Gold, EURUSD, and GBPUSD.",
                    category: "RISK",
                    severity: "HIGH",
                },
            },
            {
                id: "risk-6",
                title: "Require Minimum 1:2.0 R:R (or Min 50 / 100 Pips)",
                detail: "Skip tight setups blocked by nearby opposite H4/D1 levels that cannot give at least 1:2.0 R:R or 50–100 pips on Gold.",
                ruleDraft: {
                    title: "Require minimum 1:2.0 R:R (or min 50 / 100 pips profit) before entry",
                    description: "Skip setups blocked by nearby opposite levels below 2.0R.",
                    category: "EXIT",
                    severity: "MEDIUM",
                },
            },
            {
                id: "risk-7",
                title: "Set Take-Profit 5–10 Pips Ahead of Opposite H4/D1 S/R",
                detail: "Take profit slightly before the next H4/D1 barrier instead of hoping price cuts straight through opposite orders.",
                ruleDraft: {
                    title: "Place Take Profit 5–10 pips ahead of opposite Fresh H1/H4 S/R",
                    description: "Lock in gains before price hits pending counter-orders.",
                    category: "EXIT",
                    severity: "MEDIUM",
                },
            },
            {
                id: "risk-8",
                title: "Move Stop to Breakeven + Commission at +1.0R / TP1",
                detail: "Shift SL to entry + 3–5 points ($0.03–$0.05) on TP1 so round-turn commission is covered while the remaining position stays risk-free.",
                ruleDraft: {
                    title: "Lock partial profit and move stop to Breakeven + commission after +1.0R",
                    description: "Protect winning trades from turning into net-negative commission losses.",
                    category: "MANAGEMENT",
                    severity: "MEDIUM",
                },
            },
            {
                id: "risk-9",
                title: "Stop Trading After 2 Losses or -2% Daily Loss",
                detail: "Two full stop-outs in one session mean poor market conditions or emotional trading—close MT5 and come back tomorrow.",
                ruleDraft: {
                    title: "Stop trading for the day after 2 losses or reaching -2% Daily Max Loss",
                    description: "Zero revenge trading after back-to-back stop-outs.",
                    category: "RISK",
                    severity: "HIGH",
                },
            },
            {
                id: "risk-10",
                title: "Never Widen Stop-Loss or Average Down Into Losers",
                detail: "Accept your planned -1R stop cleanly; moving stops wider or adding lots to losing trades destroys accounts.",
                ruleDraft: {
                    title: "Never widen Stop Loss or add lots to a losing trade",
                    description: "Respect your planned stop-loss every time instead of adding to losers.",
                    category: "PSYCHOLOGY",
                    severity: "HIGH",
                },
            },
        ],
    },
    {
        id: "backtest-sop",
        title: "100-Trade Backtest SOP",
        subtitle: "Verify positive expectancy with real numbers on 100 trades before sizing up live.",
        badgeLabel: "10 Test Rules",
        items: [
            {
                id: "bt-1",
                title: "Step Forward Candle-by-Candle in Bar Replay",
                detail: "Hide future price action completely and step bar-by-bar so hindsight bias cannot skew your entries.",
            },
            {
                id: "bt-2",
                title: "Test One Strategy & One Pair Per 100-Trade Batch",
                detail: "Finish 100 samples on one strategy and one pair (e.g., XAUUSD) before mixing other setups.",
            },
            {
                id: "bt-3",
                title: "Mark D1 / H4 Zones Before Stepping Into M15/M5",
                detail: "Draw higher-timeframe levels before looking at M5/M15 candles so your backtest matches live session prep.",
            },
            {
                id: "bt-4",
                title: "Subtract Real Spread & Commission From Every Result",
                detail: "Deduct 2–3 pips ($0.20–$0.30 spread + commission) on XAUUSD trades so tight scalp numbers stay realistic.",
            },
            {
                id: "bt-5",
                title: "Record Outcomes in Net R-Multiples (-1R, 0R, +2.5R)",
                detail: "Log exact net R-multiple and stop-loss pip size on every sample trade to measure true expectancy.",
            },
            {
                id: "bt-6",
                title: "Save Entry & Exit Screenshots for All 100 Trades",
                detail: "Save both winning and losing chart screenshots so you learn to spot patterns faster.",
            },
            {
                id: "bt-7",
                title: "Compare Win Rate: 1st-Touch Fresh vs. Retested Zones",
                detail: "Tag zone freshness in every sample trade to measure the exact win-rate gap in your own statistics.",
            },
            {
                id: "bt-8",
                title: "Break Down Win Rate by Session (Asia / London / NY)",
                detail: "Find which session delivers your cleanest wins and cut the hours that cause most stop-outs.",
            },
            {
                id: "bt-9",
                title: "Require Profit Factor >= 1.5 & Max DD < 8% to Pass",
                detail: "Only move a setup to live capital when 100 sample trades prove clear positive expectancy and controlled drawdown.",
            },
            {
                id: "bt-10",
                title: "Trade 0.25%–0.5% Risk for First 20 Live MT5 Trades",
                detail: "Verify real broker execution, slippage, and live emotions at small risk before scaling up to 1% per trade.",
            },
        ],
    },
];
