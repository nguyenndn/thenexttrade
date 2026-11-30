import type { Metadata } from "next";
import { EconomicCalendarClient } from "./EconomicCalendarClient";
import { EconomicCalendarSeoContent } from "@/components/tools/economic-calendar/EconomicCalendarSeoContent";
import { ToolViewTracker } from "@/components/tools/ToolViewTracker";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import { JsonLd } from "@/components/seo/JsonLd";
import {
    getToolBySlug,
    getToolMetadata,
    getSimilarTools,
} from "@/config/tools-data";
import { getBaseUrl } from "@/lib/url";

export const revalidate = 86400;
export const metadata: Metadata = getToolMetadata("economic-calendar");

export default function EconomicCalendarPage() {
    const tool = getToolBySlug("economic-calendar")!;
    const similarTools = getSimilarTools("economic-calendar", 6);
    const baseUrl = getBaseUrl();

    return (
        <>
            <ToolViewTracker slug={tool.slug} />

            <BreadcrumbJsonLd
                items={[
                    { name: "Home", href: "/" },
                    { name: "Tools", href: "/tools" },
                    { name: tool.title, href: `/tools/${tool.slug}` },
                ]}
            />

            <JsonLd
                type="SoftwareApplication"
                data={{
                    name: tool.title,
                    description: tool.seoDescription,
                    url: `${baseUrl}/tools/${tool.slug}`,
                    applicationCategory: "FinanceApplication",
                    operatingSystem: "Web Browser",
                    offers: {
                        "@type": "Offer",
                        price: "0",
                        priceCurrency: "USD",
                    },
                }}
            />

            <JsonLd
                type="HowTo"
                data={{
                    name: `How to Use ${tool.title}`,
                    description: tool.seoDescription,
                    step: tool.howToUse.map((s, idx) => ({
                        "@type": "HowToStep",
                        position: idx + 1,
                        name: s.step,
                        text: s.detail,
                    })),
                }}
            />

            <JsonLd
                type="FAQPage"
                data={{
                    mainEntity: tool.faqs.map((faq) => ({
                        "@type": "Question",
                        name: faq.question,
                        acceptedAnswer: {
                            "@type": "Answer",
                            text: faq.answer,
                        },
                    })),
                }}
            />

            <EconomicCalendarClient
                seoFooter={
                    <EconomicCalendarSeoContent
                        tool={tool}
                        similarTools={similarTools}
                    />
                }
            />
        </>
    );
}
