import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, verifyMfaSatisfied } from "@/lib/api-auth";

// GET: Check if user has voted + get total vote count
export async function GET(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const { id: articleId } = await props.params;
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();
        const mfaOk = user ? await verifyMfaSatisfied(supabase) : false;
        const effectiveUser = user && mfaOk ? user : null;

        const [count, userVote] = await Promise.all([
            prisma.articleVote.count({ where: { articleId } }),
            effectiveUser
                ? prisma.articleVote.findUnique({
                      where: {
                          userId_articleId: {
                              userId: effectiveUser.id,
                              articleId,
                          },
                      },
                  })
                : null,
        ]);

        return NextResponse.json({
            count,
            voted: !!userVote,
        });
    } catch (error) {
        console.error("Error fetching vote:", error);
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}

// POST: Toggle vote (add if not voted, remove if already voted)
export async function POST(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const auth = await requireAuth();
        if (auth instanceof NextResponse) return auth;
        const { user } = auth;

        const { id: articleId } = await props.params;

        // Check if already voted
        const existing = await prisma.articleVote.findUnique({
            where: { userId_articleId: { userId: user.id, articleId } },
        });

        if (existing) {
            // Remove vote
            await prisma.articleVote.delete({ where: { id: existing.id } });
        } else {
            // Add vote
            await prisma.articleVote.create({
                data: { userId: user.id, articleId },
            });
        }

        const count = await prisma.articleVote.count({ where: { articleId } });

        return NextResponse.json({
            voted: !existing,
            count,
        });
    } catch (error) {
        console.error("Error toggling vote:", error);
        return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
}
