import type { PlaybookDeepGuide } from "./playbook-guides-types";

export const PRICE_ACTION_PLAYBOOK_GUIDES: Record<string, PlaybookDeepGuide> = {
    "pinbar-zone-rejection": {
        presetId: "pinbar-zone-rejection",
        coreProblem:
            "Random Hammer and Shooting Star candlesticks appear constantly in sideways price action, trapping traders who trade candle shapes without a clear Supply or Demand zone.",
        institutionalEdge:
            "Requiring a clear Pinbar rejection wick (at least two-thirds of the candle height) right inside a fresh H4/H1 Supply or Demand zone turns a common candle shape into a tight-risk reversal signal.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Gold H1/H4 SL: 45–80 pips ($4.50–$8.00) past the Pinbar wick or zone + spread. Target 120–200+ pips (1:2.5+).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Fresh Demand Zone First",
                checks: [
                    "Mark a fresh H4/H1 Demand zone (never tested)",
                    "Leave at least 1:2.5 space to the next Supply",
                ],
                mirror: {
                    title: "Fresh Supply Zone First",
                    checks: [
                        "Mark a fresh H4/H1 Supply zone (never tested)",
                        "Leave at least 1:2.5 space to the next Demand",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Clear Hammer Pinbar",
                checks: [
                    "Bottom wick is at least 2/3 of the candle height",
                    "Small closed body sits near the top",
                ],
                mirror: {
                    title: "Clear Shooting Star Pinbar",
                    checks: [
                        "Top wick is at least 2/3 of the candle height",
                        "Small closed body sits near the bottom",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "Wait for Candle Close",
                checks: [
                    "Wait until the H1 candle closes completely",
                    "Buy above the Hammer high or close",
                ],
                mirror: {
                    title: "Wait for Candle Close",
                    checks: [
                        "Wait until the H1 candle closes completely",
                        "Sell below the Shooting Star low or close",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop Loss & Profit Target",
                checks: [
                    "Stop Loss below the wick or Demand zone + spread",
                    "Move SL to Breakeven at +1R; target at least 1:2.5",
                ],
                mirror: {
                    title: "Stop Loss & Profit Target",
                    checks: [
                        "Stop Loss above the wick or Supply zone + spread",
                        "Move SL to Breakeven at +1R; target at least 1:2.5",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Hammer Pinbar (Bullish)",
                meaning:
                    "A rejection candle at Demand with a small body near the top and a long bottom wick covering at least two-thirds of the candle, showing sellers failed to push lower.",
            },
            {
                term: "Shooting Star Pinbar (Bearish)",
                meaning:
                    "A rejection candle at Supply with a small body near the bottom and a long top wick covering at least two-thirds of the candle, showing buyers failed to push higher.",
            },
            {
                term: "Candle Stop vs Full Zone Stop",
                meaning:
                    "Two ways to set your stop while risking the same 1%: tight below/above the Pinbar wick (+33% zone buffer) for bigger R:R, or just outside the whole zone for extra safety.",
            },
            {
                term: "Zone First, Candle Second Rule",
                meaning:
                    "Never hunt Pinbar patterns anywhere on the chart; mark fresh Supply and Demand zones first, then wait for Pinbars only inside them.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark Fresh H4 / H1 Zones",
                definition:
                    "Picking the right zone decides your edge before any candlestick pattern forms.",
                howToIdentify: [
                    "Box fresh H4/H1 Supply and Demand zones built by strong pushes.",
                    "Confirm at least 1:2.5 open space to the opposite fresh zone.",
                    "Skip old zones tested multiple times already.",
                ],
                validityCondition:
                    "Fresh zone marked clearly before price arrives.",
            },
            {
                stepNumber: 2,
                title: "Wait for Price to Hit Zone",
                definition:
                    "Stay out of the market until price actually reaches your pre-marked zone.",
                howToIdentify: [
                    "Set an alert near the closer edge of your marked zone.",
                    "Ignore any Hammer or Shooting Star outside marked zones.",
                    "Drop one timeframe only on extra-wide Daily zones.",
                ],
                validityCondition:
                    "Live candles trade inside your marked H4/H1 zone.",
            },
            {
                stepNumber: 3,
                title: "Confirm 2/3 Wick at Close",
                definition:
                    "Only trust the rejection once the candle finishes and locks in its close.",
                howToIdentify: [
                    "Check that the rejection wick covers at least 2/3 of the candle.",
                    "Small closed body sits at top (Hammer) or bottom (Shooting Star).",
                    "Skip weak bars closing against your trade direction.",
                ],
                validityCondition:
                    "Closed candle prints a small body + 2/3 rejection wick inside zone.",
                warningNote:
                    "Do not enter before candle close—wait for the wick to lock in.",
            },
            {
                stepNumber: 4,
                title: "Enter Break & Lock Fixed SL",
                definition:
                    "Keep risk fixed at 1% or less per trade whether you pick Candle Stop or Full Zone Stop.",
                howToIdentify: [
                    "Buy above Hammer high/close (or Sell below Shooting Star low/close).",
                    "Place SL past the Pinbar wick or outside the zone + spread.",
                    "Adjust lot size so max loss stays at most 1%.",
                ],
                validityCondition:
                    "Hard SL + 1:2.5+ target placed at entry.",
            },
            {
                stepNumber: 5,
                title: "Move to Breakeven at +1R",
                definition:
                    "Log 10 consistent trades before changing your stop style or timeframe.",
                howToIdentify: [
                    "Shift SL to Breakeven (+ spread) as soon as trade hits +1.0R.",
                    "Take profit ahead of the nearest opposite fresh H1/H4 zone.",
                    "Delete the used zone from your chart once the trade closes.",
                ],
                validityCondition:
                    "Trade each fresh zone once only with fixed stop discipline.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Shooting Star Pinbar at Fresh Supply",
            bullets: [
                "Mark a fresh H4/H1 Supply zone overhead with at least 1:2.5 space down to Demand.",
                "Wait patiently until price rallies into that fresh Supply zone.",
                "Confirm a closed Shooting Star with a top wick at least two-thirds of the candle.",
                "Sell below the Shooting Star low/close with Stop Loss above the upper wick or outer Supply edge.",
            ],
        },
        mt5ExecutionNotes: [
            "Waiting for H1/H4 Pinbar close cuts early Gold stop-outs in half.",
            "Keep 1% risk identical between Candle Stop and Zone Stop (scale lots, never %).",
            "Log 10 trades in Journal before judging your chosen stop style.",
        ],
    },

    "inside-bar-zone-breakout": {
        presetId: "inside-bar-zone-breakout",
        coreProblem:
            "Inside bars in the middle of a chart break both ways without follow-through, stopping out traders who trade pause candles without a clear Supply or Demand direction.",
        institutionalEdge:
            "Waiting for an Inside Bar tucked 100% inside its Mother candle directly inside a fresh zone spots a brief pause before buyers or sellers push price cleanly out of the zone.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Gold H1/H4 Mother bars average 35–70 pips ($3.50–$7.00). Place SL outside opposite Mother wick or zone + spread; target 1:2.5+.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Fresh Demand Zone First",
                checks: [
                    "Mark a fresh H4/H1 Demand zone",
                    "Zone matches the main trend direction",
                ],
                mirror: {
                    title: "Fresh Supply Zone First",
                    checks: [
                        "Mark a fresh H4/H1 Supply zone",
                        "Zone matches the main trend direction",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Mother Bar + Inside Bar",
                checks: [
                    "Inside High stays below the Mother High",
                    "Inside Low stays above the Mother Low",
                ],
                mirror: {
                    title: "Mother Bar + Inside Bar",
                    checks: [
                        "Inside High stays below the Mother High",
                        "Inside Low stays above the Mother Low",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "Trade Only Zone Direction",
                checks: [
                    "Place Buy Stop above the Mother High",
                    "Skip downward breaks at a Demand zone",
                ],
                mirror: {
                    title: "Trade Only Zone Direction",
                    checks: [
                        "Place Sell Stop below the Mother Low",
                        "Skip upward breaks at a Supply zone",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop Loss & Profit Target",
                checks: [
                    "Stop Loss below Mother Low or Demand zone",
                    "Hold the move for at least 1:2.5 profit",
                ],
                mirror: {
                    title: "Stop Loss & Profit Target",
                    checks: [
                        "Stop Loss above Mother High or Supply zone",
                        "Hold the move for at least 1:2.5 profit",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Mother Bar (Parent Candle)",
                meaning:
                    "The larger candle touching the zone whose High and Low completely cover the next Inside Bar.",
            },
            {
                term: "Inside Bar Compression",
                meaning:
                    "A quiet pause candle whose High stays below the Mother High and Low stays above the Mother Low, showing brief balance before a breakout.",
            },
            {
                term: "Zone-Direction Breakout Rule",
                meaning:
                    "Only take upward breakouts leaving a Demand zone (or downward breaks leaving a Supply zone), ignoring breaks going the wrong way.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Find a Fresh H4 / H1 Zone",
                definition:
                    "Only trade Inside Bars that form directly inside fresh, high-probability zones.",
                howToIdentify: [
                    "Mark fresh H4/H1 zones aligned with the main trend.",
                    "Confirm at least 1:2.5 clear space to the opposite H1/H4 barrier.",
                    "Skip random mid-range pause bars with no key zone.",
                ],
                validityCondition:
                    "Fresh Supply or Demand zone ready before price returns.",
            },
            {
                stepNumber: 2,
                title: "Spot Mother Bar Hit Zone",
                definition:
                    "Identify the candle testing the zone that sets clear outer High and Low levels.",
                howToIdentify: [
                    "Confirm the Mother Bar reaches clearly into your marked zone.",
                    "Mark its exact High and Low levels on chart.",
                    "Wait for the next candle before placing any order.",
                ],
                validityCondition:
                    "Mother Bar sets clear High-Low range touching the zone.",
            },
            {
                stepNumber: 3,
                title: "Confirm Tight Inside Bar",
                definition:
                    "Check carefully that both wicks of the Inside Bar stay completely inside the Mother Bar.",
                howToIdentify: [
                    "Inside Bar High stays at or below Mother Bar High.",
                    "Inside Bar Low stays at or above Mother Bar Low.",
                    "Skip huge Mother Bars over 90 pips on Gold H1.",
                ],
                validityCondition:
                    "Inside Bar sits 100% inside the Mother Bar at the zone.",
                warningNote:
                    "Oversized Mother Bars cut your Risk:Reward below 1:2.",
            },
            {
                stepNumber: 4,
                title: "Arm Zone-Direction Order",
                definition:
                    "Let the market confirm direction by breaking out of the Mother Bar toward your zone bias.",
                howToIdentify: [
                    "At Demand, place Buy Stop above Mother High (+ spread).",
                    "At Supply, place Sell Stop below Mother Low.",
                    "Place SL outside opposite Mother wick or zone edge (max 1% risk).",
                ],
                validityCondition:
                    "Breakout stop armed in zone direction only (max 1% risk).",
            },
            {
                stepNumber: 5,
                title: "Cancel Wrong Break & Trail",
                definition:
                    "Protect capital if price breaks the wrong side of the Mother Bar or stalls.",
                howToIdentify: [
                    "Cancel Buy Stop if a bar closes below Mother Low or Demand.",
                    "Move SL to Breakeven at +1.0R after price breaks out.",
                    "Take profit ahead of the opposite fresh H1/H4 zone (1:2.5+).",
                ],
                validityCondition:
                    "Never chase if the wrong side of the Mother Bar breaks first.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Inside Bar Breakdown Leaving Fresh Supply",
            bullets: [
                "Mark a fresh H4/H1 Supply zone aligned with higher-timeframe selling pressure.",
                "Wait for a Mother Bar to push into Supply followed by a tucked Inside Bar.",
                "Place a Sell Stop below Mother Bar Low (never a Buy Stop against Supply).",
                "Set Stop Loss above Mother Bar High or outer Supply edge + spread aiming for at least 1:2.5.",
            ],
        },
        mt5ExecutionNotes: [
            "Skip Inside Bars formed during wide late-NY rollover spreads on Gold.",
            "Check Mother Bar pip width before arming pending Buy/Sell Stop orders.",
            "Tag Inside Bar vs Pinbar trades in Journal to compare win rate.",
        ],
    },

    "trendline-break-retest": {
        presetId: "trendline-break-retest",
        coreProblem:
            "Traders often guess reversals too early against a trendline or draw sloppy lines cutting across candle bodies, getting stopped out before the trend actually changes.",
        institutionalEdge:
            "Drawing a clean 3-touch line along outer wicks (without cutting bodies) and waiting for a full candle-body break plus first retest ensures you enter only after control has clearly flipped.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Gold H1 reversal SL: 40–70 pips ($4.00–$7.00) past retest swing; target 120–180+ pips toward trendline start (1:2.5+).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Clean 3-Touch Trendline",
                checks: [
                    "Connect at least 3 clear swing highs",
                    "Never cut through candle bodies",
                ],
                mirror: {
                    title: "Clean 3-Touch Trendline",
                    checks: [
                        "Connect at least 3 clear swing lows",
                        "Never cut through candle bodies",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Full Candle-Body Break",
                checks: [
                    "Strong green candle closes above the line",
                    "Breaks the last Lower High as well",
                ],
                mirror: {
                    title: "Full Candle-Body Break",
                    checks: [
                        "Strong red candle closes below the line",
                        "Breaks the last Higher Low as well",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1/M15",
                title: "First Retest of Broken Line",
                checks: [
                    "Price pulls back onto the top of the line",
                    "Lines up with a recent S/R flip level",
                ],
                mirror: {
                    title: "First Retest of Broken Line",
                    checks: [
                        "Price bounces up into the bottom of the line",
                        "Lines up with a recent S/R flip level",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop Loss & Profit Target",
                checks: [
                    "Stop Loss below retest swing low + spread",
                    "Take Profit toward trendline start (1:2.5+)",
                ],
                mirror: {
                    title: "Stop Loss & Profit Target",
                    checks: [
                        "Stop Loss above retest swing high + spread",
                        "Take Profit toward trendline start (1:2.5+)",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Clean 3-Touch Trendline",
                meaning:
                    "A straight diagonal line drawn cleanly on the outer wicks of 3 clear swing highs (or lows) without cutting through candle bodies.",
            },
            {
                term: "Full-Body Break Close",
                meaning:
                    "A candle closing completely on the opposite side of the trendline—this filters out brief wick pokes that snap back inside.",
            },
            {
                term: "Broken-Line Retest",
                meaning:
                    "The first pullback returning to touch the broken diagonal line from the new side (old falling resistance turning into support).",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Draw Clean 3-Touch Trendline",
                definition:
                    "Accuracy comes from respecting outer wicks instead of forcing steep lines through candle bodies.",
                howToIdentify: [
                    "Find a trend with 3 clear Swing Highs (downtrend) or Swing Lows.",
                    "Draw a straight line on outer wicks—never cut candle bodies.",
                    "Verify clear price bounces on Touch #2 and Touch #3.",
                ],
                validityCondition:
                    "Clean 3-touch trendline confirmed with zero body cuts.",
            },
            {
                stepNumber: 2,
                title: "Wait for Full-Body Line Break",
                definition:
                    "Never buy before buyers actually prove they can close a candle past the diagonal line.",
                howToIdentify: [
                    "Wait for a strong green candle to close clearly above the line.",
                    "Confirm a solid breakout body rather than a tiny Doji.",
                    "Check that the prior minor Lower High breaks too.",
                ],
                validityCondition:
                    "Full candle body closed cleanly on the new side of the line.",
                warningNote:
                    "Chasing wick pokes that snap back inside leads to fakeouts.",
            },
            {
                stepNumber: 3,
                title: "Wait for First Line Retest",
                definition:
                    "Do not buy extended breakout candles; wait for a calm retest.",
                howToIdentify: [
                    "Watch where the extended trendline meets a nearby S/R flip level.",
                    "Wait for calm smaller candles pulling back onto the line.",
                    "Look for an M15/H1 rejection close right at the line touch.",
                ],
                validityCondition:
                    "First pullback holds the broken line without dropping back inside.",
            },
            {
                stepNumber: 4,
                title: "Enter With Protected Swing SL",
                definition:
                    "Place Stop Loss below the retest swing low so you exit quickly if the reversal fails.",
                howToIdentify: [
                    "Buy on rejection close (or limit right on the broken line).",
                    "Set hard SL below the retest swing low + XAUUSD spread.",
                    "Confirm at least 1:2.5 Risk:Reward back to Swing #1.",
                ],
                validityCondition:
                    "Max 1% risk with SL past swing tip and 1:2.5+ target space.",
            },
            {
                stepNumber: 5,
                title: "Scale at Pivot #2 & Hold",
                definition:
                    "Use earlier trendline swing highs as natural step-by-step profit targets.",
                howToIdentify: [
                    "Move SL to Breakeven as soon as price clears breakout high (+1R).",
                    "Take partial profit at Pivot #2 and hold remainder toward Pivot #1.",
                    "Exit early if H1 closes deeply back inside the broken trendline.",
                ],
                validityCondition:
                    "Close cleanly if price breaks back inside the broken trendline.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Uptrend Line Breakdown & Retest",
            bullets: [
                "Connect at least 3 rising swing lows cleanly without cutting candle bodies.",
                "Wait for a strong red full-body candle to close below the rising trendline.",
                "Wait patiently for the first upward bounce retesting the underside of the broken line.",
                "Sell rejection at the broken trendline with Stop Loss above the retest high targeting Swing Low #1.",
            ],
        },
        mt5ExecutionNotes: [
            "H1/H4 3-touch lines hold far better than noisy M5 trendlines.",
            "Pair the broken line retest with a nearby horizontal S/R flip.",
            "Never drag your trendline mid-trade to justify holding a loser.",
        ],
    },

    "mtf-top-down-curve": {
        presetId: "mtf-top-down-curve",
        coreProblem:
            "Staring at only one chart makes traders buy straight into Daily Supply ceilings or sell right onto Daily Demand floors without seeing the bigger map.",
        institutionalEdge:
            "Checking Daily Location (Low vs High) → H4 Trend Direction → Smaller H1 Entry Zone lets you catch big Daily swings with a compact H1 Stop Loss for 1:3.0+ reward.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Gold H1 entry SL inside D1 zone: 40–65 pips ($4.00–$6.50), targeting 150–300+ pips to the opposite D1 wall (1:3.0+).",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "D1",
                title: "Low on Daily Demand Zone",
                checks: [
                    "Mark Daily Supply ceiling & Demand floor",
                    "Price sits in the lower third near Demand",
                ],
                mirror: {
                    title: "High on Daily Supply Zone",
                    checks: [
                        "Mark Daily Supply ceiling & Demand floor",
                        "Price sits in the upper third near Supply",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H4",
                title: "H4 Trend Points Up",
                checks: [
                    "H4 makes Higher Highs & Higher Lows",
                    "Never buy while H4 is crashing down",
                ],
                mirror: {
                    title: "H4 Trend Points Down",
                    checks: [
                        "H4 makes Lower Highs & Lower Lows",
                        "Never sell into a strong H4 rally",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "Refined H1 Entry Zone",
                checks: [
                    "Zoom inside the D1 zone to mark H1",
                    "Pick a fresh H1 Demand zone inside D1",
                ],
                mirror: {
                    title: "Refined H1 Entry Zone",
                    checks: [
                        "Zoom inside the D1 zone to mark H1",
                        "Pick a fresh H1 Supply zone inside D1",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Tight H1 Stop, D1 Target",
                checks: [
                    "Stop Loss just outside H1 zone + spread",
                    "Target opposite D1 Supply (1:3.0+)",
                ],
                mirror: {
                    title: "Tight H1 Stop, D1 Target",
                    checks: [
                        "Stop Loss just outside H1 zone + spread",
                        "Target opposite D1 Demand (1:3.0+)",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "D1 Curve Location",
                meaning:
                    "Checking whether price sits Low (near Daily Demand), Middle (avoid), or High (near Daily Supply) before looking for any trade.",
            },
            {
                term: "Top-Down 3-Timeframe Alignment",
                meaning:
                    "Using the high timeframe for Location (D1), middle timeframe for Trend (H4), and lower timeframe for your Entry Zone (H1).",
            },
            {
                term: "Refined H1 Entry Zone",
                meaning:
                    "A smaller fresh H1 Supply or Demand zone sitting inside the wider Daily zone so your Stop Loss stays tight.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Map D1 Supply & Demand",
                definition:
                    "Know your big-picture location first so you never buy high or sell low.",
                howToIdentify: [
                    "Box the nearest fresh Daily Supply ceiling and Demand floor.",
                    "Split the gap into Low (Buy), Middle (Skip), and High (Sell).",
                    "Stay out completely when price sits in the middle third.",
                ],
                validityCondition:
                    "D1 boxes show price sitting clearly Low or High on the map.",
            },
            {
                stepNumber: 2,
                title: "Check H4 Trend Alignment",
                definition:
                    "Pair your Daily Location with H4 Trend Direction to pick only clean setups.",
                howToIdentify: [
                    "Label H4 swings: uptrend (HH/HL), sideways, or downtrend (LH/LL).",
                    "Best Buy: Low on D1 map + H4 uptrend turning up from Demand.",
                    "Skip buying near D1 Supply even if H1 looks bullish.",
                ],
                validityCondition:
                    "H4 trend agrees with D1 map with clear space to opposite D1 zone.",
                warningNote:
                    "Counter-trend H1 trades fighting D1 and H4 suffer poor win rates.",
            },
            {
                stepNumber: 3,
                title: "Mark Smaller H1 Zone Inside D1",
                definition:
                    "Drop to H1 solely to shrink your Stop Loss inside the Daily zone.",
                howToIdentify: [
                    "Zoom into H1 or M30 right inside your marked D1 zone.",
                    "Box the cleanest fresh H1 base inside that Daily zone.",
                    "Verify at least 1:3.0 Risk:Reward back to the opposite D1 zone.",
                ],
                validityCondition:
                    "Compact fresh H1 zone refined cleanly inside the Daily zone.",
            },
            {
                stepNumber: 4,
                title: "Enter With Tight H1 SL",
                definition:
                    "Size your Stop Loss to the smaller H1 zone instead of the huge Daily candle range.",
                howToIdentify: [
                    "Place limit at the near H1 edge (or wait for H1 candle close).",
                    "Set hard SL just outside the H1 zone edge + XAUUSD spread.",
                    "Keep max loss at 1% or less so swings stay stress-free.",
                ],
                validityCondition:
                    "Tight H1 SL locked with at least 1:3.0 target distance.",
            },
            {
                stepNumber: 5,
                title: "Hold to Opposite D1 Zone",
                definition:
                    "Let the bigger Daily move play out instead of closing early out of fear at +25 pips.",
                howToIdentify: [
                    "Move SL to Breakeven once price breaks the nearest H4 swing (+1.5R).",
                    "Take 50% at H4 target; hold rest toward opposite D1 zone.",
                    "Stop checking M1 charts once trade sits safely at Breakeven.",
                ],
                validityCondition:
                    "Hold patiently toward D1 target while H4 trend holds.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — High on D1 Supply + H4 Downtrend",
            bullets: [
                "Spot price sitting High inside a fresh Daily Supply ceiling.",
                "Verify the H4 trend is turning down (Lower Highs / Lower Lows) off that ceiling.",
                "Drop to H1 inside that Daily Supply zone and mark a smaller fresh H1 Supply base.",
                "Sell the H1 Supply edge with tight SL above H1 Supply aiming 1:3.0+ down to D1 Demand.",
            ],
        },
        mt5ExecutionNotes: [
            "Write down D1 Location and H4 Bias before Monday session opens.",
            "Follow one order: D1 Location → H4 Trend → H1 Entry (skip M1).",
            "Expect fewer weekly setups, but each winner targets 1:3.0+.",
        ],
    },

    "breakout-pullback-entry": {
        presetId: "breakout-pullback-entry",
        coreProblem:
            "Chasing fast green breakout candles out of sideways boxes forces huge Stop Losses and gets shaken out as soon as price pulls back to retest the box.",
        institutionalEdge:
            "Waiting for a strong full-body breakout close outside a clean flat range and entering ONLY on the first pullback onto the broken edge gives tight stops and solid confirmation.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Gold H1 mid-box SL: 35–65 pips ($3.50–$6.50) back inside the 50% midpoint, targeting 1:2.5+ past breakout.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Clean Sideways Range Box",
                checks: [
                    "Flat resistance held at least 2 times",
                    "Flat support held at least 2 times",
                ],
                mirror: {
                    title: "Clean Sideways Range Box",
                    checks: [
                        "Flat resistance held at least 2 times",
                        "Flat support held at least 2 times",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Full-Body Bull Breakout",
                checks: [
                    "Full green candle closes above box top",
                    "Quick wick pokes alone do not count",
                ],
                mirror: {
                    title: "Full-Body Bear Breakdown",
                    checks: [
                        "Full red candle closes below box floor",
                        "Quick wick pokes alone do not count",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1/M15",
                title: "First Edge Pullback",
                checks: [
                    "Price pulls smoothly back to box top",
                    "Broken resistance now supports buyers",
                ],
                mirror: {
                    title: "First Edge Pullback",
                    checks: [
                        "Price bounces smoothly back to box floor",
                        "Broken support now holds down rallies",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Mid-Box Stop & Measured TP",
                checks: [
                    "Stop Loss placed safely inside box middle",
                    "Take Profit at least 1:2.5 above breakout",
                ],
                mirror: {
                    title: "Mid-Box Stop & Measured TP",
                    checks: [
                        "Stop Loss placed safely inside box middle",
                        "Take Profit at least 1:2.5 below breakdown",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Horizontal Consolidation Box",
                meaning:
                    "A clear sideways range trapped between flat top resistance and flat bottom support before a breakout.",
            },
            {
                term: "Confirmed Full-Body Breakout",
                meaning:
                    "A strong candle closing completely outside the box edge, filtering out false wick spikes that snap back inside.",
            },
            {
                term: "Broken-Edge Pullback Entry",
                meaning:
                    "Buying the first calm return to the top of the box (or selling the bottom edge) after the breakout proves real.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Box Clean Sideways Range",
                definition:
                    "Draw flat top and bottom lines across clear range highs and lows.",
                howToIdentify: [
                    "Spot flat sideways price bouncing between clear highs and lows.",
                    "Draw flat horizontal lines touching 2+ highs and 2+ lows.",
                    "Check higher-timeframe trend agrees with the breakout side.",
                ],
                validityCondition:
                    "Clean flat sideways range drawn with zero angled guesses.",
            },
            {
                stepNumber: 2,
                title: "Wait for Full Breakout Close",
                definition:
                    "Make the market close a full candle body cleanly outside the range box.",
                howToIdentify: [
                    "Wait for candle close—wick pokes snapping back inside fail.",
                    "Confirm a full green body above ceiling (or red below floor).",
                    "Skip wild 100-pip news spikes with wide spreads.",
                ],
                validityCondition:
                    "Full candle body closes clearly outside the box edge.",
                warningNote:
                    "Never hit Market Buy at the top of the breakout candle.",
            },
            {
                stepNumber: 3,
                title: "Wait for Edge Pullback",
                definition:
                    "Let early profit-takers bring price smoothly back to your broken level.",
                howToIdentify: [
                    "Mark the broken horizontal box top (Buys) or floor (Sells).",
                    "Watch for calm smaller candles drifting onto that broken edge.",
                    "Cancel if heavy opposite candles drop past the 50% midpoint.",
                ],
                validityCondition:
                    "Pullback touches broken box edge while holding above box midpoint.",
            },
            {
                stepNumber: 4,
                title: "Enter Retest & Set Mid-Box SL",
                definition:
                    "Keep Stop Loss safely inside the box midpoint while aiming for at least 1:2.5.",
                howToIdentify: [
                    "Buy on rejection close (or limit right at broken box top edge).",
                    "Place hard SL inside the 50% box midpoint + spread.",
                    "Verify 1:2.5+ target to measured move or next H4 zone.",
                ],
                validityCondition:
                    "Hard SL locked inside mid-box with at most 1% risk.",
            },
            {
                stepNumber: 5,
                title: "Breakeven Past High & Hold",
                definition:
                    "Ride continuation cleanly once price breaks past the first breakout swing high.",
                howToIdentify: [
                    "Move SL to Breakeven once price beats the initial breakout high.",
                    "Take profit around 2x–2.5x box height or nearest fresh H4 zone.",
                    "Do not re-enter if price falls back inside the box a second time.",
                ],
                validityCondition:
                    "One clean pullback continuation trade per breakout box.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Breakdown → Pullback → Entry",
            bullets: [
                "Box a clean sideways range with clear flat bottom support.",
                "Wait for a full red candle body closing cleanly below the box floor.",
                "Do not chase the initial drop; wait for price to bounce onto the broken box floor.",
                "Sell the pullback onto the broken floor with Stop Loss inside mid-box targeting at least 1:2.5.",
            ],
        },
        mt5ExecutionNotes: [
            "London Open breakouts of tight Asian ranges give Gold's cleanest pullbacks.",
            "Cancel pending retest orders if price hits +1.5R without pulling back.",
            "Judge breakout validity only after the H1 candle closes.",
        ],
    },

    "sbr-rbs-role-reversal": {
        presetId: "sbr-rbs-role-reversal",
        coreProblem:
            "Traders keep buying broken Support out of habit during selloffs, or trade slow drifting S/R flips that crawl right back into the old range.",
        institutionalEdge:
            "Waiting for a proven horizontal Support or Resistance zone broken by a fast full-body candle catches real role reversals (SBR and RBS) ready for a clean first retest.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Gold H1/H4 Flip Zone: 35–65 pips ($3.50–$6.50). Place SL past outer flip edge + 15 pips spread; target 1:2.5+.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Proven Support Broken",
                checks: [
                    "Flat floor held buyers clearly before",
                    "Strong sell momentum breaks below it",
                ],
                mirror: {
                    title: "Proven Resistance Broken",
                    checks: [
                        "Flat ceiling held down sellers before",
                        "Strong buy momentum breaks above it",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Strong Full-Body Break",
                checks: [
                    "Large red candle breaks straight through",
                    "Turns broken Support into SBR Sell Zone",
                ],
                mirror: {
                    title: "Strong Full-Body Break",
                    checks: [
                        "Large green candle breaks straight through",
                        "Turns broken Resistance into RBS Buy Zone",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1/M15",
                title: "First SBR Flip Retest",
                checks: [
                    "Sell Limit or rejection on 1st touch",
                    "Skip old zones already retested before",
                ],
                mirror: {
                    title: "First RBS Flip Retest",
                    checks: [
                        "Buy Limit or rejection on 1st touch",
                        "Skip old zones already retested before",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop Loss & Profit Target",
                checks: [
                    "Stop Loss above top edge of SBR zone + spread",
                    "Take Profit at next Demand (at least 1:2.5)",
                ],
                mirror: {
                    title: "Stop Loss & Profit Target",
                    checks: [
                        "Stop Loss below bottom edge of RBS zone + spread",
                        "Take Profit at next Supply (at least 1:2.5)",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "SBR (Support Became Resistance)",
                meaning:
                    "Old horizontal Support broken sharply downward that flips roles to block rallies as fresh Resistance.",
            },
            {
                term: "RBS (Resistance Became Support)",
                meaning:
                    "Old horizontal Resistance broken sharply upward that flips roles to hold dips as fresh Support.",
            },
            {
                term: "Strong Role-Flip Zone",
                meaning:
                    "A flip zone created by fast full-body candles trapping losing traders on the wrong side, boosting odds on the first retest.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Spot Proven Support or Resistance",
                definition:
                    "Role flips work best when real buyers or sellers visibly defended that level before it broke.",
                howToIdentify: [
                    "Mark an H1/H4 Support floor that held buyers (or Resistance for RBS).",
                    "Confirm the level stands out clearly on H1/H4.",
                    "Check at least 1:2.5 target space on the broken side.",
                ],
                validityCondition:
                    "Proven Support or Resistance marked ahead of break.",
            },
            {
                stepNumber: 2,
                title: "Confirm Fast Full-Body Break",
                definition:
                    "Look for strong momentum breaking cleanly past trapped orders without hesitation.",
                howToIdentify: [
                    "Wait for a strong full-body close cleanly past the level.",
                    "Skip slow, creeping breaks made of tiny overlapping candles.",
                    "Relabel the broken level as your SBR (Sell) or RBS (Buy) Flip Zone.",
                ],
                validityCondition:
                    "Strong full-body close locks in the active Flip Zone.",
            },
            {
                stepNumber: 3,
                title: "Wait for First Pullback Only",
                definition:
                    "Trapped buyers closing at breakeven add selling pressure on SBR (and vice versa on RBS).",
                howToIdentify: [
                    "Set Sell Limit at SBR bottom edge (or Buy Limit at RBS top edge).",
                    "Or wait on M15 inside the Flip Zone for a closed rejection bar.",
                    "Skip any flip zone already touched before you spotted it.",
                ],
                validityCondition:
                    "Flip zone stays completely fresh before your 1st touch.",
                warningNote:
                    "Never buy broken Support right after a sharp selloff.",
            },
            {
                stepNumber: 4,
                title: "Set SL Outside Flip Zone Edge",
                definition:
                    "Put your Stop Loss safely past the outer side of the flip zone + spread buffer.",
                howToIdentify: [
                    "Place SL above SBR top edge (Sell) or below RBS bottom edge (Buy).",
                    "Add 10–15 pips ($1.00–$1.50) Gold spread buffer past wick.",
                    "Verify max 1% risk and at least 1:2.5 target to fresh zone.",
                ],
                validityCondition:
                    "Hard SL locked safely outside the full Flip Zone.",
            },
            {
                stepNumber: 5,
                title: "Move to BE at +1R & Delete Zone",
                definition:
                    "Flip zones lose strength quickly once trapped orders finish closing on the first test.",
                howToIdentify: [
                    "Move SL to Breakeven once trade hits +1.0R away from flip zone.",
                    "Take profit ahead of the nearest fresh opposite H1/H4 zone.",
                    "Delete the zone from chart once the 1st flip trade closes.",
                ],
                validityCondition:
                    "Trade each SBR/RBS Flip Zone one time only.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — RBS (Resistance Became Support Flip)",
            bullets: [
                "Find a proven horizontal Resistance ceiling that held down earlier rallies.",
                "Wait for strong green full-body candles to break cleanly above that ceiling.",
                "Mark the broken Resistance band as your new RBS Buy Flip Zone.",
                "Buy the very first pullback touch onto RBS with SL below the zone aiming for at least 1:2.5.",
            ],
        },
        mt5ExecutionNotes: [
            "London Open SBR/RBS flips produce the cleanest moves on Gold & EURUSD.",
            "Strong full-body breaks make strong flips; slow creeping breaks fail.",
            "Never re-trade the same flip level a second or third time.",
        ],
    },

    "engulfing-zone-reversal": {
        presetId: "engulfing-zone-reversal",
        coreProblem:
            "Small body-only engulfings and random engulfing bars in the middle of a range stop traders out constantly because no real Supply or Demand zone is backing the move.",
        institutionalEdge:
            "Combining a clear full-range Engulfing candle (closing past the prior candle's High or Low) inside a fresh H4/H1 Supply or Demand zone confirms buyers or sellers are genuinely stepping in.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Gold H1 SL: 40–65 pips ($4.00–$6.50) below/above wick (+33% zone) or full zone; risk max 1% aiming 1:2.5+.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Mark a Fresh Key Zone",
                checks: [
                    "Mark a fresh Demand zone (never tested)",
                    "Skip engulfing bars in the middle of a range",
                ],
                mirror: {
                    title: "Mark a Fresh Key Zone",
                    checks: [
                        "Mark a fresh Supply zone (never tested)",
                        "Skip engulfing bars in the middle of a range",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Clear Bullish Engulfing",
                checks: [
                    "Green candle forms after a red pullback",
                    "Candle closes above the previous candle High",
                ],
                mirror: {
                    title: "Clear Bearish Engulfing",
                    checks: [
                        "Red candle forms after a green bounce",
                        "Candle closes below the previous candle Low",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "Enter After Candle Close",
                checks: [
                    "Buy right after the H1 candle closes",
                    "Risk at most 1% of your account",
                ],
                mirror: {
                    title: "Enter After Candle Close",
                    checks: [
                        "Sell right after the H1 candle closes",
                        "Risk at most 1% of your account",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop Loss & Profit Target",
                checks: [
                    "Stop Loss below candle wick or Demand zone",
                    "Take Profit at opposite zone (at least 1:2.5)",
                ],
                mirror: {
                    title: "Stop Loss & Profit Target",
                    checks: [
                        "Stop Loss above candle wick or Supply zone",
                        "Take Profit at opposite zone (at least 1:2.5)",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Full Bullish Engulfing",
                meaning:
                    "A strong green candle at Demand that covers the prior red candle and closes cleanly above the prior candle's High wick.",
            },
            {
                term: "Full Bearish Engulfing",
                meaning:
                    "A strong red candle at Supply that covers the prior green candle and closes cleanly below the prior candle's Low wick.",
            },
            {
                term: "33% Zone Buffer Stop",
                meaning:
                    "A Stop Loss rule placing your stop 1/3 of the zone height past the Engulfing wick (or safely outside the full zone).",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark Fresh H4 / H1 Zones First",
                definition:
                    "The same Engulfing bar in mid-range fails; inside a fresh zone it marks a real shift.",
                howToIdentify: [
                    "Box fresh H4/H1 Supply and Demand zones before looking at candles.",
                    "Verify at least 1:2.5 open space to the opposite fresh zone.",
                    "Stay out of trades while price drifts between zones.",
                ],
                validityCondition:
                    "Fresh zone marked clearly prior to price returning.",
            },
            {
                stepNumber: 2,
                title: "Wait for Price Inside Zone",
                definition:
                    "Let pullback candles reach directly inside your marked zone.",
                howToIdentify: [
                    "Watch for a red bar entering Demand (or green bar entering Supply).",
                    "Note that prior candle's exact High and Low wick tips.",
                    "Hold orders back until a full Engulfing candle closes.",
                ],
                validityCondition:
                    "Prior candle tests inside your marked Supply or Demand zone.",
            },
            {
                stepNumber: 3,
                title: "Confirm Full-Wick Engulf Close",
                definition:
                    "Require a close past the entire prior candle wick—not just its body.",
                howToIdentify: [
                    "Bullish: green bar must close above prior candle's High wick.",
                    "Bearish: red bar must close below prior candle's Low wick.",
                    "Skip small partial bars that close inside the prior shadow.",
                ],
                validityCondition:
                    "Closed candle clears prior High (Buy) or Low (Sell) inside zone.",
                warningNote:
                    "Ignoring the full-wick close pulls you into weak fake reversals.",
            },
            {
                stepNumber: 4,
                title: "Pick Stop Style & Enter (1% Max)",
                definition:
                    "Pick Candle Stop (+33% zone) or Full Zone Stop while keeping dollar risk identical.",
                howToIdentify: [
                    "Candle Stop: SL 33% of zone height past the Engulfing wick.",
                    "Full Zone Stop: SL 33% past the outer edge of the full zone.",
                    "Scale lot size so max loss never exceeds 1% of your account.",
                ],
                validityCondition:
                    "Hard SL + 1:2.5+ target locked right at confirmation close.",
            },
            {
                stepNumber: 5,
                title: "Breakeven at +1R & Delete Zone",
                definition:
                    "Log 10 consistent trades in your Journal before adjusting your stop rule.",
                howToIdentify: [
                    "Move SL to Breakeven once trade hits +1.0R cleanly.",
                    "Take profit ahead of nearest opposite fresh H1/H4 zone (1:2.5+).",
                    "Delete the used zone after trade closes—never reuse it.",
                ],
                validityCondition:
                    "Take only one confirmation trade per fresh zone.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Full Bearish Engulfing at Supply",
            bullets: [
                "Wait patiently until a green rally candle enters your fresh H4/H1 Supply zone.",
                "Confirm a strong red candle closes clearly BELOW the prior green candle's full Low wick.",
                "Sell at Bearish Engulfing close with SL above the Engulfing High (+33% zone) or outer Supply edge.",
                "Move SL to Breakeven at +1.0R and hold for at least 1:2.5 down toward fresh Demand.",
            ],
        },
        mt5ExecutionNotes: [
            "Closing past the full prior wick filters out weak fake reversals on Gold.",
            "Widening SL from Candle Stop to Zone Stop means lowering lot size.",
            "Track 10 H4 vs H1 Engulfing setups in Journal before tweaking rules.",
        ],
    },
};
