import { Bot } from "lucide-react";
import { getGsnEaFullWebRequestServers } from "@/lib/sync/sync-urls";
import type { SystemData } from "./types";

export const GOLDSCALPERNINJA_SYSTEM_DATA: SystemData = {
    slug: "goldscalperninja",
    webRequestServers: getGsnEaFullWebRequestServers(),
    title: "GoldScalperNinja EA",
    version: "v3.1",
    thumbnail:
        "https://pub-6af523b315884a09addb7f94658798ac.r2.dev/trading-systems/goldscalperninja/gsn-ea-7530ef33-c841-4697-aec0-332842077f96.png",
    description:
        "Automated XAUUSD EA with trailing stop entries, D1 trend bias, two-step losing order cleanup, and v3.1 lot-price spacing.",
    longDescription:
        '<div class="space-y-3"><p class="text-sm font-bold"><strong class="text-gold">Version 3.1: 5-Layer Gold Trading System</strong></p><p class="text-[13px] sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed">GoldScalperNinja v3.1 is an automated XAUUSD Expert Advisor built to avoid the three biggest grid traps on gold: buying straight into a drop, holding stuck orders against a strong trend, and running out of margin during one-way moves.</p><div class="space-y-2 border-l-2 border-gray-200 dark:border-white/15 pl-3.5 py-0.5 text-[13px] leading-relaxed"><p><strong class="font-semibold text-gray-900 dark:text-white">1. Trailing Stop Orders:</strong> Trailing Buy Stop and Sell Stop orders follow price and only fill after a real bounce by your minimum distance, so you do not buy straight into a drop.</p><p><strong class="font-semibold text-gray-900 dark:text-white">2. Two-Phase Pruning:</strong> Works in two clear steps. Phase 1 banks fresh scalp profit first and confirms the close. Phase 2 uses that profit to close your oldest losing order at a net gain.</p><p><strong class="font-semibold text-gray-900 dark:text-white">3. Trend Master D1 Filter:</strong> Uses yesterday\'s range and the Average Daily Range (ADR) at the D1 open to set daily Buy-only, Sell-only, or Two-way zones, and locks counter-trend entries when a strong trend runs.</p><p><strong class="font-semibold text-gray-900 dark:text-white">4. Lot-Price Distance Filter (v3.1):</strong> Ensures bigger recovery lots can only open at a better price than smaller ones, and stops orders from clustering too close together during fast gold spikes.</p><p><strong class="font-semibold text-gray-900 dark:text-white">5. On-Chart Panel &amp; Phone Remote:</strong> Live chart panel with 7 color-coded status blocks, 1-click manual controls, and remote ON/OFF control from the MT5 mobile app using a pending order at 999.00.</p></div><p class="text-[13px] font-semibold text-gray-800 dark:text-gray-200">Built for disciplined grid spacing, steady debt reduction, and clear account protection.</p></div>',
    type: "AUTO_TRADE",
    platform: "MT5",
    icon: Bot,
    targetAsset: "XAUUSD (Gold)",
    strategyStyle:
        "Price-Chasing Stop Grid with D1 Trend Master & Lot-Price Distance Filter",
    recommendedLeverage: "1:100 or higher",
    setupDifficulty: "Easy (5 min)",
    specHighlights: [
        { label: "Primary Asset", value: "XAUUSD (Gold)" },
        { label: "Chart Timeframe", value: "Any TF (uses D1 Trend Master bias)" },
        { label: "Entry Modes", value: "Stop, StopLimit, or Virtual Stop (VPO)" },
        {
            label: "Distance Filter",
            value: "Lot-Price spacing & cluster guard (v3.1)",
        },
        {
            label: "Phone Remote",
            value: "MT5 mobile pending order at 999.00",
        },
        {
            label: "Safety Layers",
            value: "Lot caps, Global SL, Daily limits, News, Safe close",
        },
    ],
    accentRing: "ring-gold/20",
    bullets: [
        "Trailing Buy/Sell Stops fill only after a real bounce",
        "Two-step cleanup uses fresh profit to close old losers",
        "Lot-Price filter keeps bigger lots at better prices (v3.1)",
        "D1 Trend Master sets Buy-only, Sell-only, or Two-way bias",
        "On-chart panel plus MT5 phone remote switch at 999.00",
    ],
    parameters: [
        // Identity
        {
            group: "Identity",
            name: "Magic",
            defaultValue: "888",
            description:
                "Unique ID tag so this EA only manages its own orders on the chart.",
        },
        // Group 1A: Direction & Permission
        {
            group: "1A: Order Direction",
            name: "Trade direction mode",
            defaultValue: "Auto Trend Master",
            description:
                "Main direction mode: Auto Trend Master, Only BUY, Only SELL, or BUY & SELL.",
        },
        {
            group: "1A: Order Direction",
            name: "Allow entries in trend direction",
            defaultValue: "false",
            description:
                "When true, lets the EA add extra orders with the trend past your best open price.",
        },
        {
            group: "1A: Order Direction",
            name: "Global permission to open BUY",
            defaultValue: "true",
            description:
                "Master BUY lock. If false, the EA never opens BUY trades even if the panel button is ON.",
        },
        {
            group: "1A: Order Direction",
            name: "Global permission to open SELL",
            defaultValue: "true",
            description:
                "Master SELL lock. If false, the EA never opens SELL trades even if the panel button is ON.",
        },
        // Group 1B: Entry & Grid Spacing
        {
            group: "1B: Entry & Grid Spacing",
            name: "Entry mode",
            defaultValue: "Stop orders",
            description:
                "How entries are placed: broker Stop orders, StopLimit orders, or hidden Virtual Stop (VPO).",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "First grid step (points)",
            defaultValue: "40",
            description:
                "Distance in points from current price where the first pending stop order is placed.",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "Minimum distance between orders (points)",
            defaultValue: "50",
            description:
                "Minimum bounce in points required before a recovery order can trigger.",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "Grid step (points)",
            defaultValue: "50",
            description:
                "Normal spacing in points from your worst open trade before placing the next recovery order.",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "Min distance after MaxTrade (points)",
            defaultValue: "50",
            description:
                "Wider bounce distance required once open trades pass the step-switch count.",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "Grid step after MaxTrade (points)",
            defaultValue: "50",
            description:
                "Wider grid spacing used for deeper recovery trades after the step-switch count.",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "Threshold before switching to Step1",
            defaultValue: "5",
            description:
                "Number of open orders before the EA switches to the wider recovery spacing.",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "Trail pending orders by price (points)",
            defaultValue: "40",
            description:
                "How closely pending stop orders follow price down on drops or up on rallies.",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "Enable aggressive mode",
            defaultValue: "false",
            description:
                "Keeps extra stop orders active and pulls lagging pending orders closer during fast trends.",
        },
        {
            group: "1B: Entry & Grid Spacing",
            name: "Deviation for virtual stop DEAL",
            defaultValue: "5",
            description:
                "Max slippage in points allowed when a Virtual Stop opens a market trade.",
        },
        // Group 1C: Lot Sizing & Lot Caps
        {
            group: "1C: Lot Sizing & Caps",
            name: "Initial lot size",
            defaultValue: "0.01",
            description:
                "Starting lot size for the first trade in each new cycle.",
        },
        {
            group: "1C: Lot Sizing & Caps",
            name: "Additive lot multiplier",
            defaultValue: "0.0",
            description:
                "Fixed lot size added on each new tier level (for straight-line sizing).",
        },
        {
            group: "1C: Lot Sizing & Caps",
            name: "Exponential lot multiplier",
            defaultValue: "1.5",
            description:
                "Lot multiplier applied at each new tier (Styles A to D). Main risk setting.",
        },
        {
            group: "1C: Lot Sizing & Caps",
            name: "Orders per tier (lot step levels)",
            defaultValue: "2",
            description:
                "How many trades use the same lot size before stepping up to the next tier.",
        },
        {
            group: "1C: Lot Sizing & Caps",
            name: "Enable per-order lot cap",
            defaultValue: "false",
            description:
                "Turns on a maximum lot limit for any single trade.",
        },
        {
            group: "1C: Lot Sizing & Caps",
            name: "Max lot per single order",
            defaultValue: "1.0",
            description:
                "Largest lot size allowed on one trade when the per-order cap is on.",
        },
        {
            group: "1C: Lot Sizing & Caps",
            name: "Enable total lot cap",
            defaultValue: "false",
            description:
                "Blocks any new trade that would push total BUY + SELL lots past your limit.",
        },
        {
            group: "1C: Lot Sizing & Caps",
            name: "Max total lot (both sides)",
            defaultValue: "10.0",
            description:
                "Hard ceiling on combined open lots across both BUY and SELL trades.",
        },
        // Group 2: Distance Filter (NEW v3.1)
        {
            group: "2: Distance Filter (v3.1)",
            name: "Distance filter mode",
            defaultValue: "Block the order",
            description:
                "Lot-Price filter rule: Block the order (default), Reduce lot to fit, or Off.",
        },
        {
            group: "2: Distance Filter (v3.1)",
            name: "Filter distance in points (0 = use side Step)",
            defaultValue: "0",
            description:
                "Minimum point gap between trades and larger lots. Set 0 to match your Grid step automatically.",
        },
        // Group 3: Target Loss & Trailing Management
        {
            group: "3: Exits & Trailing",
            name: "Chain take profit ($)",
            defaultValue: "10.0",
            description:
                "Combined BUY + SELL profit target in USD to close all open trades and pending orders.",
        },
        {
            group: "3: Exits & Trailing",
            name: "Global stop loss BUY+SELL ($, 0 = off)",
            defaultValue: "0.0",
            description:
                "Emergency dollar stop loss that closes all trades if combined floating loss hits this amount (0 = off).",
        },
        {
            group: "3: Exits & Trailing",
            name: "Trailing mode",
            defaultValue: "0",
            description:
                "Trailing stop mode: 0 = off, 1 = candle high/low, 2 = fractal, >2 = fixed points behind average price.",
        },
        {
            group: "3: Exits & Trailing",
            name: "Trailing step (points)",
            defaultValue: "0",
            description:
                "Minimum price move in points before the trailing stop adjusts.",
        },
        {
            group: "3: Exits & Trailing",
            name: "Min profit to start trailing (points)",
            defaultValue: "0",
            description:
                "Minimum profit in points required before the trailing stop starts moving.",
        },
        // Group 4: Pruning
        {
            group: "4: Advanced Pruning",
            name: "Enable sequence pruning",
            defaultValue: "true",
            description:
                "Turns on Two-Phase Pruning to bank scalp wins and trim oldest losing orders.",
        },
        {
            group: "4: Advanced Pruning",
            name: "Enable cross-side pruning",
            defaultValue: "true",
            description:
                "Lets winning with-trend trades close counter-trend losers near D1 volatility bands.",
        },
        // Group 5: Daily Limits
        {
            group: "5: Daily Limits",
            name: "Daily profit target $ (0=off)",
            defaultValue: "0.0",
            description:
                "Daily closed + floating profit goal in USD. Closes everything and pauses until the next broker day.",
        },
        {
            group: "5: Daily Limits",
            name: "Daily max loss $ (0=off)",
            defaultValue: "0.0",
            description:
                "Daily max loss limit in USD. Closes everything and pauses until the next broker day.",
        },
        // Group 6: News Filter
        {
            group: "6: News Filter",
            name: "Enable news filter",
            defaultValue: "true",
            description:
                "Checks the MT5 economic calendar 24 hours ahead and pauses new cycles around high-impact USD news.",
        },
        // Group 7: Safe Close
        {
            group: "7: Safe Close",
            name: "Enable safe close mode",
            defaultValue: "false",
            description:
                "Automatically closes small floating losses and stops the EA during unsafe windows (news, off-session, or cycle off).",
        },
        {
            group: "7: Safe Close",
            name: "Max allowed floating loss to cut ($, negative)",
            defaultValue: "-200.0",
            description:
                "Deepest loss Safe Close is allowed to cut (for example, -$150 is closed, while -$300 is held).",
        },
        // Group 8: Schedule
        {
            group: "8: Trading Schedule",
            name: "Session 1",
            defaultValue: "00:00-23:59",
            description:
                "Main daily trading window in broker server time (HH:MM-HH:MM).",
        },
        // Group 9: Remote Control
        {
            group: "9: Remote Control",
            name: "Remote_1 (Turn OFF bot)",
            defaultValue: "Sell Stop at 999.00",
            description:
                "Place a Sell Stop at 999.00 from the MT5 mobile app to pause the EA remotely.",
        },
        {
            group: "9: Remote Control",
            name: "Remote_2 (Turn ON bot)",
            defaultValue: "Buy Limit at 999.00",
            description:
                "Place a Buy Limit at 999.00 from the MT5 mobile app to turn the EA back on remotely.",
        },
        // Group 10: Panel
        {
            group: "10: Panel Settings",
            name: "Panel X position",
            defaultValue: "1090",
            description:
                "Horizontal panel position in pixels. Use -1 to snap to the right edge, or 10 for the left edge.",
        },
        {
            group: "10: Panel Settings",
            name: "Panel Y position",
            defaultValue: "25",
            description:
                "Vertical panel position in pixels from the top of the chart.",
        },
    ],
    logic: [
        "Step 1 (Safety Check): Checks trading hours, high-impact USD news, daily profit/loss limits, cycle state, and account approval before starting.",
        "Step 2 (First Pending Order): Places a Buy Stop above price or a Sell Stop below price using your Initial lot size.",
        "Step 3 (Trailing Entry): Pending stop orders follow price as it moves and only fill after a real bounce by Minimum distance, so you do not buy straight into a drop.",
        "Step 4 (Spaced Recovery): Adds recovery orders spaced by at least Grid step, while the Lot-Price Distance Filter ensures bigger lots only open at better prices.",
        "Step 5 (Two-Phase Pruning): Phase 1 banks fresh scalp profit first, then Phase 2 uses that profit to close your oldest losing order at a net gain.",
        "Step 6 (Basket Take Profit): When total BUY + SELL floating profit reaches Chain take profit ($), the EA closes all open trades and clears pending orders.",
        "Trend Master D1: Uses yesterday's range and ADR to set daily Buy-only, Sell-only, or Two-way zones, locking the losing side ([LOCK BUY] / [LOCK SELL]) when a strong trend runs.",
        "Lot Progression Styles: Includes 5 preset sizing curves (A: 1.5x/2 orders, B: 1.3x/2, C: 1.3x/3, D: 1.2x/3, E: fixed additive steps).",
    ],
    faqs: [
        {
            question: "How does the Trend Master D1 filter work?",
            answer: "At each D1 candle open, Trend Master checks yesterday's range and the Average Daily Range (ADR) to draw daily upper, open, and lower zones. In the upper Buy-only zone (UP 100%), only BUY trades open. In the lower Sell-only zone (DOWN 0%), only SELL trades open. Inside the middle zone (~50%), both sides can trade. If gold keeps trending strongly, the EA locks the counter-trend side ([LOCK BUY] or [LOCK SELL]) and focuses on clearing old orders.",
        },
        {
            question:
                "What is Two-Phase Pruning and how does it clear stuck trades?",
            answer: "Normal grids get stuck waiting for a full market reversal. Two-Phase Pruning works in two steps: Phase 1 banks fresh scalp profit first and waits for the broker to confirm the close. Phase 2 then uses that booked profit to close your oldest losing order so the combined result is still a net gain and your breakeven price moves closer to market.",
        },
        {
            question:
                "How does the Lot-Price Distance Filter in v3.1 protect the grid?",
            answer: "The Lot-Price Distance Filter enforces two simple rules: first, a bigger recovery lot can only open at a better price than smaller orders on the same side (lower for BUY, higher for SELL) by at least the Filter distance. Second, it blocks new orders from clustering too close together during sharp gold spikes.",
        },
        {
            question: "How do I pause or resume the EA from my phone?",
            answer: "You can switch the EA on or off from the MT5 mobile app without opening your VPS. Open XAUUSD and place a 0.01 pending order at price 999.00: a Sell Stop at 999.00 turns the EA OFF (stops new trades and pruning), and a Buy Limit at 999.00 turns the EA ON again. The EA deletes the 999.00 trigger order right after reading it.",
        },
        {
            question: "Why does v3.1 use WebRequest instead of DLL files?",
            answer: "Version 3.1 removes DLL imports completely for better safety and smoother VPS setup. MT5 checks your account approval directly through built-in WebRequest URLs (https://script.google.com/ and https://script.googleusercontent.com) in MT5 Tools -> Options -> Expert Advisors.",
        },
        {
            question:
                "What should I do if the EA shows 'License: NOT REGISTERED' or does not trade?",
            answer: "First, check that your MT5 account number shown in the panel's Status box is submitted and approved in your Trading Systems dashboard (no license key is required). Second, make sure 'Allow WebRequest for listed URL' includes https://script.google.com/ and https://script.googleusercontent.com. Third, confirm the toolbar 'Algo Trading' button is green and 'Allow Algo Trading' is checked in the EA Common tab.",
        },
    ],
    colorTheme: "gold",
    functions: [
        {
            title: "Trailing Stop Entries",
            desc: "Trailing Buy Stop and Sell Stop orders follow price and only fill after a real bounce, helping you avoid buying straight into a drop.",
        },
        {
            title: "Two-Phase Pruning",
            desc: "Phase 1 banks fresh scalp profit first, then Phase 2 uses that profit to close your oldest losing order at a net gain.",
        },
        {
            title: "Trend Master D1 Filter",
            desc: "Uses yesterday's range and ADR at the daily open to set Buy-only, Sell-only, or Two-way zones and lock counter-trend entries.",
        },
        {
            title: "Lot-Price Distance Filter (v3.1)",
            desc: "Makes sure bigger recovery lots only open at better prices than smaller ones and stops orders from clustering too close together.",
        },
        {
            title: "On-Chart Panel & Phone Remote",
            desc: "Live chart panel with 7 color-coded status zones, 1-click manual controls, and MT5 phone remote ON/OFF switching at price 999.00.",
        },
        {
            title: "5-Layer Safety Brakes & News Filter",
            desc: "Combines MT5 calendar pauses (±15 min around high-impact USD news), daily profit/loss limits, Global SL, and hard lot caps.",
        },
    ],
    setupSteps: [
        {
            step: "01",
            title: "Copy the EA File to MT5",
            desc: "Copy GoldScalperNinja EA v3.1.ex5 into MT5 -> File -> Open Data Folder -> MQL5 -> Experts, then right-click Navigator and click Refresh.",
        },
        {
            step: "02",
            title: "Allow WebRequest URLs",
            desc: "In Tools -> Options -> Expert Advisors, check 'Allow WebRequest for listed URL' and add https://thenexttrade.app, https://script.google.com/, and https://script.googleusercontent.com.",
        },
        {
            step: "03",
            title: "Attach to an XAUUSD Chart",
            desc: "Open any XAUUSD chart (M1 to H1 supported) and drag GoldScalperNinja EA onto the chart.",
        },
        {
            step: "04",
            title: "Enable Algo Trading & Load Settings",
            desc: "In the EA Common tab, check 'Allow Algo Trading'. In Inputs, load your preset (.set file) or adjust lot and risk settings, then click OK.",
        },
        {
            step: "05",
            title: "Turn On MT5 Algo Trading",
            desc: "Click the 'Algo Trading' button on the top MT5 toolbar so the icon turns green.",
        },
        {
            step: "06",
            title: "Check Account Status on Chart",
            desc: "Submit your MT5 account number in the Trading Systems dashboard and allow the WebRequest URLs (no license key required). Check the panel status box: it should show 'License: ACTIVE | lifetime'. If it shows 'NOT REGISTERED', submit your broker and MT5 account number for admin approval.",
        },
        {
            step: "07",
            title: "Run on a 24/7 VPS",
            desc: "Keep MT5 running continuously on a reliable Windows VPS near your broker server so trailing stops and pruning never miss a tick.",
        },
    ],
    riskControls: [
        {
            title: "Layer 1: Per-Order & Total Lot Caps",
            desc: "Set hard lot limits per order and across both BUY and SELL sides so exposure stays controlled during strong gold moves.",
        },
        {
            title: "Layer 2: Global Stop Loss ($)",
            desc: "Emergency dollar stop that closes all open positions and cancels pending orders if combined floating drawdown hits your limit.",
        },
        {
            title: "Layer 3: Daily Profit & Loss Limits",
            desc: "Closes the basket and pauses trading until the next broker day as soon as your daily profit goal or max loss limit is hit.",
        },
        {
            title: "Layer 4: USD News Filter & Trading Hours",
            desc: "Reads the MT5 economic calendar to pause new cycles 15 minutes before and after high-impact USD news, plus respects your Session 1 hours.",
        },
        {
            title: "Layer 5: Safe Close & Phone Emergency Switch",
            desc: "Safely trims small floating losses during news or off-hours (within your max cut limit), and lets you pause the EA from your phone with a Sell Stop at 999.00.",
        },
    ],
};
