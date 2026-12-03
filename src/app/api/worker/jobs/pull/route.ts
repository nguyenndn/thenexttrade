import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getInvestorPasswordForAccount } from "@/lib/credentials/investor-password.server";
import { toPublicErrorMessage } from "@/lib/errors/public-error";
import { safeCompareSecret } from "@/lib/security/proxy-auth-hmac";

export async function GET(request: NextRequest) {
    try {
        const configuredWorkerKey =
            process.env.WORKER_API_KEY || process.env.MT5_WORKER_KEY;

        if (!configuredWorkerKey) {
            console.error(
                "[Worker Auth] Worker authentication is misconfigured: neither WORKER_API_KEY nor MT5_WORKER_KEY is set in environment."
            );
            return NextResponse.json(
                { error: "Server worker authentication is not configured" },
                { status: 503 }
            );
        }

        const authHeader =
            request.headers.get("x-worker-key") ||
            request.headers.get("authorization") ||
            "";
        if (
            !safeCompareSecret(authHeader, configuredWorkerKey) &&
            !safeCompareSecret(authHeader, `Bearer ${configuredWorkerKey}`)
        ) {
            return NextResponse.json(
                { error: "Unauthorized worker access" },
                { status: 401 }
            );
        }

        const workerId =
            request.headers.get("x-worker-id") || "tnt-laptop-worker";

        // Find the oldest PENDING job
        const job = await prisma.mt5ImportJob.findFirst({
            where: { status: "PENDING" },
            orderBy: { createdAt: "asc" },
            include: {
                account: {
                    select: {
                        id: true,
                        accountNumber: true,
                        server: true,
                        broker: true,
                        credential: true,
                    },
                },
            },
        });

        if (!job) {
            return NextResponse.json({ job: null });
        }

        const pwResult = await getInvestorPasswordForAccount(job.accountId);
        if (!pwResult.ok) {
            const errorCode =
                pwResult.reason === "DECRYPTION_FAILED"
                    ? "CREDENTIAL_DECRYPTION_FAILED"
                    : "NO_CREDENTIALS";
            const errorMessage =
                pwResult.reason === "DECRYPTION_FAILED"
                    ? "Investor credential could not be decrypted. Please re-enter it for this account."
                    : "No investor password configured for this account.";
            await prisma.mt5ImportJob.update({
                where: { id: job.id },
                data: {
                    status: "FAILED",
                    errorCode,
                    errorMessage,
                    completedAt: new Date(),
                },
            });
            return NextResponse.json({
                job: null,
                message: "Job failed: missing investor credentials",
            });
        }

        const investorPassword = pwResult.password;

        // Mark as PROCESSING
        const leaseExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 min lease
        await prisma.mt5ImportJob.update({
            where: { id: job.id },
            data: {
                status: "PROCESSING",
                workerId,
                leaseExpiresAt,
                message: `Picked up by worker ${workerId}`,
            },
        });

        return NextResponse.json({
            job: {
                id: job.id,
                accountId: job.accountId,
                accountNumber: job.account.accountNumber,
                server: job.account.server,
                broker: job.account.broker,
                investorPassword,
                mode: job.mode,
                rangeFrom: job.rangeFrom.toISOString(),
                rangeTo: job.rangeTo.toISOString(),
            },
        });
    } catch (error: unknown) {
        console.error("[Worker Pull Error]:", error);
        return NextResponse.json(
            { error: toPublicErrorMessage(error, "Internal server error") },
            { status: 500 }
        );
    }
}
