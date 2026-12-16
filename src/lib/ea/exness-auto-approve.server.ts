import "server-only";

import {
    AccountStatus,
    NotificationPriority,
    NotificationType,
    ToolAccessSource,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { grantUserProductAccess } from "@/lib/admin/ib/product-usage.server";
import { ensureTradingAccountLicenseKey } from "@/lib/ea/github-license-sync.server";
import { DEFAULT_GSN_SHEET_START_DAY } from "@/lib/ea/gsn-sheet-license-sync.server";
import { syncLicenseBackupOrQueue } from "@/lib/ea/license-github-sync-outbox.server";
import {
    formatApprovedLicenseNote,
    formatSheetDisplayName,
    resolveLicenseUserIdentity,
} from "@/lib/ea/license-note.server";
import {
    EXNESS_NOT_FOUND_MARKER,
    SYSTEM_EXNESS_APPROVED_BY,
    isExnessBroker,
    isExnessPartnerApiConfigured,
    verifyExnessIbRealAccount,
    type ExnessVerificationOutcome,
} from "@/lib/ea/exness-partner-api.server";
import { NOTIFICATION_ROUTES } from "@/lib/notification-routes";
import {
    buildEALicenseEmailHtml,
    sendEmailWithDetails,
} from "@/lib/services/email.service";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import {
    filterAccountsByBroker,
    normalizeAccountNumber,
    normalizeBrokerKey,
} from "@/lib/trading-account-identity";

const CANONICAL_IB_PRODUCT_SLUGS = [
    "goldscalperninja",
    "trade-manager",
    "gsn-phoenix-grid",
] as const;

export type ExnessAutoApproveSkipReason =
    | "NOT_EXNESS"
    | "DEMO_ACCOUNT"
    | "INVALID_ACCOUNT"
    | "UNCONFIGURED"
    | "DUPLICATE_ACCOUNT"
    | "SUSPENDED";

export type ExnessAutoApproveResult =
    | {
          outcome: "APPROVED";
          licenseId: string;
          tradingAccountId: string;
          vipRequestId: string | null;
          verification: Extract<ExnessVerificationOutcome, { outcome: "FOUND" }>;
      }
    | {
          outcome: "NOT_FOUND";
          note: string;
          verification: Extract<
              ExnessVerificationOutcome,
              { outcome: "NOT_FOUND" }
          >;
      }
    | {
          outcome: "SKIPPED";
          reason: ExnessAutoApproveSkipReason;
          message?: string;
      }
    | {
          outcome: "ERROR";
          reason: "RATE_LIMITED" | "API_ERROR" | "DB_ERROR";
          error: string;
          verification?: ExnessVerificationOutcome;
      };

export interface TryAutoApproveExnessRealAccountParams {
    userId: string;
    accountNumber: string;
    broker?: string | null;
    server?: string | null;
    accountType?: string | null;
    email?: string | null;
    fullName?: string | null;
    telegramId?: string | null;
    tradingAccountId?: string | null;
    vipRequestId?: string | null;
    licenseId?: string | null;
    mt5OwnershipVerified?: boolean;
    bypassRateLimit?: boolean;
    triggeredByAdminId?: string | null;
    now?: Date;
}

function appendExnessNotFoundMarker(existingNote: string | null | undefined): string {
    const trimmed = typeof existingNote === "string" ? existingNote.trim() : "";
    if (!trimmed) return EXNESS_NOT_FOUND_MARKER;
    if (trimmed.includes(EXNESS_NOT_FOUND_MARKER)) return trimmed;
    return `${EXNESS_NOT_FOUND_MARKER} | ${trimmed}`;
}

function buildExnessEntitlementAdminNote(
    verification: Extract<ExnessVerificationOutcome, { outcome: "FOUND" }>
): string {
    const parts = [
        `Exness Partner API (${verification.source})`,
        verification.partnerCode
            ? `partner_code=${verification.partnerCode}`
            : null,
        verification.clientUid ? `client_uid=${verification.clientUid}` : null,
    ].filter((part): part is string => Boolean(part));

    return parts.join(" | ");
}

export async function tryAutoApproveExnessRealAccount(
    params: TryAutoApproveExnessRealAccountParams
): Promise<ExnessAutoApproveResult> {
    if (!isExnessBroker(params.broker)) {
        return { outcome: "SKIPPED", reason: "NOT_EXNESS" };
    }

    if (
        isDemoTradingAccount({
            accountType: params.accountType,
            server: params.server,
            broker: params.broker,
        })
    ) {
        return { outcome: "SKIPPED", reason: "DEMO_ACCOUNT" };
    }

    const cleanAccountNumber = normalizeAccountNumber(params.accountNumber);
    if (!/^\d{4,20}$/.test(cleanAccountNumber)) {
        return { outcome: "SKIPPED", reason: "INVALID_ACCOUNT" };
    }

    if (!isExnessPartnerApiConfigured()) {
        return { outcome: "SKIPPED", reason: "UNCONFIGURED" };
    }

    const [candidateAccounts, candidateLicenses, explicitLicense, userRecord] =
        await Promise.all([
            prisma.tradingAccount.findMany({
                where: { accountNumber: cleanAccountNumber },
                select: {
                    id: true,
                    userId: true,
                    broker: true,
                    accountType: true,
                    server: true,
                    status: true,
                    syncSource: true,
                    lastSync: true,
                    credential: {
                        select: { encryptedPassword: true },
                    },
                },
            }),
            prisma.eALicense.findMany({
                where: { accountNumber: cleanAccountNumber },
                select: {
                    id: true,
                    userId: true,
                    broker: true,
                    status: true,
                    note: true,
                    startDate: true,
                },
            }),
            params.licenseId
                ? prisma.eALicense.findUnique({
                      where: { id: params.licenseId },
                      select: {
                          id: true,
                          userId: true,
                          broker: true,
                          status: true,
                          note: true,
                          startDate: true,
                      },
                  })
                : Promise.resolve(null),
            prisma.user.findUnique({
                where: { id: params.userId },
                select: { email: true, name: true },
            }),
        ]);

    const exnessAccounts = filterAccountsByBroker(candidateAccounts, "Exness");
    const exnessLicenses = filterAccountsByBroker(candidateLicenses, "Exness");

    if (
        exnessAccounts.some((acc) => acc.userId !== params.userId) ||
        exnessLicenses.some((lic) => lic.userId !== params.userId) ||
        (explicitLicense && explicitLicense.userId !== params.userId)
    ) {
        return { outcome: "SKIPPED", reason: "DUPLICATE_ACCOUNT" };
    }

    const userLicense =
        explicitLicense ??
        exnessLicenses.find((lic) => lic.userId === params.userId) ??
        null;

    if (
        userLicense?.status === AccountStatus.SUSPENDED ||
        exnessLicenses.some((lic) => lic.status === AccountStatus.SUSPENDED)
    ) {
        return { outcome: "SKIPPED", reason: "SUSPENDED" };
    }

    const matchedTradingAccount =
        (params.tradingAccountId
            ? exnessAccounts.find((acc) => acc.id === params.tradingAccountId)
            : undefined) ??
        exnessAccounts.find((acc) => acc.userId === params.userId) ??
        null;

    if (
        matchedTradingAccount &&
        isDemoTradingAccount({
            accountType: matchedTradingAccount.accountType,
            server: matchedTradingAccount.server,
            broker: matchedTradingAccount.broker,
        })
    ) {
        return { outcome: "SKIPPED", reason: "DEMO_ACCOUNT" };
    }

    const dbCredential =
        matchedTradingAccount &&
        !matchedTradingAccount.credential &&
        prisma.tradingAccountCredential?.findFirst
            ? await prisma.tradingAccountCredential.findFirst({
                  where: { accountId: matchedTradingAccount.id },
                  select: { encryptedPassword: true },
              })
            : null;
    const hasSavedCredential = Boolean(
        matchedTradingAccount?.credential?.encryptedPassword ||
            dbCredential?.encryptedPassword
    );
    const hasVerifiedCloudCredential = Boolean(
        matchedTradingAccount &&
            hasSavedCredential &&
            matchedTradingAccount.status === "CONNECTED" &&
            matchedTradingAccount.lastSync !== null
    );
    const effectiveMt5OwnershipVerified = Boolean(
        params.mt5OwnershipVerified === true || hasVerifiedCloudCredential
    );

    const targetEmail =
        params.email?.trim() || userRecord?.email?.trim() || null;

    const verification = await verifyExnessIbRealAccount({
        accountNumber: cleanAccountNumber,
        email: targetEmail,
        mt5OwnershipVerified: effectiveMt5OwnershipVerified,
        userIdForRateLimit: params.userId,
        bypassRateLimit: params.bypassRateLimit,
    });

    if (verification.outcome === "UNCONFIGURED") {
        return { outcome: "SKIPPED", reason: "UNCONFIGURED" };
    }

    if (verification.outcome === "RATE_LIMITED") {
        return {
            outcome: "ERROR",
            reason: "RATE_LIMITED",
            error: verification.error,
            verification,
        };
    }

    if (verification.outcome === "ERROR") {
        return {
            outcome: "ERROR",
            reason: "API_ERROR",
            error: verification.error,
            verification,
        };
    }

    const actorAdminUuid = params.triggeredByAdminId?.trim() || params.userId;

    if (verification.outcome === "NOT_FOUND") {
        if (params.licenseId) {
            const currentLicense =
                explicitLicense ??
                (await prisma.eALicense.findUnique({
                    where: { id: params.licenseId },
                    select: { id: true, note: true },
                }));
            if (currentLicense) {
                await prisma.eALicense.update({
                    where: { id: currentLicense.id },
                    data: {
                        note: appendExnessNotFoundMarker(currentLicense.note),
                    },
                });
            }
        }

        if (params.vipRequestId) {
            const currentVip = await prisma.vipRequest.findUnique({
                where: { id: params.vipRequestId },
                select: { id: true, adminNote: true },
            });
            if (currentVip) {
                await prisma.vipRequest.update({
                    where: { id: currentVip.id },
                    data: {
                        adminNote: appendExnessNotFoundMarker(
                            currentVip.adminNote
                        ),
                    },
                });
            }
        }

        await prisma.auditLog.create({
            data: {
                adminId: actorAdminUuid,
                action: "EXNESS_API_NOT_FOUND",
                targetType: params.licenseId
                    ? "EALicense"
                    : params.vipRequestId
                      ? "VipRequest"
                      : "TradingAccount",
                targetId:
                    params.licenseId ||
                    params.vipRequestId ||
                    matchedTradingAccount?.id ||
                    params.tradingAccountId ||
                    cleanAccountNumber,
                details: {
                    userId: params.userId,
                    accountNumber: cleanAccountNumber,
                    broker: params.broker?.trim() || "Exness",
                    licenseId: params.licenseId || null,
                    vipRequestId: params.vipRequestId || null,
                    note: EXNESS_NOT_FOUND_MARKER,
                },
            },
        });

        return {
            outcome: "NOT_FOUND",
            note: EXNESS_NOT_FOUND_MARKER,
            verification,
        };
    }

    const now = params.now ?? new Date();
    const effectiveBroker =
        userLicense?.broker?.trim() ||
        matchedTradingAccount?.broker?.trim() ||
        params.broker?.trim() ||
        "Exness";

    const identity = await resolveLicenseUserIdentity({
        userId: params.userId,
        accountNumber: cleanAccountNumber,
        fallbackTelegramId: params.telegramId,
    });
    const approvedNote = formatApprovedLicenseNote({
        ...identity,
        accountType: "REAL",
    });
    const entitlementAdminNote = buildExnessEntitlementAdminNote(verification);

    let txResult: {
        licenseId: string;
        tradingAccountId: string;
        licenseKey: string;
    };
    try {
        txResult = await prisma.$transaction(async (tx) => {
            if (typeof tx.tradingAccount?.findMany === "function") {
                const txAccounts = await tx.tradingAccount.findMany({
                    where: { accountNumber: cleanAccountNumber },
                    select: { id: true, userId: true, broker: true },
                });
                const txExnessAccounts = filterAccountsByBroker(
                    txAccounts,
                    "Exness"
                );
                if (
                    txExnessAccounts.some((acc) => acc.userId !== params.userId)
                ) {
                    throw new Error("EXNESS_CROSS_USER_COLLISION");
                }
            }

            if (typeof tx.eALicense?.findMany === "function") {
                const txLicenses = await tx.eALicense.findMany({
                    where: { accountNumber: cleanAccountNumber },
                    select: { id: true, userId: true, broker: true },
                });
                const txExnessLicenses = filterAccountsByBroker(
                    txLicenses,
                    "Exness"
                );
                if (
                    txExnessLicenses.some((lic) => lic.userId !== params.userId)
                ) {
                    throw new Error("EXNESS_CROSS_USER_COLLISION");
                }
            }

            const ensured = await ensureTradingAccountLicenseKey(
            {
                userId: params.userId,
                broker: effectiveBroker,
                accountNumber: cleanAccountNumber,
                accountType: "REAL",
                isApproved: true,
                approvedBy: params.triggeredByAdminId?.trim() || undefined,
            },
            tx
        );

        const tradingAccountId = ensured.tradingAccountId;

        await tx.tradingAccount.update({
            where: { id: tradingAccountId },
            data: {
                ibAttribution: "CONFIRMED",
                ibAttributionSource: "EXNESS_PARTNER_API",
                ibAttributionAt: now,
                ...(params.triggeredByAdminId?.trim()
                    ? { ibAttributionBy: params.triggeredByAdminId.trim() }
                    : {}),
                accountType: "REAL",
            },
        });

        await tx.proEntitlement.upsert({
            where: { tradingAccountId },
            create: {
                userId: params.userId,
                tradingAccountId,
                status: "ACTIVE",
                source: "IB_VERIFIED",
                ...(params.vipRequestId
                    ? { vipRequestId: params.vipRequestId }
                    : {}),
                broker: effectiveBroker,
                accountNumber: cleanAccountNumber,
                accountNumberMasked: `***${cleanAccountNumber.slice(-4)}`,
                startsAt: now,
                lastReviewedAt: now,
                reviewedBy: null,
                adminNote: entitlementAdminNote,
            },
            update: {
                status: "ACTIVE",
                source: "IB_VERIFIED",
                ...(params.vipRequestId
                    ? { vipRequestId: params.vipRequestId }
                    : {}),
                broker: effectiveBroker,
                accountNumber: cleanAccountNumber,
                accountNumberMasked: `***${cleanAccountNumber.slice(-4)}`,
                startsAt: now,
                expiresAt: null,
                lastReviewedAt: now,
                reviewedBy: null,
                adminNote: entitlementAdminNote,
            },
        });

        const savedLicense = userLicense
            ? await tx.eALicense.update({
                  where: { id: userLicense.id },
                  data: {
                      status: AccountStatus.APPROVED,
                      isVerified: true,
                      verifiedAt: now,
                      approvedBy: SYSTEM_EXNESS_APPROVED_BY,
                      approvedAt: now,
                      startDate: userLicense.startDate ?? now,
                      expiryDate: null,
                      note: approvedNote,
                      rejectReason: null,
                      rejectedAt: null,
                      rejectedBy: null,
                  },
                  select: { id: true },
              })
            : await tx.eALicense.upsert({
                  where: {
                      broker_accountNumber: {
                          broker: effectiveBroker,
                          accountNumber: cleanAccountNumber,
                      },
                  },
                  create: {
                      userId: params.userId,
                      broker: effectiveBroker,
                      accountNumber: cleanAccountNumber,
                      status: AccountStatus.APPROVED,
                      isVerified: true,
                      verifiedAt: now,
                      approvedBy: SYSTEM_EXNESS_APPROVED_BY,
                      approvedAt: now,
                      startDate: now,
                      expiryDate: null,
                      note: approvedNote,
                  },
                  update: {
                      status: AccountStatus.APPROVED,
                      isVerified: true,
                      verifiedAt: now,
                      approvedBy: SYSTEM_EXNESS_APPROVED_BY,
                      approvedAt: now,
                      expiryDate: null,
                      note: approvedNote,
                      rejectReason: null,
                      rejectedAt: null,
                      rejectedBy: null,
                  },
                  select: { id: true },
              });

        if (params.vipRequestId) {
            await tx.vipRequest.update({
                where: { id: params.vipRequestId },
                data: {
                    status: "APPROVED",
                    tradingAccountId,
                    reviewedBy: SYSTEM_EXNESS_APPROVED_BY,
                    reviewedAt: now,
                    adminNote: entitlementAdminNote,
                    rejectReason: null,
                },
            });
        }

        await tx.notification.create({
            data: {
                userId: params.userId,
                type: NotificationType.LICENSE_APPROVED,
                title: "Exness Account Approved",
                message: `Account #${cleanAccountNumber} (${effectiveBroker}) has been verified under our IB and is now authorized to run our MT5 Expert Advisors.`,
                priority: NotificationPriority.HIGH,
                link: NOTIFICATION_ROUTES.EA_DASHBOARD,
            },
        });

        await tx.auditLog.create({
            data: {
                adminId: actorAdminUuid,
                action: "EXNESS_API_IB_AUTO_APPROVED",
                targetType: "EALicense",
                targetId: savedLicense.id,
                details: {
                    userId: params.userId,
                    tradingAccountId,
                    licenseId: savedLicense.id,
                    vipRequestId: params.vipRequestId || null,
                    accountNumber: cleanAccountNumber,
                    broker: effectiveBroker,
                    source: verification.source,
                    partnerCode: verification.partnerCode ?? null,
                    clientUid: verification.clientUid ?? null,
                    clientAccountType: verification.clientAccountType ?? null,
                    volumeLots: verification.volumeLots ?? null,
                    rewardUsd: verification.rewardUsd ?? null,
                    approvedBy: SYSTEM_EXNESS_APPROVED_BY,
                },
            },
        });

        return {
            licenseId: savedLicense.id,
            tradingAccountId,
            licenseKey: ensured.licenseKey,
        };
        });
    } catch (txErr) {
        if (
            txErr instanceof Error &&
            txErr.message === "EXNESS_CROSS_USER_COLLISION"
        ) {
            return { outcome: "SKIPPED", reason: "DUPLICATE_ACCOUNT" };
        }
        throw txErr;
    }

    // Grant canonical product accesses after transaction commit so any newly
    // created TradingAccount FK is visible to grantUserProductAccess (global prisma).
    for (const productSlug of CANONICAL_IB_PRODUCT_SLUGS) {
        try {
            await grantUserProductAccess({
                adminUserId: actorAdminUuid,
                targetUserId: params.userId,
                productSlug,
                tradingAccountId: txResult.tradingAccountId,
                source: ToolAccessSource.IB_VERIFIED,
            });
        } catch (grantErr) {
            console.warn(
                `[exness-auto-approve] Non-fatal grantUserProductAccess warning for ${productSlug}:`,
                grantErr
            );
        }
    }

    try {
        await syncLicenseBackupOrQueue({
            eventKey: `license-sync:exness-ib-approve:${params.userId}:${normalizeBrokerKey(effectiveBroker)}:${cleanAccountNumber}:${now.getTime()}`,
            sheetOp: {
                type: "upsert",
                accountNumber: cleanAccountNumber,
                accountType: "REAL",
                status: true,
                startDay: DEFAULT_GSN_SHEET_START_DAY,
                expiryDate: "",
                note: approvedNote,
                name: formatSheetDisplayName({
                    telegramId: identity.telegramId,
                    name: params.fullName ?? userRecord?.name,
                    email: targetEmail,
                }),
                broker: effectiveBroker,
            },
        });
    } catch (syncErr) {
        console.warn(
            "[exness-auto-approve] Non-fatal license backup sync error:",
            syncErr
        );
    }

    if (targetEmail) {
        try {
            const appUrl =
                process.env.NEXT_PUBLIC_APP_URL || "https://thenexttrade.app";
            const emailHtml = buildEALicenseEmailHtml({
                userName:
                    params.fullName?.trim() ||
                    userRecord?.name?.trim() ||
                    "Trader",
                eaName: "Partner Pro & GoldScalperNinja MT5",
                licenseKey: txResult.licenseKey,
                mt5Account: `${cleanAccountNumber} (${effectiveBroker})`,
                downloadUrl: `${appUrl}/dashboard/trading-systems`,
                guideUrl: `${appUrl}/dashboard/trading-systems`,
            });
            await sendEmailWithDetails({
                to: targetEmail,
                subject:
                    "Your Exness MT5 Account Is Approved & Lifetime EA Access Activated",
                html: emailHtml,
            });
        } catch (emailErr) {
            console.warn(
                "[exness-auto-approve] Non-fatal email dispatch error:",
                emailErr
            );
        }
    }

    return {
        outcome: "APPROVED",
        licenseId: txResult.licenseId,
        tradingAccountId: txResult.tradingAccountId,
        vipRequestId: params.vipRequestId ?? null,
        verification,
    };
}
