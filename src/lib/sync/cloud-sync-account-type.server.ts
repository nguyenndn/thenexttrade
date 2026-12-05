import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * Reconciles existing Cloud Sync trading accounts that were misclassified as DEMO
 * by the legacy Mt5NativeRunner/TradesBase fallback despite having a non-demo live server.
 */
export async function reconcileMisclassifiedCloudSyncAccounts(): Promise<number> {
    const updatedCount = await prisma.$executeRaw`
        UPDATE "trading_accounts"
        SET "account_type" = 'REAL', "updatedAt" = NOW()
        WHERE "sync_source" IN ('CLOUD_WORKER', 'CLOUD_SYNC')
          AND UPPER(COALESCE("account_type", '')) = 'DEMO'
          AND "server" IS NOT NULL
          AND TRIM("server") <> ''
          AND LOWER("server") NOT LIKE ALL (ARRAY['%demo%', '%trial%', '%contest%', '%practice%', '%evaluation%', '%paper%'])
          AND LOWER(COALESCE("broker", '')) NOT LIKE ALL (ARRAY['%demo%', '%trial%', '%contest%', '%practice%', '%evaluation%', '%paper%'])
    `;

    const count = Number(updatedCount || 0);
    if (count > 0) {
        console.info(
            `[CloudSync] Reconciled ${count} misclassified REAL trading account(s) from DEMO -> REAL.`
        );
    }
    return count;
}
