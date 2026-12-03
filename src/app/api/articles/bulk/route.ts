import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/api-auth";

export async function POST(request: Request) {
    const auth = await requireAdmin();
    if (auth instanceof NextResponse) return auth;

    try {
        const body = await request.json();
        const { ids, action, value } = body;

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return NextResponse.json(
                { error: "No IDs provided" },
                { status: 400 }
            );
        }

        if (action === "delete") {
            await prisma.$transaction(async (tx) => {
                await tx.comment.updateMany({
                    where: { articleId: { in: ids } },
                    data: { parentId: null },
                });
                await tx.comment.deleteMany({
                    where: { articleId: { in: ids } },
                });
                await tx.article.deleteMany({
                    where: { id: { in: ids } },
                });
            });
            return NextResponse.json({ success: true, count: ids.length });
        }

        if (action === "updateStatus") {
            if (
                !["DRAFT", "PUBLISHED", "PENDING", "ARCHIVED"].includes(value)
            ) {
                return NextResponse.json(
                    { error: "Invalid status" },
                    { status: 400 }
                );
            }
            await prisma.$transaction(async (tx) => {
                if (value === "PUBLISHED") {
                    await tx.article.updateMany({
                        where: { id: { in: ids }, publishedAt: null },
                        data: { publishedAt: new Date() },
                    });
                }
                await tx.article.updateMany({
                    where: { id: { in: ids } },
                    data: { status: value },
                });
            });
            return NextResponse.json({ success: true, count: ids.length });
        }

        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    } catch (error) {
        console.error("Bulk action failed:", error);
        return NextResponse.json(
            { error: "Bulk action failed" },
            { status: 500 }
        );
    }
}
