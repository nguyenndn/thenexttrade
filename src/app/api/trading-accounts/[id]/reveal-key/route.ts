import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { AccountStatus } from "@prisma/client";
import { normalizeBrokerKey } from "@/lib/trading-account-identity";

export async function GET(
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

        const account = await prisma.tradingAccount.findFirst({
            where: { id: params.id, userId: user.id },
            select: {
                id: true,
                apiKey: true,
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

        if (!account) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        const now = new Date();
        const acctNum = account.accountNumber?.trim();
        const acctBrokerKey = normalizeBrokerKey(account.broker);

        const candidateLicenses = acctNum
            ? await prisma.eALicense.findMany({
                where: {
                    userId: user.id,
                    accountNumber: acctNum,
                },
                select: {
                    broker: true,
                    status: true,
                    expiryDate: true,
                },
            })
            : [];

        const matchingLicenses = acctBrokerKey
            ? candidateLicenses.filter(
                (lic) => normalizeBrokerKey(lic.broker) === acctBrokerKey
            )
            : candidateLicenses;

        const hasApprovedLicense = matchingLicenses.some(
            (lic) =>
                lic.status === AccountStatus.APPROVED &&
                (!lic.expiryDate || lic.expiryDate >= now)
        );
        const hasRevokedLicense = matchingLicenses.some(
            (lic) =>
                lic.status === AccountStatus.REJECTED ||
                lic.status === AccountStatus.SUSPENDED ||
                lic.status === AccountStatus.EXPIRED
        );
        const hasAccountScopedPro = Boolean(
            account.proEntitlement &&
            (account.proEntitlement.status === "ACTIVE" ||
                account.proEntitlement.status === "GRACE") &&
            (!account.proEntitlement.expiresAt ||
                account.proEntitlement.expiresAt >= now)
        );
        const isIbApproved =
            hasApprovedLicense ||
            (!hasRevokedLicense &&
                (account.ibAttribution === "VERIFIED" ||
                    account.ibAttribution === "CONFIRMED" ||
                    hasAccountScopedPro));

        if (!isIbApproved) {
            return NextResponse.json(
                { error: "License key unlocks after Admin approval." },
                { status: 403 }
            );
        }

        if (!account.apiKey) {
            return NextResponse.json(
                { error: "No API Key found" },
                { status: 404 }
            );
        }

        return NextResponse.json(
            { apiKey: account.apiKey },
            {
                headers: {
                    "Cache-Control":
                        "no-store, no-cache, must-revalidate, private",
                },
            }
        );
    } catch {
        return NextResponse.json(
            { error: "Failed to fetch key" },
            { status: 500 }
        );
    }
}
