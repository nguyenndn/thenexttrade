# GoldScalperNinja — SNR System (v3.00)

**Platform:** MetaTrader 5 (MQL5, 64-bit)  
**Product Slug:** `snr-system`  
**Version:** `3.00`  
**Copyright:** Copyright 2026, GoldScalperNinja (`https://goldscalperninja.com`)

---

## 1. Overview & Trading Philosophy

**GoldScalperNinja — SNR System v3.00** is a modular, institutional **5-Module Sniper Limit Grid** Expert Advisor built exclusively on **100% native broker OHLC price action and tick volume** (zero external signal APIs).

### Core Engineering Principles
- **Pure Sniper Limit Execution with Hard SL/TP:** Detects high-probability structural zones on closed candles and deploys precision `Buy Limit` and `Sell Limit` orders directly at institutional entry levels with hard broker-side Stop Loss and Take Profit targets.
- **Zero-Repainting Closed-Bar Integrity (`j >= 1`):** Every structural pivot, breakout, freshness check, FVG, Breaker Block, Supply & Demand origin, Quasimodo swing, and multi-timeframe bias evaluation operates strictly on closed bars (`shift >= 1`). Bar `0` (live forming candle) never causes signal flicker.
- **5 Independent Strategy Modules:** `MSNR`, `SMC/OTE`, `SNR`, `S&D`, and `QML` each run under dedicated magic numbers (`Base + 0` through `Base + 4`) and can be toggled live or in Visual Strategy Tester directly from the on-chart panel.
- **Cross-Asset Calibration:** Automatically normalizes digits, pip scale (`XAU`/`GOLD` 2-digit vs. 3-digit, 3/5-digit FX, crypto CFDs such as `BTCUSD`), tick value per price unit, broker stop/freeze levels, and wide-spread SL floors.

---

## 2. 5-Layer Modular Architecture & File Structure

Each layer has a single responsibility and communicates cleanly through typed contracts defined in `include/Defines.mqh`.

```text
GoldScalperNinja - SNR/
├── GoldScalperNinja_SNR.mq5        # Orchestrator: F7 inputs, TF auto-calibration, event hooks, OnTester
├── GSN SNR DOCUMENT.md             # Unified technical & user reference documentation
├── include/
│   ├── Defines.mqh                 # Shared enums, structs, POI flags, SRuntimeConfig, constants
│   ├── CoreEngine.mqh              # Layer 0: CNewBar, symbol/pip/tick-value math, filling & stop validation
│   ├── RiskManager.mqh             # Layer 1: Dynamic Risk-% sizing, exposure caps, O(1) cached Daily PnL
│   ├── RegimeFilter.mqh            # Layer 2: Per-TF CNewBar cached H4+H1 MTF Bias Matrix & Session VWAP
│   ├── SignalEngine.mqh            # Layer 3: 5 strategy modules, HTF caches, POI scoring, chart visuals
│   ├── TradeManager.mqh            # Layer 4: Self-contained CSnrTrade executor, dedup, pending hygiene
│   └── Analytics.mqh               # Layer 5: 600x414 Shadow Matrix Command Deck UI & deal summary
├── docs/                           # Reference PDFs and training media
└── tests/                          # 7 native MQL5 test scripts, 27-test pytest suite, compile scripts
```

External shared include: `MQL5/Include/GSN_EA_Telemetry.mqh` (keyless account authorization & farm telemetry sync).

### Module-to-Magic-Number Mapping
With default `InpMagicBase = 20260900` (`GSN_SNR_MAGIC_DEFAULT`), `CCoreEngine::IsOurMagic()` isolates all orders, positions, and closed deals strictly within `[Base .. Base + 4]` (`GSN_MODULE_COUNT = 5`):

| Index | Enum | Magic Offset | Default Magic | Order Comment Tag | Role |
|---:|---|---:|---:|---|---|
| `0` | `MODULE_MSNR` | `+0` | `20260900` | `GSN_MSNR` | Fresh SNR (`A/V/GAP/RBS/SBR`) + `H4/D1` HTF Confluence |
| `1` | `MODULE_OTE` | `+1` | `20260901` | `GSN_OTE` | SMC Order Block + `CHoCH/BOS` + OTE + FVG + ICT Breaker Blocks |
| `2` | `MODULE_SNR` | `+2` | `20260902` | `GSN_SNR` | Dynamic Swing S&R + Bollinger Confluence + Post-Sweep Rejection |
| `3` | `MODULE_SD` | `+3` | `20260903` | `GSN_SD` | Institutional Supply & Demand + Multi-TF S&D (`H1/H4/D1`) |
| `4` | `MODULE_QML` | `+4` | `20260904` | `GSN_QML` | 5-Point Quasimodo (Over-Under) Left-Shoulder Reversal |

---

## 3. The 5 Entry Strategies (Exact Detection Rules & Lifecycle)

All candle scans use `avgBody` = mean body size of the last 50 closed bars (`CalculateAverageBody`, floored at `2.0` pips). Confirmed 5-bar fractal swing highs/lows (`ExtractConfirmedSwings` / `ExtractSwingsFromRates`) start at bar index `6` so the right-side confirmation window `[i - 5 .. i - 1]` uses strictly closed bars (`>= 1`).

### Module 1: `MSNR` — Fresh SNR System (`MODULE_MSNR`, Default: `ON`)
Implemented in `CSignalEngine::ScanMsnrModule()`, `ValidateSellMsnrLifecycle()`, `ValidateBuyMsnrLifecycle()`, and `ScanHtfMsnrLevels()`.

- **Structural Patterns Detected (bars `3 .. copied - 4`):**
  - **Classical `A` Resistance (`MSNR_A_RESISTANCE`):** Bullish candle (`i+1`) followed by bearish candle (`i`), entry at body peak `MathMax(closePrev, openCurr)`, upper wick boundary `MathMax(highPrev, highCurr)`. Must exceed body extremes of 2 bars on both sides (`i+2, i+3` and `i-1, i-2`).
  - **Classical `V` Support (`MSNR_V_SUPPORT`):** Bearish candle (`i+1`) followed by bullish candle (`i`), entry at body valley `MathMin(closePrev, openCurr)`, lower wick boundary `MathMin(lowPrev, lowCurr)`. Must be below body extremes of 2 bars on both sides.
  - **GAP Decision Junction (`MSNR_GAP_LEVEL`):** Two same-direction displacement candles with Engulfing (`hasEG`), body `>= 1.15 * avgBody` (bar 1) or `>= 1.25 * avgBody` (bar 2), originating after an opposite candle or small pause (`bodyPrev2 < 0.75 * avgBody`). Entry at `openCurr`, zone `± 0.15 * avgBody`.
  - **Role-Reversal Flips (`MSNR_SBR_FLIP` / `MSNR_RBS_FLIP`):** An existing `V` Support / Bullish GAP broken downward by a decisive bearish close (`close < zoneLower - 0.15*avgBody`, body `>= 0.65*avgBody`) flips to **SBR** resistance; the symmetric upward break flips to **RBS** support.
  - **Engulfing Tag (`[EG]`):** `bodyCurr >= 1.05 * bodyPrev && bodyCurr >= 0.85 * avgBody`.
- **Calibrated Lifecycle & Freshness (`j = formIdx - 1` down to `1`):**
  - **Body Invalidation:** Any subsequent closed candle body closing beyond `zoneUpper + 0.15*avgBody` (Sell) or `zoneLower - 0.15*avgBody` (Buy) invalidates the level.
  - **Departure Requirement:** Price must move away cleanly (`high < level - 0.65*avgBody` or `close < level - 0.65*avgBody` for Sell; mirror for Buy) before subsequent wick retests count as touches.
  - **Touch Cap:** Intact `A/V/GAP` levels allow `maxAllowedTouches = hasEG ? 2 : 1` intact body-rejection touches; flipped `SBR/RBS` levels allow `<= 1` touch after breakout departure.
  - **Priority Scoring:** Freshness base `100` (0 touches) / `85` (1 touch) / `70` (2 touches) `+ 25` (`[EG]`) `+ 20` (HTF alignment) `- 0.1 * barIndex`.
- **Multi-TF `H4 / D1` HTF MSNR Confluence (`InpUseHtfMsnr = true`):** Dedicated `CNewBar` timers (`m_h4BarTimer`, `m_d1BarTimer`) cache up to `24` unbroken `H4` and `D1` `A/V/RBS/SBR` levels (rescanned only on HTF bar close), tag aligned LTF zones with `[H4]` / `[D1]` (`POI_HTF_MSNR`), and draw the nearest 2 `H4` and 2 `D1` reference rays on chart.

### Module 2: `SMC/OTE` + `ICT Breaker Blocks` (`MODULE_OTE`, Default: `ON`)
Implemented in `CSignalEngine::ScanChochOteModule()`, `EvaluateBreakerBlock()`, and `ScanBreakerBlocksFromRates()`.

- **CHoCH / BOS + Golden Pocket OTE (`0.618 – 0.786`) + FVG + Order Block:**
  - Scans confirmed 5-bar fractal swings (`m_swingHighBars` / `m_swingLowBars`) for an impulse leg (`legRange >= 2.5 * avgBody`) breaking prior swing structure by closed candle body (`rates[j].close < slPrice` for Bearish; `> shPrice` for Bullish).
  - Computes Fibonacci OTE retracement levels `0.618`, `0.705`, and `0.786`. Rejects any setup whose origin swing was closed through or whose `0.786` boundary was already breached on closed bars (`j >= 1`).
  - Scans the impulse leg for an overlapping Fair Value Gap (`gap >= MathMax(5 pips, 0.20 * avgBody)`). Primary entry uses the FVG boundary inside `[0.618 .. 0.786]` or falls back to `0.618` (stepping to `0.705` / `0.786` if price is closer than `minDist`).
  - Detects the institutional **Order Block (`MSNR_OB_LEVEL`)** — last opposite-direction candle (`body >= 0.25 * avgBody`) preceding the CHoCH displacement that remains unmitigated on closed bars — tagging overlapping OTE zones (`SMC OTE+FVG+OB`) or emitting a distinct standalone `SMC BEAR OB` / `SMC BULL OB` when spaced by `>= MathMax(minDist, 0.60 * slPriceDist)`.
- **Textbook ICT Breaker Blocks (`InpUseBreakerBlocks = true`, `MSNR_BREAKER_BLOCK`):**
  - **Bearish Breaker (`SELL LIMIT`):**
    1. Preceding Swing High `H1` -> intermediate Swing Low `L1` (`h1 - l1 > 1.25 * avgBody`) -> Higher High `HH` strictly sweeping Buy-Side Liquidity (`hhPrice > h1Price + 0.15*avgBody`).
    2. Locates the **Bearish Breaker Candle** (`obBar`): bullish up-close candle at/near `L1` launching the `L1 -> HH` rally.
    3. **Decisive Displacement Breakdown (`<= 35` bars):** A closed bar `breakBar` (`hhBar - breakBar <= 35`) closes strictly below `L1 - tol`, below `entryPrice - tol`, and below `rates[obBar].low` with strong bearish displacement (`bearBody >= 0.65*avgBody`, or 2-bar move `>= 1.15*avgBody`). Aborts immediately if any bar breaches `hhPrice + tol` before `breakBar`.
    4. **Strict Freshness (`j >= 1`):** Price must depart (`low <= entryPrice - 0.50*avgBody`) and never retest (`high >= entryPrice - tol`) or close above `hhPrice` / `zoneUpper`.
    5. **Geometry & Label:** `entryPrice = zoneLower = MathMin(obOpen, obClose)` (bottom of bullish breaker body), `zoneUpper = MathMax(obHigh, MathMax(obOpen, obClose))`. Tags `BEAR BREAKER [ICT+FVG]` when displacement leaves a bearish FVG, else `BEAR BREAKER [ICT]`.
  - **Bullish Breaker (`BUY LIMIT`):** Exact mirror (`L1 -> H1 -> LL` SSL sweep -> bearish breaker candle at `H1` -> `<= 35`-bar bullish displacement breakout above `H1` -> unmitigated `movedAway` freshness; `entryPrice = zoneUpper = MathMax(obOpen, obClose)`, `zoneLower = MathMin(obLow, bodyMin)`).
  - Merged cleanly into `m_oteZones` with `MathMax(minDist, 0.60 * slPriceDist)` deduplication against existing OTE/OB zones.

### Module 3: `SNR` — Dynamic S&R & Liquidity Sweeps (`MODULE_SNR`, Default: `OFF`)
Implemented in `CSignalEngine::ScanDynamicSnrModule()` and `ScanLiquidityPools()`.

- **Unbroken 5-Bar Fractal Swing SSR Levels:** Evaluates confirmed closed-bar swing highs/lows (`i >= 6`) that have never been broken by a subsequent closed candle (`close` beyond `±0.20*avgBody` or wick beyond `±0.30*avgBody` on `j >= 1`).
- **Bollinger Bands (20, 2.0) Confluence:** Lazily allocates `iBands` only when `MODULE_SNR` runs; awards `[BB]` confluence (`score 95` vs. `85`) when the swing touches/exceeds the outer band.
- **Liquidity Pool & Post-Sweep Rejection (`SLiquidityPool`):** Tracks Buy-Side (`BSL`), Sell-Side (`SSL`), and Equal Highs/Lows (`EQH/EQL` within `MathMax(0.35*avgBody, 8 pips)`), plus wick-sweep-and-close-back-inside rejections (`POI_SWEEP_BACKED`). When liquidity guarding is enabled, unbroken `EQH/EQL` fade traps are skipped and post-sweep rejection zones (`SNR SWEEP REJ HIGH` / `LOW`, `score 112`) are prioritized.

### Module 4: `S&D` + `Multi-TF S&D (+H1/H4/D1)` (`MODULE_SD`, Default: `OFF`)
Implemented in `CSignalEngine::EvaluateSdPattern()`, `ScanSupplyDemandFromRates()`, `ScanSupplyDemandModule()`, and `ScanHtfSdLevels()`.

- **Institutional Base Detection:**
  - **1–3 Contiguous Boring Base Candles:** Each candle satisfies `body <= 0.65 * range && body <= 1.05 * avgBody`, with total cluster height `<= 2.6 * avgBody`; **OR**
  - **Single Opposite-Direction Engulfing/OB Origin Candle:** Opposite color to the departure candle with `body <= 1.20 * avgBody` and `range <= 2.6 * avgBody`.
- **Mandatory Leg-In Classification (1–4 Preceding Closed Bars):** Measures maximum directional net move across `1..4` bars prior to the base (`>= 0.50 * avgBody`), classifying all 4 institutional patterns:
  - **Supply:** `RBD` (Rally-Base-Drop, reversal bonus `+18`) and `DBD` (Drop-Base-Drop).
  - **Demand:** `DBR` (Drop-Base-Rally, reversal bonus `+18`) and `RBR` (Rally-Base-Rally).
- **Explosive Leg-Out Departure:** Single displacement candle (`body >= 1.35 * avgBody`, `body >= 0.55 * range`, closing strictly outside the base cluster) OR strong 2-bar departure (`combinedBody >= 2.10 * avgBody`, bar 2 closing outside cluster).
- **Mandatory Imbalance or Structure Break:** Every S&D zone must produce at least one of:
  - **Fair Value Gap (`+FVG`):** 3-candle imbalance `>= MathMax(2 pips, 0.12 * avgBody)` on departure; and/or
  - **Break of Structure (`+BOS`):** Closed-bar body break (`tol = 0.10 * avgBody`) beyond an intact preceding swing low (Supply) or swing high (Demand) formed within 60 bars before the base.
- **Proximal / Distal Geometry & `movedAway` Freshness (`j >= 1`):**
  - **Supply:** `Proximal (entryPrice = zoneLower)` = lowest base candle body; `Distal (zoneUpper)` = highest base wick (including Leg-In wick on `RBD`).
  - **Demand:** `Proximal (entryPrice = zoneUpper)` = highest base candle body; `Distal (zoneLower)` = lowest base wick (including Leg-In wick on `DBR`).
  - **0-Touch Freshness:** Any closed bar closing beyond the Distal line immediately invalidates the zone; any Proximal wick touch mitigates the zone once price has departed by `>= 1.0 * avgBody` (`movedAway`), preventing early continuation wicks from falsely invalidating valid zones.
- **Multi-TF Supply & Demand (`InpUseHtfSd = true`, `POI_HTF_SD`):**
  - Smart strictly-higher timeframe selection: Chart `< H1` scans `H1 + H4`; Chart `== H1` scans `H4 + D1`; Chart `== H4` scans `D1`.
  - Dedicated per-HTF `CNewBar` timers (`m_htfSdH1Timer`, `m_htfSdH4Timer`, `m_htfSdD1Timer`) ensure HTF S&D rescans only on HTF bar close (reusing `ScanSupplyDemandFromRates`).
  - **Intrabar LTF Mitigation Pruning (`AppendFreshHtfSdBucket`):** Cross-checks every cached HTF S&D zone against current-TF closed bars (`j >= 1`) after departure (`formationTime + 2 * htfSec`), immediately pruning zones already tapped or invalidated on the execution timeframe. Surviving zones carry TF-prefixed labels (e.g., `H4 SUP [RBD+FVG]`, `H1 DEM [DBR+BOS]`) and higher quality priority (`+42` D1 / `+35` H4 / `+25` H1).

### Module 5: `QML` — 5-Point Quasimodo Over-Under (`MODULE_QML`, Default: `OFF`)
Implemented in `CSignalEngine::EvaluateQmlPattern()`, `ScanQmlFromRates()`, and `ScanQmlModule()`.

- **Mandatory 5-Point Reversal Structure:**
  - **Bearish QML (`SELL LIMIT` at Left Shoulder `LS`):** `Point 1: Origin Low (L)` -> `Point 2: Left Shoulder High (LS)` -> `Point 3: Higher Low (HL > L + tol, LS - HL > 1.5*avgBody)` -> `Point 4: Head Higher High (HH > LS + tol)` -> `Point 5: Lower Low CHoCH (close < HL - tol)`.
  - **Bullish QML (`BUY LIMIT` at Left Shoulder `LS`):** Exact mirror (`Origin High H -> LS Low -> LH < H - tol -> Head LL < LS - tol -> HH CHoCH close > LH + tol`).
- **4 Mandatory Structural Integrity Guards:**
  1. **Origin Trend Verification:** Confirmed Origin swing (`L < HL - tol` or `H > LH + tol`) within 70 bars prior to `LS` (rejects 4-point sideways ranges).
  2. **Clean LS-to-Mid Leg:** No closed bar strictly between `LS` and `HL`/`LH` may breach `LS` beyond `±tol`.
  3. **Clean Head Integrity Before CHoCH:** No closed bar between Head and CHoCH may exceed the Head extreme beyond `±tol`.
  4. **Decisive CHoCH Speed:** The CHoCH body close must occur within `<= 35` bars of the Head (`headBar - chochBar <= 35`).
- **Zone Bounds, Freshness & FVG Bonus:**
  - `entryPrice = LS`; invalidation boundary set to exact Head (`zoneUpper = HH` for Sell; `zoneLower = LL` for Buy).
  - Strict unmitigated freshness on closed bars (`j >= 1`) after CHoCH: Head close immediately invalidates; proximal `LS` retest mitigates once price has moved away by `>= 0.75 * avgBody`.
  - Checks the `Head -> CHoCH` impulse leg for an imbalance (`>= MathMax(2 pips, 0.12*avgBody)`), awarding `+15` score and `[5P+FVG]` label (`QML SELL [5P+FVG]` / `QML BUY [5P]`).

### Internal Orthogonal POI Scoring Engine (`0–100`)
`CSignalEngine::ComputePoiScore()` assigns each zone an orthogonal `0–100` score based on `ENUM_POI_FLAG` bitmasks (`Base 10` fresh / `5` touched; `+20` `POI_MSNR_FRESH`, `+18` `POI_HTF_MSNR`, `+18` `POI_HTF_SD`, `+16` `POI_BREAKER`, `+15` `POI_OTE_FVG`, `+15` `POI_SWEEP_BACKED`, `+12` `POI_OB`, `+12` `POI_SD`, `+10` `POI_QML`, `+10` `POI_PD_ALIGNED`, capped at `100`).

---

## 4. Order Execution, Pending Hygiene & Risk Protection

### Self-Contained Async/Sync Execution (`CSnrTrade` in `TradeManager.mqh`)
- Zero dependency on `<Trade\Trade.mqh>`: executes native `MqlTradeRequest` operations via `OrderSendAsync()` with automatic synchronous `OrderSend()` fallback.
- Auto-detects optimal symbol filling mode (`IOC` -> `FOK` -> `RETURN`) and computes dynamic slippage deviation `MathMax(InpSlippagePoints, MathMax(100, spreadPts * 3))`.
- Ring-buffer in-flight guards (`m_deletingOrderTickets`, `m_closingPosTickets`, `m_modifyingPosTickets`, `m_recentDispatchedPrices`) with O(1) timestamp fast-path exit prevent duplicate orders or index races during async bursts.

### Hard SL/TP & Cross-Asset Structural SL Extension
- Base Stop Loss distance enforces a wide-spread cross-asset floor:  
  `slDist = MathMax(cfg.slPriceDist, MathMax(minStop * 1.5, spreadPrice * 1.5))`
- `ComputeEffectiveSlDist()` checks whether the detected zone depth (`entry - zoneLower` for Buy, `zoneUpper - entry` for Sell) plus a spread-aware padding `slPad = MathMin(baseSlDist * 0.20, MathMax(10 pips, spreadPrice))` exceeds `slDist`. If so, SL extends cleanly beyond the zone up to a hard `1.5x` cap (`<= baseSlDist * 1.5`), and Take Profit scales proportionally (`effectiveTpDist = MathMax(effectiveSlDist * cfg.rrRatio, minStop * 1.5)`).
- Every order passes `CCoreEngine::ValidateStops()` (rejecting `NaN`, `±Inf`, inverted stops, and broker stop/freeze-level violations) and `CRiskManager::HasSufficientMargin()` (`freeMargin > marginRequired * 1.05`).

### Cross-Module Deduplication & Pending Hygiene
- **Cross-Module Price Deduplication (`HasOrderOrPositionNearPrice`):** Checks all resting orders, open positions, and recent 2-second async dispatches across **all 5 EA magic numbers** (`Base..Base+4`) within `spacingGuard = minDist * 0.70`, ensuring overlapping modules never stack duplicate entries at the same price level.
- **Selective Stale Pending Purge (`PurgeStalePendings`):** Runs on every new bar after rescanning. Cancels resting pending orders only if their module was disabled or their underlying zone is no longer present/valid in the fresh scan (within `MathMax(15 * _Point, cfg.minPriceDist * 0.25)`), preserving valid surviving limit orders untouched.
- **Daily Drawdown Halt Purge (`OnDailyHaltedCheck`):** Whenever `CRiskManager::IsDailyHalted()` triggers (`InpMaxDailyLossPct > 0`), the EA immediately purges all resting GTC pending orders across all 5 modules so sudden price spikes cannot fill orders and worsen daily drawdown.

### Risk Sizing & Exposure Caps (`RiskManager.mqh`)
- **Fixed Lot vs. Dynamic Risk-% (`InpRiskPct`):**
  - When `InpRiskPct == 0.0` (default): uses broker-normalized `cfg.baseLot`.
  - When `InpRiskPct > 0.0`: sizes volume inversely with `effectiveSlDist` via `CalculateDynamicLot()`:  
    `rawLot = (Balance * RiskPct / 100.0) / (effectiveSlDist * GetTickValuePerPriceUnit())`  
    where `GetTickValuePerPriceUnit() = SYMBOL_TRADE_TICK_VALUE_LOSS / SYMBOL_TRADE_TICK_SIZE` (with safe fallback to `SYMBOL_TRADE_TICK_VALUE` and `SYMBOL_TRADE_CONTRACT_SIZE`). This guarantees identical dollar risk even when structural SL extends up to `1.5x`.
- **Max Concurrent Positions (`InpMaxConcurrentPos`):** When `> 0`, blocks new order deployment once `CountOurOpenPositions() >= InpMaxConcurrentPos`.
- **Max Daily Drawdown % (`InpMaxDailyLossPct`):** Tracks intraday equity decline from `m_dayStartEquity` (reset on server day rollover). When breached, halts new deployments and purges all pending orders while leaving open positions protected by their hard broker SL/TP.

---

## 5. Complete F7 Input Reference (Exact 22 Inputs)

### Input Parameters Table

| Group | Input Variable | Type | Default | Description & Bounds |
|---|---|---|---|---|
| **SERVER & TELEMETRY SYNC** | `InpSyncApiUrl` | `string` | `"https://thenexttrade.app"` | Primary license verification and farm telemetry server URL. |
| **STRATEGY MODULES** | `InpEnableMsnr` | `bool` | `true` | Enable Module 1 (`MSNR`: `A/V/GAP/RBS/SBR`). |
| | `InpEnableOte` | `bool` | `true` | Enable Module 2 (`SMC/OTE`: Order Block + CHoCH/BOS + OTE + FVG). |
| | `InpEnableSnr` | `bool` | `false` | Enable Module 3 (`SNR`: Dynamic S&R + Liquidity Sweep Rejection). |
| | `InpEnableSd` | `bool` | `false` | Enable Module 4 (`S&D`: Institutional Supply & Demand Zones). |
| | `InpEnableQml` | `bool` | `false` | Enable Module 5 (`QML`: 5-Point Quasimodo Left-Shoulder Reversal). |
| | `InpUseHtfMsnr` | `bool` | `true` | Include cached `H4` & `D1` Fresh MSNR confluence inside `MSNR`. |
| | `InpUseBreakerBlocks` | `bool` | `true` | Include textbook ICT Breaker Blocks inside `SMC/OTE`. |
| | `InpUseHtfSd` | `bool` | `true` | Include cached Multi-TF Supply & Demand (`H1/H4/D1`) inside `S&D`. |
| | `InpLookbackBars` | `int` | `240` | Historical closed candle lookback for zone scans (clamped `80..500`). |
| **ENTRY & SL/TP CONFIG** | `InpBaseLot` | `double` | `0.02` | Base lot size when `InpRiskPct == 0.0` (auto-calibrated if left at `0.02`). |
| | `InpSlPriceDist` | `double` | `5.00` | Base Stop Loss distance in price units (auto-calibrated if left at `5.00`). |
| | `InpRrRatio` | `double` | `2.00` | Risk:Reward multiplier (`TP = EffectiveSL * RR`, floor `>= 0.2`). |
| | `InpMinPriceDist` | `double` | `1.50` | Min price distance from CMP & between orders (auto-calibrated if `1.50`). |
| | `InpMaxPending` | `int` | `6` | Max pending orders (Buy + Sell combined) per module (clamped `1..30`). |
| | `InpAutoRescanNewBar` | `bool` | `true` | Automatically rescan zones, purge stale orders, and deploy on new bar close. |
| **RISK PROTECTION** | `InpRiskPct` | `double` | `0.0` | Dynamic Risk % per trade (`0.0` = fixed `Base Lot`). |
| | `InpMaxConcurrentPos` | `int` | `0` | Hard cap on simultaneous open positions across all 5 modules (`0` = Off). |
| | `InpMaxDailyLossPct` | `double` | `0.0` | Daily equity drawdown % circuit breaker (`0.0` = Off). |
| **MAGIC & DASHBOARD** | `InpMagicBase` | `int` | `20260900` | Base magic number; EA claims `Base .. Base + 4`. |
| | `InpSlippagePoints` | `int` | `20` | Minimum execution slippage deviation in points. |
| | `InpEnableDashboard` | `bool` | `true` | Render the interactive on-chart Shadow Matrix Command Deck UI. |

### Timeframe Auto-Calibration Table (`InitRuntimeConfig`)
When `InpBaseLot`, `InpSlPriceDist`, or `InpMinPriceDist` are left at their exact default values (`0.02`, `5.00`, `1.50`), `InitRuntimeConfig()` automatically scales them for the attached chart timeframe (calibrated for Gold):

| Chart Timeframe | `Base Lot` (if input `= 0.02`) | `SL Dist ($)` (if input `= 5.00`) | `Min Space ($)` (if input `= 1.50`) |
|---|---:|---:|---:|
| **`M5`** | `0.01` | `$4.00` | `$1.50` |
| **`M15`** | `0.02` | `$5.00` | `$3.50` |
| **`M30`** | `0.04` | `$7.50` | `$6.00` |
| **`H1` and higher (`>= H1`)** | `0.02` (`H1` / other) | `$10.00` | `$10.00` |
| **Other TFs (e.g., `M1`)** | `0.02` | `$5.00` | `$1.50` |

Entering any custom non-default value in F7 overrides auto-calibration directly.

---

## 6. Interactive On-Chart Command Deck UI (`600 x 414` Shadow Matrix)

Implemented in `include/Analytics.mqh` using the obsidian-and-gold Shadow Matrix visual system (`GSN_PANEL_W = 600`, `GSN_PANEL_H_FULL = 414`, `GSN_PANEL_H_MIN = 54`).

### Panel Architecture (Top-to-Bottom)
1. **Row 0 — Hero Header Banner (`y0+8`, `h=38`):** Displays `GOLD SCALPER NINJA - SNR SYSTEM`, drag-and-drop handle (excluding the right button), and `[ HIDE ]` / `[ SHOW ]` minimize toggle.
2. **Row 1 — Capital & Equity Cards (`y0+52`, `h=50`):** Two wide gold-bordered cards (`285px` each):
   - `BALANCE` with formatted currency + `( +$0.00 Today )` realized subtitle.
   - `EQUITY` with peak-to-trough `Max DD : X.XX%` (green `< 2%`, amber `2–4%`, red `>= 4%`).
3. **Row 2 — Live Performance Cards (`y0+108`, `h=46`):** Three balanced cards (`188px` each):
   - `PnL Today` (EA-isolated closed deals today, O(1) cached)
   - `FLOATING P/L` (EA-isolated open positions across all 5 magics)
   - `LOTS TOTAL` (total open volume across all 5 modules)
4. **Row 3 — `CHART INFORMATION REVIEW` (`y0+162`, `h=74`):** Header bar with live `EA ACTIVE : ON` / `EA ACTIVE : DD HALT` / `EA ACTIVE : LIC LOCKED` status badge (`UI_BADGE_STATE`) and a compact `3 x 2` telemetry grid:
   - **Left Column:** `Broker :`, `Spread :` (points), `Account :` (`LIVE`/`DEMO | 1:Leverage`).
   - **Right Column:** `H4/H1 Bias :` (cached MTF storyline e.g. `H4:BULL H1:BULL` or `CONFLICT`), `Positions :` (`BUY n (lots) | SELL n (lots)`), `Pendings :` (`BUY n | SELL n`).
5. **Row 4 — Single-Row `ENTRY STRATEGY` Grid (`y0+242`, `h=52`):**
   - Header displays `ENTRY STRATEGY` on the left and live `Zones:N | Fixed Lot (or Risk X.X%) | Day:N` on the right.
   - Five equal `108 x 24 px` toggle buttons (`6px` gap): **`MSNR`**, **`SMC/OTE`**, **`SNR`**, **`S&D`**, **`QML`**.
   - Clicking any button toggles that module immediately, deletes its resting pendings when turned OFF, wipes chart objects, rescans active modules, purges stale orders, and redeploys cleanly.
6. **Row 5 — `ENTRY & SL/TP CONFIG` Auto-Apply Strip (`y0+300`, `h=66`):**
   - Live right-aligned preview: `TP Target : $XX.XX (R:R 1:X.XX)`.
   - Five `104 x 21 px` editable fields: `Base Lot`, `SL Dist ($)`, `R:R Ratio`, `Min Space ($)`, `Max Pending`.
   - **Zero-Click Instant Auto-Apply:** `CheckAndAutoApplyEdits()` detects field edits on `CHARTEVENT_OBJECT_ENDEDIT`, focus loss, or throttled `150ms` polling, validates & normalizes values, rescans when `Min Space ($)` changes, and immediately refreshes pending orders with the updated geometry.
   - **Hotkey Safety:** Clicking an edit box sets `CHART_KEYBOARD_CONTROL = false` so typing numbers never triggers MT5 chart shortcuts, restoring keyboard control automatically on Enter, click outside, or drag.
7. **Row 6 — 4-Button Command Action Dock (`y0+372`, `h=34`):** Four evenly spaced `136 x 26 px` buttons:
   - **`DELETE BUY`**: Async-burst deletes all resting BUY pending orders across all 5 modules.
   - **`DELETE SELL`**: Async-burst deletes all resting SELL pending orders across all 5 modules.
   - **`CLOSE ALL`**: Async-burst closes all open EA positions across all 5 modules.
   - **`RESCAN CHART`**: Deletes all pending orders, refreshes MTF state, wipes and redraws all active module visuals, rescans zones, and deploys fresh limits.

### Interactive UX & Visual Backtest Support
- **Drag-and-Drop Persistence:** Dragging the header moves all `GSN_SNR_UI_` objects smoothly, clamps to chart viewport (`ClampPanelToChart()`), and persists `(X, Y)` via terminal `GlobalVariableSet` keyed by symbol and magic base.
- **Button Debouncing:** `CanProcessButtonClick()` and `RecordButtonActionComplete()` enforce `1000ms` per-button / `100ms` global cooldowns on broker-heavy actions (`RESCAN`, `CLOSE ALL`, `DELETE BUY/SELL`) and `250ms` / `50ms` on toggles.
- **Visual Strategy Tester Polling:** Because MT5 Strategy Tester does not deliver all standard click events reliably, `OnTimer()` (`200ms`), `OnTick()`, and `CHARTEVENT_CLICK` coordinate hit-testing poll all `10` panel buttons (`GSN_BTN_COUNT = 10`) in Visual Tester mode.

---

## 7. Performance Optimization & Strategy Tester Backtesting Guide

v3.00 is engineered for high-throughput `Every Tick` and `Every Tick Based on Real Ticks` Strategy Tester optimization:

| Optimization | Mechanism | Benefit |
|---|---|---|
| **Headless Tester Fast-Path** | Caches `g_isTester` & `g_isVisualTester` once in `OnInit()`; skips `EventSetMillisecondTimer(200)`, all chart drawing (`canDraw = false`), and all `Analytics` UI object creation/updates in non-visual backtests/optimizations (still tracking `m_peakEquity` & `m_maxDrawdownPct`). | Eliminates UI & timer overhead during genetic/exhaustive optimization. |
| **Per-TF `CNewBar` Caching** | `CRegimeFilter` (`H4`, `H1`, `VWAP`) and `CSignalEngine` (HTF MSNR `H4`/`D1`, Multi-TF S&D `H1`/`H4`/`D1`, Volume Profile) only copy and scan higher timeframes when the respective HTF bar closes. | Replaces per-tick `CopyRates` with once-per-bar updates. |
| **O(1) Cached Daily PnL** | `CRiskManager` scans today's history once in `Init()`, then updates `m_dailyRealizedPnL` and `m_dailyTradeCount` incrementally inside `OnTradeTransaction` (with a 32-entry duplicate-deal ring buffer). | Zero `HistorySelect()` calls inside `OnTick()`. |
| **Lazy Computation & Allocation** | Shared swings, Dealing Range, Liquidity Pools, HTF caches, and `iBands` handle are computed/allocated strictly when an enabled module or overlay needs them. If all 5 modules are OFF, `ScanAllModules()` exits immediately. | Minimal CPU and memory footprint. |
| **Dirty-Checked UI Cache & Throttle** | `UpdateDashboard()` throttles non-forced refreshes to `250ms` (`GSN_UI_THROTTLE_MS`) and maintains a 16-slot text/color cache (`SetLabelTextIfChanged` / `SetLabelTextColorIfChanged`), calling `ObjectSet*` only when values actually change. | Zero text flicker and minimal chart IPC traffic in live trading. |
| **Single-Pass Label De-overlapping** | `DeoverlapAllChartLabels()` executes once at the end of `ScanAllModules()` (and on `CHARTEVENT_CHART_CHANGE` zoom/pan) using cluster-based vertical spacing (`18px` minimum height). | Clean, readable chart tags without O(N²) redraw spam. |
| **Timeframe-Switch Protection** | When `UninitializeReason() == REASON_CHARTCHANGE`, `OnInit()` skips initial rescan/deployment and calls `g_core.PrimeChartBarTimer()`, preventing unintended order resets when browsing timeframes. | Safe live chart navigation. |

### Custom Optimization Fitness Function (`OnTester`)
`GoldScalperNinja_SNR.mq5` implements a statistical robustness gate inside `OnTester()`:
- **Hard Rejection (`return -1.0`):** `totalTrades < 100 || netProfit <= 0.0 || maxDdPct > 15.0 || pf < 1.3`.
- **Composite Fitness Score:**  
  `score = (PF * 20.0) + (Sharpe * 10.0) + (RecoveryFactor * 10.0) - (MaxDD% * 1.5)` (floored at `0.1` for passing sets).

### Recommended Strategy Tester Settings (`XAUUSD`)
- **Modeling:** `Every tick based on real ticks` (preferred) or `Every tick`.
- **Optimization Criterion:** `Custom max` (uses `OnTester()` above).
- **Period:** Minimum 2–3 years in-sample + untouched out-of-sample forward window.
- **Dashboard Input:** Can stay `true` — headless tester automatically bypasses all UI rendering while Visual Mode renders the full interactive deck.

---

## 8. Server License & Telemetry Sync Setup

License authorization and farm telemetry are unified in `MQL5/Include/GSN_EA_Telemetry.mqh` using keyless account verification (`CAccountValidator g_license` + `g_GSNTradeSync`).

### Required MT5 WebRequest Whitelist
In MetaTrader 5, go to **Tools -> Options -> Expert Advisors -> Allow WebRequest for listed URL** and add:
- **Primary Server:** `https://thenexttrade.app`
- **Backup Servers:** `https://raw.githubusercontent.com/`, `https://api.github.com`

### Architecture & Safety Guarantees
- **Centralized Master Toggle:** `const bool ENABLE_LICENSE_CHECK = GSN_ENABLE_LICENSE_CHECK;` is controlled centrally in `GSN_EA_Telemetry.mqh`. Strategy Tester and Optimization runs bypass remote network checks automatically.
- **Non-Blocking Event Isolation:** `UpdateLicenseGate()` and `g_GSNTradeSync.OnTimer()` execute strictly inside `OnTimer()` (1-second cadence checking `GSN_TELEMETRY_PING_INTERVAL`, with 10-minute telemetry sync and multi-chart shared `GSN_VPING_` deduplication). `OnTick()` never makes network or `WebRequest` calls.
- **Signed Keyless Verification:** Uses pure-MQL5 RFC-2104 HMAC-SHA256 headers (`X-EA-Timestamp`, `X-EA-Signature`) with zero user-facing license key inputs, plus automatic hot-account/server/mode switch detection and 3-tier verification fallback (Web Server -> GitHub CSV backup -> local grace cache).
- **Open-Position Protection When Locked:** If authorization transitions to blocked/revoked, `UpdateLicenseGate()` sets `g_trade.SetLicenseAuthorized(false)`, updates the dashboard badge to `EA ACTIVE : LIC LOCKED`, and purges resting pending orders (`g_trade.DeleteAllPendings()`). Open positions remain **100% unblocked** in `ManageActivePositions()` / `ManageSingleModeModule()` so hard SL/TP and protective management continue safely. Transitioning back to authorized immediately triggers a fresh scan and limit deployment.

---

## 9. Verification & Regression Test Suite

All code changes are validated through MetaEditor 64-bit strict compilation (**0 errors, 0 warnings**) and automated native MQL5 + Python verification suites under `tests/`.

### Native MQL5 Verification Scripts (7 Targets)

| Test Script | Coverage |
|---|---|
| `tests/test_sd_qml_textbook_rules.mq5` | **23 deterministic synthetic `MqlRates` cases**: positive & negative traps for institutional S&D (`RBD+FVG`, `DBR+BOS`, OB-origin base, 1–4 bar Leg-In, early continuation wick before `movedAway`, wide base / missing FVG+BOS / flat Leg-In / mitigated rejections), 5-Point QML (Bearish `[5P+FVG]`, Bullish `[5P]`, missing Origin, breached Head, `> 35`-bar slow CHoCH, dirty LS-to-Mid, mitigated rejections), and ICT Breaker Blocks (Bearish `[ICT+FVG]`, Bullish, missing liquidity sweep, missing `L1` displacement break, breached Head, `> 35`-bar slow break, mitigated rejections). |
| `tests/test_challenger_daily_profit_isolation.mq5` | Magic-number range isolation (`Base..Base+4` accepted, `Base+5` & foreign magics rejected), server midnight boundary math, daily PnL alias parity. |
| `tests/test_challenger_round1_empirical.mq5` | `SModuleSettings::Reset()`, `SRuntimeConfig::GetTpPriceDist()`, and `SSnrZone::Reset()` contract checks. |
| `tests/test_iteration2_mql5_stress.mq5` | IEEE-754 `NaN` / `±Infinity` / inverted stop fuzzing on `CCoreEngine::ValidateStops()` + `CRiskManager` daily drawdown & broker lot normalization checks. |
| `tests/test_order_retention_and_spacing_challenger2.mq5` | Unconditional `IsSpreadAcceptable()` / `IsActiveTradeSession()` pass, `0.70` spacing guard math, `DeployScannedLimits` default `clearOldFirst = false`, empty `DeleteAllPendings()` safety. |
| `tests/test_rescan_debounce_stress.mq5` | `CanProcessButtonClick()` / `RecordButtonActionComplete()` per-button & global cooldown stress tests and 32-slot debounce history bounds safety. |
| `tests/test_stops_nan.mq5` | Focused IEEE-754 quiet `NaN` stop-loss rejection harness. |

### Automated Pytest & Build Scripts
- **`tests/test_license_telemetry_integration.py` (27 tests):** Verifies keyless auth contracts, HMAC-SHA256 test vectors, `OnTimer` vs. `OnTick` isolation, `DeployScannedLimits`/`DeployModuleLimits` license gating, unblocked `ManageActivePositions`/`ManageSingleModeModule`, `UI_BADGE_STATE` `"LIC LOCKED"` handling, `[GSN Auth]` log format, and `.gitignore` secret hygiene.
- **`tests/compile_check.ps1`:** Compiles `GoldScalperNinja_SNR.mq5` with MetaEditor 64-bit and reports exact error/warning counts.
- **`tests/compile_file.ps1`:** Compiles any individual `.mq5` script via MetaEditor 64-bit.

### Quick Verification Commands (PowerShell)
```powershell
# 1. Compile main EA (requires 0 errors, 0 warnings)
.\tests\compile_check.ps1

# 2. Compile any MQL5 test script
.\tests\compile_file.ps1 "tests\test_sd_qml_textbook_rules.mq5"

# 3. Run 27-test license & telemetry integration suite
python -m pytest -p no:cacheprovider "tests\test_license_telemetry_integration.py"
```
