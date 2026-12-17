import { notFound, redirect } from "next/navigation";
import { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { ProductDetailClient } from "./ProductDetailClient";
import { requireAdminPageAccess } from "@/lib/admin/auth.server";
import { buildProductFarmData } from "@/lib/admin/trading-systems/ea-farm-stats.server";
import { buildCandidateProductSlugs } from "@/lib/ea/user-license-access.server";

export const metadata: Metadata = {
    title: "Product Detail | Admin",
    description: "View and manage EA product details, farm capital, and active users",
};

export const dynamic = "force-dynamic";

const ACCOUNT_SELECT = {
    id: true,
    accountNumber: true,
    broker: true,
    server: true,
    platform: true,
    accountType: true,
    balance: true,
    equity: true,
    currency: true,
    leverage: true,
    status: true,
    lastHeartbeat: true,
    lastSync: true,
} as const;

export default async function ProductDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    await requireAdminPageAccess();
    const { id } = await params;
    if (!id) return notFound();

    const candidateSlugs = buildCandidateProductSlugs(id);
    const productInclude = {
        downloads: {
            orderBy: { createdAt: "desc" as const },
            take: 250,
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        image: true,
                        tradingAccounts: {
                            select: ACCOUNT_SELECT,
                        },
                    },
                },
            },
        },
        accessRecords: {
            where: { status: "GRANTED" as const },
            orderBy: { createdAt: "desc" as const },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        image: true,
                        createdAt: true,
                        tradingAccounts: {
                            select: ACCOUNT_SELECT,
                        },
                    },
                },
                tradingAccount: {
                    select: ACCOUNT_SELECT,
                },
            },
        },
        usageEvents: {
            orderBy: { occurredAt: "desc" as const },
            take: 250,
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        image: true,
                        tradingAccounts: {
                            select: ACCOUNT_SELECT,
                        },
                    },
                },
                tradingAccount: {
                    select: ACCOUNT_SELECT,
                },
            },
        },
        _count: {
            select: { downloads: true, accessRecords: true },
        },
    };

    const product =
        (await prisma.eAProduct.findFirst({
            where: { slug: { in: candidateSlugs } },
            include: productInclude,
        })) ??
        (await prisma.eAProduct.findUnique({
            where: { id },
            include: productInclude,
        }));

    if (!product) return notFound();
    if (id !== product.slug) {
        redirect(`/admin/trading-systems/${product.slug}`);
    }

    const { activeUsers, farmStats } = buildProductFarmData(product);

    // Serialize dates for client component
    const serialized = JSON.parse(
        JSON.stringify({
            ...product,
            usageEvents: undefined,
            activeUsers,
            farmStats,
            activeLicensesCount: activeUsers.length,
        })
    );

    return <ProductDetailClient product={serialized} />;
}
