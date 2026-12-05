import { describe, expect, it } from "vitest";
import { PLAYBOOK_PRESETS } from "./playbook-presets";
import { getPlaybookDeepGuide } from "./playbook-guides";
import { SCHEMATIC_SCENES } from "@/components/strategies/schematic-scenes";
import { CORE_SCENE_REPLAY_CONFIGS } from "./strategy-replay-scenes-core";
import { EXTENDED_SCENE_REPLAY_CONFIGS } from "./strategy-replay-scenes-extended";
import { PRICE_ACTION_SCENE_REPLAY_CONFIGS } from "./strategy-replay-scenes-price-action";

const BANNED_TERMS = [
    "unlock your potential",
    "elevate your trading",
    "empowering traders",
    "seamlessly",
    "deep dive",
    "delve into",
    "master the art",
    "game-changing",
    "revolutionize",
    "supercharge",
    "breek",
    "tradingmientrung",
    "xr boom",
    "hooking trendline",
    "rare snr",
    "post-dump",
    "post-pump",
    "knife-catch",
    "falling knife",
    "unfresh",
    "non-fresh",
    "roadblock",
    "clean air",
    "harvest",
    "battlefield",
    "no-man's-land",
    "asian squeeze",
    "range squeeze",
    "coiled spring",
    "secret of 411",
    "isl and hsl",
    "isl + hsl",
    "isl / hsl",
    "ul/ll",
    "ul / ll",
    "upper limit (ul)",
    "lower limit (ll)",
    "poc magnet",
    "∩",
    "gsn trade manager",
    "gold bloom",
    "void seam",
    "wick seam",
    "thin seam",
    "open-close seam",
    "refined seam",
    "inflection",
    "vertices",
    "vertex",
    "handoff",
    "judas swing",
    "consequent encroachment",
    "entry tf - 1",
    "3:3:3",
    "sibling pending",
    "atomic order",
    "unfair auction",
    "stop raid",
    "asymmetry",
    "asymmetric",
    "polarity",
    "2σ",
    "asian sideway ",
    "sideway s/r",
    "unmitigated",
    "mitigated",
    "displacement",
    "displaces",
    "invalidation",
    "equilibrium",
    "balanced auction",
    "encapsulating",
    "intervening",
    "unobstructed",
    "msnr",
];

const BANNED_WORD_PATTERNS: RegExp[] = [
    /\broom\b/i,
    /\bshelf\b|\bshelves\b/i,
    /\bretir(e|ed|es|ing)\b/i,
    /\btap(s|ped|ping)?\b/i,
    /\bstay(ing)? flat\b/i,
    /\bblind(ly)?\b/i,
    /\bfad(e|es|ed|ing)\b/i,
    /\bchop(py)?\b/i,
    /\bpocket(s)?\b/i,
    /\bripples\b/i,
    /\brunway\b/i,
    /\bgrazed\b/i,
    /\bsmash(es|ed|ing)?\b/i,
    /\bunderwater\b/i,
    /\btilt\b/i,
    /\bcramped\b/i,
    /\brunner(s)?\b/i,
    /\bresting\b/i,
    /\b(stop|wick) pool(s)?\b/i,
    /\bkillzone(s)?\b/i,
    /\bmarubozu\b/i,
    /\bmss\b/i,
    /\bote\b/i,
    /\bpoi\b/i,
    /\bconfluence\b/i,
    /\bopposing\b/i,
    /\b(external|internal) (h4|d1|m15|m5|swing|s\/r|pullback|high|low|liquidity|structure|target)\b/i,
    /\b3-tier\b|\btier [123]\b|\btiers 1\b/i,
    /\btrend draw\b/i,
    /\bdelivery\b/i,
    /\bimpuls(e|es|ive)\b/i,
    /\bstale\b/i,
    /\bawait(s|ed|ing)?\b/i,
    /\b(beneath|underneath)\b/i,
    /\banchor(s|ed|ing)?\b/i,
    /\bextreme(s)?\b/i,
    /\borigin\b/i,
    /\bclearance\b/i,
    /\bcalibrat(e|ed|es|ing)\b/i,
    /\b(htf|ltf)\b/i,
    /\bdecisive(ly)?\b/i,
    /\bfuel(s|ed|ing)?\b/i,
    /\b(pays|yields)\b/i,
    /\bdemand a\b|\bdemands a\b|\bdemanding\b/i,
    /\b(compresses|blended|outranks?)\b/i,
    /\bpierc(e|es|ed|ing)\b/i,
    /\buntouched\b/i,
    /\bstrict(ly)?\b/i,
    /\bcapped\b/i,
    /\bequity\b/i,
    /\btail(s)?\b/i,
    /\bfar\s+(zone|top|bottom|flip[\s-]?)?\s*edge\b/i,
    /(<=|>=)/,
    /\bcoincid(e|es|ed|ing)\b/i,
    /\bdeparture(s)?\b/i,
    /\bnested\b/i,
    /\bexpansion\b/i,
    /\bcontext\b/i,
    /\bgently\b/i,
    /\bslic(e|es|ed|ing)\b/i,
    /\bproject(ed|s|ing)?\b/i,
    /\bboundar(y|ies)\b/i,
    /\binstitutional\b/i,
    /\bstructural\b/i,
    /\bexhaust(ed|ion|s)?\b/i,
    /\bprecision\b/i,
    /\babsorption\b/i,
    /\bsubsequent\b/i,
    /\breclaim(s|ed|ing)?\b/i,
];

function collectStringValues(value: unknown): string[] {
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) return value.flatMap(collectStringValues);
    if (value && typeof value === "object") {
        return Object.values(value).flatMap(collectStringValues);
    }
    return [];
}

function assertCleanGlobalTraderCopy(rawText: string, scopeLabel: string) {
    const lowered = rawText.toLowerCase();
    for (const banned of BANNED_TERMS) {
        expect(lowered, `${scopeLabel} contains "${banned}"`).not.toContain(banned);
    }
    for (const pattern of BANNED_WORD_PATTERNS) {
        expect(rawText, `${scopeLabel} matches ${pattern}`).not.toMatch(pattern);
    }
}

describe("Playbook deep strategy guides", () => {
    it("provides complete structured execution guides for all 28 gallery strategies", () => {
        expect(PLAYBOOK_PRESETS).toHaveLength(28);
        expect(PLAYBOOK_PRESETS.find((p) => p.id === "bb-snr-confluence")).toBeUndefined();
        expect(PLAYBOOK_PRESETS.find((p) => p.id === "bb-snr-wick-rejection")).toBeUndefined();
        expect(PLAYBOOK_PRESETS.find((p) => p.id === "trade-manager-split-tp")).toBeUndefined();
        expect(PLAYBOOK_PRESETS[6]?.id).toBe("fresh-snr-zone");
        expect(PLAYBOOK_PRESETS[6]?.name).toBe("Strategy 7 - Fresh S/R Zone");
        expect(PLAYBOOK_PRESETS.slice(21).map((p) => p.id)).toEqual([
            "pinbar-zone-rejection",
            "inside-bar-zone-breakout",
            "trendline-break-retest",
            "mtf-top-down-curve",
            "breakout-pullback-entry",
            "sbr-rbs-role-reversal",
            "engulfing-zone-reversal",
        ]);
        expect(PLAYBOOK_PRESETS[21]?.name).toBe("Strategy 22 - Price Action Pinbar (Hammer & Shooting Star) at Zone");
        expect(PLAYBOOK_PRESETS[27]?.name).toBe("Strategy 28 - Bullish & Bearish Engulfing at Key Zone");

        for (const preset of PLAYBOOK_PRESETS) {
            const guide = getPlaybookDeepGuide(preset.id);
            expect(guide, `Missing deep guide for ${preset.id}`).toBeDefined();
            if (!guide) continue;

            expect(guide.presetId).toBe(preset.id);
            expect(guide.coreProblem.trim().length).toBeGreaterThan(20);
            expect(guide.institutionalEdge.trim().length).toBeGreaterThan(20);
            expect(guide.xauusdPipCalibration.trim().length).toBeGreaterThan(15);
            expect(guide.sessionBestWindow.length).toBeLessThanOrEqual(28);
            expect(guide.sessionBestWindow).not.toMatch(/[()0-9:]/);
            expect(guide.glossary.length).toBeGreaterThanOrEqual(3);
            expect(guide.executionSteps.length).toBeGreaterThanOrEqual(5);

            guide.executionSteps.forEach((step, idx) => {
                expect(step.stepNumber).toBe(idx + 1);
                expect(step.title.trim().length).toBeGreaterThan(3);
                expect(step.definition.trim().length).toBeGreaterThan(15);
                expect(step.howToIdentify.length).toBeGreaterThanOrEqual(3);
                expect(step.validityCondition.trim().length).toBeGreaterThan(10);
            });

            expect(guide.oppositeSideMirror.bullets.length).toBeGreaterThanOrEqual(4);
            expect(guide.mt5ExecutionNotes.length).toBeGreaterThanOrEqual(3);
            expect(guide.reasonsOfEntry).toHaveLength(4);
            guide.reasonsOfEntry.forEach((reason, idx) => {
                expect(reason.stepLabel).toBe(`#${idx + 1}`);
                expect(reason.checks.length).toBeGreaterThanOrEqual(2);
                expect(reason.mirror.checks.length).toBeGreaterThanOrEqual(2);
                const reasonTexts = [
                    reason.title,
                    reason.mirror.title,
                    ...reason.checks,
                    ...reason.mirror.checks,
                ];
                for (const text of reasonTexts) {
                    expect(text, `${preset.id} reason contains raw comparison symbol`).not.toMatch(/[<>]=?|\s[<>]\s/);
                    expect(text, `${preset.id} reason uses cryptic "SL past"`).not.toMatch(/sl past/i);
                    expect(text, `${preset.id} reason uses cryptic "far edge/zone"`).not.toMatch(/far (zone|edge)/i);
                }
                for (const check of [...reason.checks, ...reason.mirror.checks]) {
                    expect(check.length, `${preset.id} reason check too long: ${check}`).toBeLessThanOrEqual(75);
                }
            });

            const { id: _id, schematicType: _st, ...presetCopy } = preset;
            const { presetId: _pid, ...guideCopy } = guide;
            const scene = SCHEMATIC_SCENES[preset.schematicType];
            const sceneLabels = [
                ...(scene.zones?.map((z) => z.label ?? "") ?? []),
                ...(scene.levels?.map((lv) => lv.badge ?? "") ?? []),
                ...(scene.callouts?.map((c) => c.label) ?? []),
                scene.timeBand?.label ?? "",
            ];

            const rawCopy = collectStringValues({ presetCopy, guideCopy, sceneLabels }).join("\n");
            assertCleanGlobalTraderCopy(rawCopy, preset.id);
        }

        const replayEntries = Object.entries({
            ...CORE_SCENE_REPLAY_CONFIGS,
            ...EXTENDED_SCENE_REPLAY_CONFIGS,
            ...PRICE_ACTION_SCENE_REPLAY_CONFIGS,
        });
        for (const [sceneKey, config] of replayEntries) {
            const stepText = collectStringValues(
                config.steps.map((s) => ({
                    primary: s.primary,
                    mirrored: s.mirrored,
                }))
            ).join("\n");
            assertCleanGlobalTraderCopy(stepText, `replay:${sceneKey}`);
        }

        const strategy19 = PLAYBOOK_PRESETS.find((p) => p.id === "asian-range-squeeze");
        expect(strategy19?.name).toContain("Sideway");
        const sidewayZoneLabel = SCHEMATIC_SCENES["range-squeeze"].zones?.[0]?.label ?? "";
        expect(sidewayZoneLabel).toBe("ASIAN SIDEWAYS");

        const strategy10 = PLAYBOOK_PRESETS.find((p) => p.id === "swing-liquidity-sweep");
        expect(strategy10?.name).toContain("Liquidity Sweep");
        expect(strategy10?.name).not.toMatch(/stop[\s-]*sweep/i);
        const strategy10Combined = JSON.stringify({
            preset: strategy10,
            guide: getPlaybookDeepGuide("swing-liquidity-sweep"),
            callouts: SCHEMATIC_SCENES["liquidity-sweep"].callouts,
            replay: CORE_SCENE_REPLAY_CONFIGS["liquidity-sweep"],
        });
        expect(strategy10Combined).toContain("LIQUIDITY SWEEP");
        expect(strategy10Combined).not.toMatch(/stop[\s-]*sweep/i);

        expect(PLAYBOOK_PRESETS.find((p) => p.id === "ict-htf-poi-ote")).toBeUndefined();
        const strategy14 = PLAYBOOK_PRESETS.find((p) => p.id === "h4-zone-liquidity-sweep-fvg");
        expect(strategy14?.name).toContain("Liquidity Sweep");
        const strategy14Combined = JSON.stringify({
            preset: strategy14,
            guide: getPlaybookDeepGuide("h4-zone-liquidity-sweep-fvg"),
            callouts: SCHEMATIC_SCENES["ict-ote"].callouts,
            replay: EXTENDED_SCENE_REPLAY_CONFIGS["ict-ote"],
        });
        expect(strategy14Combined).toContain("LIQUIDITY SWEEP");
        expect(strategy14Combined).not.toMatch(/stop[\s-]*sweep|ssl[\s-]*sweep|bsl[\s-]*sweep/i);

        const strategy15 = PLAYBOOK_PRESETS.find((p) => p.id === "smc-london-sweep");
        expect(strategy15?.name).toBe("Strategy 15 - London Session Liquidity Sweep & Reversal");
        expect(strategy15?.name).not.toMatch(/stop[\s-]*sweep/i);
        expect(SCHEMATIC_SCENES["london-sweep"].zones?.[0]?.label).toBe("ASIAN RANGE");
        expect(SCHEMATIC_SCENES["london-sweep"].zones?.[0]?.label).not.toContain("54P");
        const strategy15Combined = JSON.stringify({
            preset: strategy15,
            guide: getPlaybookDeepGuide("smc-london-sweep"),
            zones: SCHEMATIC_SCENES["london-sweep"].zones,
            callouts: SCHEMATIC_SCENES["london-sweep"].callouts,
            replay: EXTENDED_SCENE_REPLAY_CONFIGS["london-sweep"],
        });
        expect(strategy15Combined).toContain("LIQUIDITY SWEEP");
        expect(strategy15Combined).not.toMatch(/stop[\s-]*sweep|ssl[\s-]*sweep|bsl[\s-]*sweep/i);
    });
});
