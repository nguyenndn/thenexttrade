import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const viewsSchema = z.object({
    articleId: z.string().trim().min(1, "Missing articleId").max(128),
});

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        const parsed = viewsSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Missing or invalid articleId" },
                { status: 400 }
            );
        }

        // Increment view count only on published articles (no draft oracle)
        const result = await prisma.article.updateMany({
            where: { id: parsed.data.articleId, status: "PUBLISHED" },
            data: { views: { increment: 1 } },
        });

        if (result.count === 0) {
            return NextResponse.json(
                { error: "Article not found" },
                { status: 404 }
            );
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to increment views:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
