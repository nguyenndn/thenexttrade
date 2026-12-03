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

        await prisma.tag.deleteMany({
            where: { id: { in: ids } },
        });

        return NextResponse.json({ success: true, count: ids.length });
    } catch (error) {
        console.error("Bulk tag delete failed:", error);
        return NextResponse.json(
            { error: "Bulk action failed" },
            { status: 500 }
        );
    }
}
