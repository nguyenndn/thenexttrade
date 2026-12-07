import { prisma } from "@/lib/prisma";
import {
    TRADING_SYSTEMS_DATA,
    getCanonicalSystemPageSlug,
    type SystemData,
} from "@/config/trading-systems-data";
import { buildCandidateProductSlugs } from "./user-license-access.server";

/**
 * Filter static public Trading Systems catalog against live DB `EAProduct.isActive`.
 * When an EA is toggled OFF in Admin, it disappears from public listings, search, sitemap, and LLM feeds.
 */
export async function getActivePublicTradingSystems(): Promise<SystemData[]> {
    try {
        const products = await prisma.eAProduct.findMany({
            select: { slug: true, isActive: true },
        });

        const statusByCanonicalSlug = new Map<string, boolean>();
        for (const product of products) {
            const canonicalSlug = getCanonicalSystemPageSlug(product.slug);
            const prev = statusByCanonicalSlug.get(canonicalSlug) ?? false;
            statusByCanonicalSlug.set(canonicalSlug, prev || product.isActive);
        }

        return TRADING_SYSTEMS_DATA.filter(
            (sys) => statusByCanonicalSlug.get(sys.slug) === true
        );
    } catch (error) {
        console.warn(
            "[public-systems] Falling back to static TRADING_SYSTEMS_DATA due to DB read failure:",
            error
        );
        return TRADING_SYSTEMS_DATA;
    }
}

/**
 * Check whether a canonical or aliased public trading-system slug is active in DB.
 */
export async function isPublicTradingSystemActive(
    slug: string
): Promise<boolean> {
    try {
        const candidateSlugs = buildCandidateProductSlugs(slug);
        const rows = await prisma.eAProduct.findMany({
            where: { slug: { in: candidateSlugs } },
            select: { isActive: true },
        });
        return rows.some((row) => row.isActive);
    } catch (error) {
        console.warn(
            "[public-systems] Falling back to active=true due to DB read failure:",
            error
        );
        return true;
    }
}
