import { AccountStatus, type EAProduct } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Strip raw protected R2 object keys before passing EAProduct records to Client Components
 * while keeping truthy/null availability flags intact for UI rendering.
 */
export function redactEaProductPaths<
    T extends { fileMT5: string | null; fileMT4?: string | null },
>(product: T): T {
    return {
        ...product,
        fileMT5: product.fileMT5 ? "AVAILABLE" : null,
        ...("fileMT4" in product
            ? { fileMT4: product.fileMT4 ? "AVAILABLE" : null }
            : {}),
    };
}

const SHADOW_MATRIX_SLUG_ALIASES = [
    "shadow-matrix",
    "gsn-shadow-matrix",
    "gsn-shadown-matrix",
    "shadown-matrix",
    "gsn-phoenix-grid",
];

export function buildCandidateProductSlugs(rawSlug: string): string[] {
    const trimmed = rawSlug.trim().toLowerCase();
    const normalized = trimmed.replace(/[^a-z0-9]/g, "");

    if (
        normalized === "goldscalperninja" ||
        normalized === "goldscalperninjaea" ||
        normalized === "gsnea"
    ) {
        return ["goldscalperninja", "goldscalperninja-ea", "gsn-ea"];
    }

    if (normalized === "trademanager" || normalized === "gsntrademanager") {
        return ["trade-manager", "gsn-trade-manager"];
    }

    if (
        normalized === "gsnphoenixgrid" ||
        normalized === "gsnshadowmatrix" ||
        normalized === "gsnshadownmatrix" ||
        normalized === "shadowmatrix" ||
        normalized === "shadownmatrix"
    ) {
        return SHADOW_MATRIX_SLUG_ALIASES;
    }

    if (trimmed === "snr-system" || trimmed === "gsn-snr-system") {
        return ["snr-system", "gsn-snr-system"];
    }

    return [trimmed];
}

export async function findActiveDashboardEaProduct(
    slugOrId: string
): Promise<EAProduct | null> {
    const candidateSlugs = buildCandidateProductSlugs(slugOrId);

    const bySlug = await prisma.eAProduct.findFirst({
        where: {
            isActive: true,
            slug: { in: candidateSlugs },
        },
    });
    if (bySlug) return redactEaProductPaths(bySlug);

    const byId = await prisma.eAProduct.findFirst({
        where: {
            isActive: true,
            id: slugOrId.trim(),
        },
    });
    return byId ? redactEaProductPaths(byId) : null;
}

export async function getUserHasApprovedEaLicense(
    userId: string
): Promise<boolean> {
    const now = new Date();

    const [approvedLicense, activeProEntitlement, verifiedIbAccount] =
        await Promise.all([
            prisma.eALicense.findFirst({
                where: {
                    userId,
                    status: AccountStatus.APPROVED,
                    OR: [{ expiryDate: null }, { expiryDate: { gte: now } }],
                },
                select: { id: true },
            }),
            prisma.proEntitlement.findFirst({
                where: {
                    userId,
                    tradingAccountId: { not: null },
                    status: { in: ["ACTIVE", "GRACE"] },
                    OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
                },
                select: { id: true },
            }),
            prisma.tradingAccount.findFirst({
                where: {
                    userId,
                    accountNumber: { not: null },
                    ibAttribution: { in: ["VERIFIED", "CONFIRMED"] },
                },
                select: { id: true },
            }),
        ]);

    return Boolean(
        approvedLicense || activeProEntitlement || verifiedIbAccount
    );
}
