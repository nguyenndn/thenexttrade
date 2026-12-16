import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-cache";
import { requireAdmin } from "@/lib/api-auth";

export async function GET(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    const params = await props.params;
    try {
        const quiz = await prisma.quiz.findUnique({
            where: { id: params.id },
            include: {
                module: {
                    select: {
                        id: true,
                        title: true,
                        level: {
                            select: {
                                id: true,
                                title: true,
                                accessLevel: true,
                            },
                        },
                    },
                },
                questions: {
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                        text: true,
                        order: true,
                        options: {
                            select: {
                                id: true,
                                text: true,
                                // Explicitly exclude isCorrect
                            },
                        },
                    },
                },
            },
        });

        if (!quiz)
            return NextResponse.json({ error: "Not found" }, { status: 404 });

        const accessLevel = quiz.module?.level?.accessLevel ?? "PRIVATE";
        if (accessLevel !== "PUBLIC") {
            const user = await getAuthUser();
            if (!user) {
                return NextResponse.json(
                    { error: "Unauthorized" },
                    { status: 401 }
                );
            }
        }

        return NextResponse.json(quiz);
    } catch {
        return NextResponse.json(
            { error: "Failed to fetch quiz" },
            { status: 500 }
        );
    }
}

export async function DELETE(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    const auth = await requireAdmin();
    if (auth instanceof NextResponse) return auth;

    const params = await props.params;
    try {
        await prisma.quiz.delete({
            where: { id: params.id },
        });
        return NextResponse.json({ success: true });
    } catch {
        return NextResponse.json(
            { error: "Failed to delete quiz" },
            { status: 500 }
        );
    }
}
