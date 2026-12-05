import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { notifyAdminsOfFeedback } from "@/lib/admin/admin-notification.server";
import { checkAuthRateLimit } from "@/lib/security/auth-rate-limit";
import { AUTH_ERRORS } from "@/lib/security/auth-errors";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";

const createFeedbackSchema = z.object({
    type: z.enum(["BUG", "FEATURE"], {
        message: "Invalid type. Must be BUG or FEATURE",
    }),
    message: z
        .string()
        .trim()
        .min(5, "Message must be at least 5 characters")
        .max(1000, "Message must be at most 1000 characters"),
});

async function getClientIP(): Promise<string> {
    return getClientIpFromHeaders(await headers());
}

export async function POST(req: Request) {
    const user = await getAuthUser();
    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = await getClientIP();
    if (await checkAuthRateLimit("feedback", ip, user.email ?? undefined)) {
        return NextResponse.json(
            { error: AUTH_ERRORS.RATE_LIMIT_GENERIC },
            { status: 429 }
        );
    }

    try {
        const body = await req.json();
        const parsed = createFeedbackSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                {
                    error:
                        parsed.error.issues[0]?.message ||
                        "Type and message (5–1000 characters) are required",
                },
                { status: 400 }
            );
        }

        const { type, message } = parsed.data;

        const feedback = await prisma.feedback.create({
            data: {
                type,
                message,
                userId: user.id,
            },
        });

        await notifyAdminsOfFeedback({
            feedbackId: feedback.id,
            userId: user.id,
            type,
            message,
            userEmail: user.email,
            userName: user.name,
        });

        return NextResponse.json({ success: true, id: feedback.id });
    } catch (error) {
        console.error("Failed to create feedback:", error);
        return NextResponse.json(
            { error: "Failed to submit feedback" },
            { status: 500 }
        );
    }
}
