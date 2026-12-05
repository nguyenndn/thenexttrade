import type { PriceActionSchematicKey } from "@/components/strategies/schematic-price-action-scenes";
import type { SceneReplayConfig } from "./strategy-replay-types";

export const PRICE_ACTION_SCENE_REPLAY_CONFIGS: Record<
    PriceActionSchematicKey,
    SceneReplayConfig
> = {
    "pinbar-zone-rejection": {
        steps: [
            {
                id: "mark-zone",
                barIdx: 5,
                pauseMs: 850,
                primary: {
                    shortLabel: "1. Mark Demand",
                    title: "Fresh H4 / H1 Demand Zone Marked",
                    caption: "Mark the fresh Demand Zone left behind after buyers rallied sharply.",
                },
                mirrored: {
                    shortLabel: "1. Mark Supply",
                    title: "Fresh H4 / H1 Supply Zone Marked",
                    caption: "Mark the fresh Supply Zone left behind after sellers dropped sharply.",
                },
            },
            {
                id: "pullback-approach",
                barIdx: 18,
                pauseMs: 850,
                primary: {
                    shortLabel: "2. Price Pulls Back",
                    title: "Market Drops Toward Fresh Demand",
                    caption: "Wait patiently for candles to reach your pre-marked zone—zero mid-range trades.",
                },
                mirrored: {
                    shortLabel: "2. Price Pulls Back",
                    title: "Market Rallies Toward Fresh Supply",
                    caption: "Wait patiently for candles to reach your pre-marked zone—zero mid-range trades.",
                },
            },
            {
                id: "hammer-close",
                barIdx: 21,
                pauseMs: 950,
                primary: {
                    shortLabel: "3. Hammer Closes",
                    title: "Long Lower Wick Rejection Inside Zone",
                    caption: "Closed Hammer prints at least a 2/3 lower wick inside Demand, proving sellers failed.",
                },
                mirrored: {
                    shortLabel: "3. Shooting Star",
                    title: "Long Upper Wick Rejection Inside Zone",
                    caption: "Closed Shooting Star prints at least a 2/3 upper wick inside Supply, proving buyers failed.",
                },
            },
            {
                id: "pinbar-entry",
                barIdx: 22,
                pauseMs: 1100,
                primary: {
                    shortLabel: "4. Pinbar Buy",
                    title: "Long Entered Above Hammer ({entry})",
                    caption: "Buy enters cleanly at {entry} with {slPips}p SL ({sl}) below the wick or zone.",
                },
                mirrored: {
                    shortLabel: "4. Pinbar Sell",
                    title: "Short Entered Below Shooting Star ({entry})",
                    caption: "Sell enters cleanly at {entry} with {slPips}p SL ({sl}) above the wick or zone.",
                },
            },
            {
                id: "tp-hit",
                barIdx: 41,
                pauseMs: 1100,
                primary: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Buyers hold control off the Hammer rejection up to full target at {tp}.",
                },
                mirrored: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Sellers hold control off the Shooting Star rejection down to {tp}.",
                },
            },
        ],
    },

    "inside-bar-zone-breakout": {
        steps: [
            {
                id: "mark-zone",
                barIdx: 5,
                pauseMs: 850,
                primary: {
                    shortLabel: "1. Mark Demand",
                    title: "Fresh Demand Base Identified",
                    caption: "Box a fresh Demand Zone ahead of a strong upward push.",
                },
                mirrored: {
                    shortLabel: "1. Mark Supply",
                    title: "Fresh Supply Base Identified",
                    caption: "Box a fresh Supply Zone ahead of a strong downward drop.",
                },
            },
            {
                id: "mother-bar",
                barIdx: 20,
                pauseMs: 850,
                primary: {
                    shortLabel: "2. Mother Bar Hits",
                    title: "Mother Bar Drops Into Fresh Demand",
                    caption: "Candle enters the Demand Zone and sets the full Mother High-Low range.",
                },
                mirrored: {
                    shortLabel: "2. Mother Bar Hits",
                    title: "Mother Bar Climbs Into Fresh Supply",
                    caption: "Candle enters the Supply Zone and sets the full Mother High-Low range.",
                },
            },
            {
                id: "inside-bar",
                barIdx: 21,
                pauseMs: 950,
                primary: {
                    shortLabel: "3. Inside Bar Pause",
                    title: "Quiet Inside Bar Inside Mother Bar",
                    caption: "Small Inside Bar stays 100% inside prior Mother High-Low—arm Buy Stop above.",
                },
                mirrored: {
                    shortLabel: "3. Inside Bar Pause",
                    title: "Quiet Inside Bar Inside Mother Bar",
                    caption: "Small Inside Bar stays 100% inside prior Mother High-Low—arm Sell Stop below.",
                },
            },
            {
                id: "zone-breakout",
                barIdx: 22,
                pauseMs: 1100,
                primary: {
                    shortLabel: "4. Breakout Buy",
                    title: "Buy Triggered Leaving Demand ({entry})",
                    caption: "Breakout upward triggers Long at {entry} with {slPips}p SL ({sl}) below zone.",
                },
                mirrored: {
                    shortLabel: "4. Breakout Sell",
                    title: "Sell Triggered Leaving Supply ({entry})",
                    caption: "Breakdown downward triggers Short at {entry} with {slPips}p SL ({sl}) above zone.",
                },
            },
            {
                id: "tp-hit",
                barIdx: 41,
                pauseMs: 1100,
                primary: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Inside Bar breakout rallies cleanly to hit full 1:{rr} target at {tp}.",
                },
                mirrored: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Inside Bar breakdown drops cleanly to hit full 1:{rr} target at {tp}.",
                },
            },
        ],
    },

    "trendline-break-retest": {
        steps: [
            {
                id: "first-pivots",
                barIdx: 11,
                pauseMs: 850,
                primary: {
                    shortLabel: "1. Two Swing Highs",
                    title: "Draw Trendline Across Swing Highs",
                    caption: "Connect Swing High #1 and #2 cleanly without cutting candle bodies.",
                },
                mirrored: {
                    shortLabel: "1. Two Swing Lows",
                    title: "Draw Trendline Across Swing Lows",
                    caption: "Connect Swing Low #1 and #2 cleanly without cutting candle bodies.",
                },
            },
            {
                id: "third-touch",
                barIdx: 18,
                pauseMs: 850,
                primary: {
                    shortLabel: "2. 3rd Touch Holds",
                    title: "3rd Pivot Validates Trendline",
                    caption: "Third pivot respects the trendline, locking a key breakout line.",
                },
                mirrored: {
                    shortLabel: "2. 3rd Touch Holds",
                    title: "3rd Pivot Validates Trendline",
                    caption: "Third pivot respects the trendline, locking a key breakdown line.",
                },
            },
            {
                id: "line-break",
                barIdx: 20,
                pauseMs: 950,
                primary: {
                    shortLabel: "3. Body Break Up",
                    title: "Full Body Closes Above Trendline",
                    caption: "Strong bullish candle closes above the descending trendline—wait for pullback.",
                },
                mirrored: {
                    shortLabel: "3. Body Break Down",
                    title: "Full Body Closes Below Trendline",
                    caption: "Strong bearish candle closes below the ascending trendline—wait for pullback.",
                },
            },
            {
                id: "retest-entry",
                barIdx: 24,
                pauseMs: 1100,
                primary: {
                    shortLabel: "4. Retest Buy",
                    title: "Long Filled on Line Retest ({entry})",
                    caption: "First retest back onto the broken trendline enters Long at {entry}, SL {sl}.",
                },
                mirrored: {
                    shortLabel: "4. Retest Sell",
                    title: "Short Filled on Line Retest ({entry})",
                    caption: "First retest back onto the broken trendline enters Short at {entry}, SL {sl}.",
                },
            },
            {
                id: "tp-hit",
                barIdx: 41,
                pauseMs: 1100,
                primary: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Reversal rallies cleanly toward trendline start target at {tp}.",
                },
                mirrored: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Reversal drops cleanly toward trendline start target at {tp}.",
                },
            },
        ],
    },

    "mtf-top-down-curve": {
        steps: [
            {
                id: "d1-location",
                barIdx: 5,
                pauseMs: 850,
                primary: {
                    shortLabel: "1. D1 Demand Floor",
                    title: "Location Check: Low on D1 Curve",
                    caption: "Map D1 Demand Floor first so you only hunt buys low on the big-picture curve.",
                },
                mirrored: {
                    shortLabel: "1. D1 Supply Roof",
                    title: "Location Check: High on D1 Curve",
                    caption: "Map D1 Supply Ceiling first so you only hunt sells high on the big-picture curve.",
                },
            },
            {
                id: "h4-alignment",
                barIdx: 12,
                pauseMs: 850,
                primary: {
                    shortLabel: "2. H4 Uptrend Bias",
                    title: "H4 Trend Confirms Bullish Direction",
                    caption: "Confirm H4 structure bends upward from D1 Demand before refining lower.",
                },
                mirrored: {
                    shortLabel: "2. H4 Downtrend",
                    title: "H4 Trend Confirms Bearish Direction",
                    caption: "Confirm H4 structure bends downward from D1 Supply before refining lower.",
                },
            },
            {
                id: "h1-refine",
                barIdx: 19,
                pauseMs: 900,
                primary: {
                    shortLabel: "3. Refined H1 Zone",
                    title: "Tight H1 Zone Marked Inside D1",
                    caption: "Mark a smaller H1 Demand Zone inside D1 Demand to keep your SL tight.",
                },
                mirrored: {
                    shortLabel: "3. Refined H1 Zone",
                    title: "Tight H1 Zone Marked Inside D1",
                    caption: "Mark a smaller H1 Supply Zone inside D1 Supply to keep your SL tight.",
                },
            },
            {
                id: "mtf-fill",
                barIdx: 22,
                pauseMs: 1100,
                primary: {
                    shortLabel: "4. Refined H1 Buy",
                    title: "Long Filled at H1 Zone ({entry})",
                    caption: "Multi-timeframe alignment triggers Buy at {entry} with {slPips}p SL aiming {tp}.",
                },
                mirrored: {
                    shortLabel: "4. Refined H1 Sell",
                    title: "Short Filled at H1 Zone ({entry})",
                    caption: "Multi-timeframe alignment triggers Short at {entry} with {slPips}p SL aiming {tp}.",
                },
            },
            {
                id: "tp-hit",
                barIdx: 41,
                pauseMs: 1100,
                primary: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} D1 Target Reached (+{tpPips}p)",
                    caption: "Tight H1 risk rallies across H4/D1 curve up to full target {tp}.",
                },
                mirrored: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} D1 Target Reached (+{tpPips}p)",
                    caption: "Tight H1 risk drops across H4/D1 curve down to full target {tp}.",
                },
            },
        ],
    },

    "breakout-pullback-entry": {
        steps: [
            {
                id: "range-box",
                barIdx: 12,
                pauseMs: 850,
                primary: {
                    shortLabel: "1. Range Box",
                    title: "Sideways Consolidation Box Marked",
                    caption: "Box crisp upper resistance and lower support edges across range swings.",
                },
                mirrored: {
                    shortLabel: "1. Range Box",
                    title: "Sideways Consolidation Box Marked",
                    caption: "Box crisp upper resistance and lower support edges across range swings.",
                },
            },
            {
                id: "breakout-close",
                barIdx: 18,
                pauseMs: 900,
                primary: {
                    shortLabel: "2. Full Breakout",
                    title: "Strong Candle Closes Above Box",
                    caption: "Full bullish close above range top confirms genuine breakout—do not chase.",
                },
                mirrored: {
                    shortLabel: "2. Full Breakdown",
                    title: "Strong Candle Closes Below Box",
                    caption: "Full bearish close below range floor confirms genuine break—do not chase.",
                },
            },
            {
                id: "pullback-wait",
                barIdx: 21,
                pauseMs: 850,
                primary: {
                    shortLabel: "3. Clean Pullback",
                    title: "Price Pulls Back Toward Broken Edge",
                    caption: "Patient pullback moves smoothly toward {entry} without collapsing back inside.",
                },
                mirrored: {
                    shortLabel: "3. Clean Pullback",
                    title: "Price Pulls Back Toward Broken Edge",
                    caption: "Patient pullback moves smoothly up toward {entry} without climbing back inside.",
                },
            },
            {
                id: "pullback-entry",
                barIdx: 23,
                pauseMs: 1100,
                primary: {
                    shortLabel: "4. Pullback Buy",
                    title: "Buy Filled at Broken Range Edge ({entry})",
                    caption: "Pullback onto broken box edge triggers Buy at {entry} with {slPips}p SL ({sl}).",
                },
                mirrored: {
                    shortLabel: "4. Pullback Sell",
                    title: "Sell Filled at Broken Range Edge ({entry})",
                    caption: "Pullback onto broken box edge triggers Short at {entry} with {slPips}p SL ({sl}).",
                },
            },
            {
                id: "tp-hit",
                barIdx: 41,
                pauseMs: 1100,
                primary: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Measured breakout wave reaches full 1:{rr} target cleanly at {tp}.",
                },
                mirrored: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Measured breakdown wave reaches full 1:{rr} target cleanly at {tp}.",
                },
            },
        ],
    },

    "sbr-rbs-role-reversal": {
        steps: [
            {
                id: "proven-level",
                barIdx: 9,
                pauseMs: 850,
                primary: {
                    shortLabel: "1. Proven Support",
                    title: "Active Support Holds Buyers Twice",
                    caption: "Spot proven Support floor that held buyers previously before breaking.",
                },
                mirrored: {
                    shortLabel: "1. Proven Resistance",
                    title: "Active Resistance Holds Sellers Twice",
                    caption: "Spot proven Resistance ceiling that held sellers previously before breaking.",
                },
            },
            {
                id: "role-break",
                barIdx: 15,
                pauseMs: 950,
                primary: {
                    shortLabel: "2. SBR Breakdown",
                    title: "Strong Break Converts Support → SBR",
                    caption: "Heavy full-body break closes cleanly past Support, flipping it into SBR resistance.",
                },
                mirrored: {
                    shortLabel: "2. RBS Breakout",
                    title: "Strong Break Converts Resistance → RBS",
                    caption: "Heavy full-body break closes cleanly past Resistance, flipping it into RBS support.",
                },
            },
            {
                id: "flip-limit",
                barIdx: 20,
                pauseMs: 850,
                primary: {
                    shortLabel: "3. Mark SBR Zone",
                    title: "Wait for First Pullback to SBR",
                    caption: "Mark newly formed SBR Flip Zone at {entry} with SL {sl} outside the zone.",
                },
                mirrored: {
                    shortLabel: "3. Mark RBS Zone",
                    title: "Wait for First Pullback to RBS",
                    caption: "Mark newly formed RBS Flip Zone at {entry} with SL {sl} outside the zone.",
                },
            },
            {
                id: "sbr-entry",
                barIdx: 23,
                pauseMs: 1100,
                primary: {
                    shortLabel: "4. SBR Sell Entry",
                    title: "Short Filled at SBR Flip ({entry})",
                    caption: "First retest into flipped Support-Became-Resistance fills Short at {entry}.",
                },
                mirrored: {
                    shortLabel: "4. RBS Buy Entry",
                    title: "Long Filled at RBS Flip ({entry})",
                    caption: "First retest into flipped Resistance-Became-Support fills Long at {entry}.",
                },
            },
            {
                id: "tp-hit",
                barIdx: 41,
                pauseMs: 1100,
                primary: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Role reversal drives clean bearish continuation down to {tp}.",
                },
                mirrored: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Role reversal drives clean bullish continuation up to {tp}.",
                },
            },
        ],
    },

    "engulfing-zone-reversal": {
        steps: [
            {
                id: "mark-zone",
                barIdx: 5,
                pauseMs: 850,
                primary: {
                    shortLabel: "1. Mark Demand",
                    title: "Fresh Demand Zone Marked First",
                    caption: "Mark a fresh H4/H1 Demand Zone ahead of any candle signal.",
                },
                mirrored: {
                    shortLabel: "1. Mark Supply",
                    title: "Fresh Supply Zone Marked First",
                    caption: "Mark a fresh H4/H1 Supply Zone ahead of any candle signal.",
                },
            },
            {
                id: "prior-candle",
                barIdx: 21,
                pauseMs: 850,
                primary: {
                    shortLabel: "2. Bear Bar at Zone",
                    title: "Price Pushes Into Demand Zone",
                    caption: "Red candle enters Fresh Demand—stay out until a full Engulfing closes.",
                },
                mirrored: {
                    shortLabel: "2. Bull Bar at Zone",
                    title: "Price Pushes Into Supply Zone",
                    caption: "Green candle enters Fresh Supply—stay out until a full Engulfing closes.",
                },
            },
            {
                id: "engulfing-close",
                barIdx: 22,
                pauseMs: 1050,
                primary: {
                    shortLabel: "3. Bull Engulf",
                    title: "Full Bullish Engulfing Closes ({entry})",
                    caption: "Green candle clears the prior bar and closes above prior High at {entry}.",
                },
                mirrored: {
                    shortLabel: "3. Bear Engulf",
                    title: "Full Bearish Engulfing Closes ({entry})",
                    caption: "Red candle clears the prior bar and closes below prior Low at {entry}.",
                },
            },
            {
                id: "protect-stop",
                barIdx: 24,
                pauseMs: 950,
                primary: {
                    shortLabel: "4. Protect Stop",
                    title: "Hard SL Set at {sl} ({slPips}p)",
                    caption: "Stop Loss sits below the candle wick or Demand zone—never widen it once open.",
                },
                mirrored: {
                    shortLabel: "4. Protect Stop",
                    title: "Hard SL Set at {sl} ({slPips}p)",
                    caption: "Stop Loss sits above the candle wick or Supply zone—never widen it once open.",
                },
            },
            {
                id: "tp-hit",
                barIdx: 41,
                pauseMs: 1100,
                primary: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Confirmed Bullish Engulfing momentum rallies cleanly to {tp}.",
                },
                mirrored: {
                    shortLabel: "5. TP Hit (+{tpPips}p)",
                    title: "1:{rr} Target Reached (+{tpPips} Pips)",
                    caption: "Confirmed Bearish Engulfing momentum drops cleanly to {tp}.",
                },
            },
        ],
    },
};
