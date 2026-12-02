import type { PlaybookDeepGuide } from "./playbook-guides-types";

export const ADVANCED_PLAYBOOK_GUIDES: Record<string, PlaybookDeepGuide> = {
    "snr-engulfing-411": {
        presetId: "snr-engulfing-411",
        coreProblem:
            "Many swing traders enter after one small structure break or buy into Already Tested zones while ignoring an opposite S/R zone one timeframe lower.",
        institutionalEdge:
            "Waiting for two Breaks of Structure in a row (BOS #1 and BOS #2), a Fresh (Untouched) Engulfing Base, and clear space before lower-timeframe S/R filters out weak pullbacks.",
        sessionBestWindow: "London & NY Closes",
        xauusdPipCalibration:
            "On D1/H4 Gold swings, set Stop-Loss outside the Engulfing swing high or low (80–150 pips / $8.00–$15.00), aiming for >= 1:3.0 R:R (>= 250–450 pips).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "D1/H4",
                title: "Check W1, D1 & H4 Uptrend",
                checks: [
                    "W1 & D1 point up",
                    "H4 prints higher lows",
                    "Check normal pullback depth",
                ],
                mirror: {
                    title: "Check W1, D1 & H4 Downtrend",
                    checks: [
                        "W1 & D1 point down",
                        "H4 prints lower highs",
                        "Check normal pullback depth",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H4",
                title: "Wait for Two Bullish BOS",
                checks: [
                    "BOS #1 breaks swing high",
                    "BOS #2 breaks next high",
                    "Never buy one break",
                ],
                mirror: {
                    title: "Wait for Two Bearish BOS",
                    checks: [
                        "BOS #1 breaks swing low",
                        "BOS #2 breaks next low",
                        "Never sell one break",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H4/H1",
                title: "Mark Fresh Bullish Base",
                checks: [
                    "Engulfing base is untouched",
                    "Minor S/R sits inside",
                    "Zero past touches",
                ],
                mirror: {
                    title: "Mark Fresh Bearish Base",
                    checks: [
                        "Engulfing base is untouched",
                        "Minor S/R sits inside",
                        "Zero past touches",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "H1/EXIT",
                title: "Check H1 Space & Enter",
                checks: [
                    "H1 next S/R >= 3R",
                    "Place Buy Limit on pullback",
                    "Mark Already Tested after touch",
                ],
                mirror: {
                    title: "Check H1 Space & Enter",
                    checks: [
                        "H1 next S/R >= 3R",
                        "Place Sell Limit on pullback",
                        "Mark Already Tested after touch",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Dual-BOS (BOS #1 & BOS #2)",
                meaning: "Two swing highs or lows broken in a row before a pullback, showing buyers or sellers are in control.",
            },
            {
                term: "Minor S/R Inside the Base",
                meaning: "Small support or resistance swings sitting inside the Fresh (Untouched) Engulfing Base zone.",
            },
            {
                term: "Lower-Timeframe Next S/R",
                meaning: "An opposite Fresh zone one timeframe below your entry (such as H1 on an H4 trade) that caps your profit.",
            },
            {
                term: "Already Tested Zone",
                meaning: "Once price touches a Fresh (Untouched) Engulfing zone on the first pullback, mark it Already Tested and do not trade it again.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Check W1 / D1 / H4 Trend Direction",
                definition:
                    "Check the main higher-timeframe trend direction first before looking for any swing pullback zone.",
                howToIdentify: [
                    "Check W1 and D1 trend direction and see how deep Gold normally pulls back before moving on.",
                    "Make sure H4 prints strong moves in the same direction with clear open space ahead.",
                    "Skip counter-trend swing trades that go straight into Fresh (Untouched) D1 or W1 zones.",
                ],
                validityCondition:
                    "W1, D1, and H4 all point in the exact same trend direction.",
            },
            {
                stepNumber: 2,
                title: "Wait for Two Structure Breaks (BOS #1 & BOS #2)",
                definition:
                    "One small break often traps early traders; two broken swings in a row show real trend strength.",
                howToIdentify: [
                    "Mark the first swing high or low broken cleanly by a closed candle body (BOS #1).",
                    "Wait for price to push further and break a second swing in a row (BOS #2).",
                    "Wait for BOS #2 to close before you look for any pullback entry.",
                ],
                validityCondition:
                    "Both BOS #1 and BOS #2 are broken cleanly by closed candles before the pullback starts.",
                warningNote:
                    "Entering after only one small break leaves your Stop-Loss open to a deeper pullback.",
            },
            {
                stepNumber: 3,
                title: "Mark a Fresh (Untouched) Engulfing Base",
                definition:
                    "Place your limit order only at a Fresh (Untouched) Engulfing base candle that holds minor S/R levels inside.",
                howToIdentify: [
                    "Find the Engulfing candle pair at the start of the move that launched the strong trend leg.",
                    "Check that minor swing levels sit cleanly inside the Engulfing body and wick zone.",
                    "Make sure the zone is 100% Fresh (Untouched) with zero past pullback touches.",
                ],
                validityCondition:
                    "Fresh (Untouched) Engulfing zone holds minor S/R and fits Gold's normal pullback depth.",
            },
            {
                stepNumber: 4,
                title: "Check Space Before Next Lower-Timeframe S/R",
                definition:
                    "Avoid stalled trades by checking the clear distance ahead of opposite S/R zones one timeframe lower.",
                howToIdentify: [
                    "Switch one timeframe below your entry (such as H4 to H1) to check opposite Fresh zones.",
                    "Check that clear distance to the opposite S/R zone gives >= 1:3.0 R:R and >= 100 pips.",
                    "Skip the trade if a nearby lower-timeframe opposite zone cuts your R:R below 2.5.",
                ],
                validityCondition:
                    "At least 1:3.0 R:R sits cleanly ahead of the opposite lower-timeframe S/R zone.",
            },
            {
                stepNumber: 5,
                title: "Enter First Pullback & Mark Already Tested",
                definition:
                    "Enter on the first pullback into the Fresh zone, set Stop-Loss outside structure, and never reuse the box.",
                howToIdentify: [
                    "Place a Buy Limit (for Buys) or Sell Limit (for Sells) at the marked Engulfing zone edge.",
                    "Set Stop-Loss beyond the entry timeframe (or one timeframe lower) Engulfing swing high or low + Gold spread.",
                    "Mark the zone Already Tested after the first touch and save higher-timeframe and entry screenshots in your Journal.",
                ],
                validityCondition:
                    "Never chase breakouts; trade only the first pullback touch inside the Fresh Engulfing zone.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Bearish Dual-BOS Engulfing Swing",
            bullets: [
                "Check that W1, D1, and H4 all point down before marking any swing supply zone.",
                "Wait for price to break two support lows in a row (BOS #1 and BOS #2) with closed candles.",
                "Mark a 100% Fresh (Untouched) Bearish Engulfing Base at the start of the move with minor S/R inside.",
                "Check for >= 3.0R space above the next H1 demand zone, place Sell Limit, and set SL above zone high + spread.",
            ],
        },
        mt5ExecutionNotes: [
            "Check XAUUSD swap fees before holding D1/H4 swing trades past Wednesday triple-swap rollover.",
            "Keep risk at 0.5%–1.0% per trade because H4 swings need wider stop distances on Gold.",
            "Profit benchmark: aim for >= 1:3.0 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "snr-hooking-trendline": {
        presetId: "snr-hooking-trendline",
        coreProblem:
            "Random trendlines drawn across candle wicks fail often unless the 3rd touch meets a Fresh (Untouched) horizontal S/R level.",
        institutionalEdge:
            "Drawing a clean trendline across two swing pivots with zero body cuts and entering where the 3rd touch meets Fresh (Untouched) S/R lines up trend angle with strong orders.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Set Stop-Loss outside the crossing Fresh horizontal S/R (45–75 pips / $4.50–$7.50 on H1 XAUUSD), aiming for >= 100 pips and >= 1:2.5 R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Draw Clean Uptrend Line",
                checks: [
                    "Connect 2 higher lows",
                    "Zero candle body cuts",
                    "Angle looks balanced",
                ],
                mirror: {
                    title: "Draw Clean Downtrend Line",
                    checks: [
                        "Connect 2 lower highs",
                        "Zero candle body cuts",
                        "Angle looks balanced",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Find Fresh Support Cross",
                checks: [
                    "3rd touch hits Fresh S/R",
                    "Level never tested before",
                    "Check QML or clear swing low",
                ],
                mirror: {
                    title: "Find Fresh Resistance Cross",
                    checks: [
                        "3rd touch hits Fresh S/R",
                        "Level never tested before",
                        "Check QML or clear swing high",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "Check Clear Distance Ahead",
                checks: [
                    "Next resistance >= 2.5R",
                    "At least 100 pips open",
                    "No tight S/R nearby",
                ],
                mirror: {
                    title: "Check Clear Distance Below",
                    checks: [
                        "Next support >= 2.5R",
                        "At least 100 pips open",
                        "No tight S/R nearby",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M15/EXIT",
                title: "Buy 3rd Touch & Trail",
                checks: [
                    "M15 rejection or H1 limit",
                    "SL below S/R + spread",
                    "Move to Breakeven at +1R",
                ],
                mirror: {
                    title: "Sell 3rd Touch & Trail",
                    checks: [
                        "M15 rejection or H1 limit",
                        "SL above S/R + spread",
                        "Move to Breakeven at +1R",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Clean Trendline (Touch 1–2)",
                meaning: "Ray-right trendline drawn across Touch #1 and Touch #2 swing pivots without cutting any candle body between them.",
            },
            {
                term: "3rd-Touch + Fresh S/R Cross",
                meaning: "The exact spot where the expected 3rd trendline touch meets a Fresh (Untouched) horizontal S/R or QML level.",
            },
            {
                term: "Body-Cut Rule",
                meaning: "If a diagonal line cuts through candle bodies between Touch #1 and #2, delete that trendline right away.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Draw Clean Trendline Across Two Pivots",
                definition:
                    "Draw a clear diagonal line using only two clean swing highs or swing lows.",
                howToIdentify: [
                    "Connect Touch #1 swing low and Touch #2 higher low (for Buys) or two lower highs (for Sells).",
                    "Check that zero candle bodies cut through the line between Touch #1 and Touch #2.",
                    "Skip trendlines that look almost flat or way too steep.",
                ],
                validityCondition:
                    "Two clean swing pivots connected with zero candle body cuts between them.",
            },
            {
                stepNumber: 2,
                title: "Find Crossing Fresh Horizontal S/R / QML",
                definition:
                    "Trendlines alone rarely hold strong orders—Fresh (Untouched) horizontal S/R levels do.",
                howToIdentify: [
                    "Find a 100% Fresh (Untouched) horizontal S/R level or QML along the expected 3rd-touch path.",
                    "Check that this horizontal level was never touched before after it formed.",
                    "Skip any 3rd touch sitting in empty space with no horizontal S/R crossing it.",
                ],
                validityCondition:
                    "Clear cross between the expected 3rd touch and a Fresh (Untouched) horizontal S/R.",
                warningNote:
                    "Taking trendline bounces without a Fresh horizontal S/R behind them turns into guesswork.",
            },
            {
                stepNumber: 3,
                title: "Check Space Ahead for Opposite S/R",
                definition:
                    "Make sure no nearby opposite level blocks the bounce before you risk your capital.",
                howToIdentify: [
                    "Check opposite H1/H4 Fresh S/R levels above (for Buys) or below (for Sells) the 3rd-touch cross.",
                    "Measure clear distance to the next opposite S/R: confirm >= 1:2.5 R:R and >= 100 pips.",
                    "Skip tight sideways ranges where opposite levels sit within 40 pips.",
                ],
                validityCondition:
                    "Clear distance to the next opposite S/R gives >= 2.5R reward.",
            },
            {
                stepNumber: 4,
                title: "Enter at 3rd-Touch + Fresh S/R Cross",
                definition:
                    "Enter right where the trendline meets the horizontal level using a rejection close or limit order.",
                howToIdentify: [
                    "Wait for price to pull back onto BOTH the 3rd trendline touch and the Fresh horizontal S/R.",
                    "Wait for an M15 rejection close (or H1 limit fill) bouncing cleanly off the cross.",
                    "Set Stop-Loss just outside the horizontal S/R or QML swing high or low + Gold spread.",
                ],
                validityCondition:
                    "Price touches the 3rd-touch cross without a candle body closing past the horizontal S/R.",
            },
            {
                stepNumber: 5,
                title: "Set +1.0R Breakeven & Take Profit at Opposite S/R",
                definition:
                    "Protect your risk quickly once price bounces cleanly off the 3rd-touch cross.",
                howToIdentify: [
                    "Move SL to Breakeven as soon as price moves +1.0R away from the cross.",
                    "Take Profit just ahead of the next opposite H1/H4 Fresh S/R zone (>= 100 pips).",
                    "Delete the horizontal S/R level from your watchlist after the 3rd touch finishes.",
                ],
                validityCondition:
                    "Never add to the trade if a candle closes cleanly past both the trendline and horizontal S/R.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Descending Trendline 3rd Touch + Fresh Supply",
            bullets: [
                "Draw a descending trendline across two clean lower highs with zero candle body cuts.",
                "Find a Fresh (Untouched) horizontal resistance or Bearish QML crossing the expected 3rd touch.",
                "Wait for price to rally into BOTH the descending trendline and Fresh resistance at the cross.",
                "Enter on M15 rejection or H1 Sell Limit, set SL above horizontal S/R high + spread, target >= 2.5R.",
            ],
        },
        mt5ExecutionNotes: [
            "A diagonal trendline changes price every hour, so check the cross price at each H1 close.",
            "Remember 10 pips = $1.00 on XAUUSD; leave a 10–20 pip ($1.00–$2.00) wick and spread buffer outside S/R wicks.",
            "Minimum profit goal: >= 1:2.5 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "h4-zone-liquidity-sweep-fvg": {
        presetId: "h4-zone-liquidity-sweep-fvg",
        coreProblem:
            "Placing unconfirmed limits at H4 Key Zones puts accounts at risk during deeper sweeps, while chasing M15 breakouts forces wide stops.",
        institutionalEdge:
            "Pairing an H4 Key Zone touch with an M15/M5 Liquidity Sweep, a CHoCH break, and an FVG inside 0.62–0.79 Fib gives tight entries on real reversals.",
        sessionBestWindow: "London & NY Open Sessions",
        xauusdPipCalibration:
            "M5/M15 Gold Fib entries inside H4 Key Zones keep Stop-Loss tight at 35–60 pips ($3.50–$6.00), targeting >= 100–200 pips toward the opposite H4 swing (>= 1:2.5 R:R).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4",
                title: "Price Touches H4 Key Zone",
                checks: [
                    "Marked H4 Demand/FVG",
                    "Near short-term liquidity",
                    "Wait for live touch",
                ],
                mirror: {
                    title: "Price Touches H4 Supply Zone",
                    checks: [
                        "Marked H4 Supply/FVG",
                        "Near short-term liquidity",
                        "Wait for live touch",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "M15/M5",
                title: "Spot M15 Liquidity Sweep",
                checks: [
                    "Liquidity sweep below M15 low",
                    "Inside H4 Key Zone",
                    "No early market buys",
                ],
                mirror: {
                    title: "Spot M15 Liquidity Sweep",
                    checks: [
                        "Liquidity sweep above M15 high",
                        "Inside H4 Key Zone",
                        "No early market sells",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M15/M5",
                title: "Strong Break + Clean FVG",
                checks: [
                    "Body closes above high",
                    "3-candle FVG left open",
                    "Clear upward push",
                ],
                mirror: {
                    title: "Strong Drop + Clean FVG",
                    checks: [
                        "Body closes below low",
                        "3-candle FVG left open",
                        "Clear downward push",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M15/EXIT",
                title: "Buy FVG + Fib Pullback",
                checks: [
                    "FVG in 0.62–0.79 Fib",
                    "SL past sweep + spread",
                    "Partial +1R, TP H4 high",
                ],
                mirror: {
                    title: "Sell FVG + Fib Pullback",
                    checks: [
                        "FVG in 0.62–0.79 Fib",
                        "SL past sweep + spread",
                        "Partial +1R, TP H4 low",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "H4 Key Zone",
                meaning: "Pre-marked H4/D1 Base Zone, Fair Value Gap, or Supply/Demand level sitting near obvious stop-loss clusters.",
            },
            {
                term: "Reversal Break (CHoCH)",
                meaning: "Strong candle closing cleanly past an M15/M5 swing high or low and leaving an open Fair Value Gap (FVG).",
            },
            {
                term: "FVG + 0.62–0.79 Fib Pullback",
                meaning: "Sweet spot where an open Fair Value Gap overlaps the deep 0.62–0.79 Fib pullback zone.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark H4 Key Zone Before Session Opens",
                definition:
                    "Mark clear H4/D1 Key Zones first before dropping down to M15 or M5 charts.",
                howToIdentify: [
                    "Mark the clearest H4 Demand/Base/FVG sitting below short-term liquidity (for Buys) or Supply above liquidity (for Sells).",
                    "Check that the higher-timeframe target sits cleanly in the opposite direction.",
                    "Wait patiently until live price actually touches your marked H4 Key Zone edge.",
                ],
                validityCondition:
                    "Live price enters your pre-planned H4/D1 Key Zone.",
            },
            {
                stepNumber: 2,
                title: "Drop to M15 / M5 for Liquidity Sweep",
                definition:
                    "Wait for price to sweep nearby liquidity inside the H4 Key Zone before you switch bias.",
                howToIdentify: [
                    "Switch to M15 or M5 only after price touches the H4 Key Zone.",
                    "Spot a clean Liquidity Sweep below a short-term low (for Buys) or above a short-term high (for Sells).",
                    "Wait for the sweep and reversal instead of placing an unconfirmed market order.",
                ],
                validityCondition:
                    "Clear M15/M5 liquidity sweep finishes cleanly inside the H4 Key Zone.",
                warningNote:
                    "Buying untouched H4 zones without an M15/M5 sweep and breakout shift leads to frequent stop-outs.",
            },
            {
                stepNumber: 3,
                title: "Wait for Strong Breakout Candle + Clean FVG",
                definition:
                    "Confirm strong buying or selling shifted structure cleanly instead of drifting sideways.",
                howToIdentify: [
                    "Wait for a strong candle body to close cleanly past the recent M15/M5 swing high or low (CHoCH).",
                    "Check that a clear 3-candle Fair Value Gap (FVG) stays open in that fast push.",
                    "Skip slow, weak moves that leave no FVG gap behind.",
                ],
                validityCondition:
                    "Both a body-close CHoCH and an open 3-candle FVG are printed on chart.",
            },
            {
                stepNumber: 4,
                title: "Check FVG Inside 0.62–0.79 Fib & Enter",
                definition:
                    "Enter only when the open FVG sits inside a deep 0.62–0.79 Fib pullback zone.",
                howToIdentify: [
                    "Draw Fibonacci from the post-sweep swing low to the breakout swing high (for Buys) or high to low (for Sells).",
                    "Check that the open FVG overlaps 0.62–0.79 Fib (below 50% for Buys, above 50% for Sells).",
                    "Place Buy Limit or Sell Limit inside FVG + Fib and set Stop-Loss beyond the sweep wick + Gold spread.",
                ],
                validityCondition:
                    "FVG overlaps 0.62–0.79 Fib with >= 2.5R clear distance to the H4 target.",
            },
            {
                stepNumber: 5,
                title: "Take Partial at +1.0R & Hold to H4 Target",
                definition:
                    "Lock in early partial profit at +1.0R and hold the rest toward the opposite H4 swing.",
                howToIdentify: [
                    "Take partial profit at +1.0R or the M15 minor swing and move SL to Breakeven.",
                    "Take Profit at the opposite major H4 high or low (>= 100 pips profit).",
                    "Cancel your unfilled limit order if M15 hits the H4 target before pulling back.",
                ],
                validityCondition:
                    "Grade every rule honestly in your Journal whether the trade wins or loses.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — H4 Supply Zone + Liquidity Sweep + Bearish CHoCH",
            bullets: [
                "Wait for XAUUSD to rally directly into a marked H4 Supply or Base Key Zone.",
                "Wait for an M5/M15 Liquidity Sweep above a short-term high inside the H4 Key Zone.",
                "Wait for a strong candle closing below the M15/M5 swing low and leaving a clean Bearish FVG.",
                "Check that the Bearish FVG sits inside 0.62–0.79 Fib, place Sell Limit, and set SL above sweep high + spread.",
            ],
        },
        mt5ExecutionNotes: [
            "On MT5 XAUUSD, Bid fills Sell Limits while Ask fills Buy Limits—check spread near your FVG edge.",
            "Avoid stacking extra correlated USD trades when taking full 1% risk on Gold.",
            "Profit benchmark: >= 1:2.5 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "htf-structure-ote-confirm": {
        presetId: "htf-structure-ote-confirm",
        coreProblem:
            "Swing traders fight D1/H4 trend direction on small chart noise or place early Fib limits that get stopped out on deeper pullbacks.",
        institutionalEdge:
            "Waiting for price to reach the H4/D1 0.618–0.79 Fib zone AND print an M15/M30 CHoCH or Engulfing close captures 1:3.0+ moves with tight risk.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Confirming with an M15 CHoCH inside an H4 Fib zone cuts Gold swing SL from 150+ pips down to 45–80 pips ($4.50–$8.00), opening >= 100–250 pip runs (>= 1:3.0 R:R).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "D1/H4",
                title: "Check D1/H4 Uptrend",
                checks: [
                    "Clear HH & HL swings",
                    "Major H4 high target",
                    "Pull Fib Low to High",
                ],
                mirror: {
                    title: "Check D1/H4 Downtrend",
                    checks: [
                        "Clear LH & LL swings",
                        "Major H4 low target",
                        "Pull Fib High to Low",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H4",
                title: "Wait Into 0.618–0.79 Fib",
                checks: [
                    "Price below 50% midpoint",
                    "Enters 0.618–0.79 zone",
                    "Optional H4 Demand overlap",
                ],
                mirror: {
                    title: "Wait Into 0.618–0.79 Fib",
                    checks: [
                        "Price above 50% midpoint",
                        "Enters 0.618–0.79 zone",
                        "Optional H4 Supply overlap",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M15",
                title: "M15 CHoCH or Engulfing",
                checks: [
                    "Body closes past LH",
                    "Strong departure candle",
                    "No flat sideways drift",
                ],
                mirror: {
                    title: "M15 CHoCH or Engulfing",
                    checks: [
                        "Body closes below HL",
                        "Strong departure candle",
                        "No flat sideways drift",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M15/EXIT",
                title: "Buy Retest & Hold Swing",
                checks: [
                    "SL below M15 shift low",
                    "Min 1:3.0 R:R to H4",
                    "Trail behind H1 lows",
                ],
                mirror: {
                    title: "Sell Retest & Hold Swing",
                    checks: [
                        "SL above M15 shift high",
                        "Min 1:3.0 R:R to H4",
                        "Trail behind H1 highs",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "D1 / H4 Swing Leg",
                meaning: "Main higher-timeframe trend wave that sets your overall trade direction and major target.",
            },
            {
                term: "H4 0.618–0.79 Fib Zone",
                meaning: "Deep pullback band along the finished H4/D1 trend leg where smart buyers or sellers step back in.",
            },
            {
                term: "M15 CHoCH Trigger",
                meaning: "Lower-timeframe structure break inside the H4 Fib zone showing the pullback has ended.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Map D1 / H4 Swing Trend & Target",
                definition:
                    "Start with D1 and H4 each week so every swing trade follows the main trend direction.",
                howToIdentify: [
                    "Check for clean D1/H4 Higher Highs and Higher Lows (for Buys) or Lower Highs and Lower Lows (for Sells).",
                    "Mark the untouched major D1/H4 swing high or low as your main profit target.",
                    "Draw Fibonacci across the finished H4 move (Low to High for Buys, High to Low for Sells).",
                ],
                validityCondition:
                    "D1 and H4 structure agree on trend direction and show a clear major target.",
            },
            {
                stepNumber: 2,
                title: "Wait for Price Inside H4 0.618–0.79 Fib",
                definition:
                    "Skip shallow 0.382–0.50 pullbacks; wait until price enters the deep 0.618–0.79 Fib zone.",
                howToIdentify: [
                    "Place a price alert at the 0.618 Fibonacci level inside your H4 swing.",
                    "Check if an H4 Demand or Supply zone overlaps the 0.618–0.79 Fib band.",
                    "Wait instead of buying above the 50% midpoint (for Buys) or selling below it (for Sells).",
                ],
                validityCondition:
                    "Live candles trade cleanly inside the 0.618–0.79 H4 Fib zone.",
                warningNote:
                    "Fighting the D1/H4 trend or placing unconfirmed Fib limits without M15 confirmation lowers win rate.",
            },
            {
                stepNumber: 3,
                title: "Wait for M15 / M30 Body-Close CHoCH",
                definition:
                    "Use a lower-timeframe structure shift to time a sharp entry inside the wide H4 Fib zone.",
                howToIdentify: [
                    "Switch to M15 or M30 only once price touches the H4 Fib zone.",
                    "Wait for an M15 candle body to close cleanly past the last pullback Lower High or Higher Low (CHoCH).",
                    "Check for a strong Engulfing or fast push instead of flat overlapping Doji candles.",
                ],
                validityCondition:
                    "M15/M30 body-close CHoCH or clean Engulfing trigger prints inside the H4 Fib zone.",
            },
            {
                stepNumber: 4,
                title: "Enter M15 Retest & Set Tight Stop-Loss",
                definition:
                    "Aim for large H4 swing targets while protecting capital with a tight M15 Stop-Loss.",
                howToIdentify: [
                    "Enter on the M15 CHoCH retest or right on the Engulfing confirmation close.",
                    "Set Stop-Loss beyond the M15 shift swing high or low (or H4 0.886) + Gold spread.",
                    "Check that the target to the major H4 swing gives >= 1:3.0 R:R and >= 100 pips.",
                ],
                validityCondition:
                    "Stop-Loss sits cleanly past the M15 shift swing high or low with risk <= 1%.",
            },
            {
                stepNumber: 5,
                title: "Trail H1 Swings Toward H4 Target",
                definition:
                    "Hold winning trades toward the D1/H4 target without panicking during small pullbacks.",
                howToIdentify: [
                    "Take 1/3 to 1/2 partial profit around +1.5R or minor H1 swing and move SL to Breakeven.",
                    "Trail the remaining size behind new H1/H4 Higher Lows (for Buys) or Lower Highs (for Sells).",
                    "Exit early only if the M15 shift swing fails and H4 0.886 breaks.",
                ],
                validityCondition:
                    "Let H4 targets play out across sessions instead of watching every M1 candle.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Bearish H4 Fib + M15 CHoCH Swing",
            bullets: [
                "Check for clean bearish D1/H4 structure targeting an untouched major Swing Low.",
                "Wait patiently for bullish pullbacks to reach the H4 0.618–0.79 Fib zone.",
                "Switch to M15/M30 and wait for a bearish body-close CHoCH below the last Higher Low.",
                "Enter on the M15 CHoCH retest, set SL above the M15 shift high + spread, and target the major H4 low (>= 3.0R).",
            ],
        },
        mt5ExecutionNotes: [
            "Swing trades held over 24h pay overnight MT5 Gold swap—count swap fees before holding past Wednesday.",
            "Calculate MT5 lot size from your M15 SL distance so total risk stays <= 1%.",
            "Target standard: >= 1:3.0 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "smc-london-sweep": {
        presetId: "smc-london-sweep",
        coreProblem:
            "Early London spikes outside the Asian box trap breakout traders in fake moves, or tempt counter-traders to enter before a reversal confirms.",
        institutionalEdge:
            "Waiting for London Open to print a Liquidity Sweep past Asian High/Low, an M15 CHoCH reversal, and a 50% FVG limit captures the daily false breakout cleanly.",
        sessionBestWindow: "London Open Session",
        xauusdPipCalibration:
            "Set Stop-Loss beyond the swept London wick tip + 10–20 pips ($1.00–$2.00) XAUUSD buffer (~35–55 pips total), aiming for >= 100–160 pips across the Asian box (>= 1:3.0 R:R).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "M15",
                title: "Box Asian High & Low",
                checks: [
                    "Mark 00:00–06:30 UTC box",
                    "Box height < 180 pips",
                    "H4 bias backs reversal",
                ],
                mirror: {
                    title: "Box Asian High & Low",
                    checks: [
                        "Mark 00:00–06:30 UTC box",
                        "Box height < 180 pips",
                        "H4 bias backs reversal",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "M15",
                title: "Liquidity Sweep Below Low",
                checks: [
                    "07:00–09:00 UTC Liquidity Sweep",
                    "Sweeps Asian Low liquidity",
                    "Wait before buying spike",
                ],
                mirror: {
                    title: "Liquidity Sweep Above High",
                    checks: [
                        "07:00–09:00 UTC Liquidity Sweep",
                        "Sweeps Asian High liquidity",
                        "Wait before selling spike",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M15",
                title: "M15 Reversal Structure Shift",
                checks: [
                    "Body closes above swing",
                    "Leaves clean 3-candle FVG",
                    "Strong bullish candle close",
                ],
                mirror: {
                    title: "M15 Reversal Structure Shift",
                    checks: [
                        "Body closes below swing",
                        "Leaves clean 3-candle FVG",
                        "Strong bearish candle close",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M5/EXIT",
                title: "Buy 50% FVG to High",
                checks: [
                    "Buy Limit at 50% FVG",
                    "SL past wick + 10–20 pips",
                    "Target Asian High >= 3R",
                ],
                mirror: {
                    title: "Sell 50% FVG to Low",
                    checks: [
                        "Sell Limit at 50% FVG",
                        "SL past wick + 10–20 pips",
                        "Target Asian Low >= 3R",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Asian Range (High / Low)",
                meaning: "Sideways price box built during quiet Tokyo hours (00:00–06:00 UTC) with buy and sell liquidity sitting above and below.",
            },
            {
                term: "Liquidity Sweep (False Breakout)",
                meaning: "Early London Open move spiking past Asian High or Low to sweep liquidity before reversing back inside.",
            },
            {
                term: "M15 CHoCH + 50% FVG",
                meaning: "Reversal structure break back toward the Asian box that leaves a Fair Value Gap whose 50% midpoint gives your entry.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark the Asian Session High & Low",
                definition:
                    "Mark where Asian High and Low liquidity sits before Frankfurt and London Open.",
                howToIdentify: [
                    "Draw horizontal lines at the exact Asian High and Asian Low before 06:30 UTC.",
                    "Check that H4 trend direction supports a reversal back inside from the sweep side.",
                    "Skip the setup if Asia already moved too wide (> 180 pips on Gold).",
                ],
                validityCondition:
                    "Clean Asian High and Asian Low lines marked before London opens.",
            },
            {
                stepNumber: 2,
                title: "Wait for Liquidity Sweep Beyond Asian Edge",
                definition:
                    "Wait for London Open volume to print a Liquidity Sweep below Asian Low or above Asian High.",
                howToIdentify: [
                    "Watch 07:00–09:00 UTC for a clear spike below Asian Low (for Buys) or above Asian High (for Sells).",
                    "Check that the sweep reaches into a nearby H1/H4 level or earlier swing wicks.",
                    "Wait for confirmation instead of entering against the first spike.",
                ],
                validityCondition:
                    "Price cleanly sweeps past the Asian High or Asian Low liquidity.",
                warningNote:
                    "Entering against a London spike before M15 CHoCH confirmation fails whenever London starts a real trend.",
            },
            {
                stepNumber: 3,
                title: "Confirm M15 Reversal Break (CHoCH)",
                definition:
                    "Wait for clear proof that London orders reversed the sweep back toward the Asian box.",
                howToIdentify: [
                    "Wait for a strong M15 candle body to close cleanly past the pre-sweep minor swing (CHoCH).",
                    "Check that a clean 3-candle Fair Value Gap (FVG) or base candle sits behind the shift.",
                    "Make sure the M15 reversal candles show strong opposite momentum.",
                ],
                validityCondition:
                    "Confirmed M15 body-close CHoCH moving back toward the Asian box.",
            },
            {
                stepNumber: 4,
                title: "Enter at 50% FVG With Wick-Tip Stop-Loss",
                definition:
                    "Enter the pullback into the FVG while setting Stop-Loss safely past the swept wick tip.",
                howToIdentify: [
                    "Mark the 50% midpoint of the M15/M5 Fair Value Gap.",
                    "Place a Buy Limit (for Buys) or Sell Limit (for Sells) at the 50% FVG or base candle edge.",
                    "Set Stop-Loss beyond the Liquidity Sweep wick tip + 10–20 pips ($1.00–$2.00) Gold buffer.",
                ],
                validityCondition:
                    "R:R to the opposite Asian edge measures >= 1:3.0 (>= 100 pips profit goal).",
            },
            {
                stepNumber: 5,
                title: "Take Profit at Opposite Asian Edge",
                definition:
                    "Hold the reversal across the Asian box toward the liquidity waiting on the far side.",
                howToIdentify: [
                    "Take partial profit at +1.0R or box midpoint and move SL to Breakeven.",
                    "Take Profit at the opposite Asian High (after Low sweep) or Asian Low (after High sweep).",
                    "Cancel your unfilled limit if NY opens and price already reached the opposite Asian edge.",
                ],
                validityCondition:
                    "Trade only one sweep-and-shift setup per London session—never force re-entries.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Liquidity Sweep Above Asian High",
            bullets: [
                "Mark the Asian High and Asian Low cleanly on your chart before 07:00 UTC.",
                "Wait for London Open to spike above the Asian High (Liquidity Sweep) and clear liquidity above the high.",
                "Wait for a strong M15 bearish CHoCH candle closing below the pre-sweep swing low.",
                "Place Sell Limit at 50% Bearish FVG, set SL above the Liquidity Sweep high + 10–20 pips buffer, and target Asian Low.",
            ],
        },
        mt5ExecutionNotes: [
            "London Open (07:00–08:00 UTC) can widen XAUUSD spreads briefly—wait for the M15 close.",
            "Check major GBP and EUR news releases scheduled at 07:00 or 08:30 UTC.",
            "Target benchmark: >= 1:3.0 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "ict-silver-bullet": {
        presetId: "ict-silver-bullet",
        coreProblem:
            "Trading M1/M5 Fair Value Gaps during quiet afternoon or lunch hours often fails because strong session volume is missing.",
        institutionalEdge:
            "Trading M1/M5 FVG setups only inside the 60-minute Silver Bullet windows (03:00–04:00 AM NY or 10:00–11:00 AM NY) pairs peak volume with clean FVG fills.",
        sessionBestWindow: "London & NY Silver Bullet",
        xauusdPipCalibration:
            "M1/M5 Silver Bullet Gold stops average 25–40 pips ($2.50–$4.00) behind the sweep swing, aiming for at least 50–80 pips ($5–$8 on Gold) or >= 1:2.0 R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "M5",
                title: "Active 60m Time Window",
                checks: [
                    "Chart on NY timezone",
                    "10:00–11:00 AM window live",
                    "Mark session SSL & BSL",
                ],
                mirror: {
                    title: "Active 60m Time Window",
                    checks: [
                        "Chart on NY timezone",
                        "10:00–11:00 AM window live",
                        "Mark session SSL & BSL",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "M5/M1",
                title: "Session SSL Stop Sweep",
                checks: [
                    "Price sweeps session low",
                    "Matches H1/M15 trend direction",
                    "Wait for upward snap",
                ],
                mirror: {
                    title: "Session BSL Stop Sweep",
                    checks: [
                        "Price sweeps session high",
                        "Matches H1/M15 trend direction",
                        "Wait for downward snap",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M5/M1",
                title: "Strong Move + Clean FVG",
                checks: [
                    "Fast bullish push prints",
                    "Clean 3-candle FVG open",
                    "Clear path to next high (BSL)",
                ],
                mirror: {
                    title: "Strong Drop + Clean FVG",
                    checks: [
                        "Fast bearish drop prints",
                        "Clean 3-candle FVG open",
                        "Clear path to next low (SSL)",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M1/EXIT",
                title: "Buy FVG & Cancel at 11",
                checks: [
                    "Limit at 50% FVG zone",
                    "SL past sweep + spread",
                    "TP 50–80 pips, cancel after 11",
                ],
                mirror: {
                    title: "Sell FVG & Cancel at 11",
                    checks: [
                        "Limit at 50% FVG zone",
                        "SL past sweep + spread",
                        "TP 50–80 pips, cancel after 11",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Silver Bullet 60m Window",
                meaning: "Strict 60-minute NY or London time window (10:00–11:00 AM NY or 03:00–04:00 AM NY).",
            },
            {
                term: "Session BSL / SSL Sweep",
                meaning: "Quick stop sweep of a nearby session high or low just before or inside the 60-minute window.",
            },
            {
                term: "M1 / M5 Breakout FVG",
                meaning: "3-candle Fair Value Gap left open when price reverses sharply away from swept stop orders.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Check Active Silver Bullet Time Window",
                definition:
                    "Time comes first: if price is outside the 60-minute window, skip the trade.",
                howToIdentify: [
                    "Set your chart timezone to New York time (America/New_York UTC-4/-5).",
                    "Draw vertical lines from 10:00 to 11:00 AM NY (best XAUUSD window).",
                    "Mark the nearest session BSL high and SSL low stop orders before 10:00 AM.",
                ],
                validityCondition:
                    "Your entry happens strictly inside the active 60-minute Silver Bullet window.",
                warningNote:
                    "FVG scalps outside the 60-minute window often stall because strong session volume is missing.",
            },
            {
                stepNumber: 2,
                title: "Wait for Stop Sweep (SSL or BSL)",
                definition:
                    "Wait for price to sweep pending session stops to start the fast directional move.",
                howToIdentify: [
                    "Wait for price to drop below the recent session low (SSL) (for Buys) or spike above the session high (BSL) (for Sells).",
                    "Make sure the reversal matches the H1/M15 trend direction.",
                    "Wait until a strong candle reverses cleanly away from the swept stop orders.",
                ],
                validityCondition:
                    "Nearest session SSL or BSL stop orders are clearly swept.",
            },
            {
                stepNumber: 3,
                title: "Spot Strong Move & Clean FVG",
                definition:
                    "Look for a clean 3-candle Fair Value Gap (FVG) that forms your Silver Bullet entry zone.",
                howToIdentify: [
                    "Switch down to M5 or M1 right after the stop sweep finishes.",
                    "Check for a fast push leaving a clear open 3-candle Fair Value Gap.",
                    "Make sure the FVG sits cleanly between the sweep wick tip and the opposite target.",
                ],
                validityCondition:
                    "Clean 3-candle FVG forms right out of the post-sweep breakout move.",
            },
            {
                stepNumber: 4,
                title: "Enter at FVG Midpoint With Tight Stop-Loss",
                definition:
                    "Place a limit order inside the FVG with a tight Stop-Loss behind the sweep swing.",
                howToIdentify: [
                    "Place a Buy Limit (for Buys) or Sell Limit (for Sells) at the FVG edge or 50% midpoint.",
                    "Set Stop-Loss just beyond the sweep high or low + Gold spread.",
                    "Check that the target to the next session high or low gives at least 50 pips ($5.00 XAUUSD) and >= 1:2.0 R:R.",
                ],
                validityCondition:
                    "Risk-to-Reward measures >= 2.0 ahead of the target session high or low.",
            },
            {
                stepNumber: 5,
                title: "Take 50–80 Pips & Cancel After Window",
                definition:
                    "Take profit on the fast session move and cancel unfilled limit orders right after 11:00 AM NY.",
                howToIdentify: [
                    "Take partial or full profit at 50–80 pips or at the first opposite session high or low.",
                    "Move Stop-Loss to Breakeven once price reaches +1.0R in profit.",
                    "Cancel any unfilled limit orders right away once the 60-minute window closes.",
                ],
                validityCondition:
                    "Follow a strict 1-trade-per-window rule so you never overtrade M1 sideways noise.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Bearish NY Silver Bullet FVG",
            bullets: [
                "Set your chart to NY Time (10:00–11:00 AM window) and mark the nearest session high (BSL).",
                "Wait for price to spike above BSL and reverse with a strong M1/M5 drop.",
                "Mark the clean 3-candle Bearish FVG left open by that fast drop.",
                "Place Sell Limit inside the Bearish FVG, set SL above the sweep high + spread, and target 50–80 pips or SSL.",
            ],
        },
        mt5ExecutionNotes: [
            "Check the US news calendar first because 10:00 AM NY ISM or Consumer Confidence releases hit inside this window.",
            "Watch XAUUSD spread on M1 so your 50-pip target stays well clear of spread noise.",
            "Scalp benchmark: aim for at least 50 pips ($5.00 move) or >= 1:2.0 R:R.",
        ],
    },
    "break-and-retest": {
        presetId: "break-and-retest",
        coreProblem:
            "Rushed trend traders buy extended breakout candles far above support and take a 40–60 pip loss when price pulls back to retest the broken S/R level.",
        institutionalEdge:
            "Waiting for a strong H4/H1 body close past a key level and entering on the first retest with an M15 Pinbar or Engulfing close catches low-risk continuation.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Set H1/M15 Gold Flip-Zone Stop-Loss behind the retested level + buffer (40–65 pips / $4.00–$6.50), aiming for >= 100 pips and >= 1:2.5 R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4",
                title: "Check H4 Uptrend Flow",
                checks: [
                    "Clean HH & HL swings",
                    "Clear key resistance ahead",
                    "At least 100 pips to target",
                ],
                mirror: {
                    title: "Check H4 Downtrend Flow",
                    checks: [
                        "Clean LH & LL swings",
                        "Clear key support below",
                        "At least 100 pips to target",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H4/H1",
                title: "Body Close Above Resistance",
                checks: [
                    "H1/H4 body closes past",
                    "Not just a wick spike",
                    "Do not chase breakout bar",
                ],
                mirror: {
                    title: "Body Close Below Support",
                    checks: [
                        "H1/H4 body closes below",
                        "Not just a wick spike",
                        "Do not chase breakdown bar",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "Wait First Flip Retest",
                checks: [
                    "Slow pullback to S/R flip",
                    "Price holds above level",
                    "Skip deep failed breaks",
                ],
                mirror: {
                    title: "Wait First Flip Retest",
                    checks: [
                        "Slow rally to S/R flip",
                        "Price holds below level",
                        "Skip deep failed breaks",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M15/EXIT",
                title: "Buy M15 Rejection Close",
                checks: [
                    "Bullish Pinbar or Engulfing",
                    "SL below flip + 15–20 pips",
                    "Target next H4 high >= 2.5R",
                ],
                mirror: {
                    title: "Sell M15 Rejection Close",
                    checks: [
                        "Bearish Pinbar or Engulfing",
                        "SL above flip + 15–20 pips",
                        "Target next H4 low >= 2.5R",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "H4 Trend Structure",
                meaning: "Clear higher-timeframe series of Higher Highs/Lows (uptrend) or Lower Highs/Lows (downtrend).",
            },
            {
                term: "Key Pivot Body Break",
                meaning: "Strong candle body closing cleanly past a major multi-touch support or resistance level.",
            },
            {
                term: "S/R Flip Zone",
                meaning: "Broken resistance turning into first-retest support (for Buys), or broken support turning into resistance (for Sells).",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Check H4 Main Trend Direction",
                definition:
                    "Break-and-Retest works best when it follows a clear higher-timeframe trend.",
                howToIdentify: [
                    "Check for clean HH and HL swings (for Buys) or LH and LL swings (for Sells) on H4.",
                    "Mark the horizontal S/R level holding back the next trend move.",
                    "Make sure there are at least 100 pips of clear distance past the level toward the next H4 target.",
                ],
                validityCondition:
                    "Clear H4 trend direction matches a clean horizontal breakout level.",
            },
            {
                stepNumber: 2,
                title: "Wait for Strong Body Breakout Through Level",
                definition:
                    "Never guess a breakout early before a candle body closes cleanly past the barrier.",
                howToIdentify: [
                    "Wait for an H1 or H4 candle body to close cleanly past the horizontal key level.",
                    "Check for real momentum instead of a wick spike that closes back inside.",
                    "Wait for the pullback instead of chasing the extended breakout candle.",
                ],
                validityCondition:
                    "Full H1 or H4 candle body closes cleanly outside the horizontal key level.",
                warningNote:
                    "Entering far away from structure on an extended breakout candle gives poor risk-to-reward.",
            },
            {
                stepNumber: 3,
                title: "Wait for First Retest of Flip Zone",
                definition:
                    "Let late traders get cleared out as price pulls back slowly to touch the newly flipped level.",
                howToIdentify: [
                    "Set a price alert right at the edge of the S/R Flip Zone.",
                    "Wait for a slow, controlled pullback moving back to the broken level.",
                    "Skip the trade if price drops sharply back inside the old range.",
                ],
                validityCondition:
                    "Price makes its first clean touch on the S/R Flip Zone from the broken side.",
            },
            {
                stepNumber: 4,
                title: "Wait for M15 Rejection & Set Stop-Loss",
                definition:
                    "Use an M15 rejection candle close to time your trend continuation entry cleanly.",
                howToIdentify: [
                    "Watch M15 at the Flip Zone for a clean Pinbar tail or Engulfing close.",
                    "Enter right when that M15 rejection candle closes.",
                    "Set Stop-Loss beyond the Flip Zone base + 15–20 pips Gold buffer.",
                ],
                validityCondition:
                    "M15 rejection close holds past the broken level with >= 1:2.5 R:R to the next H4 target.",
            },
            {
                stepNumber: 5,
                title: "Take Profit at Next H4 High / Low",
                definition:
                    "Hold the continuation move and stop trading the flip zone once the next swing breaks.",
                howToIdentify: [
                    "Move Stop-Loss to Breakeven once price clears the prior breakout high or low.",
                    "Take Profit at the next major H4 swing high or low (>= 100 pips profit).",
                    "Exit early if an H1 candle closes cleanly back on the wrong side of the Flip Zone.",
                ],
                validityCondition:
                    "Trade only the first retest—never enter late on 3rd or 4th touches.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Bearish Breakdown & Flip Retest",
            bullets: [
                "Check for clean bearish H4 structure with Lower Highs and Lower Lows.",
                "Wait for a strong H1/H4 candle body to close cleanly below a major support level.",
                "Wait for price to pull back up to retest the broken support turned resistance zone.",
                "Sell on M15 Bearish Engulfing or Pinbar rejection, set SL above zone high + spread, target next H4 low.",
            ],
        },
        mt5ExecutionNotes: [
            "Check Gold's Average Daily Range (ADR): skip fresh retests if Gold already moved 95%+ of its daily range.",
            "Always add a realistic 15–20 pip Gold buffer beyond the Flip Zone.",
            "Target standard: >= 1:2.5 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "asian-range-squeeze": {
        presetId: "asian-range-squeeze",
        coreProblem:
            "Chasing breakouts out of an already wide Asian session wastes money on tired moves that used up Gold's daily range early.",
        institutionalEdge:
            "Choosing only tight Asian Sideways boxes (< 100 pips / $10.00) and trading a clean M15 body close outside with a 50% Midpoint SL catches fresh London/NY expansion.",
        sessionBestWindow: "London & NY Expansion",
        xauusdPipCalibration:
            "Tight Asian Sideways boxes (< 100 pips / < $10.00) keep 50% Midpoint stops around 40–55 pips ($4.00–$5.50), targeting 2x box width (>= 100–180 pips) at >= 1:2.0 R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "M15",
                title: "Tight Asian Sideways Box",
                checks: [
                    "00:00–06:30 UTC span",
                    "Box height < 100 pips",
                    "Skip if > 120 pips wide",
                ],
                mirror: {
                    title: "Tight Asian Sideways Box",
                    checks: [
                        "00:00–06:30 UTC span",
                        "Box height < 100 pips",
                        "Skip if > 120 pips wide",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "M15",
                title: "Mark Edges & 50% Midpoint",
                checks: [
                    "Draw High, Low & 50% line",
                    "Set alerts outside box",
                    "Check H4 trend direction",
                ],
                mirror: {
                    title: "Mark Edges & 50% Midpoint",
                    checks: [
                        "Draw High, Low & 50% line",
                        "Set alerts outside box",
                        "Check H4 trend direction",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M15",
                title: "M15 Body Close Above High",
                checks: [
                    "Body closes above Asian High",
                    "Strong volume on breakout",
                    "Skip wick-only fakeouts",
                ],
                mirror: {
                    title: "M15 Body Close Below Low",
                    checks: [
                        "Body closes below Asian Low",
                        "Strong volume on breakdown",
                        "Skip wick-only fakeouts",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M15/EXIT",
                title: "Buy Breakout + 50% Mid SL",
                checks: [
                    "Enter close or edge retest",
                    "Hard SL at 50% midpoint",
                    "Target 2x box width >= 2R",
                ],
                mirror: {
                    title: "Sell Breakdown + 50% Mid SL",
                    checks: [
                        "Enter close or edge retest",
                        "Hard SL at 50% midpoint",
                        "Target 2x box width >= 2R",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Asian Sideways Range (< 100 Pips)",
                meaning: "Quiet sideways range during Tokyo hours under $10.00 (100 pips) on XAUUSD, leaving plenty of daily move for London and NY.",
            },
            {
                term: "M15 Breakout Body Close",
                meaning: "Clean M15 candle closing firmly outside the Asian Sideways High or Low, not just a wick fakeout.",
            },
            {
                term: "50% Midpoint SL",
                meaning: "Hard Stop-Loss placed right at the 50% Midpoint line of the Asian Sideways box.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Measure Asian Sideways Box (< 100 Pips)",
                definition:
                    "Check that price stayed inside a tight sideways box during Asia before trading the London/NY breakout.",
                howToIdentify: [
                    "Measure Asian High minus Asian Low between 00:00 and 06:30 UTC on XAUUSD.",
                    "Check that box height is <= 100 pips (<= $10.00 on Gold; <= 30 pips on FX majors).",
                    "Skip the setup completely if Asia already moved more than 120 pips.",
                ],
                validityCondition:
                    "XAUUSD Asian Sideways box measures strictly under 100 pips ($10.00) tall.",
                warningNote:
                    "Trading breakouts out of a wide Asian box sharply lowers your win rate.",
            },
            {
                stepNumber: 2,
                title: "Mark Box Edges & Set Two Alerts",
                definition:
                    "Stay neutral until session volume shows which side of the box price breaks.",
                howToIdentify: [
                    "Draw the upper Asian High, lower Asian Low, and exact 50% Midpoint line.",
                    "Set price alerts 2–3 pips outside both the Asian High and Asian Low.",
                    "Check H4 trend direction so you favor breakouts going with the higher-timeframe flow.",
                ],
                validityCondition:
                    "Box edges and 50% Midpoint line marked cleanly before 07:00 UTC.",
            },
            {
                stepNumber: 3,
                title: "Wait for M15 Body Close Outside Box",
                definition:
                    "Filter out fake London sweeps by waiting for an M15 candle body to close cleanly outside the box.",
                howToIdentify: [
                    "Wait for an M15 candle body to close cleanly above the top (for Buys) or below the bottom (for Sells).",
                    "Check for a clear rise in tick volume on the breakout candle.",
                    "Ignore wicks that push past the edge and close back inside the Asian Sideways box.",
                ],
                validityCondition:
                    "Clean M15 candle body closes strictly outside the Asian Sideways box.",
            },
            {
                stepNumber: 4,
                title: "Enter Breakout / Retest With 50% Midpoint SL",
                definition:
                    "Set your Stop-Loss right at the 50% Midpoint of the Asian Sideways box.",
                howToIdentify: [
                    "Enter on the M15 breakout close or on the first retest of the broken box edge.",
                    "Set Stop-Loss at the 50% Midpoint line (plus a small spread buffer if needed).",
                    "Check that the 2x box width target gives >= 1:2.0 R:R and >= 100 pips.",
                ],
                validityCondition:
                    "Distance to the 2x Measured Move target is at least 2x your distance to the 50% Midpoint SL.",
            },
            {
                stepNumber: 5,
                title: "Take Profit at 2x Box & Keep Midpoint SL",
                definition:
                    "Take profits at the 2x box target and accept your loss cleanly if price returns past midpoint.",
                howToIdentify: [
                    "Move Stop-Loss to Breakeven once price reaches +1.0R (1x box height).",
                    "Take Profit at 2x Asian Sideways box height (~100–160 pips on XAUUSD).",
                    "Never widen your 50% Midpoint SL if London reverses back inside the box.",
                ],
                validityCondition:
                    "Take at most one breakout trade per Asian Sideways box—never re-enter after a fakeout.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Bearish Asian Sideways Breakout",
            bullets: [
                "Check that the XAUUSD Asian Sideways High-to-Low box measures under 100 pips ($10.00).",
                "Mark the box high, box low, and exact 50% Midpoint line clearly.",
                "Wait for a London or pre-NY M15 candle body to close cleanly below the Asian Low.",
                "Enter on the close or edge retest with SL at 50% Midpoint, targeting 2x box width down.",
            ],
        },
        mt5ExecutionNotes: [
            "Tighter Asian Sideways boxes (< 70 pips) give cleaner 2x moves and tighter midpoint stops on Gold.",
            "Remember London Open fakeouts often happen first: waiting for an M15 body close filters them out.",
            "Minimum profit goal: >= 1:2.0 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "supply-demand-flip": {
        presetId: "supply-demand-flip",
        coreProblem:
            "Retail buyers keep buying broken demand zones even after strong full-body selling candles break straight through support.",
        institutionalEdge:
            "Waiting for a strong full-body candle to break H1/H4 Demand and flip it into Supply—then selling the first pullback—puts trapped traders on your side.",
        sessionBestWindow: "London & NY Overlap",
        xauusdPipCalibration:
            "Set Flip Zone Stop-Loss beyond the outer edge of the broken Demand/Supply box (45–75 pips / $4.50–$7.50 on H1 Gold), aiming for >= 100–180 pips (>= 1:3.0 R:R).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Mark Active H1/H4 Demand",
                checks: [
                    "Prior strong bounce zone",
                    "Clear path to next Demand",
                    "Wait for real break",
                ],
                mirror: {
                    title: "Mark Active H1/H4 Supply",
                    checks: [
                        "Prior strong drop zone",
                        "Clear path to next Supply",
                        "Wait for real break",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Full-Body Candle Break",
                checks: [
                    "Bearish candle breaks Demand",
                    "Body closes past bottom edge",
                    "No slow sideways drift",
                ],
                mirror: {
                    title: "Full-Body Candle Break",
                    checks: [
                        "Bullish candle breaks Supply",
                        "Body closes past top edge",
                        "No slow sideways drift",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "Flip Broken Demand to Supply",
                checks: [
                    "Redraw box as Supply Flip",
                    "Trapped buyers exit Breakeven",
                    "Next Demand >= 3R away",
                ],
                mirror: {
                    title: "Flip Broken Supply to Demand",
                    checks: [
                        "Redraw box as Demand Flip",
                        "Trapped sellers exit Breakeven",
                        "Next Supply >= 3R away",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M15/EXIT",
                title: "Short First Pullback Test",
                checks: [
                    "Sell near flip zone edge",
                    "SL past top edge + spread",
                    "Target next H1 Demand >= 3R",
                ],
                mirror: {
                    title: "Buy First Pullback Test",
                    checks: [
                        "Buy near flip zone edge",
                        "SL below base + spread",
                        "Target next H1 Supply >= 3R",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "H1 / H4 Demand & Supply Zone",
                meaning: "Clear H1/H4 base zone where strong buying or selling previously pushed price away fast.",
            },
            {
                term: "Full-Body Candle Break",
                meaning: "Strong full-bodied candle closing cleanly past the far edge of a Supply or Demand zone.",
            },
            {
                term: "Support/Resistance Flip Zone",
                meaning: "Broken support turned into Supply Flip resistance (for Sells), or broken resistance turned into Demand Flip support (for Buys).",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark Active H1 / H4 Supply or Demand Zone",
                definition:
                    "Start with a clear H1/H4 Demand zone (for Sells) or Supply zone (for Buys) that held price before.",
                howToIdentify: [
                    "Mark a clear H1/H4 zone that caused at least one strong bounce or drop in the past.",
                    "Check that open space sits ahead toward the next opposite H1/H4 zone once it breaks.",
                    "Wait for the strong break candle to close before guessing which way the zone will go.",
                ],
                validityCondition:
                    "Clear H1/H4 Supply or Demand box marked cleanly on your chart.",
            },
            {
                stepNumber: 2,
                title: "Wait for Full-Body Candle Break Through Zone",
                definition:
                    "Wait for strong selling or buying that closes straight through the far side of the zone.",
                howToIdentify: [
                    "Watch for a strong full-body candle breaking straight through the marked zone.",
                    "Check that the candle body closes completely past the outer edge of Demand or Supply.",
                    "Skip slow, overlapping sideways candles drifting across the zone.",
                ],
                validityCondition:
                    "Clean full-body candle closes past the opposite zone edge.",
                warningNote:
                    "Never buy old support right after a full-body candle closes cleanly below that floor.",
            },
            {
                stepNumber: 3,
                title: "Flip Broken Zone Into Support/Resistance Flip",
                definition:
                    "Flip your zone direction and label it right after the strong candle closes through.",
                howToIdentify: [
                    "Extend the broken Demand box to the right as a new Supply Flip Zone (or Supply as Demand Flip).",
                    "Trapped buyers at the zone bottom will sell to exit at Breakeven on the pullback.",
                    "Check that the opposite H1/H4 target zone sits at least 1:3.0 R:R away.",
                ],
                validityCondition:
                    "Broken Demand is redrawn as a Supply Flip Zone (or Supply as Demand Flip).",
            },
            {
                stepNumber: 4,
                title: "Enter First Pullback Into the Flip Edge",
                definition:
                    "Enter at the flip edge using a limit order or an M15 rejection candle close.",
                howToIdentify: [
                    "Place a Sell Limit (for Sells) or Buy Limit (for Buys) at the near edge of the Flip Zone.",
                    "Set Stop-Loss cleanly beyond the outer edge of the Flip Zone + XAUUSD spread.",
                    "Skip the trade if price pushes straight back through the far side without reacting.",
                ],
                validityCondition:
                    "First pullback respects the Flip Zone edge and keeps >= 1:3.0 R:R.",
            },
            {
                stepNumber: 5,
                title: "Take Profit at Opposite H1 Demand / Supply",
                definition:
                    "Hold the move smoothly toward the next Fresh (Untouched) higher-timeframe zone.",
                howToIdentify: [
                    "Move Stop-Loss to Breakeven at +1.0R or when price breaks the full-body candle swing tip.",
                    "Take Profit just ahead of the next opposite H1/H4 Demand or Supply zone (>= 100 pips).",
                    "Cancel your pending limit order if price hits the target zone before coming back.",
                ],
                validityCondition:
                    "Take only one touch per Support/Resistance Flip zone.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Supply Flips Into Fresh Demand Flip",
            bullets: [
                "Mark a clear H1/H4 Supply zone where sellers previously pushed price down.",
                "Wait for a strong full-body bullish candle to break and close cleanly above the Supply top edge.",
                "Redraw the broken Supply box as a fresh Demand Flip Zone.",
                "Buy the first pullback to the Flip Zone edge, set SL below Flip base + spread, target >= 3.0R.",
            ],
        },
        mt5ExecutionNotes: [
            "XAUUSD full-body breakouts often fire during London/NY overlaps—never trade against them.",
            "Set your server Stop-Loss past the outer flip edge + 10–20 pip Gold wick and spread buffer.",
            "Target benchmark: >= 1:3.0 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "volume-profile-val-poc": {
        presetId: "volume-profile-val-poc",
        coreProblem:
            "Opening trades right in the middle at the Daily Point of Control (POC) traps accounts inside messy sideways moves with no edge.",
        institutionalEdge:
            "Trading reversals only at the outer Session Value Area Low (VAL) or High (VAH) where it lines up with Fresh (Untouched) M15 Demand/Supply targets the Daily POC cleanly.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Set M15 Gold Stop-Loss outside the VAL/VAH edge + spread (40–65 pips / $4.00–$6.50), aiming for >= 100 pips back toward the Daily POC and opposite edge (>= 1:2.2 R:R).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H1/M15",
                title: "Plot VAL, VAH & Daily POC",
                checks: [
                    "Mark 70% Value Area",
                    "Draw VAH, VAL & POC",
                    "No trades on middle POC",
                ],
                mirror: {
                    title: "Plot VAL, VAH & Daily POC",
                    checks: [
                        "Mark 70% Value Area",
                        "Draw VAH, VAL & POC",
                        "No trades on middle POC",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "M15",
                title: "Fresh M15 Demand at VAL",
                checks: [
                    "Untouched M15 Demand base",
                    "Lines up with VAL edge",
                    "Skip lone VAL touches",
                ],
                mirror: {
                    title: "Fresh M15 Supply at VAH",
                    checks: [
                        "Untouched M15 Supply base",
                        "Lines up with VAH edge",
                        "Skip lone VAH touches",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M15/M5",
                title: "Check Bounce Back In",
                checks: [
                    "M15/M5 rejection wick prints",
                    "No big news dump",
                    "Clear path up to POC",
                ],
                mirror: {
                    title: "Check Rejection Back Down",
                    checks: [
                        "M15/M5 rejection wick prints",
                        "No big news pump",
                        "Clear path down to POC",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M15/EXIT",
                title: "Buy VAL & Target POC",
                checks: [
                    "SL below VAL + M15 base",
                    "TP1 at Daily POC, Breakeven",
                    "Trail remaining size to VAH",
                ],
                mirror: {
                    title: "Sell VAH & Target POC",
                    checks: [
                        "SL above VAH + M15 base",
                        "TP1 at Daily POC, Breakeven",
                        "Trail remaining size to VAL",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Daily POC (Point of Control)",
                meaning: "Price level with the highest volume—a good target from outer edges, but a messy no-trade zone in the middle.",
            },
            {
                term: "VAL / VAH Boundaries",
                meaning: "Bottom edge (Value Area Low) and top edge (Value Area High) covering 70% of session volume.",
            },
            {
                term: "VAL/VAH + M15 Base Zone",
                meaning: "Outer Value Area edge that lines up directly with a Fresh (Untouched) M15 Supply or Demand zone.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark Session VAL, VAH & Daily POC",
                definition:
                    "See where most volume traded in the middle versus the outer rejection edges.",
                howToIdentify: [
                    "Draw Fixed Range or Session Volume Profile (70% Value Area) across the current session.",
                    "Mark clear lines for VAH (top edge), VAL (bottom edge), and the Daily POC in the middle.",
                    "Mark a strict 'No-Trade Middle Zone' right around the Daily POC.",
                ],
                validityCondition:
                    "Clear volume shape visible with well-separated VAH, POC, and VAL lines.",
                warningNote:
                    "Opening fresh trades right on the middle Daily POC puts you inside messy sideways movement.",
            },
            {
                stepNumber: 2,
                title: "Find Fresh M15 Base Aligned With Edge",
                definition:
                    "Pair outer Value Area edges with a Fresh (Untouched) M15 Demand or Supply base at VAL or VAH.",
                howToIdentify: [
                    "Look around VAL for a Fresh (Untouched) M15 Demand zone (for Buys).",
                    "Look around VAH for a Fresh (Untouched) M15 Supply zone (for Sells).",
                    "Skip standalone VAL or VAH touches that have no Demand or Supply zone behind them.",
                ],
                validityCondition:
                    "Untouched M15 Base Zone lines up directly at the Session VAL or VAH edge.",
            },
            {
                stepNumber: 3,
                title: "Check Rejection Back Into Value Area",
                definition:
                    "Make sure price turns back inside the Value Area instead of breaking out on heavy trend volume.",
                howToIdentify: [
                    "Wait for an M15/M5 rejection wick or Engulfing close turning back toward the POC.",
                    "Avoid trading against major news spikes driving a strong one-way trend.",
                    "Check that distance from the outer edge to the Daily POC gives clean reward.",
                ],
                validityCondition:
                    "Clear rejection back toward the Value Area inside the M15 Base Zone + VAL/VAH.",
            },
            {
                stepNumber: 4,
                title: "Enter Outer Edge & Set Stop-Loss Outside Edge",
                definition:
                    "Enter at VAL or VAH with a hard Stop-Loss beyond both the Value edge and the M15 base.",
                howToIdentify: [
                    "Enter on the rejection close or place a limit on the aligned M15 Base Zone.",
                    "Set Stop-Loss cleanly outside both the Value Area edge and the M15 swing high or low + Gold spread.",
                    "Check that the trade gives >= 1:2.2 R:R and >= 100 pips to opposite structure.",
                ],
                validityCondition:
                    "Keep risk <= 1% and never add to losing trades inside the Value Area.",
            },
            {
                stepNumber: 5,
                title: "Take TP1 at Daily POC & Trail Opposite Edge",
                definition:
                    "Take main profit at the middle POC before sideways moves stall your trade.",
                howToIdentify: [
                    "Take partial profit (TP1) right at the Daily POC and move SL to Breakeven.",
                    "Hold the rest toward the opposite VAH or VAL edge (>= 100 pips total move).",
                    "Exit completely if M15 closes strong candles outside the defended edge.",
                ],
                validityCondition:
                    "Take profit at POC instead of expecting straight breakouts on range days.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Sell VAH Resistance + M15 Supply to POC",
            bullets: [
                "Mark Session VAH, VAL, and Daily POC once the session volume shape builds.",
                "Check that a Fresh (Untouched) M15 Supply zone sits cleanly at the upper VAH edge.",
                "Wait for price to rally into VAH + M15 Supply and reject back down toward Value.",
                "Sell the rejection with SL above VAH + M15 high + spread; take TP1 at POC and trail to VAL.",
            ],
        },
        mt5ExecutionNotes: [
            "Session Volume Profile works best on London/NY range days—cut position size on strong D1 trend days.",
            "Never open new trades right on the middle Daily POC line.",
            "Minimum profit target: >= 1:2.2 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
    "trade-manager-split-tp": {
        presetId: "trade-manager-split-tp",
        coreProblem:
            "Manual MT5 orders during fast Gold moves cause lot-size mistakes, missed partial exits, forgotten limit orders, and moved stop-losses.",
        institutionalEdge:
            "Splitting valid setups into 3 equal orders (33% each) for TP1, TP2, and TP3 keeps total risk <= 1.5%, sets Auto-Breakeven at TP1, and cancels unfilled limits.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Sized for Gold speed: TP1 at 50 pips ($5.00 / Auto-Breakeven), TP2 at 100 pips ($10.00), and TP3 at 200 pips ($20.00) with >= 1:2.0 average R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "M15/M5",
                title: "Check Valid Buy Setup",
                checks: [
                    "Playbook trigger confirmed",
                    "Clear swing Stop-Loss level",
                    "TP1 >= 50 pips, R:R >= 2.0",
                ],
                mirror: {
                    title: "Check Valid Sell Setup",
                    checks: [
                        "Playbook trigger confirmed",
                        "Clear swing Stop-Loss level",
                        "TP1 >= 50 pips, R:R >= 2.0",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "RISK",
                title: "Check Total Risk <= 1.5%",
                checks: [
                    "Cap risk at 1.0%–1.5%",
                    "Auto-size Gold lots",
                    "Skip if min lot > budget",
                ],
                mirror: {
                    title: "Check Total Risk <= 1.5%",
                    checks: [
                        "Cap risk at 1.0%–1.5%",
                        "Auto-size Gold lots",
                        "Skip if min lot > budget",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M15/M5",
                title: "3 Equal Orders (33% Each)",
                checks: [
                    "TP1 +50 pips, TP2 +100 pips",
                    "TP3 final order +200 pips",
                    "Same SL on all 3 orders",
                ],
                mirror: {
                    title: "3 Equal Orders (33% Each)",
                    checks: [
                        "TP1 -50 pips, TP2 -100 pips",
                        "TP3 final order -200 pips",
                        "Same SL on all 3 orders",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Auto-Breakeven & Cancel Unfilled",
                checks: [
                    "Breakeven + offset at TP1",
                    "Cancel unfilled pending limits",
                    "Log 4 rules in Journal",
                ],
                mirror: {
                    title: "Auto-Breakeven & Cancel Unfilled",
                    checks: [
                        "Breakeven + offset at TP1",
                        "Cancel unfilled pending limits",
                        "Log 4 rules in Journal",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "3 Equal Orders (33% Each)",
                meaning: "Splitting total <= 1.5% risk evenly across three equal tickets targeting TP1, TP2, and TP3.",
            },
            {
                term: "TP1 Auto-Breakeven Trigger",
                meaning: "Automated Trade Manager rule moving remaining stops to Entry + offset the moment TP1 hits.",
            },
            {
                term: "Cancel Unfilled Pending Orders",
                meaning: "Automatic deletion of leftover unfilled pending orders as soon as TP1 is already hit.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Check Chart Setup & Hard Stop-Loss",
                definition:
                    "Automated split orders work well only when based on a real chart setup.",
                howToIdentify: [
                    "Confirm one of your Playbook triggers (CHoCH, Base Zone, Fib, or Flip) on the chart.",
                    "Mark the exact entry price and clear swing Stop-Loss level.",
                    "Check that average Dollar R:R gives >= 1:2.0 reward and TP1 is >= 50 pips away.",
                ],
                validityCondition:
                    "Valid chart setup confirmed before you open the MT5 Trade Manager.",
            },
            {
                stepNumber: 2,
                title: "Check Total Setup Risk <= 1.5%",
                definition:
                    "Protect prop accounts and equity from big losses before splitting your lot size.",
                howToIdentify: [
                    "Set total combined risk <= 1.0%–1.5% across all 3 split orders.",
                    "Let the Trade Manager calculate the exact XAUUSD lot size from your Stop-Loss distance.",
                    "Skip any setup where the broker's minimum lot size is bigger than your risk limit.",
                ],
                validityCondition:
                    "Combined SL dollar risk stays strictly <= 1.5% of account equity.",
                warningNote:
                    "Dragging your SL wider by hand or leaving unfilled limits active after TP1 hits breaks the rules.",
            },
            {
                stepNumber: 3,
                title: "Place 3 Equal Orders (33% Each) at TP1 / TP2 / TP3",
                definition:
                    "Lock in fast partial profit while keeping upside open in one clean split-order group.",
                howToIdentify: [
                    "Place TP1 (~50 pips / $5.00 XAUUSD) just ahead of the nearest small barrier.",
                    "Place TP2 (~100 pips / $10.00) at the main swing target.",
                    "Place TP3 (~200 pips / $20.00) toward the opposite major H4 target.",
                ],
                validityCondition:
                    "All 3 orders use equal 33% size, the same Magic/Setup ID, and hard server Stop-Loss levels.",
            },
            {
                stepNumber: 4,
                title: "Turn On TP1 Auto-Breakeven & Order Cleanup",
                definition:
                    "Remove emotion from trade management the moment TP1 closes in profit.",
                howToIdentify: [
                    "Check that Auto-Breakeven + commission offset turns on as soon as TP1 fills.",
                    "Make sure the tool cancels any unfilled pending orders automatically once TP1 hits.",
                    "Let TP2 and TP3 run unless chart structure breaks against your trade.",
                ],
                validityCondition:
                    "Zero net loss risk remains once TP1 closes in profit.",
            },
            {
                stepNumber: 5,
                title: "Check Trade Fills & Slippage in Journal",
                definition:
                    "Track real slippage, spread costs, and TP2/TP3 hit rates across your tagged trades.",
                howToIdentify: [
                    "Sync MT5 fills automatically into TheNextTrade Journal after the trade closes.",
                    "Check how often TP1 Breakeven saved capital compared to TP2 and TP3 hit rates.",
                    "Grade your discipline honestly across all 4 checklist rules.",
                ],
                validityCondition:
                    "5+ tagged trades in Journal build Strategy 22 toward a solid live sample.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Short 3 Equal Orders (33% Each)",
            bullets: [
                "Check valid bearish Playbook structure with a clear swing Stop-Loss above.",
                "Keep total setup risk <= 1.5% across 3 equal bearish split orders.",
                "Set downside targets: TP1 (-50 pips), TP2 (-100 pips), and TP3 (-200 pips) on XAUUSD.",
                "Auto-Breakeven + spread offset fires when TP1 hits, and leftover Sell Limits delete automatically.",
            ],
        },
        mt5ExecutionNotes: [
            "Keep your VPS and MT5 EA running so Auto-Breakeven and pending order cleanup fire right on time.",
            "Set Breakeven offset to cover XAUUSD round-turn commission (+3 to +5 points) for a true risk-free trade.",
            "Minimum scalp benchmark: TP1 at least 50 pips ($5.00) and average R:R >= 1:2.0.",
        ],
    },
    "htf-storyline-ltf-rejection": {
        presetId: "htf-storyline-ltf-rejection",
        coreProblem:
            "Traders guess direction halfway between two H4 zones or set unconfirmed limits that get swept when D1/H4 momentum breaks straight through.",
        institutionalEdge:
            "Mapping the D1/H4 S/R-to-S/R path first, setting alerts, and waiting for a closed M15/M5 Pinbar or Engulfing keeps stops tight toward the opposite H4 level.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Pairing a Fresh H4 S/R touch with an M15/M5 rejection close keeps Gold stops tight at 40–75 pips ($4.00–$7.50), targeting >= 120–240 pips to the opposite H4 S/R (>= 1:3.0 R:R).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "D1/H4",
                title: "Map D1/H4 Bullish Path",
                checks: [
                    "Start H4 Support to Resistance",
                    "At least 3.0R target distance",
                    "Target level untouched",
                ],
                mirror: {
                    title: "Map D1/H4 Bearish Path",
                    checks: [
                        "Start H4 Resistance to Support",
                        "At least 3.0R target distance",
                        "Target level untouched",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H4",
                title: "Check 100% Fresh Support",
                checks: [
                    "Zero past body/wick touches",
                    "Stronger than M15/M5 levels",
                    "Keep only top 2–3 levels",
                ],
                mirror: {
                    title: "Check 100% Fresh Resistance",
                    checks: [
                        "Zero past body/wick touches",
                        "Stronger than M15/M5 levels",
                        "Keep only top 2–3 levels",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H4",
                title: "Set Alert & Skip Mid-Range",
                checks: [
                    "Alert 10–15 pips before zone",
                    "Zero mid-range entries",
                    "Wait for live zone touch",
                ],
                mirror: {
                    title: "Set Alert & Skip Mid-Range",
                    checks: [
                        "Alert 10–15 pips before zone",
                        "Zero mid-range entries",
                        "Wait for live zone touch",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "M15/EXIT",
                title: "Buy M15 Rejection Close",
                checks: [
                    "Closed Pinbar or Engulfing",
                    "SL below wick + spread",
                    "TP at opposite H4 S/R",
                ],
                mirror: {
                    title: "Sell M15 Rejection Close",
                    checks: [
                        "Closed Pinbar or Engulfing",
                        "SL above wick + spread",
                        "TP at opposite H4 S/R",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "H4 / D1 Price Path",
                meaning: "Simple higher-timeframe map tracking price moving from one Fresh D1/H4 S/R toward the next opposite Fresh D1/H4 S/R.",
            },
            {
                term: "Fresh (Untouched) H4 S/R",
                meaning: "H4 or D1 support or resistance level never previously touched by a candle body or wick since forming.",
            },
            {
                term: "M15 Rejection Candle",
                meaning: "Closed M15 or M5 Pinbar wick or Engulfing candle showing buyers or sellers are defending the H4 level.",
            },
            {
                term: "Mid-Range No-Trade Zone",
                meaning: "Open space halfway between two H4 S/R zones where R:R shrinks and your Stop-Loss has no safe barrier.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Map the D1 / H4 S/R-to-S/R Price Path",
                definition:
                    "Mark where price left and which opposite Fresh (Untouched) H4 S/R it is moving toward.",
                howToIdentify: [
                    "Switch D1 and H4 to Line Chart to mark the cleanly broken or held Fresh S/R start level.",
                    "Mark the opposite Fresh H4/D1 S/R level standing as your main profit target.",
                    "Check for >= 1:3.0 R:R distance between your entry H4 zone and the opposite H4 target.",
                ],
                validityCondition:
                    "Clear H4 price path connecting an untouched start level to an opposite Fresh H4 target.",
            },
            {
                stepNumber: 2,
                title: "Check 100% Fresh Status & Timeframe Priority",
                definition:
                    "Trust Fresh (Untouched) D1 and H4 levels over small lower-timeframe pauses.",
                howToIdentify: [
                    "Switch back to candlesticks and check that zero past wicks touched your chosen H4 level.",
                    "Delete levels that price already touched once or twice on the H4 chart.",
                    "Keep only the 2–3 cleanest H4 levels marked so your chart stays easy to read.",
                ],
                validityCondition:
                    "Chosen H4 S/R level is 100% Fresh (Untouched) and is stronger than opposite lower-timeframe levels.",
            },
            {
                stepNumber: 3,
                title: "Set Price Alerts & Stay Out of Mid-Range",
                definition:
                    "Protect your discipline by refusing to enter halfway between two H4 zones.",
                howToIdentify: [
                    "Set MT5 or TradingView alerts 10–15 pips ahead of your Fresh H4 S/R edge.",
                    "Stay off M5/M15 charts while price drifts inside the Mid-Range No-Trade Zone.",
                    "Skip the trade if your alert never fires during your active trading session.",
                ],
                validityCondition:
                    "Zero mid-range entries; you act only after the H4 price alert fires.",
                warningNote:
                    "Opening trades halfway between two H4 zones forces wide stops and poor risk-to-reward.",
            },
            {
                stepNumber: 4,
                title: "Switch to M15 / M5 & Wait for Rejection Close",
                definition:
                    "Wait for lower-timeframe proof that the H4 level holds before you risk money.",
                howToIdentify: [
                    "Switch to M15 or M5 only once live price touches the Fresh H4 S/R level.",
                    "Wait for candle close: look for a sharp Pinbar wick or full M15 Engulfing moving away from the level.",
                    "Enter on that confirmation close and set Stop-Loss beyond the rejection wick tip + XAUUSD spread.",
                ],
                validityCondition:
                    "Closed M15/M5 rejection candle shows active defense inside the Fresh H4 level.",
            },
            {
                stepNumber: 5,
                title: "Scale at +1.0R & Hold to Opposite H4 S/R",
                definition:
                    "Protect your capital early and hold toward the opposite H4/D1 S/R zone.",
                howToIdentify: [
                    "Take partial profit or move SL to Breakeven once price clears +1.0R away from the H4 level.",
                    "Take Profit just ahead of the opposite Fresh H4/D1 S/R target (>= 3.0R).",
                    "Never reuse the entered H4 zone after the first touch, and exit if H1 closes past the rejection wick.",
                ],
                validityCondition:
                    "Never widen your Stop-Loss; delete the level once the first confirmation trade finishes.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Fresh H4 Resistance + M15 Bearish Rejection",
            bullets: [
                "Map a bearish D1/H4 path targeting an untouched lower Fresh H4 Support zone.",
                "Mark a Fresh (Untouched) H4 Resistance level above and set a price alert ahead of it.",
                "Wait patiently until price rallies into the Fresh H4 Resistance with zero mid-range shorts.",
                "Switch to M15/M5, sell after a bearish Pinbar or Engulfing closes away, and set SL above wick high + spread.",
            ],
        },
        mt5ExecutionNotes: [
            "Checking the H4 Path and setting an alert stops rushed overtrading during slow pre-London hours.",
            "Add a 10–20 pip ($1.00–$2.00) Gold wick and spread buffer beyond the M15/M5 rejection wick tip.",
            "Target benchmark: >= 1:3.0 R:R or at least 100 pips on swing trades (50 pips on scalps).",
        ],
    },
};
