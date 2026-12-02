import type { SceneReplayConfig } from "./strategy-replay-types";

export const EXTENDED_SCENE_REPLAY_CONFIGS: Record<
    | "snr-trendline-hook"
    | "ict-ote"
    | "htf-structure-ote"
    | "london-sweep"
    | "silver-bullet"
    | "break-retest"
    | "range-squeeze"
    | "supply-demand-flip"
    | "volume-profile-poc"
    | "split-tp-be"
    | "htf-storyline-ltf-rejection"
    | "gold-spread-buffer",
    SceneReplayConfig
> = {
    "snr-trendline-hook": {
        levelLineRevealBars: { 0: 6 },
        levelBadgeRevealBars: { 0: 6 },
        steps: [
            {
                id: "pivot-one", barIdx: 5, pauseMs: 800,
                primary: { shortLabel: "1. Pivot #1 & S/R", title: "Trendline Pivot #1 & Fresh S/R ({entry})", caption: "First swing low sets Pivot #1 while Fresh S/R locks cleanly at {entry}." },
                mirrored: { shortLabel: "1. Pivot #1 & S/R", title: "Trendline Pivot #1 & Fresh S/R ({entry})", caption: "First swing high sets Pivot #1 while Fresh S/R locks cleanly at {entry}." },
            },
            {
                id: "trendline-two", barIdx: 10, pauseMs: 850,
                primary: { shortLabel: "2. Trendline #2", title: "Pivot #2 Sets Rising Trendline", caption: "Two clean low wicks (zero body cuts) draw the rising 3rd-touch slope." },
                mirrored: { shortLabel: "2. Trendline #2", title: "Pivot #2 Sets Falling Trendline", caption: "Two clean high wicks (zero body cuts) draw the falling 3rd-touch slope." },
            },
            {
                id: "third-touch-zone", barIdx: 16, pauseMs: 850,
                primary: { shortLabel: "3. 3rd-Touch Cross", title: "Trendline Meets Fresh Support", caption: "Rising trendline crosses Fresh horizontal support right at {entry}." },
                mirrored: { shortLabel: "3. 3rd-Touch Cross", title: "Trendline Meets Fresh Resistance", caption: "Falling trendline crosses Fresh horizontal resistance right at {entry}." },
            },
            {
                id: "third-touch-fill", barIdx: 23, pauseMs: 1100,
                primary: { shortLabel: "4. 3rd-Touch Buy", title: "Long Filled at Cross ({entry})", caption: "Exact 3rd-touch cross fills with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
                mirrored: { shortLabel: "4. 3rd-Touch Sell", title: "Short Filled at Cross ({entry})", caption: "Exact 3rd-touch cross fills with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
            },
            {
                id: "tp-hit", barIdx: 37, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Bounce off overlap rallies into opposite H4/H1 S/R at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Drop off overlap sells into opposite H4/H1 S/R at {tp}." },
            },
        ],
    },
    "ict-ote": {
        levelLineRevealBars: { 0: 8 },
        levelBadgeRevealBars: { 0: 18 },
        steps: [
            {
                id: "poi-sweep", barIdx: 13, pauseMs: 850,
                primary: { shortLabel: "1. H4 Zone & Sweep", title: "Base Buy (H4) & Liquidity Sweep", caption: "Price touches H4 Demand zone and sweeps liquidity below the M15 low." },
                mirrored: { shortLabel: "1. H4 Zone & Sweep", title: "Base Sell (H4) & Liquidity Sweep", caption: "Price touches H4 Supply zone and sweeps liquidity above the M15 high." },
            },
            {
                id: "mss-break", barIdx: 18, pauseMs: 950,
                primary: { shortLabel: "2. M15 Break", title: "Strong M15 Breakout Shift", caption: "Strong green candle closes above swing high, flipping trend bullish." },
                mirrored: { shortLabel: "2. M15 Break", title: "Strong M15 Breakdown Shift", caption: "Strong red candle closes below swing low, flipping trend bearish." },
            },
            {
                id: "fvg-ote", barIdx: 20, pauseMs: 900,
                primary: { shortLabel: "3. FVG + Fib Zone", title: "FVG Lines Up With Fib ({entry})", caption: "Open Fair Value Gap overlaps deep Fib pullback; Buy Limit sits at {entry}." },
                mirrored: { shortLabel: "3. FVG + Fib Zone", title: "FVG Lines Up With Fib ({entry})", caption: "Open Fair Value Gap overlaps deep Fib pullback; Sell Limit sits at {entry}." },
            },
            {
                id: "ote-fill", barIdx: 29, pauseMs: 1100,
                primary: { shortLabel: "4. Fib + FVG Buy", title: "Long Filled in FVG + Fib ({entry})", caption: "Pullback enters overlap zone with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
                mirrored: { shortLabel: "4. Fib + FVG Sell", title: "Short Filled in FVG + Fib ({entry})", caption: "Pullback enters overlap zone with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
            },
            {
                id: "tp-hit", barIdx: 41, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Rally runs straight into upper H4 target at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Selloff runs straight into lower H4 target at {tp}." },
            },
        ],
    },
    "htf-structure-ote": {
        steps: [
            {
                id: "h4-origin", barIdx: 3, pauseMs: 800,
                primary: { shortLabel: "1. H4 Buy Trend", title: "H4 Low Starts Bullish Wave", caption: "Higher-timeframe swing low starts the main D1/H4 uptrend." },
                mirrored: { shortLabel: "1. H4 Sell Trend", title: "H4 High Starts Bearish Wave", caption: "Higher-timeframe swing high starts the main D1/H4 downtrend." },
            },
            {
                id: "h4-extreme", barIdx: 13, pauseMs: 850,
                primary: { shortLabel: "2. H4 Swing Peak", title: "H4 Swing High Sets Fib Pullback", caption: "Buyers print H4 High, setting up the 0.62–0.79 Fib pullback zone." },
                mirrored: { shortLabel: "2. H4 Swing Low", title: "H4 Swing Low Sets Fib Pullback", caption: "Sellers print H4 Low, setting up the 0.62–0.79 Fib pullback zone." },
            },
            {
                id: "ote-choch", barIdx: 22, pauseMs: 950,
                primary: { shortLabel: "3. Fib + M15 CHoCH", title: "M15 CHoCH Confirms Inside H4 Fib", caption: "Wait for an M15 reversal close inside the H4 Fib zone — never buy without confirmation." },
                mirrored: { shortLabel: "3. Fib + M15 CHoCH", title: "M15 CHoCH Confirms Inside H4 Fib", caption: "Wait for an M15 reversal close inside the H4 Fib zone — never sell without confirmation." },
            },
            {
                id: "confirmed-fill", barIdx: 23, pauseMs: 1100,
                primary: { shortLabel: "4. Swing Buy Fill", title: "Swing Long Confirmed ({entry})", caption: "M15 CHoCH triggers Long at {entry} with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
                mirrored: { shortLabel: "4. Swing Sell Fill", title: "Swing Short Confirmed ({entry})", caption: "M15 CHoCH triggers Short at {entry} with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
            },
            {
                id: "tp-hit", barIdx: 37, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Swing Hold (+{tpPips} Pips)", caption: "H4 uptrend breaks past the prior high to hit {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Swing Hold (+{tpPips} Pips)", caption: "H4 downtrend breaks past the prior low to hit {tp}." },
            },
        ],
    },
    "london-sweep": {
        levelLineRevealBars: { 0: 13 },
        levelBadgeRevealBars: { 0: 18 },
        steps: [
            {
                id: "asian-range", barIdx: 14, pauseMs: 800,
                primary: { shortLabel: "1. Asian Range", title: "Mark Asian High & Low Box", caption: "Sideways Asian box builds liquidity above High and below Low." },
                mirrored: { shortLabel: "1. Asian Range", title: "Mark Asian High & Low Box", caption: "Sideways Asian box builds liquidity above High and below Low." },
            },
            {
                id: "london-sweep", barIdx: 16, pauseMs: 900,
                primary: { shortLabel: "2. Liquidity Sweep", title: "London Open Liquidity Sweep", caption: "Fast London Open spike sweeps liquidity below Asian Low then rejects up." },
                mirrored: { shortLabel: "2. Liquidity Sweep", title: "London Open Liquidity Sweep", caption: "Fast London Open spike sweeps liquidity above Asian High then rejects down." },
            },
            {
                id: "mss-fvg", barIdx: 19, pauseMs: 900,
                primary: { shortLabel: "3. M15 Break & FVG", title: "M15 Break Prints 50% FVG ({entry})", caption: "Strong green close shifts structure up; Buy Limit waits at 50% FVG." },
                mirrored: { shortLabel: "3. M15 Break & FVG", title: "M15 Break Prints 50% FVG ({entry})", caption: "Strong red close shifts structure down; Sell Limit waits at 50% FVG." },
            },
            {
                id: "fvg-fill", barIdx: 28, pauseMs: 1100,
                primary: { shortLabel: "4. 50% FVG Buy", title: "Long Filled at 50% FVG ({entry})", caption: "Pullback fills Buy Limit with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
                mirrored: { shortLabel: "4. 50% FVG Sell", title: "Short Filled at 50% FVG ({entry})", caption: "Pullback fills Sell Limit with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
            },
            {
                id: "tp-hit", barIdx: 39, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "London rally runs across the Asian box to clear Asian High at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "London selloff runs across the Asian box to clear Asian Low at {tp}." },
            },
        ],
    },
    "silver-bullet": {
        levelLineRevealBars: { 0: 5 },
        levelBadgeRevealBars: { 0: 5 },
        steps: [
            {
                id: "session-pool", barIdx: 7, pauseMs: 800,
                primary: { shortLabel: "1. Session Low", title: "Mark Pre-NY Session Low Stops", caption: "Stop orders sit below the prior session low before 10 AM NY." },
                mirrored: { shortLabel: "1. Session High", title: "Mark Pre-NY Session High Stops", caption: "Stop orders sit above the prior session high before 10 AM NY." },
            },
            {
                id: "ny-sweep", barIdx: 12, pauseMs: 900,
                primary: { shortLabel: "2. NY Sweep", title: "10–11 AM NY Sweeps Session Low", caption: "Inside the 60-minute NY window, price spikes below Session Low." },
                mirrored: { shortLabel: "2. NY Sweep", title: "10–11 AM NY Sweeps Session High", caption: "Inside the 60-minute NY window, price spikes above Session High." },
            },
            {
                id: "m5-fvg", barIdx: 15, pauseMs: 900,
                primary: { shortLabel: "3. M5 FVG Open", title: "Strong Rally Leaves Clean M5 FVG", caption: "Momentum push opens a Fair Value Gap; Buy Limit sits at {entry}." },
                mirrored: { shortLabel: "3. M5 FVG Open", title: "Strong Drop Leaves Clean M5 FVG", caption: "Momentum push opens a Fair Value Gap; Sell Limit sits at {entry}." },
            },
            {
                id: "fvg-fill", barIdx: 24, pauseMs: 1100,
                primary: { shortLabel: "4. FVG Limit Buy", title: "Long Filled in M5 FVG ({entry})", caption: "Midpoint FVG fill sets {slPips} pips SL ({sl}) and {tpPips} pips TP ({tp})." },
                mirrored: { shortLabel: "4. FVG Limit Sell", title: "Short Filled in M5 FVG ({entry})", caption: "Midpoint FVG fill sets {slPips} pips SL ({sl}) and {tpPips} pips TP ({tp})." },
            },
            {
                id: "tp-hit", barIdx: 35, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "NY session momentum delivers clean 1:{rr} TP at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "NY session momentum delivers clean 1:{rr} TP at {tp}." },
            },
        ],
    },
    "break-retest": {
        levelLineRevealBars: { 0: 4 },
        steps: [
            {
                id: "key-pivot", barIdx: 11, pauseMs: 800,
                primary: { shortLabel: "1. Key Level", title: "Resistance Pivot Tested Twice", caption: "Buyers press twice against a clear H4/H1 horizontal resistance ceiling." },
                mirrored: { shortLabel: "1. Key Level", title: "Support Pivot Tested Twice", caption: "Sellers press twice against a clear H4/H1 horizontal support floor." },
            },
            {
                id: "body-breakout", barIdx: 15, pauseMs: 900,
                primary: { shortLabel: "2. Body Breakout", title: "Strong Body Closes Above Level", caption: "Clean breakout candle closes above resistance — wait for the retest." },
                mirrored: { shortLabel: "2. Body Breakdown", title: "Strong Body Closes Below Level", caption: "Clean breakdown candle closes below support — wait for the retest." },
            },
            {
                id: "flip-pullback", barIdx: 20, pauseMs: 850,
                primary: { shortLabel: "3. Flip Pullback", title: "Price Pulls Back to Flip Zone", caption: "Broken ceiling turns into new support right near {entry}." },
                mirrored: { shortLabel: "3. Flip Pullback", title: "Price Pulls Back to Flip Zone", caption: "Broken floor turns into new resistance right near {entry}." },
            },
            {
                id: "pinbar-entry", barIdx: 24, pauseMs: 1100,
                primary: { shortLabel: "4. Pinbar Buy", title: "Pinbar Rejection Long ({entry})", caption: "Pinbar bounce off flipped support enters Long with {slPips} pips SL and {tpPips} pips TP." },
                mirrored: { shortLabel: "4. Pinbar Sell", title: "Pinbar Rejection Short ({entry})", caption: "Pinbar rejection off flipped resistance enters Short with {slPips} pips SL and {tpPips} pips TP." },
            },
            {
                id: "tp-hit", barIdx: 35, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "H4 uptrend continues smoothly into target at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "H4 downtrend continues smoothly into target at {tp}." },
            },
        ],
    },
    "range-squeeze": {
        levelLineRevealBars: { 0: 18 },
        levelBadgeRevealBars: { 0: 18 },
        steps: [
            {
                id: "asian-sideways", barIdx: 15, pauseMs: 800,
                primary: { shortLabel: "1. Asian Sideways", title: "Tight Asian Sideways Box (< 100 pips)", caption: "Narrow Asian box (< 100 pips) leaves space for a strong London/NY breakout." },
                mirrored: { shortLabel: "1. Asian Sideways", title: "Tight Asian Sideways Box (< 100 pips)", caption: "Narrow Asian box (< 100 pips) leaves space for a strong London/NY breakdown." },
            },
            {
                id: "body-breakout", barIdx: 18, pauseMs: 900,
                primary: { shortLabel: "2. Body Breakout", title: "M15 Body Closes Above Box High", caption: "Rising volume breaks price cleanly out above the Asian range top." },
                mirrored: { shortLabel: "2. Body Breakdown", title: "M15 Body Closes Below Box Low", caption: "Rising volume breaks price cleanly out below the Asian range floor." },
            },
            {
                id: "mid-sl", barIdx: 21, pauseMs: 850,
                primary: { shortLabel: "3. 50% Mid Stop", title: "50% Box Midpoint Protects SL", caption: "Hard stop ({sl}) sits at the 50% Asian midpoint while price pulls back." },
                mirrored: { shortLabel: "3. 50% Mid Stop", title: "50% Box Midpoint Protects SL", caption: "Hard stop ({sl}) sits at the 50% Asian midpoint while price pulls back." },
            },
            {
                id: "edge-retest", barIdx: 25, pauseMs: 1100,
                primary: { shortLabel: "4. Edge Retest", title: "Long Filled at Box Top ({entry})", caption: "First retest holds box edge with {slPips} pips midpoint SL and {tpPips} pips TP." },
                mirrored: { shortLabel: "4. Edge Retest", title: "Short Filled at Box Floor ({entry})", caption: "First retest holds box edge with {slPips} pips midpoint SL and {tpPips} pips TP." },
            },
            {
                id: "tp-hit", barIdx: 36, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "2x Measured Move Hit (+{tpPips} Pips)", caption: "Breakout delivers full 2x Asian box height target at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "2x Measured Move Hit (+{tpPips} Pips)", caption: "Breakdown delivers full 2x Asian box height target at {tp}." },
            },
        ],
    },
    "supply-demand-flip": {
        steps: [
            {
                id: "htf-zone", barIdx: 7, pauseMs: 800,
                primary: { shortLabel: "1. Demand Base", title: "Active H1/H4 Demand Holds First", caption: "Buyers bounce once off Demand before heavy selling breaks through it." },
                mirrored: { shortLabel: "1. Supply Base", title: "Active H1/H4 Supply Holds First", caption: "Sellers drop once off Supply before heavy buying breaks through it." },
            },
            {
                id: "marubozu-break", barIdx: 14, pauseMs: 950,
                primary: { shortLabel: "2. Strong Break", title: "Full-Body Candle Breaks Demand", caption: "Big bearish candle closes below Demand and turns trend bearish." },
                mirrored: { shortLabel: "2. Strong Break", title: "Full-Body Candle Breaks Supply", caption: "Big bullish candle closes above Supply and turns trend bullish." },
            },
            {
                id: "flip-zone", barIdx: 19, pauseMs: 850,
                primary: { shortLabel: "3. Flip Zone (Sell)", title: "Broken Demand Flips to Sell Zone", caption: "Trapped buyers wait to exit at breakeven; Sell Limit sits at {entry}." },
                mirrored: { shortLabel: "3. Flip Zone (Buy)", title: "Broken Supply Flips to Buy Zone", caption: "Trapped sellers wait to exit at breakeven; Buy Limit sits at {entry}." },
            },
            {
                id: "flip-fill", barIdx: 25, pauseMs: 1100,
                primary: { shortLabel: "4. Flip Zone Sell", title: "Short Filled at Flip Zone ({entry})", caption: "First retest touches Flip Zone edge with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
                mirrored: { shortLabel: "4. Flip Zone Buy", title: "Long Filled at Flip Zone ({entry})", caption: "First retest touches Flip Zone edge with {slPips} pips SL ({sl}) and {tpPips} pips TP." },
            },
            {
                id: "tp-hit", barIdx: 35, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Clean rejection drops into the opposite H1 Demand zone at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Clean bounce rallies into the opposite H1 Supply zone at {tp}." },
            },
        ],
    },
    "volume-profile-poc": {
        levelLineRevealBars: { 0: 3 },
        levelBadgeRevealBars: { 0: 3 },
        steps: [
            {
                id: "map-vp", barIdx: 6, pauseMs: 800,
                primary: { shortLabel: "1. Map VAL / POC", title: "Mark VAH, VAL & Daily POC", caption: "VAH top, VAL bottom, and middle POC ({tp}) frame the session range." },
                mirrored: { shortLabel: "1. Map VAH / POC", title: "Mark VAH, VAL & Daily POC", caption: "VAH top, VAL bottom, and middle POC ({tp}) frame the session range." },
            },
            {
                id: "skip-poc", barIdx: 14, pauseMs: 850,
                primary: { shortLabel: "2. Skip Middle POC", title: "Skip Sideways Trades Near Daily POC", caption: "Price moves sideways around the middle POC line — wait at the outer VAL edge." },
                mirrored: { shortLabel: "2. Skip Middle POC", title: "Skip Sideways Trades Near Daily POC", caption: "Price moves sideways around the middle POC line — wait at the outer VAH edge." },
            },
            {
                id: "approach-va", barIdx: 19, pauseMs: 850,
                primary: { shortLabel: "3. VAL + Base Buy", title: "Price Drops Into VAL + Base Buy", caption: "VAL outer edge lines up with fresh M15 Demand at {entry}." },
                mirrored: { shortLabel: "3. VAH + Base Sell", title: "Price Climbs Into VAH + Base Sell", caption: "VAH outer edge lines up with fresh M15 Supply at {entry}." },
            },
            {
                id: "va-fill", barIdx: 21, pauseMs: 1100,
                primary: { shortLabel: "4. VAL Edge Buy", title: "Long Filled at VAL + Base ({entry})", caption: "Outer boundary bounce triggers Long with {slPips} pips SL ({sl}) targeting POC." },
                mirrored: { shortLabel: "4. VAH Edge Sell", title: "Short Filled at VAH + Base ({entry})", caption: "Outer boundary rejection triggers Short with {slPips} pips SL ({sl}) targeting POC." },
            },
            {
                id: "poc-hit", barIdx: 37, pauseMs: 1100,
                primary: { shortLabel: "5. POC Hit (+{tpPips} pips)", title: "Daily POC Target Hit (+{tpPips} Pips)", caption: "Price reverses cleanly back up to fair-value Daily POC at {tp}." },
                mirrored: { shortLabel: "5. POC Hit (+{tpPips} pips)", title: "Daily POC Target Hit (+{tpPips} Pips)", caption: "Price reverses cleanly back down to fair-value Daily POC at {tp}." },
            },
        ],
    },
    "split-tp-be": {
        levelLineRevealBars: { 0: 12, 1: 12, 2: 12 },
        levelBadgeRevealBars: { 0: 12, 1: 15, 2: 21 },
        steps: [
            {
                id: "risk-check", barIdx: 10, pauseMs: 800,
                primary: { shortLabel: "1. Risk <= 1.5%", title: "Confirm Combined Risk <= 1.5%", caption: "Verify total risk across all 3 split MT5 tickets stays under 1.5%." },
                mirrored: { shortLabel: "1. Risk <= 1.5%", title: "Confirm Combined Risk <= 1.5%", caption: "Verify total risk across all 3 split MT5 tickets stays under 1.5%." },
            },
            {
                id: "split-orders", barIdx: 12, pauseMs: 950,
                primary: { shortLabel: "2. 3 Split Orders", title: "Long Split 33% / 33% / 33% ({entry})", caption: "Three equal orders fill at {entry} with {slPips} pips SL ({sl}) and 3 TP targets." },
                mirrored: { shortLabel: "2. 3 Split Orders", title: "Short Split 33% / 33% / 33% ({entry})", caption: "Three equal orders fill at {entry} with {slPips} pips SL ({sl}) and 3 TP targets." },
            },
            {
                id: "tp1-auto-be", barIdx: 15, pauseMs: 950,
                primary: { shortLabel: "3. TP1 + Breakeven", title: "TP1 (+48 pips) Moves Stops to Breakeven", caption: "Order #1 locks in +48 pips; remaining 67% volume moves risk-free to breakeven." },
                mirrored: { shortLabel: "3. TP1 + Breakeven", title: "TP1 (+48 pips) Moves Stops to Breakeven", caption: "Order #1 locks in +48 pips; remaining 67% volume moves risk-free to breakeven." },
            },
            {
                id: "tp2-banked", barIdx: 21, pauseMs: 950,
                primary: { shortLabel: "4. TP2 Closed", title: "TP2 (+96 pips) Locks Core Profit", caption: "Order #2 takes +96 pips while the final 33% order moves toward TP3 ({tp})." },
                mirrored: { shortLabel: "4. TP2 Closed", title: "TP2 (+96 pips) Locks Core Profit", caption: "Order #2 takes +96 pips while the final 33% order moves toward TP3 ({tp})." },
            },
            {
                id: "tp3-hit", barIdx: 35, pauseMs: 1100,
                primary: { shortLabel: "5. TP3 Hit (+{tpPips} pips)", title: "Full 3-Target Profit (+{tpPips} Pips)", caption: "Final order reaches TP3 at {tp} on a completely risk-free hold." },
                mirrored: { shortLabel: "5. TP3 Hit (+{tpPips} pips)", title: "Full 3-Target Profit (+{tpPips} Pips)", caption: "Final order reaches TP3 at {tp} on a completely risk-free hold." },
            },
        ],
    },
    "htf-storyline-ltf-rejection": {
        levelLineRevealBars: { 0: 8 },
        levelBadgeRevealBars: { 0: 8 },
        steps: [
            {
                id: "h4-storyline", barIdx: 7, pauseMs: 800,
                primary: { shortLabel: "1. H4 Map", title: "Map Base Buy (H4) to H4 Target", caption: "Higher-timeframe map connects Fresh H4 Support to upper target ({tp})." },
                mirrored: { shortLabel: "1. H4 Map", title: "Map Base Sell (H4) to H4 Target", caption: "Higher-timeframe map connects Fresh H4 Resistance to lower target ({tp})." },
            },
            {
                id: "midrange-wait", barIdx: 14, pauseMs: 850,
                primary: { shortLabel: "2. Wait at Alert", title: "Do Not Enter Mid-Range — Wait for Touch", caption: "Skip messy trades in the middle while price drifts toward H4 Support." },
                mirrored: { shortLabel: "2. Wait at Alert", title: "Do Not Enter Mid-Range — Wait for Touch", caption: "Skip messy trades in the middle while price drifts toward H4 Resistance." },
            },
            {
                id: "h4-tap", barIdx: 19, pauseMs: 900,
                primary: { shortLabel: "3. H4 Zone Touch", title: "Alert Fires at Fresh H4 Base Buy", caption: "Switch to M15/M5 on touch and wait for a closed rejection candle." },
                mirrored: { shortLabel: "3. H4 Zone Touch", title: "Alert Fires at Fresh H4 Base Sell", caption: "Switch to M15/M5 on touch and wait for a closed rejection candle." },
            },
            {
                id: "ltf-rejection", barIdx: 20, pauseMs: 1100,
                primary: { shortLabel: "4. Pinbar Buy", title: "Closed M15 Rejection Triggers Long ({entry})", caption: "Pinbar/Engulfing close enters Long with {slPips} pips SL ({sl}) aiming at {tp}." },
                mirrored: { shortLabel: "4. Pinbar Sell", title: "Closed M15 Rejection Triggers Short ({entry})", caption: "Pinbar/Engulfing close enters Short with {slPips} pips SL ({sl}) aiming at {tp}." },
            },
            {
                id: "tp-hit", barIdx: 37, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "H4 Target Reached (+{tpPips} Pips)", caption: "Price travels cleanly from Base Buy (H4) to opposite H4 Target at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "H4 Target Reached (+{tpPips} Pips)", caption: "Price travels cleanly from Base Sell (H4) to opposite H4 Target at {tp}." },
            },
        ],
    },
    "gold-spread-buffer": {
        levelLineRevealBars: { 0: 9, 1: 20 },
        levelBadgeRevealBars: { 0: 9, 1: 20 },
        steps: [
            {
                id: "rollover-wick", barIdx: 8, pauseMs: 800,
                primary: { shortLabel: "1. Rollover Wick", title: "Rollover Wick Low Marked", caption: "Wide Gold spread spikes leave a clear reference low before bounce." },
                mirrored: { shortLabel: "1. Rollover Wick", title: "Rollover Wick High Marked", caption: "Wide Gold spread spikes leave a clear reference high before drop." },
            },
            {
                id: "bounce-leg", barIdx: 15, pauseMs: 850,
                primary: { shortLabel: "2. Bounce Leg", title: "Buyers Lift Off Support", caption: "Initial rally confirms buyers ahead of the second retest." },
                mirrored: { shortLabel: "2. Bounce Leg", title: "Sellers Drop Off Resistance", caption: "Initial drop confirms sellers ahead of the second retest." },
            },
            {
                id: "spread-buffer", barIdx: 20, pauseMs: 900,
                primary: { shortLabel: "3. Spread Buffer", title: "+24 pips Spread Buffer Protects SL", caption: "Retest wicks down to the old low without hitting your buffered SL at {sl}." },
                mirrored: { shortLabel: "3. Spread Buffer", title: "+24 pips Spread Buffer Protects SL", caption: "Retest wicks up to the old high without hitting your buffered SL at {sl}." },
            },
            {
                id: "buffered-entry", barIdx: 21, pauseMs: 1100,
                primary: { shortLabel: "4. Buffered Buy", title: "Long Confirmed With +24 pips SL ({entry})", caption: "Buffered stop ({sl}) survives spread spikes; entry aims at {tpPips} pips TP ({tp})." },
                mirrored: { shortLabel: "4. Buffered Sell", title: "Short Confirmed With +24 pips SL ({entry})", caption: "Buffered stop ({sl}) survives spread spikes; entry aims at {tpPips} pips TP ({tp})." },
            },
            {
                id: "tp-hit", barIdx: 37, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Protected trade runs cleanly to full target at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips} pips)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Protected trade runs cleanly to full target at {tp}." },
            },
        ],
    },
};
