import { AccountStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeBrokerKey } from "@/lib/trading-account-identity";

export interface TradingAccountLicenseCheckInput {
    accountNumber: string | null;
    broker: string | null;
    ibAttribution: string | null;
    proEntitlement?: {
        status: string | null;
        expiresAt: Date | string | null;
    } | null;
}

/**
 * Checks whether a trading account is approved to reveal or regenerate its EA license key.
 * Requires an active non-expired APPROVED EALicense for the matching broker, OR verified/confirmed
 * IB attribution / active account-scoped Pro entitlement with no revoked/expired license.
 */
export async function isTradingAccountKeyApproved(
    userId: string,
    account: TradingAccountLicenseCheckInput
): Promise<boolean> {
    const now = new Date();
    const acctNum = account.accountNumber?.trim();
    const acctBrokerKey = normalizeBrokerKey(account.broker);

    const candidateLicenses = acctNum
        ? await prisma.eALicense.findMany({
              where: {
                  userId,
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
                new Date(account.proEntitlement.expiresAt) >= now)
    );

    return (
        hasApprovedLicense ||
        (!hasRevokedLicense &&
            (account.ibAttribution === "VERIFIED" ||
                account.ibAttribution === "CONFIRMED" ||
                hasAccountScopedPro))
    );
}
