import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
    AccountStatus,
    NotificationType,
    NotificationPriority,
} from "@prisma/client";
import { NOTIFICATION_ROUTES } from "@/lib/notification-routes";
import { requireCronSecret } from "@/lib/api-auth";
import { recordCronRun } from "@/lib/cron/cron-health.server";
import { syncLicenseBackupOrQueue } from "@/lib/ea/license-github-sync-outbox.server";
import { filterAccountsByBroker } from "@/lib/trading-account-identity";
import type { GsnSheetOperation } from "@/lib/ea/gsn-sheet-license-sync.server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const cronStartedAt = new Date();
    const cronAuth = requireCronSecret(request);
    if (cronAuth instanceof NextResponse) return cronAuth;

    try {
        const today = new Date();

        // Find expired licenses that are still ACTIVE (Approved)
        const expiredLicenses = await prisma.eALicense.findMany({
            where: {
                status: AccountStatus.APPROVED,
                expiryDate: { lt: today }, // Expiry date is in the past
            },
        });

        if (expiredLicenses.length === 0) {
            await recordCronRun("expire-licenses", cronStartedAt, "SUCCESS");
            return NextResponse.json({ success: true, count: 0 });
        }

        let processedCount = 0;
        const sheetRevokeOps: GsnSheetOperation[] = [];

        for (const license of expiredLicenses) {
            await prisma.eALicense.update({
                where: { id: license.id },
                data: { status: AccountStatus.EXPIRED },
            });

            const candidates = await prisma.tradingAccount.findMany({
                where: {
                    userId: license.userId,
                    accountNumber: license.accountNumber.trim(),
                },
                select: { id: true, broker: true },
            });
            const matchedIds = filterAccountsByBroker(
                candidates,
                license.broker
            ).map((acc) => acc.id);
            if (matchedIds.length > 0) {
                await prisma.tradingAccount.updateMany({
                    where: { id: { in: matchedIds } },
                    data: { ibAttribution: "UNVERIFIED" },
                });
                await prisma.eAProductAccess.updateMany({
                    where: { tradingAccountId: { in: matchedIds } },
                    data: { status: "EXPIRED" },
                });
            }

            // Notify User
            await prisma.notification.create({
                data: {
                    userId: license.userId,
                    type: NotificationType.LICENSE_EXPIRED,
                    title: "License Expired",
                    message: `Your license for account ${license.accountNumber} has expired. Please renew to continue using EAs.`,
                    priority: NotificationPriority.HIGH,
                    link: NOTIFICATION_ROUTES.EA_DASHBOARD,
                },
            });

            if (/^\d{4,20}$/.test(license.accountNumber.trim())) {
                sheetRevokeOps.push({
                    type: "revoke",
                    accountNumber: license.accountNumber.trim(),
                    note: "License expired automatically",
                });
            }

            processedCount++;
        }

        if (sheetRevokeOps.length > 0) {
            await syncLicenseBackupOrQueue({
                eventKey: `license-sync:cron-expire:${today.toISOString().slice(0, 10)}:${Date.now()}`,
                sheetOps: sheetRevokeOps,
            });
        }

        await recordCronRun("expire-licenses", cronStartedAt, "SUCCESS");
        return NextResponse.json({ success: true, count: processedCount });
    } catch (error) {
        console.error("Cron Expire Licenses Error:", error);
        await recordCronRun("expire-licenses", cronStartedAt, "FAILED", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
