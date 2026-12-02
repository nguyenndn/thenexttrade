import type { PlaybookDeepGuide } from "./playbook-guides-types";

export const CORE_PLAYBOOK_GUIDES: Record<string, PlaybookDeepGuide> = {
    "choch-open-retest": {
        presetId: "choch-open-retest",
        coreProblem:
            "Traders often sell on the first red candle after an uptrend pauses. Price then bounces back up to test the sellers' starting point and hits their stop-loss.",
        institutionalEdge:
            "Wait for a full candle-body CHoCH below the last Higher Low. Then place a Sell Limit on the exact Open of the last green candle inside the Lower High for a tight stop.",
        sessionBestWindow: "London & NY Overlap",
        xauusdPipCalibration:
            "On 2-decimal XAUUSD ($1.00 = 10 pips), M30/H1 stops usually take 40–65 pips ($4.00–$6.50) above the Lower High plus 10–15 pips for spread. Target at least 100 pips or 1:2.5 R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "H4/H1 Direction = SELL",
                checks: [
                    "Uptrend HH/HL stalled",
                    "Lower High (LH) formed",
                ],
                mirror: {
                    title: "H4/H1 Direction = BUY",
                    checks: [
                        "Downtrend LH/LL stalled",
                        "Higher Low (HL) formed",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "H1 Structure Break",
                checks: [
                    "Body-close CHoCH below HL",
                    "Selling structure confirmed",
                ],
                mirror: {
                    title: "H1 Structure Break",
                    checks: [
                        "Body-close CHoCH above LH",
                        "Buying structure confirmed",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M30/M15",
                title: "M30/M15 Entry Trigger",
                checks: [
                    "Sell Limit at LH Open",
                    "First-touch retest only",
                ],
                mirror: {
                    title: "M30/M15 Entry Trigger",
                    checks: [
                        "Buy Limit at HL Open",
                        "First-touch retest only",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL above LH high + spread",
                    "TP >= 2.5R or 100+ pips",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL below HL low + spread",
                        "TP >= 2.5R or 100+ pips",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "HH (Higher High)",
                meaning:
                    "The highest swing peak made by the last uptrend leg before buying slows down.",
            },
            {
                term: "Final HL (Higher Low)",
                meaning:
                    "The last clear pullback low that started the HH rally. Breaking below it shows the trend has flipped.",
            },
            {
                term: "LH (Lower High)",
                meaning:
                    "A bounce that peaks below the HH. It shows buyers can no longer push price to new highs.",
            },
            {
                term: "Body-Close CHoCH",
                meaning:
                    "A full candle body closing below the Final HL. Wick spikes alone do not confirm a trend change.",
            },
            {
                term: "LH Open Entry Line",
                meaning:
                    "Exact opening price (body bottom) of the last green candle inside the Lower High before the drop.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark the Uptrend and Final HL",
                definition:
                    "Check for a clear chain of Higher Highs and Higher Lows on M30, H1, or H4 so the reversal is easy to spot.",
                howToIdentify: [
                    "Mark the highest visible swing peak (HH) on your M30, H1, or H4 chart.",
                    "Trace back and mark the main pullback low (Final HL) that started that HH rally.",
                    "Draw a horizontal line across the Final HL and skip tiny one-candle pauses.",
                ],
                validityCondition:
                    "A clean uptrend of higher highs and higher lows is easy to see at a glance.",
            },
            {
                stepNumber: 2,
                title: "Wait for a Lower High (LH)",
                definition:
                    "Price bounces off support and peaks clearly below HH, showing buyers are losing strength.",
                howToIdentify: [
                    "Check that the bounce peaks clearly below HH instead of making an equal double-top.",
                    "Wait and stay out of trades while price still holds above the Final HL floor.",
                    "Mark the LH peak high so your future stop-loss line is already clear on the chart.",
                ],
                validityCondition:
                    "LH peaks below HH with no candle body closing above the HH high.",
            },
            {
                stepNumber: 3,
                title: "Wait for a Full Candle-Body CHoCH",
                definition:
                    "Trend direction changes from bullish to bearish only after a candle body closes cleanly below the Final HL.",
                howToIdentify: [
                    "Wait for a strong red candle to close cleanly below your Final HL line.",
                    "Check that the closing body sits below the HL line, not just a lower wick.",
                    "Cancel all buy ideas as soon as the bearish body-close CHoCH finishes.",
                ],
                validityCondition:
                    "Clear sequence confirmed: HH -> LH -> Body-Close CHoCH below Final HL.",
                warningNote:
                    "Selling before a body-close CHoCH puts your trade at risk of sudden uptrend continuation spikes.",
            },
            {
                stepNumber: 4,
                title: "Place Entry Line at the LH Candle Open",
                definition:
                    "Mark the exact price where sellers took control from buyers inside the Lower High.",
                howToIdentify: [
                    "Look back at the LH peak right before the strong drop broke the Final HL.",
                    "Find the last green candle before the drop and mark its exact Open (body bottom).",
                    "Check that your entry line sits inside the LH zone and below the HH peak.",
                ],
                validityCondition:
                    "Pending limit line sits on the exact candle Open rather than a wide guesswork box.",
            },
            {
                stepNumber: 5,
                title: "Enter First Retest and Protect Capital",
                definition:
                    "Place a Sell Limit on the very first pullback to the LH Open line with a fixed stop-loss.",
                howToIdentify: [
                    "Place Sell Limit at the LH Open line and set Stop-Loss above the LH wick plus spread.",
                    "Move Stop-Loss to Breakeven at +1.0R and Take Profit at >= 100 pips or 1:2.5 R:R.",
                    "Delete the pending limit right away if price hits your target early or before major news.",
                ],
                validityCondition:
                    "First pullback touches the entry line without a candle body closing above the LH peak.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Bearish to Bullish CHoCH",
            bullets: [
                "Check for a clear downtrend (LH, LL) and mark the Final LH high that made the LL.",
                "Wait for price to hold above LL and form a clear Higher Low (HL) on the chart.",
                "Wait for a full green candle-body CHoCH closing cleanly above the Final LH ceiling.",
                "Place Buy Limit on the last red candle Open at HL, and set Stop-Loss below the HL wick plus spread.",
            ],
        },
        mt5ExecutionNotes: [
            "Test 30–50 clean XAUUSD setups on M30/H1 before trading live, and keep risk at <= 1.0% per trade.",
            "Remember Bid vs. Ask spread on Gold sells: add a 25–30 point ($0.25–$0.30) buffer to protect your SL.",
            "Log every trade in your Journal so you can track rule discipline across a steady sample of trades.",
        ],
    },
    "choch-three-tier-entry": {
        presetId: "choch-three-tier-entry",
        coreProblem:
            "Scalpers often chase M5 breakout candles above small pullback highs. They pay wider spread at high prices and get stopped out on normal small pullbacks.",
        institutionalEdge:
            "Mark Base Levels 1, 2, and 3 on the breakout candle pair. This keeps M5 XAUUSD stops tight at 25–40 pips while aiming for >= 1:2.5 R:R (or 50+ pips) with the H1 trend.",
        sessionBestWindow: "London & NY Open",
        xauusdPipCalibration:
            "Sized for fast M5 Gold scalps: distance from Base Level 1 to Base Level 3 is usually 25–45 pips ($2.50–$4.50). Aim for >= 50 pips profit or >= 1:2.5 R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H1",
                title: "H1 Trend = BUY",
                checks: [
                    "Clean HH/HL uptrend active",
                    "At least 50 pips to resistance",
                ],
                mirror: {
                    title: "H1 Trend = SELL",
                    checks: [
                        "Clean LH/LL downtrend active",
                        "At least 50 pips to support",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "M5",
                title: "M5 Structure Break",
                checks: [
                    "Pullback high marked clearly",
                    "M5 body closes above high",
                ],
                mirror: {
                    title: "M5 Structure Break",
                    checks: [
                        "Pullback low marked clearly",
                        "M5 body closes below low",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M5",
                title: "3-Level Base Entry Plan",
                checks: [
                    "Buy Limit at Base Level 1 Open",
                    "Fresh (Untouched) base zone",
                ],
                mirror: {
                    title: "3-Level Base Entry Plan",
                    checks: [
                        "Sell Limit at Base Level 1 Open",
                        "Fresh (Untouched) base zone",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL below Base Level 3 + spread",
                    "TP >= 2.5R or 50+ pips",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL above Base Level 3 + spread",
                        "TP >= 2.5R or 50+ pips",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Pullback Stop Orders",
                meaning:
                    "Pending stop orders sitting just past the last small M5 pullback swing inside an H1 trend.",
            },
            {
                term: "Base Candle Pair",
                meaning:
                    "The last counter-trend candle plus the strong breakout candle that starts the M5 structure break.",
            },
            {
                term: "Base Level 1 (Body Open)",
                meaning:
                    "Main limit entry price placed at the exact Open of the starting base candle.",
            },
            {
                term: "Base Level 2 / Base Level 3",
                meaning:
                    "The 50% Midpoint of the base pair (Base Level 2) and the swing wick stop-loss line (Base Level 3).",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Check the Main H1 Trend",
                definition:
                    "M5 scalps work best when they follow an active H1 trend instead of trading into nearby H1 resistance or support.",
                howToIdentify: [
                    "Check for clean Higher Highs and Higher Lows (for Buys) or Lower Lows (for Sells) on H1.",
                    "Mark the nearest opposite H1 S/R level so your scalp has >= 50 pips of clear distance.",
                    "Wait for a small M5 pullback instead of buying far-extended H1 candles.",
                ],
                validityCondition:
                    "H1 trend direction matches your M5 scalp direction 100%.",
            },
            {
                stepNumber: 2,
                title: "Mark Pullback High and Wait for M5 Close",
                definition:
                    "Find the small M5 pullback swing holding early counter-trend stops before the strong breakout candle moves.",
                howToIdentify: [
                    "Mark a horizontal line across the last clear M5 pullback high (for Buys).",
                    "Wait until a strong M5 candle body closes cleanly above that pullback high.",
                    "Check that the breakout candle shows a strong body with clear push.",
                ],
                validityCondition:
                    "Full M5 candle body closes past the pullback swing—never enter early with a market order.",
                warningNote:
                    "Wick spikes past the pullback high without a body close often pull back deeper.",
            },
            {
                stepNumber: 3,
                title: "Mark Base Levels 1, 2, and 3 at the Start",
                definition:
                    "Split the base candle pair into three clear lines for entry, midpoint, and hard stop-loss.",
                howToIdentify: [
                    "Mark Base Level 1 at the exact Open of the starting candle that launched the move.",
                    "Mark Base Level 2 at the 50% Midpoint of the base candle pair from wick to wick.",
                    "Mark Base Level 3 at the lowest wick tip (for Buys) or highest wick tip (for Sells).",
                ],
                validityCondition:
                    "All 3 base levels are clearly separated and remain Fresh (Untouched) since the breakout.",
            },
            {
                stepNumber: 4,
                title: "Place Limit at Base Level 1 with Level 3 SL",
                definition:
                    "Wait for price to pull back into the base zone before entering the trade.",
                howToIdentify: [
                    "Place Buy Limit at Base Level 1 (or split 50/50 between Base Level 1 and Base Level 2).",
                    "Set Stop-Loss just past Base Level 3 plus Gold spread buffer, keeping risk <= 1%.",
                    "Check that your target offers >= 1:2.5 R:R or at least 50 pips profit.",
                ],
                validityCondition:
                    "Limit order sits ready for the first retest with zero chasing above Base Level 1.",
            },
            {
                stepNumber: 5,
                title: "Cancel Unfilled Orders and Manage Risk",
                definition:
                    "Protect your account by deleting unfilled orders if price hits your target before pulling back.",
                howToIdentify: [
                    "Cancel Base Level 1 pending limits if M5 reaches your target before pulling back.",
                    "Delete the pending limit right away if an M5 candle body closes past Base Level 3.",
                    "Move Stop-Loss to Breakeven once price reaches +1.0R or breaks the recent high.",
                ],
                validityCondition:
                    "One attempt per zone: never re-enter the same Base zone after a stop-out.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Bearish M5 3-Level Base Scalp",
            bullets: [
                "Check for a clean bearish H1 downtrend making Lower Lows and Lower Highs.",
                "Mark the last M5 bullish bounce low inside the small upward pullback.",
                "Wait for a strong M5 red candle body to close cleanly below that pullback low.",
                "Place Sell Limit at Base Level 1 (base candle Open), and set SL above Base Level 3 plus spread.",
            ],
        },
        mt5ExecutionNotes: [
            "Stay out of M5 setups during rollover spread spikes (21:00–01:00 UTC) or major US news.",
            "Use MT5 Buy/Sell Limit orders with pre-set lot size so your 1% risk stays exact.",
            "Log whether Base Level 1 filled or ran away so you can track pullback depth across sessions.",
        ],
    },
    "pending-fresh-snr": {
        presetId: "pending-fresh-snr",
        coreProblem:
            "Wide support and resistance boxes make traders guess their entry price. Many also keep trading old levels on the 3rd or 4th touch after first-touch orders are gone.",
        institutionalEdge:
            "Draw one horizontal line on the exact Open of an engulfed base candle, then delete it after the first touch. This keeps your entries on clean, first-time bounces.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Set Stop-Loss past the engulfing candle pair high or low (usually 35–55 pips / $3.50–$5.50 on M15/H1 XAUUSD). Aim for >= 50 pips profit or >= 1:2.0 R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H1/M15",
                title: "Strong Move Start = BUY",
                checks: [
                    "Sharp upward breakout leg",
                    "Clear engulfed red base candle",
                ],
                mirror: {
                    title: "Strong Move Start = SELL",
                    checks: [
                        "Sharp downward breakdown leg",
                        "Clear engulfed green base candle",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1/M15",
                title: "Fresh Level Check",
                checks: [
                    "Line on engulfed candle Open",
                    "Fresh (Untouched) — zero wicks",
                ],
                mirror: {
                    title: "Fresh Level Check",
                    checks: [
                        "Line on engulfed candle Open",
                        "Fresh (Untouched) — zero wicks",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M15",
                title: "Pending Limit Trigger",
                checks: [
                    "Buy Limit at exact Open line",
                    "At least 50 pips to resistance",
                ],
                mirror: {
                    title: "Pending Limit Trigger",
                    checks: [
                        "Sell Limit at exact Open line",
                        "At least 50 pips to support",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & One-Touch Rule",
                checks: [
                    "SL below pair low + spread",
                    "Delete line after 1st touch",
                ],
                mirror: {
                    title: "Stop & One-Touch Rule",
                    checks: [
                        "SL above pair high + spread",
                        "Delete line after 1st touch",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Strong Breakout Base",
                meaning:
                    "Tight base where one small counter-trend candle is fully swallowed by a fast directional candle.",
            },
            {
                term: "Engulfed Open Line",
                meaning:
                    "Single horizontal line drawn at the exact Open of the small engulfed base candle.",
            },
            {
                term: "Fresh (Untouched)",
                meaning:
                    "A level never touched by any candle body or wick since the strong move left it.",
            },
            {
                term: "Already Tested (Used Level)",
                meaning:
                    "A level touched one or more times whose first-touch orders are spent; always skip it.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Spot a Clean Breakout Base",
                definition:
                    "Pending orders sit at the start of fast directional moves, not inside slow sideways ranges.",
                howToIdentify: [
                    "Scan H1 and M15 for sharp multi-candle moves that leave strong push behind.",
                    "Trace the strong move straight back to its starting base candle on your chart.",
                    "Skip slow, messy swings that do not push away from the base cleanly.",
                ],
                validityCondition:
                    "Price pushes away cleanly from the base with 2–3 strong directional candles.",
            },
            {
                stepNumber: 2,
                title: "Find the Engulfing Candle Pair",
                definition:
                    "Mark the two-candle engulfing pair where buyers or sellers took control and started the move.",
                howToIdentify: [
                    "Find the last small counter-trend candle sitting right at the start of the base.",
                    "Check that the very next candle body fully engulfs that small candle.",
                    "Skip messy bases where several tiny Doji bars overlap with long wicks.",
                ],
                validityCondition:
                    "One clear engulfed base candle swallowed cleanly by a strong opposite candle.",
            },
            {
                stepNumber: 3,
                title: "Draw One Line at the Engulfed Open",
                definition:
                    "Replace wide guesswork zones with one exact horizontal price line.",
                howToIdentify: [
                    "Switch to Line Chart if needed to check the exact body Open/Close turning point.",
                    "Place your horizontal line directly on the Open price of the engulfed candle.",
                    "Check every candle to the right and confirm zero wicks touched this price.",
                ],
                validityCondition:
                    "100% Fresh (Untouched) status confirmed before placing any pending limit.",
                warningNote:
                    "If even one wick touched the line after price left, mark it Already Tested and skip it.",
            },
            {
                stepNumber: 4,
                title: "Place First-Touch Limit and Stop-Loss",
                definition:
                    "Enter on the very first touch while keeping risk capped just past the candle pair.",
                howToIdentify: [
                    "Place your Buy Limit or Sell Limit strictly on the exact Engulfed Open line.",
                    "Set Stop-Loss just outside the engulfing pair high or low plus XAUUSD spread.",
                    "Check clear distance to the nearest opposite Fresh S/R (>= 50 pips or >= 1:2.0 R:R).",
                ],
                validityCondition:
                    "Hard SL sits cleanly outside the pair wick tip with <= 1% account risk.",
            },
            {
                stepNumber: 5,
                title: "Delete the Line After Touch #1",
                definition:
                    "Protect your edge by never re-entering a level once the first-touch orders are filled.",
                howToIdentify: [
                    "Take Profit at target and move Stop-Loss to Breakeven after a +1.0R bounce.",
                    "Delete the line and any price alerts as soon as the first touch finishes.",
                    "Cancel the pending order if a later candle closes past the base before pulling back.",
                ],
                validityCondition:
                    "Never trade a 2nd or 3rd retest of the same Fresh S/R line.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "SHORT (Sell) Setup Mirror — Fresh Bearish S/R First-Touch Limit",
            bullets: [
                "Find the top starting base of a sharp bearish H1 or M15 drop.",
                "Mark the last small green candle engulfed fully by the strong red breakout candle.",
                "Draw one horizontal line at the exact Open (body bottom) of that small green candle.",
                "Check 100% Fresh status, place Sell Limit on 1st touch, and set SL above the pair high + spread.",
            ],
        },
        mt5ExecutionNotes: [
            "For Buy Limits on MT5, remember Ask fills your order so watch spread before touch.",
            "Keep only 2–3 cleanest Fresh levels marked on XAUUSD so your chart stays easy to read.",
            "Log 1st-touch reactions in your Journal to compare Fresh levels against old tested S/R.",
        ],
    },
    "post-dump-sr-retest": {
        presetId: "post-dump-sr-retest",
        coreProblem:
            "After a sharp XAUUSD drop, traders often rush to buy broken support against heavy selling. Small losses quickly turn into big drawdowns.",
        institutionalEdge:
            "Wait for a strong red candle to break support first. Then sell the first pullback when old support flips into resistance for clean 1:2.0+ scalps.",
        sessionBestWindow: "NY Open & London",
        xauusdPipCalibration:
            "M5/M15 XAUUSD support-flip stops sit 25–45 pips ($2.50–$4.50) above the broken S/R high plus spread. Aim for >= 50 pips down toward untouched lower wicks.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "M15/M5",
                title: "Support Level Broken = SELL",
                checks: [
                    "Clear flat support broke down",
                    "Strong red close below floor",
                ],
                mirror: {
                    title: "Resistance Level Broken = BUY",
                    checks: [
                        "Clear flat resistance broke up",
                        "Strong green close above ceiling",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "M5",
                title: "Flip & Target Check",
                checks: [
                    "Old support flips to ceiling",
                    "At least 50 pips to lower wicks",
                ],
                mirror: {
                    title: "Flip & Target Check",
                    checks: [
                        "Old resistance flips to floor",
                        "At least 50 pips to upper wicks",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M5",
                title: "First Pullback Entry",
                checks: [
                    "Sell Limit at flipped zone",
                    "First upward retest only",
                ],
                mirror: {
                    title: "First Pullback Entry",
                    checks: [
                        "Buy Limit at flipped zone",
                        "First downward retest only",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL above broken support + spread",
                    "TP >= 2.0R or 50+ pips",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL below broken resistance + spread",
                        "TP >= 2.0R or 50+ pips",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Broken Support Floor",
                meaning:
                    "Intraday support level that bounced price several times before breaking under heavy selling.",
            },
            {
                term: "Strong Breakdown Candle",
                meaning:
                    "Large red candle closing cleanly below support with little or no lower rejection wick.",
            },
            {
                term: "Support-to-Resistance Flip",
                meaning:
                    "Old support floor that turns into overhead resistance on the first upward retest.",
            },
            {
                term: "Lower Wick Target Zone",
                meaning:
                    "Untouched lower wick lows below the breakdown acting as clean downside profit targets.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark the Active Intraday Support Level",
                definition:
                    "Find the horizontal support floor where buyers clearly held price before the drop.",
                howToIdentify: [
                    "Scan M5/M15 for a tight horizontal support line with 2+ prior bounces.",
                    "Mark the zone edge cleanly from body bottom to support base on your chart.",
                    "Skip counter-trend buys while strong selling pressure pushes price down into support.",
                ],
                validityCondition:
                    "Clear horizontal support visible across at least 6–12 intraday candles.",
            },
            {
                stepNumber: 2,
                title: "Wait for a Strong Breakdown Close",
                definition:
                    "Check that real selling broke support instead of a quick fake lower wick.",
                howToIdentify: [
                    "Wait for a strong red candle body to close cleanly below support.",
                    "Check that the breakdown candle has very little or no lower wick.",
                    "Do not sell mid-candle 40–60 pips below support after the drop already ran.",
                ],
                validityCondition:
                    "Clean bearish body close below support with zero chasing below the break.",
                warningNote:
                    "Buying broken support against fast selling puts your capital at unnecessary risk.",
            },
            {
                stepNumber: 3,
                title: "Mark Flipped Resistance and Target Below",
                definition:
                    "Mark the broken support edge as your Sell Zone and check the distance to lower wicks.",
                howToIdentify: [
                    "Extend the old support line rightward as your new flipped resistance zone.",
                    "Remember trapped buyers sit in a loss there waiting to exit near breakeven.",
                    "Check that the nearest untouched lower wick sits >= 50 pips (or >= 2.0R) below.",
                ],
                validityCondition:
                    "Clear space below the breakdown low offers >= 1:2.0 R:R before lower wick targets.",
            },
            {
                stepNumber: 4,
                title: "Enter First Pullback at Broken Support",
                definition:
                    "Enter with a Sell Limit or M5 rejection close strictly on the first upward retest.",
                howToIdentify: [
                    "Place Sell Limit at the lower edge of flipped resistance (or wait for an M5 wick).",
                    "Set Stop-Loss above the broken support top plus 10–20 pips ($1.00–$2.00) spread buffer.",
                    "Cancel the setup if a strong green candle closes back inside and above the level.",
                ],
                validityCondition:
                    "First pullback stalls at flipped resistance without closing back inside the broken range.",
            },
            {
                stepNumber: 5,
                title: "Take Profit at Breakdown Low and Wicks",
                definition:
                    "Lock in scalp gains as price drops down into stop orders below the breakdown.",
                howToIdentify: [
                    "Move Stop-Loss to Breakeven once price breaks back past the breakdown low.",
                    "Take Profit in full at >= 50 pips or at the untouched lower wicks.",
                    "Close the trade manually if price climbs back and closes cleanly above resistance.",
                ],
                validityCondition:
                    "Never add to a losing short against reclaimed support—respect your fixed stop.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Breakout Resistance-to-Support Flip",
            bullets: [
                "Mark a well-tested intraday resistance line across 6–12 M5/M15 candles on your chart.",
                "Wait for a strong green breakout candle body to close cleanly above that resistance.",
                "Do not chase high breakout candles; wait for price to pull back to broken resistance.",
                "Place Buy Limit on the first retest of flipped support, and set SL below the zone + spread.",
            ],
        },
        mt5ExecutionNotes: [
            "During CPI/NFP news spikes, wait 3–5 minutes for XAUUSD spreads to drop below 35 points first.",
            "Keep your Stop-Loss placed on the MT5 server and never widen it hoping support breaks again.",
            "Target goal: >= 50 pips ($5.00 Gold move) or >= 1:2.0 R:R on every scalp.",
        ],
    },
    "msnr-line-body-levels": {
        presetId: "msnr-line-body-levels",
        coreProblem:
            "Wick-based levels change across brokers and create noisy zones. Small mid-move pauses also trick traders into entering too early before stronger turning points.",
        institutionalEdge:
            "Line-Chart Body S/R marks exact Open/Close body turns like V valleys, A peaks, S/R flips, and QML Left Shoulders. These body levels stay clean across all price feeds.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "H1/H4 Gold QML and Line-Chart body trades use 50–80 pip stops past the Head or wick tip. Target >= 100 pips or >= 1:2.5 R:R to the next Fresh opposite zone.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Line Chart Peak = SELL",
                checks: [
                    "Sharp A-peak or Left Shoulder",
                    "Fresh (Untouched) body level",
                ],
                mirror: {
                    title: "Line Chart Valley = BUY",
                    checks: [
                        "Sharp V-valley or Left Shoulder",
                        "Fresh (Untouched) body level",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Body-Close Break",
                checks: [
                    "Neckline or support broke cleanly",
                    "Full candle-body close confirmed",
                ],
                mirror: {
                    title: "Body-Close Break",
                    checks: [
                        "Neckline or resistance broke cleanly",
                        "Full candle-body close confirmed",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1/M15",
                title: "Limit at Body Level",
                checks: [
                    "Sell Limit on Line-Chart price",
                    "Clear 100+ pips to support",
                ],
                mirror: {
                    title: "Limit at Body Level",
                    checks: [
                        "Buy Limit on Line-Chart price",
                        "Clear 100+ pips to resistance",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL above pattern high + spread",
                    "TP ahead of opposite Fresh S/R",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL below pattern low + spread",
                        "TP ahead of opposite Fresh S/R",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Line-Chart Body Level",
                meaning:
                    "Using Line Chart peaks and valleys (ignoring wicks) to mark exact Open/Close turning prices.",
            },
            {
                term: "A-Peak / V-Valley",
                meaning:
                    "Sharp inverted-V resistance point (A) or V-shaped support point (V) seen on a Line Chart.",
            },
            {
                term: "Quasimodo Level (QML)",
                meaning:
                    "Left Shoulder body level confirmed after the Head sweeps higher and price closes past the Neckline.",
            },
            {
                term: "Support / Resistance Body Flip",
                meaning:
                    "Resistance-to-Support or Support-to-Resistance Flip confirmed by a full candle-body close.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Switch to Line Chart on H4 / H1",
                definition:
                    "Hide broker-dependent wicks so pure Open/Close turning points stand out clearly.",
                howToIdentify: [
                    "Switch TradingView or MT5 to Line Chart on H4 and H1 timeframes.",
                    "Mark sharp A-peaks (resistance), V-valleys (support), and clean QML Left Shoulders clearly.",
                    "Keep at most 2–3 cleanest H4/H1 body levels marked so your chart stays clear.",
                ],
                validityCondition:
                    "Line Chart peak or valley sits on a sharp body turning point rather than sideways drift.",
            },
            {
                stepNumber: 2,
                title: "Check 100% Fresh (Untouched) Status",
                definition:
                    "Check that the horizontal body line has never been touched since it formed—not even by a wick.",
                howToIdentify: [
                    "Switch back to Candlesticks and extend a line from the Line Chart peak or valley right.",
                    "Check every candle after it and delete the level if any wick touched it.",
                    "Choose H4 and D1 Fresh levels first and skip noisy M15/M5 pauses.",
                ],
                validityCondition:
                    "Zero prior wick or body touches between formation and current price.",
                warningNote:
                    "Middle levels already touched once often break straight through toward the true base.",
            },
            {
                stepNumber: 3,
                title: "Wait for S/R Flip or QML Break",
                definition:
                    "Wait for a clean body break (S/R Flip or QML Head-to-Neckline break) before setting an order.",
                howToIdentify: [
                    "For QML Sells: check that the Head sweeps above Left Shoulder then closes below Neckline (LL).",
                    "For Body Flips: check that a strong candle body closes cleanly past the prior Fresh A or V.",
                    "Write the setup type (V, A, QML, Flip, or 50% Wick) in your trade plan.",
                ],
                validityCondition:
                    "Full candle-body close past the Neckline or prior S/R level confirmed.",
            },
            {
                stepNumber: 4,
                title: "Place Limit at Body Level with Pattern SL",
                definition:
                    "Place your pending Limit right on the Fresh Line-Chart price with Stop-Loss outside the pattern.",
                howToIdentify: [
                    "Place Sell or Buy Limit on the QML Left Shoulder body price or Fresh A/V line.",
                    "Set Stop-Loss safely outside the QML Head or pattern wick tip plus XAUUSD spread.",
                    "Check >= 1:2.5 R:R and >= 100 pips space ahead of the nearest opposite H1/H4 Fresh zone.",
                ],
                validityCondition:
                    "Clear price space confirmed between entry and primary profit target.",
            },
            {
                stepNumber: 5,
                title: "Delete Used Lines and Respect Opposite H1/H4 S/R",
                definition:
                    "Do not hold targets past opposite Fresh H1/H4 V or A S/R levels without checking price action.",
                howToIdentify: [
                    "Take Profit in part or full just ahead of the opposite Fresh H1/H4 S/R level.",
                    "Move Stop-Loss to Breakeven after a clear +1.0R bounce away from the body line.",
                    "Cancel your pending order if price hits the opposite Fresh zone before filling you.",
                ],
                validityCondition:
                    "Single-touch discipline only; delete the line permanently once filled.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Bullish Line-Chart Body V / QML",
            bullets: [
                "Switch to Line Chart on H4/H1 and mark a sharp V-shaped Left Shoulder low.",
                "Wait for price to sweep below LS (Head), then close a full candle body above the Neckline (HH).",
                "Check that the Left Shoulder body level is still 100% Fresh (Untouched) on the way up.",
                "Place Buy Limit on the LS body price, and set Stop-Loss below the Head wick tip + spread.",
            ],
        },
        mt5ExecutionNotes: [
            "Timeframe order: D1 > H4 > H1 > M15. Never trade M15 against a Fresh D1 or H4 body level.",
            "Remember MT5 and TradingView Line Charts plot Close prices, so check the exact body price.",
            "Target goal: >= 1:2.5 R:R or minimum 50 / 100 pips profit on H1/H4 swings.",
        ],
    },
    "upper-snr-above-bos": {
        presetId: "upper-snr-above-bos",
        coreProblem:
            "Traders often sell right on a fresh BOS line. Price then bounces up to hit their stop-losses before reaching an untouched sideways supply zone sitting above the BOS.",
        institutionalEdge:
            "Skip early sells at the BOS line and place your Sell Limit at the untouched upper sideways zone. Let the early-seller stop sweep bring price right to your entry.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Upper sideways S/R trades on H1 Gold use 50–85 pip ($5.00–$8.50) stops above the sideways range high. Target >= 100 pips profit and >= 1:3.0 R:R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Downtrend BOS = SELL",
                checks: [
                    "H1/H4 bearish BOS closed low",
                    "Strong selling trend active",
                ],
                mirror: {
                    title: "Uptrend BOS = BUY",
                    checks: [
                        "H1/H4 bullish BOS closed high",
                        "Strong buying trend active",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Upper Sideways Zone",
                checks: [
                    "Untouched range sits above BOS",
                    "Open gap between BOS and range",
                ],
                mirror: {
                    title: "Lower Sideways Zone",
                    checks: [
                        "Untouched range sits below BOS",
                        "Open gap between BOS and range",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1/M15",
                title: "Skip BOS & Wait Higher",
                checks: [
                    "No early sells at BOS line",
                    "Sell Limit at upper candle Open",
                ],
                mirror: {
                    title: "Skip BOS & Wait Lower",
                    checks: [
                        "No early buys at BOS line",
                        "Buy Limit at lower candle Open",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL above range high + spread",
                    "TP >= 3.0R or 100+ pips",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL below range low + spread",
                        "TP >= 3.0R or 100+ pips",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "BOS (Break of Structure)",
                meaning:
                    "Strong bearish candle close breaking a prior swing low to continue the downtrend.",
            },
            {
                term: "Upper Sideways Supply Zone",
                meaning:
                    "Fresh (Untouched) horizontal pause zone formed before the BOS drop, sitting higher up.",
            },
            {
                term: "Early BOS Short Trap",
                meaning:
                    "Retail sells placed directly on the broken BOS line, creating easy stop-outs just above it.",
            },
            {
                term: "Upper Base Bearish Candle",
                meaning:
                    "Strong red candle leaving the upper sideways range whose Open sets your pending sell limit.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Confirm Active Downtrend and Strong BOS",
                definition:
                    "Check for clear trend direction through a clean Break of Structure.",
                howToIdentify: [
                    "Spot a bearish H1/H4 leg closing cleanly below a clear support swing low.",
                    "Check that the BOS candle closed with a strong full body below support.",
                    "Check that D1 and H4 chart direction also points downward with the trend.",
                ],
                validityCondition:
                    "Clean directional BOS confirmed by a full candle-body close past the prior low.",
            },
            {
                stepNumber: 2,
                title: "Scan Above BOS for an Untouched Sideways Zone",
                definition:
                    "Look above the BOS line for a Fresh (Untouched) horizontal pause range that started the drop.",
                howToIdentify: [
                    "Trace upward from the BOS candle to find a multi-candle sideways range left untouched.",
                    "Check that visible open space separates the BOS line from that upper sideways zone.",
                    "Mark the Line Chart price or the Open of the strong red candle leaving the range.",
                ],
                validityCondition:
                    "Upper sideways zone sits clearly above the BOS level and remains 100% Fresh (Untouched).",
            },
            {
                stepNumber: 3,
                title: "Skip Early Sells at the BOS Level",
                definition:
                    "Protect your capital by refusing to sell the first shallow bounce onto the BOS line.",
                howToIdentify: [
                    "Remember that early seller stop-losses sit just above shallow BOS bounce levels.",
                    "Keep the BOS line free of orders whenever a clean untouched range sits higher up.",
                    "Set a price alert just below the bottom edge of the upper sideways zone.",
                ],
                validityCondition:
                    "Zero early sells placed near BOS while the upper sideways zone remains untouched.",
                warningNote:
                    "Selling directly at BOS while a clean sideways zone sits overhead is the #1 stop-hunt mistake.",
            },
            {
                stepNumber: 4,
                title: "Place Limit at Upper Base Candle Open",
                definition:
                    "Place your Sell Limit on the bearish base candle Open inside the upper range with SL above it.",
                howToIdentify: [
                    "Place Sell Limit at the exact Open of the strong red bar leaving the sideways zone.",
                    "Set Stop-Loss cleanly above the highest wick of the upper sideways range + spread.",
                    "Check >= 1:3.0 R:R back down toward the BOS swing low and new lows.",
                ],
                validityCondition:
                    "Deep rally sweeps the BOS level and touches the upper sideways zone without closing above it.",
            },
            {
                stepNumber: 5,
                title: "Hold Continuation Toward New Trend Lows",
                definition:
                    "Hold the short past trapped early sellers as the main bearish trend resumes.",
                howToIdentify: [
                    "Move Stop-Loss to Breakeven once price breaks back below the BOS line with speed.",
                    "Take Profit in part near the prior swing low (~100 pips) and trail the rest.",
                    "Cancel the pending order if price drops to new lows before reaching the upper zone.",
                ],
                validityCondition:
                    "Close early if H1 closes cleanly above the ceiling of the upper sideways zone.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Lower Sideways Zone Below Bullish BOS",
            bullets: [
                "Check for a strong bullish H1/H4 BOS closing cleanly above a swing high.",
                "Scan below the BOS line for a Fresh (Untouched) lower sideways demand range.",
                "Skip buying shallow dips right at the BOS line where retail stop-losses sit below.",
                "Place Buy Limit at the strong green candle Open in the lower range, SL below range low + spread.",
            ],
        },
        mt5ExecutionNotes: [
            "Patience works well here: deep pullbacks above BOS often fill during London-to-NY sweeps.",
            "Do not trade the upper sideways zone again if a prior wick already touched it.",
            "Target goal: >= 1:3.0 R:R or minimum 50 / 100 pips profit on XAUUSD H1/H4.",
        ],
    },
    "bb-snr-confluence": {
        presetId: "bb-snr-confluence",
        coreProblem:
            "Trading every outer Bollinger Band (20,2) touch gets stopped out in strong trends. Plain S/R levels without stretched price also often give weak bounces.",
        institutionalEdge:
            "Wait for price to hit both the outer Bollinger Band (20,2) AND a Fresh H1/H4 S/R level at the exact same spot. This filters weak touches into cleaner reversals.",
        sessionBestWindow: "Asian & London Sessions",
        xauusdPipCalibration:
            "H1/H4 Gold BB + S/R trades use 45–75 pip ($4.50–$7.50) stops past the outer wick plus spread. Aim for the 20 SMA middle line or >= 100 pips to opposite S/R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Fresh S/R Ceiling = SELL",
                checks: [
                    "Fresh (Untouched) H1/H4 resistance",
                    "Bands flat — no news spike",
                ],
                mirror: {
                    title: "Fresh S/R Floor = BUY",
                    checks: [
                        "Fresh (Untouched) H1/H4 support",
                        "Bands flat — no news spike",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Outer Band Overlap",
                checks: [
                    "Price hits Upper BB (20,2)",
                    "Upper BB touches Fresh S/R",
                ],
                mirror: {
                    title: "Outer Band Overlap",
                    checks: [
                        "Price hits Lower BB (20,2)",
                        "Lower BB touches Fresh S/R",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "No Band-Walk Entry",
                checks: [
                    "No big body closing outside BB",
                    "Enter sell at overlap touch",
                ],
                mirror: {
                    title: "No Band-Walk Entry",
                    checks: [
                        "No big body closing outside BB",
                        "Enter buy at overlap touch",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL above wick tip + spread",
                    "TP at 20 SMA or 100+ pips",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL below wick tip + spread",
                        "TP at 20 SMA or 100+ pips",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Bollinger Bands (20, 2)",
                meaning:
                    "20-period moving average middle line with upper and lower outer bands set at 2 standard deviations.",
            },
            {
                term: "Outer BB + Fresh S/R Overlap",
                meaning:
                    "Exact spot where price touches both the outer (20, 2) Bollinger Band and a Fresh H1/H4 S/R line.",
            },
            {
                term: "20 SMA Middle Line Target",
                meaning:
                    "Center moving average line where partial profit or breakeven protection is commonly taken.",
            },
            {
                term: "Band-Walk Warning",
                meaning:
                    "Strong breakout trend where candles keep closing along the outer band; counter-trend trades are forbidden.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Mark Fresh H1/H4 S/R Levels First",
                definition:
                    "Always mark your horizontal S/R level BEFORE checking where the Bollinger Bands sit.",
                howToIdentify: [
                    "Mark the cleanest Fresh (Untouched) H1/H4/D1 A-peak or V-valley body levels first.",
                    "Check that the level has never been touched before the current swing.",
                    "Skip crowded mid-range levels sitting inside slow and messy sideways price action.",
                ],
                validityCondition:
                    "Fresh H1/H4 horizontal S/R level marked cleanly before price arrives.",
            },
            {
                stepNumber: 2,
                title: "Check Bollinger Band (20,2) Overlap",
                definition:
                    "Wait for stretched price at the outer band to meet your pre-marked S/R level.",
                howToIdentify: [
                    "Add standard Bollinger Bands (Length 20, StdDev 2.0) to your H1 or H4 chart.",
                    "Check that Upper Band meets Fresh Resistance (for Sells) or Lower Band meets Fresh Support (for Buys).",
                    "Skip setups where price hits Fresh S/R while still sitting near the middle 20 SMA.",
                ],
                validityCondition:
                    "Outer (20, 2) Bollinger Band visually meets Fresh S/R right when price arrives.",
                warningNote:
                    "Never trade against an outer BB touch alone during strong news without Fresh S/R behind it.",
            },
            {
                stepNumber: 3,
                title: "Check for Band-Walk Momentum and News",
                definition:
                    "Skip strong trend breakouts where both outer bands open wide and point steeply.",
                howToIdentify: [
                    "Check that the Bollinger Bands look mostly flat or gently sloped, not widening steeply.",
                    "Check the calendar so no high-impact news release arrives within 30 minutes.",
                    "Wait for price to touch the overlap without closing a large full body outside the band.",
                ],
                validityCondition:
                    "First contact shows a clear pause or bounce instead of candles walking along the outer band.",
            },
            {
                stepNumber: 4,
                title: "Enter at Overlap with Buffered Stop-Loss",
                definition:
                    "Enter right at the BB + S/R overlap with a fixed stop-loss past the outer wick tip.",
                howToIdentify: [
                    "Enter on the touch or inside-band close right on the Fresh S/R overlap.",
                    "Set Stop-Loss outside the rejection wick tip plus a XAUUSD spread buffer.",
                    "Check that distance to the 20 SMA or opposite S/R gives >= 1:2.0 R:R or >= 100 pips.",
                ],
                validityCondition:
                    "Risk kept at <= 1% equity with a fixed server stop outside the overlap wick.",
            },
            {
                stepNumber: 5,
                title: "Move to Breakeven and Scale at 20 SMA",
                definition:
                    "Protect capital quickly because bounce trades lose their edge if price fails to turn.",
                howToIdentify: [
                    "Move Stop-Loss to Breakeven as soon as the open trade hits +1.0R.",
                    "Take Profit 1 at the 20 SMA Middle Line and trail the rest toward opposite H1 S/R.",
                    "Close the trade manually if H1 closes cleanly past the Fresh S/R level.",
                ],
                validityCondition:
                    "Strict single-touch rule; never re-enter if candles start walking outside the band.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Lower BB + Fresh Support S/R",
            bullets: [
                "Mark a Fresh (Untouched) H1/H4 Support V-level below current price before checking bands.",
                "Wait for price to touch both the Lower Bollinger Band (20,2) and that Fresh Support.",
                "Check that the bands are not widening steeply during a heavy news drop.",
                "Enter Buy at Lower BB + Fresh S/R, set SL below wick tip + spread, and target 20 SMA.",
            ],
        },
        mt5ExecutionNotes: [
            "Use Bollinger Bands strictly on H1 or H4 paired with H1/H4 S/R—skip noisy M1 charts.",
            "On 2-decimal XAUUSD, check for >= 100 pips distance toward opposite H1 structure.",
            "Log BB + S/R trades consistently to compare your win rate in Asian vs. London sessions.",
        ],
    },
    "bb-snr-wick-rejection": {
        presetId: "bb-snr-wick-rejection",
        coreProblem:
            "Unconfirmed limit orders placed against fast counter-trend moves get stopped out when price breaks straight through the Bollinger Band and S/R without slowing down.",
        institutionalEdge:
            "Wait for a closed candle wick to spike past the outer Bollinger Band at S/R and close its body back inside. This proves the pullback stalled before you join the main trend.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Set Stop-Loss past the rejection wick tip (55–90 pips on H1/H4 Gold plus spread). Target >= 100 pips profit and >= 1:2.5 R:R with the main trend.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Main Trend = SELL",
                checks: [
                    "H4/H1 LH/LL downtrend active",
                    "20 SMA slopes downward",
                ],
                mirror: {
                    title: "Main Trend = BUY",
                    checks: [
                        "H4/H1 HH/HL uptrend active",
                        "20 SMA slopes upward",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Pullback Hits Outer BB",
                checks: [
                    "Bounce reaches Upper BB (20,2)",
                    "Upper BB aligns with S/R",
                ],
                mirror: {
                    title: "Pullback Hits Outer BB",
                    checks: [
                        "Dip reaches Lower BB (20,2)",
                        "Lower BB aligns with S/R",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1",
                title: "Wick Rejection Close",
                checks: [
                    "Long upper wick spikes past BB",
                    "Candle body closes back inside",
                ],
                mirror: {
                    title: "Wick Rejection Close",
                    checks: [
                        "Long lower wick spikes past BB",
                        "Candle body closes back inside",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL above wick tip + spread",
                    "TP >= 2.5R at prior swing low",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL below wick tip + spread",
                        "TP >= 2.5R at prior swing high",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Rejection Wick Close",
                meaning:
                    "Closed candle whose long wick spikes past the outer BB + S/R while its body closes firmly back inside.",
            },
            {
                term: "Trend Pullback Continuation",
                meaning:
                    "Entering strictly in the H4/H1 main trend direction once a temporary pullback stalls.",
            },
            {
                term: "Outer Band Spike",
                meaning:
                    "Short push outside the outer (20, 2) band that traps late counter-trend breakout buyers.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Check the Main H4 / H1 Trend Direction",
                definition:
                    "Only trade BB + S/R wick rejections that put you back in line with the main trend.",
                howToIdentify: [
                    "Check for a clean HH/HL uptrend (for Buys) or LH/LL downtrend (for Sells) on H4 and H1.",
                    "Check that the 20 SMA slope clearly points in your trade direction.",
                    "Watch for a counter-trend pullback moving back toward a nearby S/R level.",
                ],
                validityCondition:
                    "Clear H4/H1 primary trend alignment confirmed.",
            },
            {
                stepNumber: 2,
                title: "Wait for Pullback Into Outer BB + S/R",
                definition:
                    "Wait patiently until the pullback reaches the outer Bollinger Band overlapping S/R.",
                howToIdentify: [
                    "Mark the nearby H1/H4 S/R zone standing in the path of the pullback.",
                    "Wait patiently for pullback candles to reach the outer Bollinger Band (20,2).",
                    "Stay out and do not enter until the rejection candle actually closes.",
                ],
                validityCondition:
                    "Price touches or spikes past the outer BB overlapping the S/R level.",
                warningNote:
                    "Placing limit orders before the candle closes leaves you open to full-body breakouts.",
            },
            {
                stepNumber: 3,
                title: "Wait for Closed Rejection Wick Inside Band",
                definition:
                    "Wait for the candle close to prove counter-trend buyers or sellers were pushed back.",
                howToIdentify: [
                    "Check the candle at close and confirm a long wick spiked past BB + S/R.",
                    "Check that the candle body closed back inside the outer BB (Pinbar or Engulfing).",
                    "Skip any candle that closes strong and full outside the outer Bollinger Band.",
                ],
                validityCondition:
                    "Closed candle shows >= 40% rejection wick with its body closed back inside the outer band.",
            },
            {
                stepNumber: 4,
                title: "Enter on Close and Set SL Past Wick Tip",
                definition:
                    "Enter right at the confirmation close (or a small 30% wick pullback) with SL beyond the tip.",
                howToIdentify: [
                    "Enter a market order at confirmation close in the main trend direction.",
                    "Set Stop-Loss cleanly past the rejection wick tip plus Gold spread buffer.",
                    "Check that distance to the prior swing high or low gives >= 1:2.5 R:R and >= 100 pips.",
                ],
                validityCondition:
                    "R:R >= 2.5 checked to the primary trend target before entering.",
            },
            {
                stepNumber: 5,
                title: "Trail Into Main Trend Expansion",
                definition:
                    "Hold the renewed trend wave toward new highs or lows past the prior swing.",
                howToIdentify: [
                    "Move Stop-Loss to Breakeven once price crosses the 20 SMA middle line in your favor.",
                    "Take Profit in part at the prior H4/H1 swing high or low and trail the rest.",
                    "Close immediately if an opposite H1 candle closes past the rejection wick tip.",
                ],
                validityCondition:
                    "One confirmation entry attempt per pullback—do not re-enter if the rejection wick tip breaks.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Lower BB + Support Wick Rejection",
            bullets: [
                "Check for a clear H4/H1 bullish uptrend making a temporary downward pullback.",
                "Wait for a pullback candle to spike down past Lower BB (20,2) at Support.",
                "Wait for the candle to close back inside Lower BB with a long lower rejection wick.",
                "Enter Buy on close, set SL below wick tip + spread, and target prior HH (>= 2.5R).",
            ],
        },
        mt5ExecutionNotes: [
            "Waiting for the H1 candle close removes over half of early pullback losses on XAUUSD.",
            "Add a 10–20 pip ($1.00–$2.00) wick and spread buffer past wick tips on Gold.",
            "Target goal: >= 1:2.5 R:R or minimum 50 / 100 pips profit.",
        ],
    },
    "choch-fib-ote": {
        presetId: "choch-fib-ote",
        coreProblem:
            "Chasing a CHoCH breakout after a big move forces wide stop-losses. That shrinks your reward-to-risk ratio on otherwise good trend reversals.",
        institutionalEdge:
            "Pull Fibonacci from 1.0 (old swing) to 0.0 (completed CHoCH swing) and place a Limit in the 0.618–0.79 Fib zone. This gives a close entry with a tight SL past 0.886.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Tight 0.618–0.79 Fib pullback stops past 0.886 usually take 35–60 pips ($3.50–$6.00) on H1 XAUUSD. This allows >= 1:3.0 R:R (100–180 pips) back to Fib 0.0.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Trend Shift = SELL",
                checks: [
                    "Prior Higher Low broken cleanly",
                    "Body-close CHoCH confirmed",
                ],
                mirror: {
                    title: "Trend Shift = BUY",
                    checks: [
                        "Prior Lower High broken cleanly",
                        "Body-close CHoCH confirmed",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Draw Fib 1.0 to 0.0",
                checks: [
                    "Swing low (0.0) formed clearly",
                    "Fib pulled High (1.0) to Low (0.0)",
                ],
                mirror: {
                    title: "Draw Fib 1.0 to 0.0",
                    checks: [
                        "Swing high (0.0) formed clearly",
                        "Fib pulled Low (1.0) to High (0.0)",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1/M15",
                title: "0.618–0.79 Fib Limit",
                checks: [
                    "Skip shallow 0.382–0.50 bounces",
                    "Sell Limit inside 0.618–0.79",
                ],
                mirror: {
                    title: "0.618–0.79 Fib Limit",
                    checks: [
                        "Skip shallow 0.382–0.50 dips",
                        "Buy Limit inside 0.618–0.79",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL above 0.886 + spread",
                    "TP at Fib 0.0 (>= 3.0R)",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL below 0.886 + spread",
                        "TP at Fib 0.0 (>= 3.0R)",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Fib Points 1.0 to 0.0",
                meaning:
                    "Fibonacci pulled strictly from the old trend swing (1.0) to the finished first CHoCH tip (0.0).",
            },
            {
                term: "Deep Fib Pullback Zone (0.618 – 0.79)",
                meaning:
                    "Deep Fibonacci pullback zone where trend reversals commonly continue.",
            },
            {
                term: "0.886 Stop-Loss Line",
                meaning:
                    "Deep defensive Fibonacci line; a break past 0.886 shows the CHoCH reversal failed.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Wait for Strong Body-Close CHoCH",
                definition:
                    "Never draw reversal Fibonacci levels until a candle body has broken the prior structural swing.",
                howToIdentify: [
                    "Check that the prior trend swing low or high was broken cleanly by a strong body close.",
                    "Mark the starting swing high or low where the CHoCH move began.",
                    "Wait and do not enter a trade during the first breakout candle.",
                ],
                validityCondition:
                    "Clear structural CHoCH confirmed by a full candle-body close.",
            },
            {
                stepNumber: 2,
                title: "Wait for Swing 0.0 and Pull Fib",
                definition:
                    "Wait for the first CHoCH leg to pause and start pulling back before drawing Fibonacci.",
                howToIdentify: [
                    "Wait until price closes 2 consecutive counter-candles to lock in the 0.0 swing tip.",
                    "Pull Fib 1.0 from the starting swing high or low to 0.0 at the new CHoCH tip.",
                    "Mark the 0.618–0.79 Fib pullback zone clearly on your chart right away.",
                ],
                validityCondition:
                    "Fib 0.0 tip is locked by a clear swing turn; never keep moving Fib mid-candle.",
                warningNote:
                    "Pulling Fib too early before swing 0.0 finishes puts your limit orders in the wrong place.",
            },
            {
                stepNumber: 3,
                title: "Skip Shallow Pullbacks Above 0.50",
                definition:
                    "Protect your reward-to-risk by skipping shallow 0.382–0.50 pullbacks.",
                howToIdentify: [
                    "Use 0.50 as the dividing line and only trade deep pullbacks past 0.50.",
                    "Check for an FVG or Fresh S/R level sitting inside the 0.618–0.79 zone.",
                    "Place your Limit order inside 0.618–0.79, commonly right around the 0.705 midpoint.",
                ],
                validityCondition:
                    "Limit order sits at or deeper than the 0.618 retracement.",
            },
            {
                stepNumber: 4,
                title: "Set Tight SL Past 0.886 and Target Fib 0.0",
                definition:
                    "Improve reward-to-risk by setting SL just past 0.886 while aiming at Fib 0.0.",
                howToIdentify: [
                    "Set Stop-Loss just outside the 0.886 line plus a Gold spread buffer.",
                    "Take Profit 1 near 0.272 and main Take Profit at Fib 0.0 (>= 3.0R).",
                    "Check that risk stays <= 1% equity with >= 100 pips profit distance on H1/H4.",
                ],
                validityCondition:
                    "Distance from Fib entry to Fib 0.0 is >= 3x distance from entry to 0.886 SL.",
            },
            {
                stepNumber: 5,
                title: "Cancel Unfilled Orders if Price Runs Early",
                definition:
                    "Delete pending limits automatically if price finishes the move without pulling back.",
                howToIdentify: [
                    "Delete the Fib limit right away if price hits Fib 0.0 before touching 0.618.",
                    "Cancel your pending limit right away if an H1 candle body closes past Fib 1.0.",
                    "Move Stop-Loss to Breakeven once price moves cleanly past the 0.272 Fib level.",
                ],
                validityCondition:
                    "Zero chasing if price runs straight past Fib 0.0 without a Fib pullback.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Bullish CHoCH + 0.618–0.79 Fib Pullback",
            bullets: [
                "Wait for a downtrend LH ceiling to break upward with a full candle-body CHoCH.",
                "Wait for the bullish CHoCH leg to form a Swing High (0.0), then pull Fib 1.0 to 0.0.",
                "Place Buy Limit inside the 0.618–0.79 Fib pullback zone instead of buying near Fib 0.0.",
                "Set Stop-Loss cleanly below 0.886 plus spread, and target the Fib 0.0 Swing High (>= 3.0R).",
            ],
        },
        mt5ExecutionNotes: [
            "Using the 0.705 Fib midpoint gives a good balance of fill rate and tight R:R on H1 XAUUSD.",
            "Add a 10–20 pip ($1.00–$2.00) wick and spread buffer past 0.886—avoid exact round numbers.",
            "Target standard: >= 1:3.0 R:R or minimum 50 / 100 pips profit.",
        ],
    },
    "swing-liquidity-sweep": {
        presetId: "swing-liquidity-sweep",
        coreProblem:
            "Breakout orders pile up cleanly outside sideways highs and lows. Sharp wicks often sweep those retail stops before the main H1/H4 trend continues without them.",
        institutionalEdge:
            "Mark clear range stop orders early, wait for a counter-trend wick to sweep them, and enter only after the candle body closes back inside. Cleared stops now sit behind your SL.",
        sessionBestWindow: "London & NY Open",
        xauusdPipCalibration:
            "H1/M15 Gold sweep stops sit just past the sweep wick tip (40–70 pips / $4.00–$7.00). Aim for >= 100 pips profit and >= 1:2.5 R:R to the opposite edge of the range.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "H4/H1",
                title: "Trend & Range = SELL",
                checks: [
                    "H1/H4 downtrend leads into box",
                    "Price pauses 8+ bars in range",
                ],
                mirror: {
                    title: "Trend & Range = BUY",
                    checks: [
                        "H1/H4 uptrend leads into box",
                        "Price pauses 8+ bars in range",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1/M15",
                title: "Mark Swing Stop Orders",
                checks: [
                    "Clean equal highs (Buy Stops)",
                    "Opposite range floor target set",
                ],
                mirror: {
                    title: "Mark Swing Stop Orders",
                    checks: [
                        "Clean equal lows (Sell Stops)",
                        "Opposite range ceiling target set",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "M15",
                title: "Sweep & Reclaim Close",
                checks: [
                    "Wick spikes above Buy Stops",
                    "Body closes firmly back inside",
                ],
                mirror: {
                    title: "Sweep & Reclaim Close",
                    checks: [
                        "Wick spikes below Sell Stops",
                        "Body closes firmly back inside",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "SL above sweep wick + spread",
                    "TP >= 2.5R at range floor",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "SL below sweep wick + spread",
                        "TP >= 2.5R at range ceiling",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Buy Stops / Sell Stops (BSL / SSL)",
                meaning:
                    "Clean equal highs holding pending Buy Stops (BSL) and equal lows holding pending Sell Stops (SSL).",
            },
            {
                term: "Wick Sweep & Close Inside",
                meaning:
                    "A candle wick spikes past the stop orders to trigger breakouts, then closes its body firmly back inside.",
            },
            {
                term: "Opposite Range Target",
                meaning:
                    "Fresh (Untouched) stops sitting beyond the opposite edge of the sideways box.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Confirm Main H1/H4 Trend and Pause Range",
                definition:
                    "Sweep trades win most often when they sweep against the main trend and then continue with it.",
                howToIdentify: [
                    "Check for clear H1/H4 trend direction leading straight into a sideways box.",
                    "Check that price is pausing inside a tight high/low box for 8+ bars.",
                    "Commit early to trade only the counter-trend sweep back into the main trend.",
                ],
                validityCondition:
                    "Main H1/H4 trend clearly matches your post-sweep target direction.",
            },
            {
                stepNumber: 2,
                title: "Mark Clean Swing High / Low Stop Orders",
                definition:
                    "Draw crisp dashed lines across clear equal highs (Buy Stops) or equal lows (Sell Stops).",
                howToIdentify: [
                    "Mark a horizontal line across 2–3 clean Swing Highs (for Sells) or Swing Lows (for Buys).",
                    "Mark the opposite line across the range floor or ceiling as your profit target.",
                    "Skip messy sideways price action that lacks clear horizontal highs or lows.",
                ],
                validityCondition:
                    "Clean, obvious stop-order line visible even on a zoomed-out chart.",
            },
            {
                stepNumber: 3,
                title: "Wait for Counter-Trend Wick Sweep and Close Inside",
                definition:
                    "Never enter before the sweep candle closes BACK INSIDE the range boundary.",
                howToIdentify: [
                    "Wait for a spike wick to push clearly past the Buy Stops or Sell Stops line.",
                    "Wait patiently until candle close confirms the body sits strictly back inside the range.",
                    "Skip any candle whose body closes strong and full outside the swept line.",
                ],
                validityCondition:
                    "Spiking wick past the stop orders plus candle body closed back inside the range.",
                warningNote:
                    "Entering before candle close loses whenever a real breakout keeps running.",
            },
            {
                stepNumber: 4,
                title: "Enter With Trend and Set SL Past Wick",
                definition:
                    "Join the main trend on the close inside with your stop behind the swept wick tip.",
                howToIdentify: [
                    "Enter in the main trend direction right on the close back inside the range.",
                    "Set Stop-Loss cleanly past the sweep wick tip plus your XAUUSD spread.",
                    "Check that the opposite range edge offers >= 1:2.5 R:R and >= 100 pips distance.",
                ],
                validityCondition:
                    "Hard SL sits safely behind the freshly cleared sweep wick.",
            },
            {
                stepNumber: 5,
                title: "Exit Early on Second Break Outside Range",
                definition:
                    "Close immediately if a later candle closes past the swept swing, showing a deeper move.",
                howToIdentify: [
                    "Move Stop-Loss to Breakeven once price clears mid-range toward the opposite side.",
                    "Take Profit past the opposite edge of the sideways range low or high.",
                    "Close manually if price comes back and closes a full body past the swept swing.",
                ],
                validityCondition:
                    "Strict discipline: never widen SL for a second deeper sweep.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Bullish Trend SSL Sweep & Reclaim",
            bullets: [
                "Check for a strong bullish H1/H4 uptrend pausing inside a clean horizontal box.",
                "Mark clean Swing Low Sell Stops (SSL) right below the range floor.",
                "Wait for a sharp wick to sweep Sell Stops (SSL Sweep) and close its body back inside.",
                "Enter Buy on close inside, set SL below sweep wick + spread, and target Buy Stops (>= 2.5R).",
            ],
        },
        mt5ExecutionNotes: [
            "Sweep-and-close setups spike often at London Open (07:00 UTC) and NY Open (13:30 UTC).",
            "Add a 10–20 pip ($1.00–$2.00) wick and spread buffer on XAUUSD sweep-wick stops.",
            "Target goal: >= 1:2.5 R:R or minimum 50 / 100 pips profit.",
        ],
    },
    "rare-snr-flipped-gap-doji": {
        presetId: "rare-snr-flipped-gap-doji",
        coreProblem:
            "Traders treat all support and resistance zones the same and hold losing S/R flip trades even after H1 or M15 candle bodies close cleanly past their stop-loss line.",
        institutionalEdge:
            "Sort S/R into Classic, Gap, and Doji types, pair sweeps with clean S/R flips, and exit right away on a body close past your swing boundary to keep risk tight.",
        sessionBestWindow: "London & NY Sessions",
        xauusdPipCalibration:
            "Gap and Doji S/R flip stops past the swing line take 45–80 pips ($4.50–$8.00) on H1 XAUUSD. Aim for >= 100 pips or >= 1:2.5 R:R to the next Fresh S/R.",
        reasonsOfEntry: [
            {
                stepLabel: "#1",
                timeframeTag: "D1/H4",
                title: "Fresh Gap/Doji S/R = SELL",
                checks: [
                    "Fresh (Untouched) Gap or Doji",
                    "Aligns with H4/D1 bearish bias",
                ],
                mirror: {
                    title: "Fresh Gap/Doji S/R = BUY",
                    checks: [
                        "Fresh (Untouched) Gap or Doji",
                        "Aligns with H4/D1 bullish bias",
                    ],
                },
            },
            {
                stepLabel: "#2",
                timeframeTag: "H1",
                title: "Sweep + S/R Flip",
                checks: [
                    "High swept then broke support",
                    "Support-to-Resistance Flip confirmed",
                ],
                mirror: {
                    title: "Sweep + S/R Flip",
                    checks: [
                        "Low swept then broke resistance",
                        "Resistance-to-Support Flip confirmed",
                    ],
                },
            },
            {
                stepLabel: "#3",
                timeframeTag: "H1/M15",
                title: "Entry & Exit Boundary",
                checks: [
                    "Sell at refined Gap/Doji open",
                    "Swing high exit line marked",
                ],
                mirror: {
                    title: "Entry & Exit Boundary",
                    checks: [
                        "Buy at refined Gap/Doji open",
                        "Swing low exit line marked",
                    ],
                },
            },
            {
                stepLabel: "#4",
                timeframeTag: "EXIT",
                title: "Stop & Target Plan",
                checks: [
                    "Exit on body close above high",
                    "TP >= 2.5R at opposite Fresh S/R",
                ],
                mirror: {
                    title: "Stop & Target Plan",
                    checks: [
                        "Exit on body close below low",
                        "TP >= 2.5R at opposite Fresh S/R",
                    ],
                },
            },
        ],
        glossary: [
            {
                term: "Classic / Gap / Doji S/R",
                meaning:
                    "Three S/R types: standard body turn (Classic), Open/Close gap level (Gap), or tight Doji pivot.",
            },
            {
                term: "Refined S/R Flip",
                meaning:
                    "Fresh (Untouched) S/R Flip narrowed from H4/H1 down to the strong breakout candle.",
            },
            {
                term: "Hard Body-Close Exit Line",
                meaning:
                    "Swing High (for Sells) or Swing Low (for Buys) past the flip: any body close past it ends the trade.",
            },
        ],
        executionSteps: [
            {
                stepNumber: 1,
                title: "Sort S/R Type and Check H4/D1 Freshness",
                definition:
                    "Mark whether the active level is Classic, Gap, or Doji S/R and check that it is Fresh (Untouched).",
                howToIdentify: [
                    "Scan D1/H4/H1 charts for untouched Gap levels or tight Doji pivots starting sharp moves.",
                    "Check for zero prior touches from formation right up to the current candle.",
                    "Check the main higher-timeframe trend direction on D1 and H4 charts first.",
                ],
                validityCondition:
                    "Fresh Classic, Gap, or Doji S/R clearly marked on H4/D1 before zooming in.",
            },
            {
                stepNumber: 2,
                title: "Wait for Sweep and Strong S/R Flip",
                definition:
                    "Wait for a stop sweep followed by a strong candle break to confirm a clean S/R Flip.",
                howToIdentify: [
                    "Check for a clean stop sweep right before strong selling or buying breaks the S/R level.",
                    "Wait for a full candle-body break making a Support-to-Resistance or Resistance-to-Support Flip.",
                    "Mark the exact flip line at the strong breakout candle open or body level.",
                ],
                validityCondition:
                    "Both the stop sweep and body-close S/R flip are confirmed.",
            },
            {
                stepNumber: 3,
                title: "Mark Your Hard Body-Close Exit Line",
                definition:
                    "Remove guesswork by marking the exact swing boundary that ends the trade idea.",
                howToIdentify: [
                    "Mark the hard exit line at the Swing High (for Sells) or Swing Low (for Buys).",
                    "Check that the hard exit line sits cleanly past the refined S/R flip level.",
                    "Check that distance to target offers >= 1:2.5 R:R and >= 100 pips profit.",
                ],
                validityCondition:
                    "Both the refined entry price and hard exit line are drawn clearly before entry.",
                warningNote:
                    "Holding after a candle body closes past your hard exit line breaks stop discipline.",
            },
            {
                stepNumber: 4,
                title: "Choose Swing Limit or Scalp Confirmation",
                definition:
                    "Match your entry style to your trade: H1/H4 pending limits or M15/M5 rejection closes.",
                howToIdentify: [
                    "For swings: place a pending Limit directly at the refined H1/H4 Gap or Doji level.",
                    "For scalps: wait for price to touch the flip level then enter on an M15 engulfing close.",
                    "Keep risk <= 1% equity with a server Stop-Loss outside the exit line + spread.",
                ],
                validityCondition:
                    "First retest touches the clean flip level without closing past the hard exit line.",
            },
            {
                stepNumber: 5,
                title: "Follow Body-Close Exit and Opposite S/R TP",
                definition:
                    "Close right away if a body closes past the exit line and Take Profit ahead of opposite Fresh S/R.",
                howToIdentify: [
                    "Close the trade right away if M15/H1 closes a candle body past your hard exit line.",
                    "Take Profit in part at +1.0R and aim full TP ahead of opposite Fresh H1/H4 S/R.",
                    "Delete the S/R flip level permanently from your chart once price touches it.",
                ],
                validityCondition:
                    "Save a post-trade chart showing entry, hard exit line, and opposite S/R target.",
            },
        ],
        oppositeSideMirror: {
            directionLabel: "LONG (Buy) Setup Mirror — Bullish Gap/Doji Resistance-to-Support Flip",
            bullets: [
                "Find a Fresh (Untouched) Gap or Doji S/R zone aligned with bullish H4/D1 direction.",
                "Wait for a downside stop sweep followed by strong buying closing above resistance.",
                "Mark your hard exit line cleanly below the sweep low wick tip on your chart.",
                "Enter Buy at the Gap/Doji retest, SL below exit line + spread, and exit if body closes below.",
            ],
        },
        mt5ExecutionNotes: [
            "Gap and Doji levels on XAUUSD often sit near round $5/$10 prices (such as 3600.00 / 3650.00).",
            "Never turn a failed Scalp S/R flip into a Swing hold after your hard exit line breaks.",
            "Target standard: >= 1:2.5 R:R or minimum 50 / 100 pips profit.",
        ],
    },
};
