import { EXTENDED_PLAYBOOK_PRESETS } from "./playbook-presets-extended";

export const RULE_CATEGORIES = [
    "ENTRY",
    "EXIT",
    "RISK",
    "SESSION",
    "MANAGEMENT",
    "PSYCHOLOGY",
] as const;

export type RuleCategory = (typeof RULE_CATEGORIES)[number];

export const RULE_SEVERITIES = ["LOW", "MEDIUM", "HIGH"] as const;

export type RuleSeverity = (typeof RULE_SEVERITIES)[number];

export type PlaybookStyle = "Scalp" | "Intraday" | "Swing";

export type PlaybookSchematicType =
    | "liquidity-sweep"
    | "london-sweep"
    | "choch-retest"
    | "three-tier"
    | "pending-snr"
    | "supply-demand-flip"
    | "msnr-qml"
    | "engulfing-411"
    | "fib-ote"
    | "ict-ote"
    | "silver-bullet"
    | "break-retest"
    | "range-squeeze"
    | "gold-spread-buffer"
    | "volume-profile-poc"
    | "split-tp-be"
    | "post-dump-flip"
    | "snr-above-bos"
    | "bb-snr-touch"
    | "bb-snr-wick-rejection"
    | "rare-snr-gap-doji"
    | "snr-trendline-hook"
    | "htf-structure-ote"
    | "htf-storyline-ltf-rejection";

export function stripStrategyNumberPrefix(name: string): string {
    return name.trim().replace(/^strategy\s+\d+\s*[-–—:]\s*/i, "");
}

export const LEGACY_STRATEGY_NAME_ALIASES: Record<string, string[]> = {
    "m5 break (choch) + 3-entry base scalp": ["choch + 3-tier order block scalp"],
    "line-chart body s/r & quasimodo (qml)": ["msnr line-chart body & qml"],
    "fresh base zone beyond bos": ["unmitigated sideways s/r beyond bos"],
    "trend break (choch) + fib 0.618–0.79 pullback": ["choch + fibonacci ote (0.618–0.79)"],
    "range liquidity sweep & trend continuation": [
        "range stop sweep & trend continuation",
        "swing liquidity sweep & trend continuation",
    ],
    "gap & doji support-resistance flip": ["gap & doji s/r flip (sbr / rbs)"],
    "dual-bos base pullback swing": ["dual-bos engulfing s/r pullback"],
    "trendline 3rd-touch & fresh s/r": ["trendline 3rd-touch & fresh s/r confluence"],
    "h4 key zone + liquidity sweep + fvg pullback": [
        "h4 key zone + stop sweep + fvg pullback",
        "ict htf poi + mss + fvg ote",
    ],
    "h4 trend + fib pullback + m15 confirmation": ["htf structure + ote + ltf confirmation"],
    "london session liquidity sweep & reversal": [
        "london session stop sweep & reversal",
        "smc london liquidity sweep",
    ],
    "ny 10–11 am fvg scalp (silver bullet)": ["ict silver bullet macro scalp"],
    "supply & demand break-and-flip": ["supply / demand zone flip (sbr / rbs)"],
    "volume profile value area to poc": ["session volume profile val/vah to poc"],
    "3-part take profit & auto breakeven": ["3-target split-tp & auto-be execution"],
    "h4 key level + m15 candle rejection": ["htf storyline & ltf rejection s/r"],
    "bollinger band & fresh s/r overlap": ["bollinger band & fresh s/r confluence"],
};

export function getAllStrategyMatchKeys(name: string): string[] {
    const raw = name.trim().toLowerCase();
    const base = stripStrategyNumberPrefix(name).trim().toLowerCase();
    const keys = new Set<string>([raw, base]);
    for (const [modern, legacyList] of Object.entries(LEGACY_STRATEGY_NAME_ALIASES)) {
        if (base === modern || legacyList.includes(base)) {
            keys.add(modern);
            for (const legacy of legacyList) keys.add(legacy);
        }
    }
    return Array.from(keys);
}

export interface StrategyRuleInput {
    id?: string;
    title: string;
    description?: string | null;
    category: RuleCategory;
    severity: RuleSeverity;
    isActive?: boolean;
}

export interface PlaybookPreset {
    id: string;
    name: string;
    description: string;
    formula: string;
    commonTrap: string;
    style: PlaybookStyle;
    market: string;
    schematicType: PlaybookSchematicType;
    rules: string;
    ruleItems: StrategyRuleInput[];
    color: string;
    setupType: string;
    timeframes: string[];
    pairs: string[];
    idealEntry: string;
    idealStopLoss: string;
    idealTakeProfit: string;
    riskRewardMin: number;
    minProfitPips?: number;
    referenceImages: string[];
}

export function getPresetMinProfitPips(preset: PlaybookPreset): number {
    if (typeof preset.minProfitPips === "number" && preset.minProfitPips > 0) {
        return preset.minProfitPips;
    }
    return preset.style === "Scalp" ? 50 : 100;
}

export const PRESET_MIN_PROFIT_PIPS_SUFFIX = "50pips, 100pips";

export function formatPresetMinRr(rr: number): string {
    return `1:${Number.isInteger(rr) ? rr : rr.toFixed(1)}`;
}

/** Temporarily false while Academy is unpublished; flip to true when Academy launches publicly. */
export const SHOW_STRATEGY_ACADEMY_LINKS: boolean = false;

export function parseLegacyStrategyRules(
    rawRules: string | null | undefined
): StrategyRuleInput[] {
    if (!rawRules || !rawRules.trim()) return [];
    return rawRules
        .split(/\r?\n/)
        .map((line) => line.replace(/^[-*•\d.)]+\s*/, "").trim())
        .filter((line) => line.length >= 3)
        .map((line) => ({
            title: line.slice(0, 140),
            category: "ENTRY" as const,
            severity: "HIGH" as const,
            isActive: true,
        }));
}

export function filterApplicableRules<
    T extends {
        accountId?: string | null;
        strategyId?: string | null;
        strategy?: { name: string } | null;
    },
>(
    rules: T[],
    selectedAccountId?: string | null,
    selectedStrategyName?: string | null
): T[] {
    const normalizedAccount =
        selectedAccountId && selectedAccountId !== "none" && selectedAccountId !== "all"
            ? selectedAccountId
            : null;
    const normalizedStrategy =
        selectedStrategyName && selectedStrategyName.trim().length > 0
            ? selectedStrategyName.trim()
            : null;

    return rules.filter((rule) => {
        if (rule.accountId) {
            if (!normalizedAccount || rule.accountId !== normalizedAccount) {
                return false;
            }
        }
        if (rule.strategyId || rule.strategy?.name) {
            if (!normalizedStrategy || rule.strategy?.name !== normalizedStrategy) {
                return false;
            }
        }
        return true;
    });
}

/**
 * Returns ONLY rules explicitly attached to the selected Strategy (Playbook).
 * Returns [] when no strategy is selected so trade modals never dump Global rules
 * as setup conditions or dilute Playbook Execution Grades.
 */
export function filterStrategyRules<
    T extends {
        accountId?: string | null;
        strategyId?: string | null;
        strategy?: { name: string } | null;
    },
>(
    rules: T[],
    selectedAccountId?: string | null,
    selectedStrategyName?: string | null
): T[] {
    const normalizedStrategy =
        selectedStrategyName && selectedStrategyName.trim().length > 0
            ? selectedStrategyName.trim()
            : null;
    if (!normalizedStrategy) return [];

    const normalizedAccount =
        selectedAccountId &&
        selectedAccountId !== "none" &&
        selectedAccountId !== "all"
            ? selectedAccountId
            : null;

    return rules.filter((rule) => {
        if (rule.accountId) {
            if (!normalizedAccount || rule.accountId !== normalizedAccount) {
                return false;
            }
        }
        return rule.strategy?.name === normalizedStrategy;
    });
}

/**
 * Returns ONLY independent Global / Account-scoped guardrails (no strategyId).
 */
export function filterGlobalRules<
    T extends {
        accountId?: string | null;
        strategyId?: string | null;
        strategy?: { name: string } | null;
    },
>(rules: T[], selectedAccountId?: string | null): T[] {
    const normalizedAccount =
        selectedAccountId &&
        selectedAccountId !== "none" &&
        selectedAccountId !== "all"
            ? selectedAccountId
            : null;

    return rules.filter((rule) => {
        if (rule.strategyId || rule.strategy?.name) {
            return false;
        }
        if (rule.accountId) {
            if (!normalizedAccount || rule.accountId !== normalizedAccount) {
                return false;
            }
        }
        return true;
    });
}

export function computeSuggestedPlaybookGrade(
    totalRules: number,
    followedCount: number
): { score: number; grade: "A+" | "A" | "B" | "C" } {
    const score =
        totalRules > 0
            ? Math.round((Math.max(0, followedCount) / totalRules) * 100)
            : 100;

    let grade: "A+" | "A" | "B" | "C" = "C";
    if (score === 100) grade = "A+";
    else if (score >= 75) grade = "A";
    else if (score >= 50) grade = "B";

    return { score, grade };
}

const CORE_NUMBERED_PRESETS: PlaybookPreset[] = [
    {
        id: "choch-open-retest",
        name: "Strategy 1 - CHoCH Open-Price Retest",
        description:
            "Wait for an uptrend to lose momentum, form a Lower High and body-close CHoCH, then enter on a retest of the exact Open of the last counter-trend candle.",
        formula: "Uptrend (HH/HL) → Lower High (LH) → Body-Close CHoCH → Sell LH Open",
        commonTrap:
            "Selling breakdowns at the bottom before CHoCH confirms, or chasing the break candle instead of waiting for the LH open retest.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "choch-retest",
        rules: "1. Clear prior HH/HL trend losing momentum via a Lower High (LH)\n2. Candle body closes past last HL/HH to confirm valid CHoCH\n3. Mark key level on exact Open of last counter-trend candle at LH\n4. Place Limit on first retest only; SL beyond LH + spread\n5. Cancel limit if TP1 hits before fill or 30m before CPI/NFP/FOMC",
        ruleItems: [
            {
                title: "Confirm prior HH/HL structure formed a clear Lower High (LH)",
                category: "SESSION",
                severity: "HIGH",
            },
            {
                title: "Candle body closes past last swing to confirm CHoCH (wick alone fails)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Mark entry line on exact Open price of last counter-trend candle at LH",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Enter on first retest only with hard SL beyond LH + spread (risk <= 1%)",
                category: "RISK",
                severity: "HIGH",
            },
            {
                title: "Cancel pending limit if TP1 hits before fill or candle closes past LH",
                category: "MANAGEMENT",
                severity: "HIGH",
            },
            {
                title: "Stand aside 30 minutes before high-impact news (CPI, NFP, FOMC)",
                category: "SESSION",
                severity: "MEDIUM",
            },
        ],
        color: "#F59E0B",
        setupType: "Reversal",
        timeframes: ["H4", "H1", "M30"],
        pairs: ["XAUUSD", "EURUSD", "GBPUSD"],
        idealEntry: "Exact Open price of last counter-trend candle at LH/HL",
        idealStopLoss: "Above LH / below HL swing high or low + spread buffer",
        idealTakeProfit: "Partial at 1R / break low; hold remaining position to H4 target",
        riskRewardMin: 2.5,
        referenceImages: [],
    },
    {
        id: "h4-zone-liquidity-sweep-fvg",
        name: "Strategy 14 - H4 Key Zone + Liquidity Sweep + FVG Pullback",
        description:
            "Trade at an H4 demand or supply zone: wait for an M15 liquidity sweep, a strong breakout shift (CHoCH), and enter on a Fair Value Gap + Fib pullback.",
        formula: "H4 Key Zone → M15 Liquidity Sweep & Break → FVG + Fib Pullback",
        commonTrap:
            "Placing unconfirmed limits at an H4 zone before an M15 liquidity sweep and breakout close, or forcing trades without an FVG pullback.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "ict-ote",
        rules: "1. Price touches pre-marked H4 Demand/Supply zone near range liquidity\n2. M15 sweeps liquidity and closes a strong breakout candle\n3. Breakout leg leaves a clean Fair Value Gap overlapping 0.62-0.79 Fib\n4. Enter inside FVG + Fib zone with hard SL beyond sweep wick\n5. Require >= 2R target distance to major H4 swing high/low",
        ruleItems: [
            {
                title: "Pre-mark H4 Key Zone (Base / FVG) before dropping to M15/M5",
                category: "SESSION",
                severity: "HIGH",
            },
            {
                title: "Wait for M15/M5 liquidity sweep and strong candle-body breakout shift",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Verify Fair Value Gap (FVG) overlaps the 0.62-0.79 Fib pullback zone",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Set hard SL beyond sweep wick with >= 2R target distance",
                category: "RISK",
                severity: "HIGH",
            },
            {
                title: "Take partial profit at 1R and hold remaining position toward opposite H4 high/low",
                category: "EXIT",
                severity: "MEDIUM",
            },
            {
                title: "Grade checklist discipline honestly regardless of win or loss outcome",
                category: "PSYCHOLOGY",
                severity: "MEDIUM",
            },
        ],
        color: "#00C888",
        setupType: "Reversal",
        timeframes: ["H4", "M15", "M5"],
        pairs: ["XAUUSD", "EURUSD", "GBPUSD", "US30"],
        idealEntry: "Overlap of M15 Fair Value Gap and 0.62-0.79 Fib pullback",
        idealStopLoss: "Beyond the sweep wick + spread buffer",
        idealTakeProfit: "Opposite H4 swing high/low (>= 2.5R)",
        riskRewardMin: 2.5,
        referenceImages: [],
    },
    {
        id: "choch-three-tier-entry",
        name: "Strategy 2 - M5 Break (CHoCH) + 3-Entry Base Scalp",
        description:
            "Trade M5 pullbacks inside an H1 trend: wait for a candle body to break the last pullback swing, then scale across 3 base candle levels.",
        formula: "H1 Trend → M5 Break (CHoCH) → 3-Level Base Entry (Levels 1–3)",
        commonTrap:
            "Chasing the M5 breakout candle at poor prices instead of waiting for a pullback into the 3-level base.",
        style: "Scalp",
        market: "Forex & Gold",
        schematicType: "three-tier",
        rules: "1. Trade strictly in H1 primary trend direction\n2. Mark pending stops above/below the last M5 pullback swing\n3. Wait for an M5 candle body close past that pullback swing\n4. Plot Base Level 1 (candle open), Level 2 (50% midpoint), Level 3 (swing wick)\n5. Set Limit at Level 1 with tight hard SL beyond Level 3",
        ruleItems: [
            {
                title: "Confirm clean H1 trend direction before scanning M5 entries",
                category: "SESSION",
                severity: "HIGH",
            },
            {
                title: "Mark last M5 pullback swing and wait for a full body-close break",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Plot Base Levels 1, 2, and 3 on the base candle pair",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Place Limit at Base Level 1 with tight hard SL beyond Level 3 (risk <= 1%)",
                category: "RISK",
                severity: "HIGH",
            },
            {
                title: "Cancel limit if price hits TP or closes past Level 3 before fill",
                category: "MANAGEMENT",
                severity: "HIGH",
            },
        ],
        color: "#06B6D4",
        setupType: "Scalp",
        timeframes: ["H1", "M5"],
        pairs: ["XAUUSD", "EURUSD", "GBPUSD"],
        idealEntry: "Base Level 1 (base candle Open) or split Level 1 + Level 2",
        idealStopLoss: "Tightly beyond Base Level 3 wick + spread buffer",
        idealTakeProfit: "Post-break high/low and H1 continuation target",
        riskRewardMin: 2.5,
        referenceImages: [],
    },
    {
        id: "pending-fresh-snr",
        name: "Strategy 3 - Fresh S/R First-Touch Limit",
        description:
            "Mark a razor-thin line at the exact Open of an engulfed base candle before a strong push, and trade strictly on its first untested touch.",
        formula: "Strong Push → Engulfed Base Candle → Fresh S/R Limit (1st Touch)",
        commonTrap:
            "Drawing wide sloppy zones or re-trading old levels on a 3rd or 4th touch after pending orders are gone.",
        style: "Scalp",
        market: "Forex & Gold",
        schematicType: "pending-snr",
        rules: "1. Locate the base of a strong, clean directional push\n2. Spot the small engulfed candle right at the start of the push\n3. Draw one horizontal line on its exact Open price\n4. Place Pending Limit for first touch only (delete line after 1st touch)\n5. Place hard SL behind the engulfing candle high or low",
        ruleItems: [
            {
                title: "Level starts at the base of a strong directional push (no messy sideways drift)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Mark one horizontal price on exact Open of the engulfed base candle",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Confirm S/R line is Fresh (1st touch only; delete permanently after 1st touch)",
                category: "MANAGEMENT",
                severity: "HIGH",
            },
            {
                title: "Set hard SL behind the engulfing candle high or low with >= 2R target",
                category: "RISK",
                severity: "HIGH",
            },
            {
                title: "Cancel pending order if a candle body closes through the base pair",
                category: "MANAGEMENT",
                severity: "HIGH",
            },
        ],
        color: "#10B981",
        setupType: "Reversal",
        timeframes: ["H1", "M15"],
        pairs: ["XAUUSD", "EURUSD", "USDJPY"],
        idealEntry: "Exact Open price of the engulfed base candle",
        idealStopLoss: "Beyond the high or low of the engulfing candle pair",
        idealTakeProfit: "Next Fresh opposite S/R line or swing high/low",
        riskRewardMin: 2.0,
        referenceImages: [],
    },
    {
        id: "msnr-line-body-levels",
        name: "Strategy 5 - Line-Chart Body S/R & Quasimodo (QML)",
        description:
            "Switch to Line Chart to mark exact Open/Close candle bodies (V/A pivots, QML Left Shoulder, and body-close flips) without broker wick noise.",
        formula: "Line-Chart V/A Body + Body Break or QML → Fresh Body Limit",
        commonTrap:
            "Drawing lines on noisy candle wicks instead of Open/Close bodies, or entering at weak mid-swing pauses before the main base.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "msnr-qml",
        rules: "1. Toggle Line Chart to mark exact Open/Close V, A, or QML Left Shoulder\n2. Confirm level is 100% Fresh (untouched even by a wick)\n3. For S/R flips or QML, require full candle body close past structure\n4. Set Limit at body line, hard SL outside pattern wick tip\n5. Cancel limit if opposite target hits before fill",
        ruleItems: [
            {
                title: "Name exact setup (V, A, QML, Support Flip, Resistance Flip, or 50% Wick)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Mark horizontal line strictly on candle Open/Close body (Line Chart check)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Verify level is 100% Fresh (never touched before by body or wick)",
                category: "MANAGEMENT",
                severity: "HIGH",
            },
            {
                title: "Require full candle-body close for S/R flip or Quasimodo neckline break",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Set hard SL behind Head/wick tip with risk <= 1% and R:R >= 2.5",
                category: "RISK",
                severity: "HIGH",
            },
        ],
        color: "#0EA5E9",
        setupType: "Reversal",
        timeframes: ["H4", "H1"],
        pairs: ["XAUUSD", "GBPUSD", "GBPJPY", "EURUSD"],
        idealEntry: "Fresh V/A body level or QML Left Shoulder body price",
        idealStopLoss: "Beyond Quasimodo Head or pattern wick tip + spread",
        idealTakeProfit: "Nearest opposite fresh H1/H4 body S/R zone",
        riskRewardMin: 2.5,
        referenceImages: [],
    },
    {
        id: "choch-fib-ote",
        name: "Strategy 9 - Trend Break (CHoCH) + Fib 0.618–0.79 Pullback",
        description:
            "Avoid wide stops on reversals by pulling Fibonacci across the completed CHoCH leg and entering deep inside the 0.618–0.79 pullback zone.",
        formula: "Body-Close CHoCH → Pull Fib (1 → 0) → 0.618–0.79 Limit (SL > 0.886)",
        commonTrap:
            "Market-entering right as CHoCH breaks with wide stop-loss, or pulling Fibonacci before swing 0 finishes forming.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "fib-ote",
        rules: "1. Wait for full candle-body close CHoCH breaking prior trend\n2. Wait for break leg to form clear swing 0, then pull Fib 1 to 0\n3. Set Limit inside 0.618-0.79 deep pullback band\n4. Place tight hard SL beyond 0.886 Fib stop level\n5. Target Fib 0 swing high or low; cancel if Fib 0 hits before fill",
        ruleItems: [
            {
                title: "Wait for prior trend to break via a clear candle-body close CHoCH",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Pull Fibonacci from old swing high or low (1.0) to new CHoCH swing (0.0)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Place Limit inside 0.618-0.79 Fib zone (skip shallow 0.50 midpoints)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Set tight hard SL beyond 0.886 Fib level (risk <= 1%)",
                category: "RISK",
                severity: "HIGH",
            },
            {
                title: "Take profit at Fib 0.0; cancel order if Fib 0.0 or 1.0 breaks before fill",
                category: "EXIT",
                severity: "MEDIUM",
            },
        ],
        color: "#F97316",
        setupType: "Reversal",
        timeframes: ["H4", "H1", "M15"],
        pairs: ["XAUUSD", "EURUSD", "BTCUSD"],
        idealEntry: "0.618 to 0.79 Fibonacci pullback band",
        idealStopLoss: "Beyond 0.886 Fibonacci stop level",
        idealTakeProfit: "0.0 Fibonacci swing high or low (>= 3.0R)",
        riskRewardMin: 3.0,
        referenceImages: [],
    },
    {
        id: "swing-liquidity-sweep",
        name: "Strategy 10 - Range Liquidity Sweep & Trend Continuation",
        description:
            "Wait for a counter-trend wick to make a Liquidity Sweep past equal range highs or lows, close back inside the box, and trade with the main trend.",
        formula: "Main Trend → Range Highs/Lows → Liquidity Sweep & Reclaim → Trend Entry",
        commonTrap:
            "Chasing false breakout wicks against the main trend, or entering early inside the range before liquidity is swept.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "liquidity-sweep",
        rules: "1. Identify clear main trend pausing in a sideways range\n2. Mark visible equal Swing High / Swing Low liquidity levels\n3. Wait for candle wick to sweep liquidity and close back inside the box\n4. Enter with main trend; SL beyond sweep wick tip\n5. Exit early if a later candle body closes outside the swept swing",
        ruleItems: [
            {
                title: "Confirm clear H1/H4 main trend before range consolidation starts",
                category: "SESSION",
                severity: "HIGH",
            },
            {
                title: "Counter-trend wick sweeps Swing High/Low liquidity and closes back inside range",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Enter strictly in main trend direction once candle closes back inside",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Place hard SL above/below the sweep wick tip (risk <= 1%)",
                category: "RISK",
                severity: "HIGH",
            },
            {
                title: "Exit early if a later candle body closes outside the swept swing",
                category: "EXIT",
                severity: "HIGH",
            },
        ],
        color: "#14B8A6",
        setupType: "Continuation",
        timeframes: ["H1", "M15"],
        pairs: ["XAUUSD", "GBPUSD", "US30"],
        idealEntry: "Close of liquidity-sweep candle reclaiming back inside the range",
        idealStopLoss: "Beyond the liquidity-sweep candle wick tip",
        idealTakeProfit: "Liquidity beyond the opposite side of the range",
        riskRewardMin: 2.5,
        referenceImages: [],
    },
    {
        id: "snr-engulfing-411",
        name: "Strategy 12 - Dual-BOS Base Pullback Swing",
        description:
            "Top-down swing pullback requiring two Breaks of Structure (BOS) in a row and a fresh engulfing demand or supply base.",
        formula: "D1/H4 Trend → 2 Structure Breaks (BOS) → Fresh Base Pullback",
        commonTrap:
            "Entering after one small break, buying already-tested zones, or ignoring opposite S/R barriers one timeframe lower.",
        style: "Swing",
        market: "Forex & Gold",
        schematicType: "engulfing-411",
        rules: "1. Align W1/D1/H4 trend bias and pair pullback depth (Shallow/Deep)\n2. Wait for price to break two swings in a row before pullback\n3. Verify Engulfing Base zone is Fresh with clear structure support\n4. Enter on pullback (never chase breakouts); SL outside zone high or low\n5. Set TP ahead of opposite lower-timeframe S/R zone",
        ruleItems: [
            {
                title: "Align W1/D1/H4 trend bias before marking swing entry zones",
                category: "SESSION",
                severity: "HIGH",
            },
            {
                title: "Confirm price broke two levels in a row (BOS #1 and BOS #2) before pullback",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Verify Engulfing Base zone is Fresh (never touched before)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Set TP ahead of opposite lower-timeframe S/R zone with R:R >= 3.0",
                category: "EXIT",
                severity: "MEDIUM",
            },
            {
                title: "Delete zone after first touch and log post-trade chart review",
                category: "PSYCHOLOGY",
                severity: "LOW",
            },
        ],
        color: "#3B82F6",
        setupType: "Swing",
        timeframes: ["D1", "H4", "H1"],
        pairs: ["XAUUSD", "EURUSD", "AUDUSD", "USDCAD"],
        idealEntry: "Pullback into Fresh Engulfing Base (sized for pair depth)",
        idealStopLoss: "Beyond Engulfing Base wick tip + spread buffer",
        idealTakeProfit: "Ahead of nearest opposite S/R zone on lower timeframe",
        riskRewardMin: 3.0,
        referenceImages: [],
    },
    {
        id: "smc-london-sweep",
        name: "Strategy 16 - London Session Liquidity Sweep & Reversal",
        description:
            "Liquidity sweep of Asian session high or low during London Open followed by an M15 breakout shift and 50% FVG pullback entry.",
        formula: "Asian Range → Liquidity Sweep → M15 Structure Break → 50% FVG Limit",
        commonTrap:
            "Selling or buying against the London spike right away before M15 confirms a reversal close.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "london-sweep",
        rules: "1. Mark Asian session range (Asian High / Asian Low)\n2. Wait for London Open liquidity sweep above/below Asian range\n3. Confirm M15 structure shift reversal (body close)\n4. Enter limit order at 50% FVG or base candle",
        ruleItems: [
            {
                title: "Mark Asian session range (Asian High / Asian Low)",
                category: "SESSION",
                severity: "MEDIUM",
            },
            {
                title: "Wait for London Open liquidity sweep above/below Asian range",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Confirm M15 structure break reversal via candle body close",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Enter limit order at 50% FVG or starting base candle",
                category: "ENTRY",
                severity: "HIGH",
            },
        ],
        color: "#00C888",
        setupType: "Reversal",
        timeframes: ["H4", "M15", "M5"],
        pairs: ["XAUUSD", "EURUSD", "GBPUSD"],
        idealEntry: "50% Fair Value Gap (FVG) after M15 breakout confirmation",
        idealStopLoss: "Above/below sweep wick + 15-20 pips ($1.50-$2.00) XAUUSD buffer",
        idealTakeProfit: "Opposite Asian range high or low (Liquidity Target)",
        riskRewardMin: 3.0,
        referenceImages: [],
    },
    {
        id: "break-and-retest",
        name: "Strategy 18 - Break & Retest Trend Continuation",
        description:
            "Catch clean pullback retests of broken support/resistance levels inside an active H4 trend.",
        formula: "H4 Trend → Key Pivot Body Break → First Flip-Zone Retest → M15 Reject",
        commonTrap:
            "Buying extended breakout candles far from structure instead of waiting for price to pull back to the broken level.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "break-retest",
        rules: "1. Clear H4 trend structure (Higher Highs / Lower Lows)\n2. Strong candle-body break through major Key Pivot\n3. Wait for price retest of the broken Flip Zone\n4. Confirm M15 rejection close (Pinbar / Engulfing)",
        ruleItems: [
            {
                title: "Clear H4 trend structure (Higher Highs / Lower Lows)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Strong body break through major Key Level / Pivot",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Wait patiently for price to retest the broken Flip Zone",
                category: "ENTRY",
                severity: "MEDIUM",
            },
            {
                title: "Confirm M15 rejection candle (Pinbar / Engulfing)",
                category: "ENTRY",
                severity: "HIGH",
            },
        ],
        color: "#3B82F6",
        setupType: "Continuation",
        timeframes: ["H4", "H1", "M15"],
        pairs: ["XAUUSD", "EURUSD", "GBPUSD", "US30"],
        idealEntry: "Retest of Support/Resistance Flip Zone",
        idealStopLoss: "Beyond retested flip zone + volatility buffer",
        idealTakeProfit: "Next H4 structural swing high or low",
        riskRewardMin: 2.5,
        referenceImages: [],
    },
    {
        id: "asian-range-squeeze",
        name: "Strategy 19 - Asian Sideways Range Breakout",
        description:
            "Filter for tight sideways Asian session consolidation (< 100 pips on XAUUSD) to catch clean London/NY session breakouts.",
        formula: "Tight Asian Sideways (< 100p) → M15 Body Breakout → 50% Midpoint SL",
        commonTrap:
            "Trading breakouts out of a wide Asian range that has already spent most of Gold's daily movement.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "range-squeeze",
        rules: "1. Tight XAUUSD Asian sideways box (< 100 pips / < 30 pips FX)\n2. Set price alerts at Asian range high and low edges\n3. Wait for M15 candle body close outside box with strong volume\n4. Enter in breakout direction with SL at 50% box midpoint",
        ruleItems: [
            {
                title: "Tight XAUUSD Asian sideways box (< 100 pips / < 30 pips FX)",
                category: "SESSION",
                severity: "HIGH",
            },
            {
                title: "Set price alerts at Asian range high and low edges",
                category: "MANAGEMENT",
                severity: "LOW",
            },
            {
                title: "Wait for M15 candle body close outside box with strong volume",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Enter in breakout direction with hard SL at 50% box midpoint",
                category: "RISK",
                severity: "HIGH",
            },
        ],
        color: "#F59E0B",
        setupType: "Breakout",
        timeframes: ["M15", "M5"],
        pairs: ["XAUUSD", "GBPUSD", "EURUSD", "BTCUSD"],
        idealEntry: "On M15 close outside boundary or first retest of box edge",
        idealStopLoss: "Asian range 50% midpoint",
        idealTakeProfit: "2x Asian range height (Measured Move target)",
        riskRewardMin: 2.0,
        referenceImages: [],
    },
    {
        id: "supply-demand-flip",
        name: "Strategy 20 - Supply & Demand Break-and-Flip",
        description:
            "When an H1/H4 Demand zone breaks cleanly via a strong full-body candle (little or no wick), short the first retest when broken Demand flips to Supply.",
        formula: "H4/H1 Zone → Strong Full-Body Break → First Retest of Flip Zone",
        commonTrap:
            "Buying broken support after a heavy sell breakdown instead of waiting to short the flipped resistance zone.",
        style: "Intraday",
        market: "Forex & Gold",
        schematicType: "supply-demand-flip",
        rules: "1. Identify active H1/H4 Supply or Demand zone\n2. Confirm strong full-body candle break straight through the zone\n3. Flip broken Demand into Sell Flip Zone (or Supply into Buy Flip Zone)\n4. Enter first pullback test with M15 confirmation",
        ruleItems: [
            {
                title: "Identify active H1/H4 Supply or Demand zone",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Confirm strong full-body candle break through the zone",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Mark newly flipped boundary (Demand to Supply or vice versa)",
                category: "MANAGEMENT",
                severity: "MEDIUM",
            },
            {
                title: "Wait for first pullback test and M15 rejection confirmation",
                category: "ENTRY",
                severity: "HIGH",
            },
        ],
        color: "#14B8A6",
        setupType: "Reversal",
        timeframes: ["H4", "H1", "M15"],
        pairs: ["XAUUSD", "USDJPY", "EURJPY"],
        idealEntry: "First touch of newly formed Flip Zone edge",
        idealStopLoss: "Just beyond far outer edge of Flip Zone",
        idealTakeProfit: "Next opposite H1 Supply/Demand zone",
        riskRewardMin: 3.0,
        referenceImages: [],
    },
    {
        id: "ict-silver-bullet",
        name: "Strategy 17 - NY 10–11 AM FVG Scalp (Silver Bullet)",
        description:
            "Trade clean 1m/5m Fair Value Gaps only during the active 60-minute Silver Bullet windows (10:00–11:00 AM NY or 03:00–04:00 AM London).",
        formula: "10–11 AM NY Window → Session Stop Sweep → M1/M5 FVG Limit",
        commonTrap:
            "Taking FVG setups outside the strict 60-minute macro window during slow sideways hours.",
        style: "Scalp",
        market: "Forex & Gold",
        schematicType: "silver-bullet",
        rules: "1. Trade strictly inside the 60-minute Silver Bullet window\n2. Wait for a stop sweep of nearest session high or low\n3. Spot strong move leaving a clean Fair Value Gap (FVG)\n4. Set limit entry inside FVG",
        ruleItems: [
            {
                title: "Trade strictly inside the 60-minute Silver Bullet window",
                category: "SESSION",
                severity: "HIGH",
            },
            {
                title: "Wait for stop sweep of nearest session high or low",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Confirm strong momentum candle leaving a clean Fair Value Gap (FVG)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Set limit entry inside FVG with hard SL behind swing",
                category: "ENTRY",
                severity: "HIGH",
            },
        ],
        color: "#06B6D4",
        setupType: "Scalp",
        timeframes: ["M5", "M1"],
        pairs: ["XAUUSD", "EURUSD", "US30"],
        idealEntry: "Fair Value Gap (FVG) 50% midpoint inside window",
        idealStopLoss: "Beyond breakout candle swing high or low",
        idealTakeProfit: "Target 50-80 pips ($5-$8 on XAUUSD) or next opposite stops",
        riskRewardMin: 2.0,
        referenceImages: [],
    },

    {
        id: "volume-profile-val-poc",
        name: "Strategy 21 - Volume Profile Value Area to POC",
        description:
            "Trade outer Session Value Area boundaries (VAL or VAH) only when lined up with a fresh M15 supply/demand zone, targeting the Daily POC.",
        formula: "VAL/VAH Edge + M15 Base Zone → Rejection Confirm → Daily POC TP",
        commonTrap:
            "Entering trades right on the middle Daily POC line where messy sideways trading stalls both buyers and sellers.",
        style: "Intraday",
        market: "XAUUSD & Futures",
        schematicType: "volume-profile-poc",
        rules: "1. Never open new entries right on the middle Daily POC line\n2. Confirm fresh M15 Base Zone overlaps Session VAL (Buy) or VAH (Sell)\n3. Place hard SL beyond the outer Value Area boundary wick\n4. Take TP1 at Daily POC and hold remaining position toward opposite edge",
        ruleItems: [
            {
                title: "Verify session range shape and skip entries right on middle Daily POC",
                category: "SESSION",
                severity: "HIGH",
            },
            {
                title: "Line up fresh M15 Demand at VAL or fresh M15 Supply at VAH",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Set hard SL outside outer Value Area boundary + spread buffer",
                category: "RISK",
                severity: "HIGH",
            },
            {
                title: "Take primary profit at the Daily POC line",
                category: "EXIT",
                severity: "MEDIUM",
            },
        ],
        color: "#0EA5E9",
        setupType: "Mean Reversion",
        timeframes: ["H1", "M15", "M5"],
        pairs: ["XAUUSD", "EURUSD", "US30"],
        idealEntry: "Limit or rejection close at VAL (Buy) / VAH (Sell) boundary",
        idealStopLoss: "Beyond outer Value Area edge and M15 base high or low",
        idealTakeProfit: "Daily POC (TP1) and opposite Value Area boundary (TP2)",
        riskRewardMin: 2.2,
        referenceImages: [],
    },
    {
        id: "trade-manager-split-tp",
        name: "Strategy 22 - 3-Part Take Profit & Auto Breakeven",
        description:
            "Split each MT5 setup into 3 equal orders (33% each across TP1, TP2, TP3) with automatic breakeven at TP1 and cleanup of unfilled limits.",
        formula: "Risk <= 1.5% Check → 3 Equal Orders (TP1/TP2/TP3) → TP1 Auto-BE",
        commonTrap:
            "Moving your stop-loss manually or forgetting unfilled limit orders after price already hit TP1.",
        style: "Scalp",
        market: "XAUUSD (MT5)",
        schematicType: "split-tp-be",
        rules: "1. Check total setup risk <= 1.5% equity before placing orders\n2. Split volume into 3 equal orders at TP1, TP2, TP3 (33% each)\n3. Auto-move remaining stops to Breakeven + offset at TP1\n4. Auto-cancel remaining unfilled limits once TP1 hits",
        ruleItems: [
            {
                title: "Check total setup risk <= 1.5% account equity before entry",
                category: "RISK",
                severity: "HIGH",
            },
            {
                title: "Split entry volume into 3 equal orders across TP1, TP2, TP3 (33% each)",
                category: "ENTRY",
                severity: "HIGH",
            },
            {
                title: "Trigger Auto-BE + offset as soon as TP1 closes in profit",
                category: "MANAGEMENT",
                severity: "HIGH",
            },
            {
                title: "Cancel remaining unfilled pending orders once TP1 hits",
                category: "EXIT",
                severity: "MEDIUM",
            },
        ],
        color: "#F59E0B",
        setupType: "Execution Protocol",
        timeframes: ["M15", "M5"],
        pairs: ["XAUUSD"],
        idealEntry: "Confirmed setup split into 3 equal orders (TP1 / TP2 / TP3)",
        idealStopLoss: "Structural swing stop checked against live Dollar R:R",
        idealTakeProfit: "TP1 (50 pips) / TP2 (100 pips) / TP3 (200 pips) scaled",
        riskRewardMin: 2.0,
        referenceImages: [],
    },
];

function extractStrategyNumber(name: string): number {
    const match = name.match(/^Strategy\s+(\d+)\s*-/i);
    return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

export const ACADEMY_SPECIALTY_PRESETS: PlaybookPreset[] = [];

export const PLAYBOOK_PRESETS: PlaybookPreset[] = [
    ...CORE_NUMBERED_PRESETS,
    ...Object.values(EXTENDED_PLAYBOOK_PRESETS),
].sort((a, b) => extractStrategyNumber(a.name) - extractStrategyNumber(b.name));

export function getPlaybookPresetById(id: string): PlaybookPreset | undefined {
    return (
        PLAYBOOK_PRESETS.find((preset) => preset.id === id) ??
        ACADEMY_SPECIALTY_PRESETS.find((preset) => preset.id === id)
    );
}
