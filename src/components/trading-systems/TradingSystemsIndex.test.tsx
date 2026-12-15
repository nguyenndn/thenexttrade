import React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
    default: ({
        href,
        children,
        ...rest
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
        href: string;
        children: React.ReactNode;
    }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

vi.mock("next/image", () => ({
    default: ({
        src,
        alt,
        sizes,
        className,
    }: {
        src: string;
        alt: string;
        fill?: boolean;
        sizes?: string;
        className?: string;
    }) => <img src={src} alt={alt} sizes={sizes} className={className} />,
}));

import { getSystemsGridClass } from "@/app/trading-systems/page";
import { HowUnlockWorks } from "@/components/trading-systems/HowUnlockWorks";
import {
    TradingSystemCard,
    type TradingSystemCardData,
} from "@/components/trading-systems/TradingSystemCard";

const FORBIDDEN_FONT_CLASSES = /font-mono|font-serif|font-black|font-extrabold/;

const BANNED_AI_TERMS = [
    /\btelemetry\b/i,
    /\binstitutional\b/i,
    /\bcold risk math\b/i,
    /\bfrictionless\b/i,
    /\bseamlessly\b/i,
    /\bcutting-edge\b/i,
    /\bsupercharge\b/i,
    /\bdelve\b/i,
    /\butilizes\b/i,
    /\bsequence recovery\b/i,
    /\bEA-managed pruning\b/i,
    /\balgorithm update\b/i,
    /\btrade execution frequency\b/i,
    /\bPro Intelligence & AI tools\b/i,
];

function assertNoBannedCopy(text: string) {
    for (const pattern of BANNED_AI_TERMS) {
        expect(text).not.toMatch(pattern);
    }
    expect(text).not.toContain("\u2014");
}

describe("getSystemsGridClass", () => {
    it("uses 3-column desktop grid when count is 3", () => {
        const cls = getSystemsGridClass(3);
        expect(cls).toContain("lg:grid-cols-3");
        expect(cls).toContain("md:grid-cols-2");
    });

    it("uses 2-column grid without lg:grid-cols-3 when count is 2 or 4", () => {
        for (const count of [2, 4]) {
            const cls = getSystemsGridClass(count);
            expect(cls).toContain("md:grid-cols-2");
            expect(cls).not.toContain("lg:grid-cols-3");
        }
    });

    it("centers single card with max-w-xl when count is 1", () => {
        const cls = getSystemsGridClass(1);
        expect(cls).toContain("max-w-xl");
        expect(cls).not.toContain("lg:grid-cols-3");
    });
});

describe("TradingSystemCard", () => {
    const sampleSystem: TradingSystemCardData = {
        id: "snr-system",
        name: "GSN SNR System",
        typeLabel: "Expert Advisor",
        version: "1.0",
        platform: "MT5",
        description:
            "5-module MT5 Limit Grid EA for XAUUSD. Scans closed candles to place spaced Buy/Sell Limits with hard broker SL/TP and zero DCA.",
        bullets: [
            "5 closed-candle modules (MSNR, SMC/OTE, SNR, S&D, QML)",
            "Spaced Buy & Sell Limits with hard broker SL/TP (no DCA)",
        ],
        thumbnail: "/images/trading-systems/snr-system.png",
        href: "/trading-systems/snr-system",
        ctaLabel: "View System Details",
    };

    it("renders badge, version/platform meta, CTA label, and clean typography", () => {
        const html = renderToStaticMarkup(
            <TradingSystemCard system={sampleSystem} />
        );

        expect(html).toContain("Expert Advisor");
        expect(html).toContain("v1.0 · MT5");
        expect(html).toContain("View System Details");
        expect(html).toContain(
            "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
        );
        expect(html).not.toMatch(FORBIDDEN_FONT_CLASSES);
        assertNoBannedCopy(html);
    });
});

describe("HowUnlockWorks", () => {
    it("renders all 4 Partner Brokers, at most 1 svg icon, and clean editorial copy", () => {
        const html = renderToStaticMarkup(<HowUnlockWorks />);

        expect(html).toContain("Exness");
        expect(html).toContain("Vantage");
        expect(html).toContain("VT Markets");
        expect(html).toContain("Ultima Markets");
        expect(html).toContain("View Partner Brokers");

        const svgCount = (html.match(/<svg\b/g) ?? []).length;
        expect(svgCount).toBeLessThanOrEqual(1);

        expect(html).not.toMatch(FORBIDDEN_FONT_CLASSES);
        assertNoBannedCopy(html);
    });
});

describe("src/app/trading-systems/page.tsx source checks", () => {
    it("includes 4 Partner Brokers and excludes removed systems, icons, fonts, and AI clichés", () => {
        const pagePath = path.resolve(
            process.cwd(),
            "src/app/trading-systems/page.tsx"
        );
        const source = fs.readFileSync(pagePath, "utf8");

        expect(source).toContain(
            "4 Partner Brokers (Exness, Vantage, VT Markets, or Ultima Markets)"
        );
        expect(source).not.toContain("GSN Shadow Matrix");
        expect(source).not.toContain("Shadow Matrix");
        expect(source).not.toMatch(/\b(CheckCircle2|Cpu|ShieldCheck)\b/);
        expect(source).not.toMatch(FORBIDDEN_FONT_CLASSES);
        assertNoBannedCopy(source);
    });
});
