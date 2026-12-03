import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";

export async function POST(request: Request) {
    const auth = await requireAdmin();
    if (auth instanceof NextResponse) return auth;

    try {
        const { ids } = await request.json();

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return NextResponse.json(
                { error: "No IDs provided" },
                { status: 400 }
            );
        }

        const articlesCount = await prisma.article.count({
            where: { categoryId: { in: ids } },
        });
        if (articlesCount > 0) {
            return NextResponse.json(
                {
                    error: "Cannot delete categories that still contain articles. Please reassign articles first.",
                },
                { status: 400 }
            );
        }

        await prisma.$transaction(async (tx) => {
            await tx.category.updateMany({
                where: { parentId: { in: ids } },
                data: { parentId: null },
            });
            await tx.category.deleteMany({
                where: { id: { in: ids } },
            });
        });

        return NextResponse.json({ success: true, count: ids.length });
    } catch (error) {
        console.error("Bulk category delete failed:", error);
        return NextResponse.json(
            { error: "Bulk action failed" },
            { status: 500 }
        );
    }
}
