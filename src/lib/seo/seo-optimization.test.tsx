import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { render, screen } from "@testing-library/react";

const { mockFindManyArticles, mockFindManyLessons, mockIsAcademyEnabled } =
    vi.hoisted(() => ({
        mockFindManyArticles: vi.fn(async () => [
            {
                slug: "what-is-forex-trading",
                updatedAt: new Date("2026-11-30T00:00:00Z"),
                category: { slug: "forex-basics" },
            },
        ]),
        mockFindManyLessons: vi.fn(async () => [
            {
                slug: "what-is-forex-the-6-6-trillion-market-nobody-explained-properly",
                updatedAt: new Date("2026-11-30T00:00:00Z"),
            },
            {
                slug: "currency-pairs-explained-base-quote-and-why-they-always-travel-in-twos",
                updatedAt: new Date("2026-11-30T00:00:00Z"),
            },
        ]),
        mockIsAcademyEnabled: vi.fn(async () => true),
    }));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        article: {
            findMany: mockFindManyArticles,
        },
        lesson: {
            findMany: mockFindManyLessons,
        },
    },
}));

vi.mock("@/app/admin/academy/actions", () => ({
    isAcademyEnabled: mockIsAcademyEnabled,
}));

vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(async () => null),
}));

vi.mock("@/components/tools/ToolsPageShell", () => ({
    ToolsPageShell: ({ children }: { children: React.ReactNode }) => (
        <div data-testid="tools-shell">{children}</div>
    ),
}));

vi.mock("@/components/tools/ToolViewTracker", () => ({
    ToolViewTracker: () => null,
}));

vi.mock("@/components/tools/ToolRelatedGuides", () => ({
    ToolRelatedGuides: () => null,
}));

vi.mock("@/components/tools/FAQAccordion", () => ({
    FAQAccordion: () => null,
}));

vi.mock("@/components/tools/SimilarTools", () => ({
    SimilarTools: () => null,
}));

import {
    isTruncatedMetaDescription,
    isTruncatedMetaTitle,
    resolveSeoDescription,
    resolveSeoTitle,
} from "./metadata-sanitizer";
import { ALL_TOOLS, getToolBySlug, getToolMetadata } from "@/config/tools-data";
import {
    LESSON_TO_ARTICLE_CANONICAL_MAP,
    TOOL_RELATED_ARTICLE_SLUGS,
} from "@/config/seo-topic-map";
import { ToolPageLayout } from "@/components/tools/ToolPageLayout";
import { PartnerCard } from "@/app/brokers/PartnerCard";
import { BrokerRankingActions } from "@/components/home/broker-rankings/BrokerRankingActions";
import sitemap from "@/app/sitemap";

describe("SEO & Performance Optimization Suite", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("1. repairs truncated DB metaTitle & metaDescription strings cleanly", () => {
        expect(
            isTruncatedMetaTitle(
                "ADX Indicator How to Use: The Complete Guide to Measuring"
            )
        ).toBe(true);
        expect(
            isTruncatedMetaTitle(
                "Best Currency Pairs for Beginners: The 3 Pairs That Make"
            )
        ).toBe(true);

        const fixedAdxTitle = resolveSeoTitle({
            metaTitle: "ADX Indicator How to Use: The Complete Guide to Measuring",
            title: "ADX Indicator How to Use: The Complete Guide to Measuring Trend Strength",
        });
        expect(fixedAdxTitle.length).toBeLessThanOrEqual(58);
        expect(isTruncatedMetaTitle(fixedAdxTitle)).toBe(false);

        const fixedPairsTitle = resolveSeoTitle({
            metaTitle: "Best Currency Pairs for Beginners: The 3 Pairs That Make",
            title: "Best Currency Pairs for Beginners: The 3 Pairs That Make Learning Easy",
        });
        expect(fixedPairsTitle.length).toBeLessThanOrEqual(58);
        expect(isTruncatedMetaTitle(fixedPairsTitle)).toBe(false);

        expect(
            isTruncatedMetaDescription(
                "Ever Entered a Trade That Looked Perfect — You jump in"
            )
        ).toBe(true);
        expect(isTruncatedMetaDescription("It's the")).toBe(true);

        const fixedDesc = resolveSeoDescription({
            metaDescription: "It's the",
            content:
                "<p>XAU/USD moves quickly during London and New York sessions. Calculating exact pip risk prevents oversized losses on gold accounts.</p>",
            fallbackTitle: "XAU USD Gold Trading Complete Guide",
        });
        expect(fixedDesc.length).toBeGreaterThanOrEqual(90);
        expect(fixedDesc.length).toBeLessThanOrEqual(158);
        expect(/[.!?]$/.test(fixedDesc)).toBe(true);
        expect(isTruncatedMetaDescription(fixedDesc)).toBe(false);
    });

    it("2. enforces tight SEO titles, meta descriptions & topic links across all 17 tools", () => {
        expect(ALL_TOOLS).toHaveLength(17);

        for (const tool of ALL_TOOLS) {
            expect(tool.seoTitle).not.toContain("|");
            expect(tool.seoTitle.length).toBeLessThanOrEqual(48);
            expect(tool.seoDescription.length).toBeGreaterThanOrEqual(130);
            expect(tool.seoDescription.length).toBeLessThanOrEqual(162);
            expect(tool.seoDescription.endsWith(".")).toBe(true);
            expect(TOOL_RELATED_ARTICLE_SLUGS[tool.slug]?.length).toBeGreaterThanOrEqual(3);

            const metadata = getToolMetadata(tool.slug);
            expect(metadata.title).toBe(tool.seoTitle);
            expect(metadata.description).toBe(tool.seoDescription);
        }
    });

    it("3. omits fabricated aggregateRating from ToolPageLayout SoftwareApplication JSON-LD", async () => {
        const tool = getToolBySlug("pip-value-calculator")!;
        const element = await ToolPageLayout({
            tool,
            children: <div>Calculator</div>,
        });
        const html = renderToString(element);

        expect(html).toContain("SoftwareApplication");
        expect(html).not.toContain("aggregateRating");
        expect(html).not.toContain("AggregateRating");
    });

    it('4. marks external affiliate partner links with rel="noopener noreferrer sponsored"', () => {
        const { unmount } = render(
            <PartnerCard
                item={{
                    name: "Dupoin",
                    desc: "Global Broker",
                    logo: null,
                    initials: "DP",
                    color: "#000",
                    url: "https://dupoin.pro/13qrvfwmw",
                    minDeposit: "$10",
                    maxLeverage: "1:1000",
                    regulation: "FSA",
                    features: ["Raw spreads"],
                }}
                ctaLabel="Open Account"
                categoryKey="brokers"
                onTrackClick={() => {}}
            />
        );
        const cardLink = screen.getByRole("link", { name: /Open Account/i });
        expect(cardLink.getAttribute("rel")).toBe(
            "noopener noreferrer sponsored"
        );
        unmount();

        render(
            <BrokerRankingActions
                url="https://dupoin.pro/13qrvfwmw"
                activeTab="brokers"
            />
        );
        const homeLink = screen.getByRole("link", { name: /Trade Now/i });
        expect(homeLink.getAttribute("rel")).toBe(
            "noopener noreferrer sponsored"
        );
    });

    it("5. excludes canonicalized lessons from sitemap and boosts /tools/* priority to 0.9", async () => {
        const entries = await sitemap();
        const urls = entries.map((e) => e.url);

        const mappedLessonSlug =
            "what-is-forex-the-6-6-trillion-market-nobody-explained-properly";
        expect(LESSON_TO_ARTICLE_CANONICAL_MAP[mappedLessonSlug]).toBe(
            "what-is-forex-trading"
        );
        expect(urls.some((u) => u.includes(mappedLessonSlug))).toBe(false);
        expect(
            urls.some((u) =>
                u.includes(
                    "/academy/lesson/currency-pairs-explained-base-quote-and-why-they-always-travel-in-twos"
                )
            )
        ).toBe(true);

        const pipToolEntry = entries.find((e) =>
            e.url.endsWith("/tools/pip-value-calculator")
        );
        expect(pipToolEntry?.priority).toBe(0.9);
    });
});
