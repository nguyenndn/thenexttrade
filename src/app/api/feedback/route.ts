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
    pagePath: z.string().trim().max(240).optional(),
});

function normalizePagePath(raw?: string): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
    const withoutQueryOrHash = trimmed.split(/[?#]/)[0];
    if (!withoutQueryOrHash || !withoutQueryOrHash.startsWith("/")) {
        return null;
    }
    const sanitized = withoutQueryOrHash.replace(/[\r\n\t\x00-\x1F\x7F]/g, "");
    return sanitized ? sanitized.slice(0, 240) : null;
}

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

        const { type, message, pagePath } = parsed.data;
        const cleanPagePath = normalizePagePath(pagePath);
        const storedMessage =
            type === "BUG" &&
            cleanPagePath &&
            !message.startsWith("[Page:")
                ? `[Page: ${cleanPagePath}]\n${message}`
                : message;

        const feedback = await prisma.feedback.create({
            data: {
                type,
                message: storedMessage,
                userId: user.id,
            },
        });

        await notifyAdminsOfFeedback({
            feedbackId: feedback.id,
            userId: user.id,
            type,
            message,
            pagePath: cleanPagePath,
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
