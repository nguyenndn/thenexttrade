import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { generateSyncApiKey, maskSyncApiKey } from "@/lib/utils/api-key";
import { verifyMfaSatisfied } from "@/lib/api-auth";

/**
 * GET /api/sync/api-key
 * Get user's sync API key (masked).
 */
export async function GET() {
    try {
        const supabase = await createClient();
        const {
            data: { user: authUser },
        } = await supabase.auth.getUser();
        if (!authUser) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }
        if (!(await verifyMfaSatisfied(supabase))) {
            return NextResponse.json(
                { error: "Forbidden — MFA verification required" },
                { status: 403 }
            );
        }

        const user = await prisma.user.findUnique({
            where: { id: authUser.id },
            select: {
                syncApiKey: true,
                syncApiKeyCreatedAt: true,
            },
        });

        const maskedKey = user?.syncApiKey
            ? maskSyncApiKey(user.syncApiKey)
            : null;

        return NextResponse.json({
            hasKey: Boolean(user?.syncApiKey),
            maskedKey,
            key: maskedKey,
            createdAt: user?.syncApiKeyCreatedAt ?? null,
        });
    } catch (error) {
        console.error("Get sync API key error:", error);
        return NextResponse.json(
            { error: "Failed to get API key" },
            { status: 500 }
        );
    }
}

/**
 * POST /api/sync/api-key
 * Generate or regenerate user's sync API key.
 */
export async function POST() {
    try {
        const supabase = await createClient();
        const {
            data: { user: authUser },
        } = await supabase.auth.getUser();
        if (!authUser) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }
        if (!(await verifyMfaSatisfied(supabase))) {
            return NextResponse.json(
                { error: "Forbidden — MFA verification required" },
                { status: 403 }
            );
        }

        const now = new Date();
        const [profile, verifiedAccount, activePro, approvedLicense] =
            await Promise.all([
                prisma.profile.findUnique({
                    where: { userId: authUser.id },
                    select: { role: true },
                }),
                prisma.tradingAccount.findFirst({
                    where: {
                        userId: authUser.id,
                        ibAttribution: { in: ["VERIFIED", "CONFIRMED"] },
                    },
                    select: { id: true },
                }),
                prisma.proEntitlement.findFirst({
                    where: {
                        userId: authUser.id,
                        status: { in: ["ACTIVE", "GRACE"] },
                        OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
                    },
                    select: { id: true },
                }),
                prisma.eALicense.findFirst({
                    where: {
                        userId: authUser.id,
                        status: "APPROVED",
                        OR: [{ expiryDate: null }, { expiryDate: { gte: now } }],
                    },
                    select: { id: true },
                }),
            ]);

        const isEligible =
            profile?.role === "ADMIN" ||
            Boolean(verifiedAccount || activePro || approvedLicense);

        if (!isEligible) {
            return NextResponse.json(
                {
                    error: "Sync API key unlocks after at least one trading account is verified or granted Pro access.",
                },
                { status: 403 }
            );
        }

        // Generate new key: TNT-XXXX-XXXX-XXXX (17 chars, unambiguous Crockford Base32)
        const syncApiKey = generateSyncApiKey();
        const createdAt = new Date();

        await prisma.user.upsert({
            where: { id: authUser.id },
            update: {
                syncApiKey,
                syncApiKeyCreatedAt: createdAt,
            },
            create: {
                id: authUser.id,
                email: authUser.email ?? null,
                name:
                    authUser.user_metadata?.full_name ||
                    authUser.user_metadata?.name ||
                    "",
                syncApiKey,
                syncApiKeyCreatedAt: createdAt,
            },
        });

        return NextResponse.json({
            success: true,
            apiKey: syncApiKey,
            key: syncApiKey,
            createdAt,
            message:
                "Sync API key generated. Save it — it won't be shown in full again.",
        });
    } catch (error) {
        console.error("Generate sync API key error:", error);
        return NextResponse.json(
            { error: "Failed to generate API key" },
            { status: 500 }
        );
    }
}

/**
 * DELETE /api/sync/api-key
 * Revoke user's sync API key (disconnects all Trade Manager connections).
 */
export async function DELETE() {
    try {
        const supabase = await createClient();
        const {
            data: { user: authUser },
        } = await supabase.auth.getUser();
        if (!authUser) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }
        if (!(await verifyMfaSatisfied(supabase))) {
            return NextResponse.json(
                { error: "Forbidden — MFA verification required" },
                { status: 403 }
            );
        }

        await prisma.user.updateMany({
            where: { id: authUser.id },
            data: {
                syncApiKey: null,
                syncApiKeyCreatedAt: null,
            },
        });

        return NextResponse.json({
            success: true,
            message: "Sync API key revoked",
        });
    } catch (error) {
        console.error("Revoke sync API key error:", error);
        return NextResponse.json(
            { error: "Failed to revoke API key" },
            { status: 500 }
        );
    }
}
