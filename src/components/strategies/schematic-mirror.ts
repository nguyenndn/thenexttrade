import type { SchematicScene, SchematicTone } from "./schematic-scenes";

function flipPrice(p: number): number {
    return Math.round((100 - p) * 1000) / 1000;
}

function flipZoneTone(tone: SchematicTone): SchematicTone {
    if (tone === "emerald") return "red";
    if (tone === "red") return "emerald";
    return tone;
}

const MIRROR_PHRASES: Record<string, string> = {
    "BASE SELL ABOVE BOS": "BASE BUY BELOW BOS",
    "BASE BUY BELOW BOS": "BASE SELL ABOVE BOS",
    "FLIP ZONE (SELL)": "FLIP ZONE (BUY)",
    "FLIP ZONE (BUY)": "FLIP ZONE (SELL)",
    "BASE BUY (H4)": "BASE SELL (H4)",
    "BASE SELL (H4)": "BASE BUY (H4)",
    "VAL + BASE BUY": "VAH + BASE SELL",
    "VAH + BASE SELL": "VAL + BASE BUY",
    "VAH SELL ZONE": "VAL BUY ZONE",
    "VAL BUY ZONE": "VAH SELL ZONE",
    "QML SELL LINE": "QML BUY LINE",
    "QML BUY LINE": "QML SELL LINE",
    "EQUAL HIGHS": "EQUAL LOWS",
    "EQUAL LOWS": "EQUAL HIGHS",
    "SESSION LOW": "SESSION HIGH",
    "SESSION HIGH": "SESSION LOW",
    "BASE BUY": "BASE SELL",
    "BASE SELL": "BASE BUY",
    "Upper BB": "Lower BB",
    "Lower BB": "Upper BB",
    "SSL Sweep": "BSL Sweep",
    "BSL Sweep": "SSL Sweep",
    "H4 High": "H4 Low",
    "H4 Low": "H4 High",
    "Wick Low": "Wick High",
    "Wick High": "Wick Low",
    "LH Open": "HL Open",
    "HL Open": "LH Open",
    "Breakdown": "Breakout",
    "Breakout": "Breakdown",
    "DEMAND": "SUPPLY",
    "SUPPLY": "DEMAND",
    "HH": "LL",
    "LL": "HH",
    "LH": "HL",
    "HL": "LH",
};

function escapeRegExp(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const PHRASE_KEYS = Object.keys(MIRROR_PHRASES)
    .filter((k) => k.length > 2)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);

const MASTER_MIRROR_REGEX = new RegExp(
    `(?:${PHRASE_KEYS.join("|")}|\\b(?:HH|LL|LH|HL)\\b)`,
    "g"
);

export function mirrorSchematicText(text: string): string {
    return text.replace(MASTER_MIRROR_REGEX, (match) => MIRROR_PHRASES[match] ?? match);
}

export function mirrorSchematicScene(scene: SchematicScene): SchematicScene {
    const flippedDir = scene.direction === "LONG" ? "SHORT" : "LONG";

    return {
        ...scene,
        direction: flippedDir,
        candles: scene.candles.map((c) => ({
            o: flipPrice(c.o),
            h: flipPrice(c.l),
            l: flipPrice(c.h),
            c: flipPrice(c.c),
        })),
        position: {
            ...scene.position,
            direction: flippedDir,
            entryPrice: flipPrice(scene.position.entryPrice),
            slPrice: flipPrice(scene.position.slPrice),
            tpPrice: flipPrice(scene.position.tpPrice),
        },
        zones: scene.zones?.map((z) => ({
            ...z,
            topPrice: flipPrice(z.bottomPrice),
            bottomPrice: flipPrice(z.topPrice),
            tone: flipZoneTone(z.tone),
            label: z.label ? mirrorSchematicText(z.label) : undefined,
        })),
        levels: scene.levels?.map((lv) => ({
            ...lv,
            price: flipPrice(lv.price),
            badgePos:
                lv.badgePos === "below"
                    ? "above"
                    : lv.badgePos === "above"
                      ? "below"
                      : undefined,
            badge: lv.badge ? mirrorSchematicText(lv.badge) : undefined,
        })),
        callouts: scene.callouts?.map((co) => ({
            ...co,
            price: flipPrice(co.price),
            pos: co.pos === "below" ? "above" : "below",
            label: mirrorSchematicText(co.label),
        })),
        polylines: scene.polylines?.map((pl) => ({
            ...pl,
            points: pl.points.map(([bx, bp]) => [bx, flipPrice(bp)] as const),
        })),
        fibRuler: scene.fibRuler
            ? {
                  ...scene.fibRuler,
                  levels: scene.fibRuler.levels.map((lv) => ({
                      label: lv.label,
                      price: flipPrice(lv.price),
                  })),
              }
            : undefined,
    };
}
