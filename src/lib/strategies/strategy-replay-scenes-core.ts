import type { SceneReplayConfig } from "./strategy-replay-types";

export const CORE_SCENE_REPLAY_CONFIGS: Record<
    | "choch-retest"
    | "three-tier"
    | "pending-snr"
    | "post-dump-flip"
    | "msnr-qml"
    | "snr-above-bos"
    | "bb-snr-touch"
    | "bb-snr-wick-rejection"
    | "fib-ote"
    | "liquidity-sweep"
    | "rare-snr-gap-doji"
    | "engulfing-411",
    SceneReplayConfig
> = {
    "choch-retest": {
        levelLineRevealBars: { 0: 16, 1: 25 },
        levelBadgeRevealBars: { 0: 24, 1: 25 },
        steps: [
            {
                id: "hh-peak", barIdx: 11, pauseMs: 850,
                primary: { shortLabel: "1. HH High", title: "Higher High Peak ($3,652.60)", caption: "Buyers form a fresh HH swing peak after an extended push up." },
                mirrored: { shortLabel: "1. LL Low", title: "Lower Low Valley ($3,627.40)", caption: "Sellers form a fresh LL swing low after an extended push down." },
            },
            {
                id: "final-hl-lh", barIdx: 21, activeFromBar: 16, pauseMs: 850,
                primary: { shortLabel: "2. Final HL & LH", title: "Final HL & LH Forming ({entry} Open)", caption: "Price sets Final HL ($3,640.00), then stalls lower at LH ($3,649.00)." },
                mirrored: { shortLabel: "2. Final LH & HL", title: "Final LH & HL Forming ({entry} Open)", caption: "Price sets Final LH ($3,640.00), then bounces higher at HL ($3,631.00)." },
            },
            {
                id: "choch-break", barIdx: 24, pauseMs: 950,
                primary: { shortLabel: "3. CHoCH Break", title: "CHoCH Body Close Below $3,640.00", caption: "A strong red candle closes below Final HL, confirming bearish CHoCH." },
                mirrored: { shortLabel: "3. CHoCH Break", title: "CHoCH Body Close Above $3,640.00", caption: "A strong green candle closes above Final LH, confirming bullish CHoCH." },
            },
            {
                id: "lh-open-entry", barIdx: 34, pauseMs: 1100,
                primary: { shortLabel: "4. LH Open Entry", title: "Short Filled at LH Open ({entry})", caption: "Pullback touches LH Open with {slPips}p SL ({sl}) and {tpPips}p TP ({tp})." },
                mirrored: { shortLabel: "4. HL Open Level", title: "Long Filled at HL Open ({entry})", caption: "Pullback touches HL Open with {slPips}p SL ({sl}) and {tpPips}p TP ({tp})." },
            },
            {
                id: "tp-hit", barIdx: 41, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Sellers drop cleanly to hit full 1:{rr} TP at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Buyers rally cleanly to hit full 1:{rr} TP at {tp}." },
            },
        ],
    },
    "three-tier": {
        levelLineRevealBars: { 0: 14, 1: 22, 2: 22, 3: 22 },
        levelBadgeRevealBars: { 0: 21, 3: 22 },
        steps: [
            {
                id: "h1-trend", barIdx: 8, pauseMs: 800,
                primary: { shortLabel: "1. H1 Buy Trend", title: "H1 Direction = BUY", caption: "Main H1 trend is pushing up before pausing for an M5 pullback." },
                mirrored: { shortLabel: "1. H1 Sell Trend", title: "H1 Direction = SELL", caption: "Main H1 trend is pushing down before pausing for an M5 pullback." },
            },
            {
                id: "pullback-pool", barIdx: 14, pauseMs: 850,
                primary: { shortLabel: "2. Pullback High", title: "Mark Last M5 Pullback High", caption: "Counter-trend sellers leave a clear M5 swing high right above price." },
                mirrored: { shortLabel: "2. Pullback Low", title: "Mark Last M5 Pullback Low", caption: "Counter-trend buyers leave a clear M5 swing low right below price." },
            },
            {
                id: "choch-tiers", barIdx: 21, pauseMs: 950,
                primary: { shortLabel: "3. M5 Break & Base", title: "M5 Body Break Locks Base 1, 2, 3", caption: "Strong green candle closes above the pullback high, locking the Buy Base." },
                mirrored: { shortLabel: "3. M5 Break & Base", title: "M5 Body Break Locks Base 1, 2, 3", caption: "Strong red candle closes below the pullback low, locking the Sell Base." },
            },
            {
                id: "tier1-entry", barIdx: 31, pauseMs: 1100,
                primary: { shortLabel: "4. Base 1 Buy", title: "Long Filled at Base Level 1 ({entry})", caption: "Pullback touches Base Level 1 with {slPips}p SL ({sl}) behind Level 3 and {tpPips}p TP." },
                mirrored: { shortLabel: "4. Base 1 Sell", title: "Short Filled at Base Level 1 ({entry})", caption: "Pullback touches Base Level 1 with {slPips}p SL ({sl}) behind Level 3 and {tpPips}p TP." },
            },
            {
                id: "tp-hit", barIdx: 41, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "H1 uptrend continues cleanly to clear full 1:{rr} target at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "H1 downtrend continues cleanly to clear full 1:{rr} target at {tp}." },
            },
        ],
    },
    "pending-snr": {
        levelLineRevealBars: { 0: 9 },
        levelBadgeRevealBars: { 0: 9 },
        steps: [
            {
                id: "base-candle", barIdx: 7, pauseMs: 800,
                primary: { shortLabel: "1. Base Candle", title: "Small Base Candle Forms ({entry})", caption: "A small red candle stalls briefly before buyers push strongly upward." },
                mirrored: { shortLabel: "1. Base Candle", title: "Small Base Candle Forms ({entry})", caption: "A small green candle stalls briefly before sellers push strongly downward." },
            },
            {
                id: "impulse-launch", barIdx: 10, pauseMs: 900,
                primary: { shortLabel: "2. Strong Push", title: "Strong Push Locks Fresh S/R Line", caption: "Big green candles engulf the base candle, locking a Fresh line at {entry}." },
                mirrored: { shortLabel: "2. Strong Push", title: "Strong Push Locks Fresh S/R Line", caption: "Big red candles engulf the base candle, locking a Fresh line at {entry}." },
            },
            {
                id: "fresh-approach", barIdx: 18, pauseMs: 850,
                primary: { shortLabel: "3. Untouched Wait", title: "Buy Limit Waits at Fresh 1st-Touch Line", caption: "Price pulls back toward the untouched {entry} line for its first touch." },
                mirrored: { shortLabel: "3. Untouched Wait", title: "Sell Limit Waits at Fresh 1st-Touch Line", caption: "Price pulls back toward the untouched {entry} line for its first touch." },
            },
            {
                id: "first-touch-fill", barIdx: 25, pauseMs: 1100,
                primary: { shortLabel: "4. 1st-Touch Buy", title: "Long Filled at Fresh S/R ({entry})", caption: "First touch hits exact Open ({entry}) with {slPips}p SL ({sl}) and {tpPips}p TP." },
                mirrored: { shortLabel: "4. 1st-Touch Sell", title: "Short Filled at Fresh S/R ({entry})", caption: "First touch hits exact Open ({entry}) with {slPips}p SL ({sl}) and {tpPips}p TP." },
            },
            {
                id: "tp-hit", barIdx: 39, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Clean first-touch bounce rallies directly into TP at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Clean first-touch drop sells off directly into TP at {tp}." },
            },
        ],
    },
    "post-dump-flip": {
        steps: [
            {
                id: "support-cap", barIdx: 7, pauseMs: 800,
                primary: { shortLabel: "1. Support Floor", title: "Active Intraday Support Floor", caption: "Buyers bounce price off the same intraday floor several times." },
                mirrored: { shortLabel: "1. Resistance Cap", title: "Active Intraday Resistance Ceiling", caption: "Sellers reject price off the same intraday ceiling several times." },
            },
            {
                id: "momentum-break", barIdx: 13, pauseMs: 900,
                primary: { shortLabel: "2. Sharp Break", title: "Heavy Sell Candle Breaks Support", caption: "Strong bearish volume cuts below support — never buy falling breaks." },
                mirrored: { shortLabel: "2. Sharp Break", title: "Heavy Buy Candle Breaks Resistance", caption: "Strong bullish volume cuts above resistance — never short rising breaks." },
            },
            {
                id: "flip-armed", barIdx: 18, pauseMs: 850,
                primary: { shortLabel: "3. Flip Zone Set", title: "Broken Support Becomes Sell Zone", caption: "Wait patiently for price to pull up and retest the broken floor at {entry}." },
                mirrored: { shortLabel: "3. Flip Zone Set", title: "Broken Resistance Becomes Buy Zone", caption: "Wait patiently for price to pull down and retest the broken ceiling at {entry}." },
            },
            {
                id: "flip-retest", barIdx: 23, pauseMs: 1100,
                primary: { shortLabel: "4. Retest Sell", title: "Short Filled at Flip Zone ({entry})", caption: "First retest stalls at flipped resistance with {slPips}p SL ({sl}) and {tpPips}p TP." },
                mirrored: { shortLabel: "4. Retest Buy", title: "Long Filled at Flip Zone ({entry})", caption: "First retest holds at flipped support with {slPips}p SL ({sl}) and {tpPips}p TP." },
            },
            {
                id: "tp-hit", barIdx: 37, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Selling momentum resumes down into untested lower wicks at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Buying momentum resumes up into untested upper wicks at {tp}." },
            },
        ],
    },
    "msnr-qml": {
        levelLineRevealBars: { 0: 19 },
        levelBadgeRevealBars: { 0: 19 },
        steps: [
            {
                id: "left-shoulder", barIdx: 5, pauseMs: 800,
                primary: { shortLabel: "1. Left Shoulder", title: "Line-Chart Left Shoulder ({entry})", caption: "Clean candle-body peak on Line Chart marks the QML Sell Line." },
                mirrored: { shortLabel: "1. Left Shoulder", title: "Line-Chart Left Shoulder ({entry})", caption: "Clean candle-body valley on Line Chart marks the QML Buy Line." },
            },
            {
                id: "qml-head", barIdx: 15, pauseMs: 850,
                primary: { shortLabel: "2. Head Stop Sweep", title: "Head Sweeps Stops Above Left Shoulder", caption: "Price spikes above Left Shoulder to clear buyer stops, then reverses." },
                mirrored: { shortLabel: "2. Head Stop Sweep", title: "Head Sweeps Stops Below Left Shoulder", caption: "Price dips below Left Shoulder to clear seller stops, then reverses." },
            },
            {
                id: "body-break", barIdx: 20, pauseMs: 950,
                primary: { shortLabel: "3. Body Break", title: "Neckline Break Locks QML Sell Line", caption: "Strong red close breaks the neckline; Sell Limit waits at {entry}." },
                mirrored: { shortLabel: "3. Body Break", title: "Neckline Break Locks QML Buy Line", caption: "Strong green close breaks the neckline; Buy Limit waits at {entry}." },
            },
            {
                id: "qml-fill", barIdx: 30, pauseMs: 1100,
                primary: { shortLabel: "4. QML Sell Fill", title: "Short Filled at QML Body Line ({entry})", caption: "Right Shoulder touches exact LS body with {slPips}p SL ({sl}) and {tpPips}p TP." },
                mirrored: { shortLabel: "4. QML Buy Fill", title: "Long Filled at QML Body Line ({entry})", caption: "Right Shoulder touches exact LS body with {slPips}p SL ({sl}) and {tpPips}p TP." },
            },
            {
                id: "tp-hit", barIdx: 39, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Price drops cleanly to the next opposite H1/H4 body level at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Price rallies cleanly to the next opposite H1/H4 body level at {tp}." },
            },
        ],
    },
    "snr-above-bos": {
        levelLineRevealBars: { 0: 2 },
        levelBadgeRevealBars: { 0: 9 },
        steps: [
            {
                id: "sideways-base", barIdx: 7, pauseMs: 800,
                primary: { shortLabel: "1. Base Above", title: "Fresh Supply Base Forms Above", caption: "A tight sideways sell base builds before price drops through support." },
                mirrored: { shortLabel: "1. Base Below", title: "Fresh Demand Base Forms Below", caption: "A tight sideways buy base builds before price rallies through resistance." },
            },
            {
                id: "bos-break", barIdx: 9, pauseMs: 900,
                primary: { shortLabel: "2. BOS Break", title: "Bearish Break of Structure (BOS)", caption: "Strong red candle closes below support while upper supply base stays untouched." },
                mirrored: { shortLabel: "2. BOS Break", title: "Bullish Break of Structure (BOS)", caption: "Strong green candle closes above resistance while lower demand base stays untouched." },
            },
            {
                id: "skip-bos", barIdx: 15, pauseMs: 850,
                primary: { shortLabel: "3. Skip First Line", title: "Skip Early Shorts at the BOS Line", caption: "Price climbs back past BOS toward the fresher Base Sell zone at {entry}." },
                mirrored: { shortLabel: "3. Skip First Line", title: "Skip Early Longs at the BOS Line", caption: "Price drops back below BOS toward the fresher Base Buy zone at {entry}." },
            },
            {
                id: "upper-snr-fill", barIdx: 21, pauseMs: 1100,
                primary: { shortLabel: "4. Base Sell Fill", title: "Short Filled Beyond BOS ({entry})", caption: "Deep pullback touches upper sideways base with {slPips}p SL ({sl}) and {tpPips}p TP." },
                mirrored: { shortLabel: "4. Base Buy Fill", title: "Long Filled Beyond BOS ({entry})", caption: "Deep pullback touches lower sideways base with {slPips}p SL ({sl}) and {tpPips}p TP." },
            },
            {
                id: "tp-hit", barIdx: 37, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Fresh supply pushes a clean 1:{rr} selloff down to {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Fresh demand pushes a clean 1:{rr} rally up to {tp}." },
            },
        ],
    },
    "bb-snr-touch": {
        levelLineRevealBars: { 0: 4 },
        levelBadgeRevealBars: { 0: 6 },
        steps: [
            {
                id: "premark-snr", barIdx: 6, pauseMs: 800,
                primary: { shortLabel: "1. Mark Fresh S/R", title: "Untouched H1/H4 Resistance Marked", caption: "Draw one clean Fresh resistance line above current sideways movement." },
                mirrored: { shortLabel: "1. Mark Fresh S/R", title: "Untouched H1/H4 Support Marked", caption: "Draw one clean Fresh support line below current sideways movement." },
            },
            {
                id: "band-expansion", barIdx: 15, pauseMs: 850,
                primary: { shortLabel: "2. Push to Upper BB", title: "Price Climbs Toward Upper BB (20,2)", caption: "Buying pushes candles up into the stretched outer Bollinger Band." },
                mirrored: { shortLabel: "2. Push to Lower BB", title: "Price Drops Toward Lower BB (20,2)", caption: "Selling pushes candles down into the stretched outer Bollinger Band." },
            },
            {
                id: "snr-approach", barIdx: 21, pauseMs: 850,
                primary: { shortLabel: "3. BB Meets S/R", title: "Upper Band Lines Up With Fresh S/R", caption: "Upper Bollinger Band lines up with Fresh Resistance at {entry} — ready to sell." },
                mirrored: { shortLabel: "3. BB Meets S/R", title: "Lower Band Lines Up With Fresh S/R", caption: "Lower Bollinger Band lines up with Fresh Support at {entry} — ready to buy." },
            },
            {
                id: "bb-snr-fill", barIdx: 23, pauseMs: 1100,
                primary: { shortLabel: "4. BB + S/R Sell", title: "Short Filled at Upper BB + S/R ({entry})", caption: "Two-signal touch fills Short with {slPips}p SL ({sl}) aiming for 20 SMA ({tp})." },
                mirrored: { shortLabel: "4. BB + S/R Buy", title: "Long Filled at Lower BB + S/R ({entry})", caption: "Two-signal touch fills Long with {slPips}p SL ({sl}) aiming for 20 SMA ({tp})." },
            },
            {
                id: "tp-hit", barIdx: 45, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "20 SMA Middle Band Reached (+{tpPips}p)", caption: "Overstretched price moves cleanly back to the 20 SMA target at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "20 SMA Middle Band Reached (+{tpPips}p)", caption: "Overstretched price bounces cleanly back to the 20 SMA target at {tp}." },
            },
        ],
    },
    "bb-snr-wick-rejection": {
        levelLineRevealBars: { 0: 4 },
        levelBadgeRevealBars: { 0: 7 },
        steps: [
            {
                id: "h4-trend", barIdx: 9, pauseMs: 800,
                primary: { shortLabel: "1. H4 Sell Trend", title: "H4 / H1 Direction = SELL", caption: "Clear lower highs and lower lows set bearish bias before waiting for pullbacks." },
                mirrored: { shortLabel: "1. H4 Buy Trend", title: "H4 / H1 Direction = BUY", caption: "Clear higher highs and higher lows set bullish bias before waiting for pullbacks." },
            },
            {
                id: "band-pullback", barIdx: 19, pauseMs: 850,
                primary: { shortLabel: "2. Pullback to BB", title: "Pullback Climbs Into BB + S/R Zone", caption: "Price bounces against the H4 downtrend into S/R and the Upper Band." },
                mirrored: { shortLabel: "2. Pullback to BB", title: "Pullback Drops Into BB + S/R Zone", caption: "Price dips against the H4 uptrend into S/R and the Lower Band." },
            },
            {
                id: "rejection-wick", barIdx: 22, pauseMs: 950,
                primary: { shortLabel: "3. Pinbar Reject", title: "Closed Pinbar Wick Spikes Outside Band", caption: "Long upper wick pokes above the outer band and closes firmly back inside." },
                mirrored: { shortLabel: "3. Pinbar Reject", title: "Closed Pinbar Wick Spikes Outside Band", caption: "Long lower wick pokes below the outer band and closes firmly back inside." },
            },
            {
                id: "close-entry", barIdx: 23, pauseMs: 1100,
                primary: { shortLabel: "4. Close Sell", title: "Short Confirmed After Pinbar ({entry})", caption: "Closed rejection enters Short with {slPips}p SL ({sl}) above wick tip and {tpPips}p TP." },
                mirrored: { shortLabel: "4. Close Buy", title: "Long Confirmed After Pinbar ({entry})", caption: "Closed rejection enters Long with {slPips}p SL ({sl}) below wick tip and {tpPips}p TP." },
            },
            {
                id: "tp-hit", barIdx: 45, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Main H4 downtrend resumes sharply to hit full TP at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Main H4 uptrend resumes sharply to hit full TP at {tp}." },
            },
        ],
    },
    "fib-ote": {
        levelLineRevealBars: { 0: 6 },
        levelBadgeRevealBars: { 0: 14 },
        steps: [
            {
                id: "swing-one", barIdx: 10, pauseMs: 800,
                primary: { shortLabel: "1. Swing 1.00", title: "Swing High Sets Fib 1.00", caption: "Buyers form the top swing high just before losing control." },
                mirrored: { shortLabel: "1. Swing 1.00", title: "Swing Low Sets Fib 1.00", caption: "Sellers form the bottom swing low just before losing control." },
            },
            {
                id: "choch-break", barIdx: 14, pauseMs: 900,
                primary: { shortLabel: "2. CHoCH Break", title: "Body-Close CHoCH Confirms Reversal", caption: "Red candle body breaks below Final HL, turning trend direction bearish." },
                mirrored: { shortLabel: "2. CHoCH Break", title: "Body-Close CHoCH Confirms Reversal", caption: "Green candle body breaks above Final LH, turning trend direction bullish." },
            },
            {
                id: "pull-fib", barIdx: 19, pauseMs: 900,
                primary: { shortLabel: "3. Pull Fib 1–0", title: "Fib 0.00 Set at Breakdown Low", caption: "Pulling Fib 1.00 to 0.00 frames the 0.62–0.79 pullback zone at {entry}." },
                mirrored: { shortLabel: "3. Pull Fib 1–0", title: "Fib 0.00 Set at Breakout High", caption: "Pulling Fib 1.00 to 0.00 frames the 0.62–0.79 pullback zone at {entry}." },
            },
            {
                id: "ote-fill", barIdx: 28, pauseMs: 1100,
                primary: { shortLabel: "4. Fib Limit Sell", title: "Short Filled Inside Fib 0.62–0.79 ({entry})", caption: "Deep pullback touches Fib zone with tight {slPips}p SL ({sl}) above 0.886." },
                mirrored: { shortLabel: "4. Fib Limit Buy", title: "Long Filled Inside Fib 0.62–0.79 ({entry})", caption: "Deep pullback touches Fib zone with tight {slPips}p SL ({sl}) below 0.886." },
            },
            {
                id: "tp-hit", barIdx: 39, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Price drops cleanly back to Fib 0.00 swing low at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Price rallies cleanly back to Fib 0.00 swing high at {tp}." },
            },
        ],
    },
    "liquidity-sweep": {
        levelLineRevealBars: { 0: 8, 1: 11 },
        levelBadgeRevealBars: { 0: 14 },
        steps: [
            {
                id: "primary-trend", barIdx: 5, pauseMs: 800,
                primary: { shortLabel: "1. Sell Trend", title: "Main Bearish Trend Pauses", caption: "A clean H1 downtrend slows down into a sideways range." },
                mirrored: { shortLabel: "1. Buy Trend", title: "Main Bullish Trend Pauses", caption: "A clean H1 uptrend slows down into a sideways range." },
            },
            {
                id: "swing-liq", barIdx: 15, pauseMs: 850,
                primary: { shortLabel: "2. Equal Highs", title: "Equal Range Highs Build Liquidity", caption: "Repeated equal highs build a clear liquidity level above resistance." },
                mirrored: { shortLabel: "2. Equal Lows", title: "Equal Range Lows Build Liquidity", caption: "Repeated equal lows build a clear liquidity level below support." },
            },
            {
                id: "wick-sweep", barIdx: 26, pauseMs: 950,
                primary: { shortLabel: "3. Liquidity Sweep", title: "Wick Sweeps Liquidity & Closes Inside", caption: "Sharp spike sweeps liquidity above resistance then closes back inside the box." },
                mirrored: { shortLabel: "3. Liquidity Sweep", title: "Wick Sweeps Liquidity & Closes Inside", caption: "Sharp spike sweeps liquidity below support then closes back inside the box." },
            },
            {
                id: "reclaim-entry", barIdx: 27, pauseMs: 1100,
                primary: { shortLabel: "4. Reclaim Sell", title: "Short Confirmed After Sweep ({entry})", caption: "Reclaim triggers Short with {slPips}p SL ({sl}) above sweep wick and {tpPips}p TP." },
                mirrored: { shortLabel: "4. Reclaim Buy", title: "Long Confirmed After Sweep ({entry})", caption: "Reclaim triggers Long with {slPips}p SL ({sl}) below sweep wick and {tpPips}p TP." },
            },
            {
                id: "tp-hit", barIdx: 41, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Downtrend accelerates through opposite range liquidity at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Uptrend accelerates through opposite range liquidity at {tp}." },
            },
        ],
    },
    "rare-snr-gap-doji": {
        levelLineRevealBars: { 0: 5 },
        levelBadgeRevealBars: { 0: 8 },
        steps: [
            {
                id: "doji-base", barIdx: 4, pauseMs: 800,
                primary: { shortLabel: "1. Doji Base", title: "Bullish Leg Prints Hidden Doji Base", caption: "Buyers pause for one tight Doji candle mid-rally before pushing to the swing high." },
                mirrored: { shortLabel: "1. Doji Base", title: "Bearish Leg Prints Hidden Doji Base", caption: "Sellers pause for one tight Doji candle mid-drop before pushing to the swing low." },
            },
            {
                id: "flip-break", barIdx: 8, pauseMs: 900,
                primary: { shortLabel: "2. Flip Break", title: "Strong Breakdown Flips Doji to Sell Zone", caption: "Heavy red candles break straight through the Doji base, flipping it into resistance." },
                mirrored: { shortLabel: "2. Flip Break", title: "Strong Breakout Flips Doji to Buy Zone", caption: "Strong green candles break straight through the Doji base, flipping it into support." },
            },
            {
                id: "hard-sl-guard", barIdx: 14, pauseMs: 850,
                primary: { shortLabel: "3. Max SL Line", title: "Hard Max SL Set Beyond Swing High", caption: "Max SL line ({sl}) marks exact cutoff — exit if a body closes above." },
                mirrored: { shortLabel: "3. Max SL Line", title: "Hard Max SL Set Beyond Swing Low", caption: "Max SL line ({sl}) marks exact cutoff — exit if a body closes below." },
            },
            {
                id: "flip-fill", barIdx: 20, pauseMs: 1100,
                primary: { shortLabel: "4. Doji Flip Sell", title: "Short Filled on Doji Flip ({entry})", caption: "Retest touches Doji Flip Zone with {slPips}p SL ({sl}) and {tpPips}p TP ({tp})." },
                mirrored: { shortLabel: "4. Doji Flip Buy", title: "Long Filled on Doji Flip ({entry})", caption: "Retest touches Doji Flip Zone with {slPips}p SL ({sl}) and {tpPips}p TP ({tp})." },
            },
            {
                id: "tp-hit", barIdx: 41, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Sellers hold below Max SL and finish full 1:{rr} TP at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Target Reached (+{tpPips} Pips)", caption: "Buyers hold above Max SL and finish full 1:{rr} TP at {tp}." },
            },
        ],
    },
    "engulfing-411": {
        levelLineRevealBars: { 0: 4, 1: 9 },
        levelBadgeRevealBars: { 0: 9, 1: 13 },
        steps: [
            {
                id: "engulfing-zone", barIdx: 6, pauseMs: 800,
                primary: { shortLabel: "1. Base Buy Zone", title: "Fresh Engulfing Base Buy Forms", caption: "Buyers engulf the base candle cleanly, setting a Fresh Demand zone." },
                mirrored: { shortLabel: "1. Base Sell Zone", title: "Fresh Engulfing Base Sell Forms", caption: "Sellers engulf the base candle cleanly, setting a Fresh Supply zone." },
            },
            {
                id: "bos-one", barIdx: 9, pauseMs: 850,
                primary: { shortLabel: "2. BOS #1 Break", title: "First Structure Break (BOS #1)", caption: "Rally closes above swing #1, confirming early buyer strength." },
                mirrored: { shortLabel: "2. BOS #1 Break", title: "First Structure Break (BOS #1)", caption: "Drop closes below swing #1, confirming early seller strength." },
            },
            {
                id: "bos-two", barIdx: 13, pauseMs: 900,
                primary: { shortLabel: "3. BOS #2 Break", title: "Dual-BOS Arms Pullback Limit", caption: "Second straight break confirms trend flow; Buy Limit waits at {entry}." },
                mirrored: { shortLabel: "3. BOS #2 Break", title: "Dual-BOS Arms Pullback Limit", caption: "Second straight break confirms trend flow; Sell Limit waits at {entry}." },
            },
            {
                id: "pullback-fill", barIdx: 26, pauseMs: 1100,
                primary: { shortLabel: "4. Base Pullback", title: "Long Filled at Base Buy ({entry})", caption: "Deep pullback touches Base Buy with {slPips}p SL ({sl}) and {tpPips}p TP." },
                mirrored: { shortLabel: "4. Base Pullback", title: "Short Filled at Base Sell ({entry})", caption: "Deep pullback touches Base Sell with {slPips}p SL ({sl}) and {tpPips}p TP." },
            },
            {
                id: "tp-hit", barIdx: 39, pauseMs: 1100,
                primary: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Swing Target (+{tpPips} Pips)", caption: "H4/D1 swing leg rallies cleanly to opposite target at {tp}." },
                mirrored: { shortLabel: "5. TP Hit (+{tpPips}p)", title: "1:{rr} Swing Target (+{tpPips} Pips)", caption: "H4/D1 swing leg drops cleanly to opposite target at {tp}." },
            },
        ],
    },
};
