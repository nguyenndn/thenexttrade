import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { generateApiKey } from "@/lib/utils/api-key";
import { isTradingAccountKeyApproved } from "@/lib/trading-account-license.server";

export async function POST(
    request: NextRequest,
    props: { params: Promise<{ id: string }> }
) {
    const params = await props.params;
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }
        if (user.isImpersonated) {
            return NextResponse.json(
                { error: "Action not permitted during impersonation" },
                { status: 403 }
            );
        }

        const existingAccount = await prisma.tradingAccount.findFirst({
            where: { id: params.id, userId: user.id },
            select: {
                id: true,
                accountNumber: true,
                broker: true,
                ibAttribution: true,
                proEntitlement: {
                    select: {
                        status: true,
                        expiresAt: true,
                    },
                },
            },
        });

        if (!existingAccount) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        const isApproved = await isTradingAccountKeyApproved(
            user.id,
            existingAccount
        );
        if (!isApproved) {
            return NextResponse.json(
                { error: "License key unlocks after Admin approval." },
                { status: 403 }
            );
        }

        const newApiKey = generateApiKey();

        const account = await prisma.tradingAccount.updateMany({
            where: { id: params.id, userId: user.id },
            data: {
                apiKey: newApiKey,
                apiKeyCreatedAt: new Date(),
                status: "PENDING", // Reset status as EA needs new key
            },
        });

        if (account.count === 0) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            apiKey: newApiKey, // Show new key once
        });
    } catch {
        return NextResponse.json(
            { error: "Failed to regenerate key" },
            { status: 500 }
        );
    }
}
