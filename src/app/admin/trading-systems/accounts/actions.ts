"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import {
    approveAccountSchema,
    rejectAccountSchema,
    adminCreateLicenseSchema,
} from "@/lib/validations/ea-license";
import { ErrorCode } from "@/lib/errors/ea-license";
import {
    ApproveAccountInput,
    RejectAccountInput,
    AdminCreateLicenseInput,
} from "@/types/ea-license";
import {
    AccountStatus,
    NotificationType,
    NotificationPriority,
} from "@prisma/client";
import { NOTIFICATION_ROUTES } from "@/lib/notification-routes";
import {
    ensureTradingAccountLicenseKey,
    syncLicensesToGitHubBackup,
} from "@/lib/ea/github-license-sync.server";
import { syncLicenseBackupOrQueue } from "@/lib/ea/license-github-sync-outbox.server";
import type { LicenseGitHubSyncOutcome } from "@/lib/ea/license-github-sync-outbox.server";
import {
    DEFAULT_GSN_SHEET_START_DAY,
    formatSheetExpiryDate,
    resolveSheetAccountType,
    syncAllLicensesToGsnSheet,
} from "@/lib/ea/gsn-sheet-license-sync.server";
import {
    formatApprovedLicenseNote,
    formatSheetDisplayName,
    resolveLicenseUserIdentity,
} from "@/lib/ea/license-note.server";
import { generateApiKey } from "@/lib/utils/api-key";
import { filterAccountsByBroker } from "@/lib/trading-account-identity";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { isExnessBroker } from "@/lib/ea/exness-partner-api.server";
import { tryAutoApproveExnessRealAccount } from "@/lib/ea/exness-auto-approve.server";
import {
    sendEmailWithDetails,
    buildEALicenseEmailHtml,
} from "@/lib/services/email.service";
import { notifyAdminsOfExnessAutoApprove } from "@/lib/admin/admin-notification.server";

export type LicenseMutationResult = {
    success: boolean;
    dbUpdated?: boolean;
    accountRetained?: boolean;
    githubSynced?: boolean;
    githubSkipped?: boolean;
    githubError?: string;
    sheetSynced?: boolean;
    sheetSkipped?: boolean;
    sheetError?: string;
    syncWarning?: string;
    syncJobId?: string;
    error?: string;
    licenseKey?: string;
    emailDispatched?: boolean;
};

function mutationFailure(error: string): LicenseMutationResult {
    return {
        success: false,
        dbUpdated: false,
        accountRetained: false,
        githubSynced: false,
        githubSkipped: false,
        error,
    };
}

function syncFields(outcome: LicenseGitHubSyncOutcome) {
    return {
        githubSynced: outcome.githubSynced,
        githubSkipped: outcome.githubSkipped,
        ...(outcome.githubError ? { githubError: outcome.githubError } : {}),
        ...(outcome.sheetSynced !== undefined
            ? { sheetSynced: outcome.sheetSynced }
            : {}),
        ...(outcome.sheetSkipped !== undefined
            ? { sheetSkipped: outcome.sheetSkipped }
            : {}),
        ...(outcome.sheetError ? { sheetError: outcome.sheetError } : {}),
        ...(outcome.syncJobId ? { syncJobId: outcome.syncJobId } : {}),
    };
}

function buildSyncEventKey(action: string, accountId: string): string {
    return `license-sync:${action}:${accountId}:${Date.now()}`;
}

async function resolveOrMaterializeEaLicense(accountId: string, adminId: string) {
    if (!accountId.startsWith("ta:")) {
        return prisma.eALicense.findUnique({ where: { id: accountId } });
    }
    const taId = accountId.slice(3).trim();
    if (!taId) return null;
    const ta = await prisma.tradingAccount.findUnique({
        where: { id: taId },
        select: {
            id: true,
            userId: true,
            broker: true,
            accountNumber: true,
            accountType: true,
            server: true,
        },
    });
    const cleanAcct = ta?.accountNumber?.trim();
    if (!ta || !cleanAcct) return null;
    const cleanBroker = (ta.broker || "Partner Broker").trim();
    const resolvedAcctType = resolveSheetAccountType({
        accountType: ta.accountType,
        server: ta.server,
        broker: cleanBroker,
    });
    const identity = await resolveLicenseUserIdentity({
        userId: ta.userId,
        accountNumber: cleanAcct,
    });
    const approvedNote = formatApprovedLicenseNote({
        ...identity,
        accountType: resolvedAcctType,
    });
    return prisma.eALicense.upsert({
        where: {
            broker_accountNumber: {
                broker: cleanBroker,
                accountNumber: cleanAcct,
            },
        },
        update: {},
        create: {
            userId: ta.userId,
            broker: cleanBroker,
            accountNumber: cleanAcct,
            status: AccountStatus.APPROVED,
            isVerified: true,
            verifiedAt: new Date(),
            approvedBy: adminId,
            approvedAt: new Date(),
            startDate: new Date(),
            note: approvedNote,
        },
    });
}

async function checkAdmin() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return { isAuthorized: false, user: null };
    }

    const { data: aal, error: aalError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (
        aalError ||
        (aal && aal.currentLevel === "aal1" && aal.nextLevel === "aal2")
    ) {
        return { isAuthorized: false, user: null };
    }

    const profile = await prisma.profile.findUnique({
        where: { userId: user.id },
        select: { role: true },
    });

    if (profile?.role !== "ADMIN") {
        return { isAuthorized: false, user };
    }

    return { isAuthorized: true, user };
}

export async function approveAccount(
    accountId: string,
    data: ApproveAccountInput
): Promise<LicenseMutationResult> {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const validated = approveAccountSchema.safeParse(data);
        if (!validated.success) {
            return {
                success: false,
                error:
                    validated.error.issues[0]?.message || "Validation failed",
            };
        }

        const license = await prisma.eALicense.findUnique({
            where: { id: accountId },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });

        if (!license) {
            return { success: false, error: ErrorCode.ACCOUNT_NOT_FOUND };
        }

        if (license.status === AccountStatus.APPROVED) {
            return {
                success: false,
                error: ErrorCode.ACCOUNT_ALREADY_APPROVED,
            };
        }

        const effectiveExpiryDate = validated.data.expiryDate ?? null;
        const identity = await resolveLicenseUserIdentity({
            userId: license.userId,
            accountNumber: license.accountNumber,
        });

        const { licenseKey, resolvedAccountType, approvedNote } =
            await prisma.$transaction(
                async (tx) => {
                    const now = new Date();
                    const candidates = await tx.tradingAccount.findMany({
                        where: {
                            userId: license.userId,
                            accountNumber: license.accountNumber.trim(),
                        },
                        select: {
                            id: true,
                            broker: true,
                            accountType: true,
                            server: true,
                        },
                    });
                    const matchedTa = filterAccountsByBroker(
                        candidates,
                        license.broker
                    )[0];
                    const sheetAcctType = resolveSheetAccountType({
                        explicitType: validated.data.accountType,
                        accountType: matchedTa?.accountType,
                        server: matchedTa?.server,
                        broker: license.broker,
                    });
                    const finalApprovedNote = formatApprovedLicenseNote({
                        ...identity,
                        accountType: sheetAcctType,
                    });

                    await tx.eALicense.update({
                        where: { id: accountId },
                        data: {
                            status: AccountStatus.APPROVED,
                            isVerified: true,
                            verifiedAt: now,
                            approvedBy: user.id,
                            approvedAt: now,
                            startDate: now,
                            expiryDate: effectiveExpiryDate,
                            note: finalApprovedNote,
                            rejectedBy: null,
                            rejectedAt: null,
                            rejectReason: null,
                        },
                    });

                    const ensured = await ensureTradingAccountLicenseKey(
                        {
                            userId: license.userId,
                            broker: license.broker,
                            accountNumber: license.accountNumber,
                            accountType: sheetAcctType,
                            isApproved: true,
                            approvedBy: user.id,
                        },
                        tx
                    );

                    if (
                        validated.data.accountType &&
                        matchedTa &&
                        matchedTa.accountType !== validated.data.accountType
                    ) {
                        await tx.tradingAccount.update({
                            where: { id: matchedTa.id },
                            data: { accountType: validated.data.accountType },
                        });
                    }

                    await tx.notification.create({
                        data: {
                            userId: license.userId,
                            type: NotificationType.LICENSE_APPROVED,
                            title: "MT5 Account Approved",
                            message: `Account #${license.accountNumber} (${license.broker}) has been verified under our IB and is now authorized to run our MT5 Expert Advisors.`,
                            priority: NotificationPriority.HIGH,
                            link: NOTIFICATION_ROUTES.EA_DASHBOARD,
                        },
                    });

                    await tx.auditLog.create({
                        data: {
                            adminId: user.id,
                            action: "LICENSE_APPROVED",
                            targetType: "EALicense",
                            targetId: accountId,
                            details: {
                                accountNumber: license.accountNumber,
                                broker: license.broker,
                                accountType: sheetAcctType,
                                expiry: effectiveExpiryDate,
                                licenseKeyMasked: `${ensured.licenseKey.slice(0, 8)}-****-${ensured.licenseKey.slice(-4)}`,
                            },
                        },
                    });

                    return {
                        licenseKey: ensured.licenseKey,
                        resolvedAccountType: sheetAcctType,
                        approvedNote: finalApprovedNote,
                    };
                },
                { maxWait: 10_000, timeout: 20_000 }
            );

        const github = await syncLicenseBackupOrQueue({
            eventKey: buildSyncEventKey("approve", accountId),
            sheetOp: {
                type: "upsert",
                accountNumber: license.accountNumber.trim(),
                accountType: resolvedAccountType,
                status: true,
                startDay: DEFAULT_GSN_SHEET_START_DAY,
                expiryDate: formatSheetExpiryDate(effectiveExpiryDate),
                note: approvedNote,
                name: formatSheetDisplayName({
                    telegramId: identity.telegramId,
                    name: license.user?.name,
                    email: license.user?.email,
                }),
                broker: license.broker,
            },
        });

        // ─── Dispatch EA License Delivery Email (Non-blocking) ───
        let emailDispatched = false;
        if (license.user?.email) {
            try {
                const appUrl =
                    process.env.NEXT_PUBLIC_APP_URL ||
                    "https://thenexttrade.app";
                const emailHtml = buildEALicenseEmailHtml({
                    userName: license.user.name || "Trader",
                    eaName: "GoldScalperNinja Pro MT5",
                    licenseKey,
                    mt5Account: `${license.accountNumber} (${license.broker})`,
                    downloadUrl: `${appUrl}/dashboard/trading-systems`,
                    guideUrl: `${appUrl}/dashboard/trading-systems`,
                });

                const emailResult = await sendEmailWithDetails({
                    to: license.user.email,
                    subject: `Your GoldScalperNinja Pro MT5 Account Is Approved`,
                    html: emailHtml,
                });

                emailDispatched = emailResult.success;
                if (!emailResult.success) {
                    console.warn(
                        `[approveAccount] License email delivery warning for account ${license.accountNumber}:`,
                        emailResult.error
                    );
                }
            } catch (emailError) {
                console.error(
                    `[approveAccount] Transient email dispatch error for account ${license.accountNumber}:`,
                    emailError
                );
            }
        }

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/dashboard/accounts");
        return {
            success: true,
            dbUpdated: true,
            accountRetained: false,
            licenseKey,
            emailDispatched,
            ...syncFields(github),
        };
    } catch (error) {
        console.error("approveAccount error:", error);
        return mutationFailure(ErrorCode.INTERNAL_ERROR);
    }
}

export async function rejectAccount(
    accountId: string,
    data: RejectAccountInput
): Promise<LicenseMutationResult> {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const validated = rejectAccountSchema.safeParse(data);
        if (!validated.success) {
            return {
                success: false,
                error:
                    validated.error.issues[0]?.message || "Validation failed",
            };
        }

        const license = await resolveOrMaterializeEaLicense(accountId, user.id);

        if (!license) {
            return { success: false, error: ErrorCode.ACCOUNT_NOT_FOUND };
        }

        await prisma.$transaction(
            async (tx) => {
                await tx.eALicense.update({
                    where: { id: accountId },
                    data: {
                        status: AccountStatus.REJECTED,
                        isVerified: false,
                        rejectedBy: user.id,
                        rejectedAt: new Date(),
                        rejectReason: data.reason,
                        approvedBy: null,
                        approvedAt: null,
                    },
                });

                const rejectedCandidates = await tx.tradingAccount.findMany({
                    where: {
                        userId: license.userId,
                        accountNumber: license.accountNumber.trim(),
                    },
                    select: { id: true, broker: true },
                });
                const rejectedAccountIds = filterAccountsByBroker(
                    rejectedCandidates,
                    license.broker
                ).map((a) => a.id);
                if (rejectedAccountIds.length > 0) {
                    await tx.tradingAccount.updateMany({
                        where: { id: { in: rejectedAccountIds } },
                        data: { ibAttribution: "UNVERIFIED" },
                    });
                    await tx.proEntitlement.deleteMany({
                        where: {
                            tradingAccountId: { in: rejectedAccountIds },
                        },
                    });
                    await tx.eAProductAccess.updateMany({
                        where: {
                            tradingAccountId: { in: rejectedAccountIds },
                        },
                        data: { status: "REVOKED" },
                    });
                }

                await tx.notification.create({
                    data: {
                        userId: license.userId,
                        type: NotificationType.LICENSE_REJECTED,
                        title: "License Rejected",
                        message: `Request for account ${license.accountNumber} was rejected. Reason: ${data.reason}`,
                        priority: NotificationPriority.HIGH,
                        link: NOTIFICATION_ROUTES.EA_DASHBOARD,
                    },
                });

                await tx.auditLog.create({
                    data: {
                        adminId: user.id,
                        action: "LICENSE_REJECTED",
                        targetType: "EALicense",
                        targetId: accountId,
                        details: {
                            accountNumber: license.accountNumber,
                            reason: data.reason,
                        },
                    },
                });
            },
            { maxWait: 10_000, timeout: 20_000 }
        );

        const github = await syncLicenseBackupOrQueue({
            eventKey: buildSyncEventKey("reject", accountId),
            sheetOp: {
                type: "revoke",
                accountNumber: license.accountNumber.trim(),
                note: `Rejected: ${data.reason}`,
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/dashboard/trading-systems");
        return {
            success: true,
            dbUpdated: true,
            accountRetained: false,
            ...syncFields(github),
        };
    } catch (error) {
        console.error("rejectAccount error:", error);
        return mutationFailure(ErrorCode.INTERNAL_ERROR);
    }
}

export async function deleteLicense(
    accountId: string
): Promise<LicenseMutationResult> {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const license = await resolveOrMaterializeEaLicense(accountId, user.id);

        if (!license) {
            return { success: false, error: ErrorCode.ACCOUNT_NOT_FOUND };
        }

        const { accountRetained } = await prisma.$transaction(
            async (tx) => {
                await tx.eALicense.delete({
                    where: { id: license.id },
                });

                const deletedCandidates = await tx.tradingAccount.findMany({
                    where: {
                        userId: license.userId,
                        accountNumber: license.accountNumber.trim(),
                    },
                    select: {
                        id: true,
                        broker: true,
                        ibAttributionSource: true,
                        totalTrades: true,
                        _count: { select: { journalEntries: true } },
                    },
                });
                const deletedMatchedAccounts = filterAccountsByBroker(
                    deletedCandidates,
                    license.broker
                );
                const deletedAccountIds = deletedMatchedAccounts.map(
                    (a) => a.id
                );
                let retained = false;

                if (deletedAccountIds.length > 0) {
                    await tx.proEntitlement.deleteMany({
                        where: {
                            tradingAccountId: { in: deletedAccountIds },
                        },
                    });
                    await tx.eAProductAccess.updateMany({
                        where: {
                            tradingAccountId: { in: deletedAccountIds },
                        },
                        data: { status: "REVOKED" },
                    });

                    // Auto-created placeholder accounts from Grant License with 0 trades should be deleted cleanly
                    const autoCreatedEmptyIds = deletedMatchedAccounts
                        .filter(
                            (a) =>
                                a.ibAttributionSource ===
                                "EA_LICENSE_APPROVED" &&
                                (a.totalTrades ?? 0) === 0 &&
                                (a._count?.journalEntries ?? 0) === 0
                        )
                        .map((a) => a.id);

                    const remainingIds = deletedAccountIds.filter(
                        (id) => !autoCreatedEmptyIds.includes(id)
                    );

                    if (autoCreatedEmptyIds.length > 0) {
                        await tx.profile.updateMany({
                            where: {
                                userId: license.userId,
                                mainTradingAccountId: {
                                    in: autoCreatedEmptyIds,
                                },
                            },
                            data: { mainTradingAccountId: null },
                        });
                        await tx.eAProductUsageEvent.deleteMany({
                            where: {
                                tradingAccountId: {
                                    in: autoCreatedEmptyIds,
                                },
                            },
                        });
                        await tx.tradingAccount.deleteMany({
                            where: { id: { in: autoCreatedEmptyIds } },
                        });
                    }

                    if (remainingIds.length > 0) {
                        await tx.tradingAccount.updateMany({
                            where: { id: { in: remainingIds } },
                            data: {
                                ibAttribution: "UNVERIFIED",
                                apiKey: null,
                            },
                        });
                        retained = true;
                    }
                }

                await tx.auditLog.create({
                    data: {
                        adminId: user.id,
                        action: "LICENSE_DELETED",
                        targetType: "EALicense",
                        targetId: accountId,
                        details: {
                            accountNumber: license.accountNumber,
                            broker: license.broker,
                            accountRetained: retained,
                        },
                    },
                });

                return { accountRetained: retained };
            },
            { maxWait: 10_000, timeout: 20_000 }
        );

        const github = await syncLicenseBackupOrQueue({
            eventKey: buildSyncEventKey("delete", accountId),
            removedAccountNumber: license.accountNumber,
            removedBroker: license.broker,
            sheetOp: {
                type: "revoke",
                accountNumber: license.accountNumber.trim(),
                note: "License deleted by Admin",
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/dashboard/trading-systems");
        return {
            success: true,
            dbUpdated: true,
            accountRetained,
            ...syncFields(github),
        };
    } catch (error) {
        console.error("deleteLicense error:", error);
        return mutationFailure(ErrorCode.INTERNAL_ERROR);
    }
}

export async function syncAllLicensesToGitHub() {
    try {
        const { isAuthorized } = await checkAdmin();
        if (!isAuthorized) {
            return { success: false, error: ErrorCode.NOT_ADMIN };
        }

        const [result, sheetResult] = await Promise.all([
            syncLicensesToGitHubBackup(),
            syncAllLicensesToGsnSheet(),
        ]);

        if (result.skipped && sheetResult.skipped) {
            return {
                success: false,
                githubSynced: false,
                githubSkipped: true,
                sheetSynced: false,
                sheetSkipped: true,
                error:
                    result.error ||
                    "GITHUB_TOKEN is not configured (GitHub backup sync skipped).",
            };
        }

        if (!result.success && !sheetResult.synced) {
            return {
                success: false,
                githubSynced: false,
                githubSkipped: Boolean(result.skipped),
                sheetSynced: false,
                sheetSkipped: Boolean(sheetResult.skipped),
                sheetError: sheetResult.error,
                error: result.error || sheetResult.error || "Failed to sync license backups",
            };
        }

        return {
            success: true,
            githubSynced: Boolean(result.synced),
            githubSkipped: Boolean(result.skipped),
            githubError: result.error,
            sheetSynced: Boolean(sheetResult.synced),
            sheetSkipped: Boolean(sheetResult.skipped),
            sheetError: sheetResult.error,
            totalActiveAccounts: result.totalActiveAccounts ?? 0,
            commitSha: result.commitSha,
        };
    } catch (error) {
        console.error("syncAllLicensesToGitHub error:", error);
        return { success: false, error: ErrorCode.INTERNAL_ERROR };
    }
}

export async function suspendLicense(
    accountId: string,
    reason?: string
): Promise<LicenseMutationResult> {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const license = await resolveOrMaterializeEaLicense(accountId, user.id);

        if (!license) {
            return { success: false, error: ErrorCode.ACCOUNT_NOT_FOUND };
        }

        const suspendNote = reason?.trim() || "Suspended by Admin";

        await prisma.$transaction(
            async (tx) => {
                await tx.eALicense.update({
                    where: { id: license.id },
                    data: {
                        status: AccountStatus.SUSPENDED,
                        isVerified: false,
                        rejectReason: suspendNote,
                    },
                });

                const suspendedCandidates = await tx.tradingAccount.findMany({
                    where: {
                        userId: license.userId,
                        accountNumber: license.accountNumber.trim(),
                    },
                    select: { id: true, broker: true },
                });
                const suspendedAccountIds = filterAccountsByBroker(
                    suspendedCandidates,
                    license.broker
                ).map((a) => a.id);
                if (suspendedAccountIds.length > 0) {
                    await tx.tradingAccount.updateMany({
                        where: { id: { in: suspendedAccountIds } },
                        data: { ibAttribution: "UNVERIFIED" },
                    });
                    await tx.proEntitlement.deleteMany({
                        where: {
                            tradingAccountId: { in: suspendedAccountIds },
                        },
                    });
                    await tx.eAProductAccess.updateMany({
                        where: {
                            tradingAccountId: { in: suspendedAccountIds },
                        },
                        data: { status: "REVOKED" },
                    });
                }

                await tx.notification.create({
                    data: {
                        userId: license.userId,
                        type: NotificationType.LICENSE_REJECTED,
                        title: "EA License Suspended",
                        message: `License for MT5 account #${license.accountNumber} (${license.broker}) has been suspended. Reason: ${suspendNote}`,
                        priority: NotificationPriority.HIGH,
                        link: NOTIFICATION_ROUTES.EA_DASHBOARD,
                    },
                });

                await tx.auditLog.create({
                    data: {
                        adminId: user.id,
                        action: "LICENSE_SUSPENDED",
                        targetType: "EALicense",
                        targetId: accountId,
                        details: {
                            accountNumber: license.accountNumber,
                            broker: license.broker,
                            reason: suspendNote,
                        },
                    },
                });
            },
            { maxWait: 10_000, timeout: 20_000 }
        );

        const github = await syncLicenseBackupOrQueue({
            eventKey: buildSyncEventKey("suspend", accountId),
            sheetOp: {
                type: "revoke",
                accountNumber: license.accountNumber.trim(),
                note: suspendNote,
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/dashboard/trading-systems");
        return {
            success: true,
            dbUpdated: true,
            accountRetained: false,
            ...syncFields(github),
        };
    } catch (error) {
        console.error("suspendLicense error:", error);
        return mutationFailure(ErrorCode.INTERNAL_ERROR);
    }
}

export async function reactivateLicense(
    accountId: string
): Promise<LicenseMutationResult> {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const license = await resolveOrMaterializeEaLicense(accountId, user.id);

        if (!license) {
            return { success: false, error: ErrorCode.ACCOUNT_NOT_FOUND };
        }

        const identity = await resolveLicenseUserIdentity({
            userId: license.userId,
            accountNumber: license.accountNumber,
        });

        const { licenseKey, resolvedAccountType, approvedNote } =
            await prisma.$transaction(
                async (tx) => {
                    const now = new Date();
                    const candidates = await tx.tradingAccount.findMany({
                        where: {
                            userId: license.userId,
                            accountNumber: license.accountNumber.trim(),
                        },
                        select: {
                            id: true,
                            broker: true,
                            accountType: true,
                            server: true,
                        },
                    });
                    const matchedTa = filterAccountsByBroker(
                        candidates,
                        license.broker
                    )[0];
                    const sheetAcctType = resolveSheetAccountType({
                        accountType: matchedTa?.accountType,
                        server: matchedTa?.server,
                        broker: license.broker,
                    });
                    const finalApprovedNote = formatApprovedLicenseNote({
                        ...identity,
                        accountType: sheetAcctType,
                    });

                    await tx.eALicense.update({
                        where: { id: accountId },
                        data: {
                            status: AccountStatus.APPROVED,
                            isVerified: true,
                            verifiedAt: now,
                            approvedBy: user.id,
                            approvedAt: now,
                            note: finalApprovedNote,
                            rejectedBy: null,
                            rejectedAt: null,
                            rejectReason: null,
                        },
                    });

                    const ensured = await ensureTradingAccountLicenseKey(
                        {
                            userId: license.userId,
                            broker: license.broker,
                            accountNumber: license.accountNumber,
                            accountType: sheetAcctType,
                            isApproved: true,
                            approvedBy: user.id,
                        },
                        tx
                    );

                    await tx.auditLog.create({
                        data: {
                            adminId: user.id,
                            action: "LICENSE_REACTIVATED",
                            targetType: "EALicense",
                            targetId: accountId,
                            details: {
                                accountNumber: license.accountNumber,
                                broker: license.broker,
                                accountType: sheetAcctType,
                                licenseKeyMasked: `${ensured.licenseKey.slice(0, 8)}-****-${ensured.licenseKey.slice(-4)}`,
                            },
                        },
                    });

                    return {
                        licenseKey: ensured.licenseKey,
                        resolvedAccountType: sheetAcctType,
                        approvedNote: finalApprovedNote,
                    };
                },
                { maxWait: 10_000, timeout: 20_000 }
            );

        let ownerUser: { name: string | null; email: string | null } | null =
            null;
        const userDelegate = (
            prisma as unknown as {
                user?: {
                    findUnique?: (args: {
                        where: { id: string };
                        select: { name: true; email: true };
                    }) => Promise<{ name: string | null; email: string | null } | null>;
                };
            }
        ).user;
        if (typeof userDelegate?.findUnique === "function") {
            ownerUser = await userDelegate.findUnique({
                where: { id: license.userId },
                select: { name: true, email: true },
            });
        }
        const ownerLabel = formatSheetDisplayName({
            telegramId: identity.telegramId,
            name: ownerUser?.name,
            email: ownerUser?.email,
        });

        const github = await syncLicenseBackupOrQueue({
            eventKey: buildSyncEventKey("reactivate", accountId),
            sheetOp: {
                type: "upsert",
                accountNumber: license.accountNumber.trim(),
                accountType: resolvedAccountType,
                status: true,
                startDay: DEFAULT_GSN_SHEET_START_DAY,
                expiryDate: formatSheetExpiryDate(license.expiryDate),
                note: approvedNote,
                name: ownerLabel,
                broker: license.broker,
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/dashboard/trading-systems");
        return {
            success: true,
            dbUpdated: true,
            accountRetained: false,
            licenseKey,
            ...syncFields(github),
        };
    } catch (error) {
        console.error("reactivateLicense error:", error);
        return mutationFailure(ErrorCode.INTERNAL_ERROR);
    }
}

export async function regenerateAccountLicenseKey(
    accountId: string
): Promise<LicenseMutationResult> {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const license = await resolveOrMaterializeEaLicense(accountId, user.id);

        if (!license) {
            return { success: false, error: ErrorCode.ACCOUNT_NOT_FOUND };
        }

        const newKey = await prisma.$transaction(
            async (tx) => {
                const { tradingAccountId } =
                    await ensureTradingAccountLicenseKey(
                        {
                            userId: license.userId,
                            broker: license.broker,
                            accountNumber: license.accountNumber,
                            isApproved:
                                license.status === AccountStatus.APPROVED,
                            approvedBy: user.id,
                        },
                        tx
                    );

                const key = generateApiKey();
                await tx.tradingAccount.update({
                    where: { id: tradingAccountId },
                    data: {
                        apiKey: key,
                        apiKeyCreatedAt: new Date(),
                    },
                });

                await tx.auditLog.create({
                    data: {
                        adminId: user.id,
                        action: "LICENSE_KEY_REGENERATED",
                        targetType: "EALicense",
                        targetId: accountId,
                        details: {
                            accountNumber: license.accountNumber,
                            broker: license.broker,
                            newKeyMasked: `${key.slice(0, 8)}-****-${key.slice(-4)}`,
                        },
                    },
                });

                return key;
            },
            { maxWait: 10_000, timeout: 20_000 }
        );

        const syncResult = await syncLicenseBackupOrQueue({
            eventKey: buildSyncEventKey("regenerateAccountLicenseKey", accountId),
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/dashboard/trading-systems");
        return {
            success: true,
            dbUpdated: true,
            accountRetained: false,
            licenseKey: newKey,
            ...syncFields(syncResult),
            ...(syncResult.githubError
                ? { syncWarning: syncResult.githubError }
                : {}),
        };
    } catch (error) {
        console.error("regenerateAccountLicenseKey error:", error);
        return mutationFailure(ErrorCode.INTERNAL_ERROR);
    }
}

export async function adminIssueLicense(
    data: AdminCreateLicenseInput
): Promise<LicenseMutationResult> {
    try {
        const { isAuthorized, user: adminUser } = await checkAdmin();
        if (!isAuthorized || !adminUser)
            return { success: false, error: ErrorCode.NOT_ADMIN };

        const validated = adminCreateLicenseSchema.safeParse(data);
        if (!validated.success) {
            return {
                success: false,
                error:
                    validated.error.issues[0]?.message || "Validation failed",
            };
        }

        const {
            userEmail,
            broker,
            accountNumber,
            accountType,
            expiryDate,
        } = validated.data;
        const resolvedAccountType = accountType === "DEMO" ? "DEMO" : "REAL";
        const effectiveExpiryDate = expiryDate ?? null;

        const targetUser = await prisma.user.findFirst({
            where: {
                email: {
                    equals: userEmail,
                    mode: "insensitive",
                },
            },
            select: {
                id: true,
                email: true,
                name: true,
            },
        });

        if (!targetUser) {
            return {
                success: false,
                error: `User with email "${userEmail}" was not found.`,
            };
        }

        const existingLicense = await prisma.eALicense.findUnique({
            where: {
                broker_accountNumber: {
                    broker,
                    accountNumber,
                },
            },
        });

        if (existingLicense && existingLicense.userId !== targetUser.id) {
            return {
                success: false,
                error: `Account #${accountNumber} (${broker}) is already registered to another user.`,
            };
        }

        const identity = await resolveLicenseUserIdentity({
            userId: targetUser.id,
            accountNumber,
        });
        const approvedNote = formatApprovedLicenseNote({
            ...identity,
            accountType: resolvedAccountType,
        });

        const { licenseKey, licenseId } = await prisma.$transaction(
            async (tx) => {
                const upsertedLicense = await tx.eALicense.upsert({
                    where: {
                        broker_accountNumber: {
                            broker,
                            accountNumber,
                        },
                    },
                    update: {
                        status: AccountStatus.APPROVED,
                        isVerified: true,
                        verifiedAt: new Date(),
                        approvedBy: adminUser.id,
                        approvedAt: new Date(),
                        startDate: new Date(),
                        expiryDate: effectiveExpiryDate,
                        note: approvedNote,
                        rejectedBy: null,
                        rejectedAt: null,
                        rejectReason: null,
                    },
                    create: {
                        userId: targetUser.id,
                        broker,
                        accountNumber,
                        status: AccountStatus.APPROVED,
                        isVerified: true,
                        verifiedAt: new Date(),
                        approvedBy: adminUser.id,
                        approvedAt: new Date(),
                        startDate: new Date(),
                        expiryDate: effectiveExpiryDate,
                        note: approvedNote,
                    },
                });

                const ensured = await ensureTradingAccountLicenseKey(
                    {
                        userId: targetUser.id,
                        broker,
                        accountNumber,
                        accountType: resolvedAccountType,
                        isApproved: true,
                        approvedBy: adminUser.id,
                    },
                    tx
                );

                if (accountType) {
                    await tx.tradingAccount.updateMany({
                        where: {
                            id: ensured.tradingAccountId,
                        },
                        data: {
                            accountType: resolvedAccountType,
                        },
                    });
                }

                await tx.notification.create({
                    data: {
                        userId: targetUser.id,
                        type: NotificationType.LICENSE_APPROVED,
                        title: "MT5 Account Approved",
                        message: `Admin has approved your MT5 account #${accountNumber} (${broker}) for EA access. You can attach the EA on MT5 right away.`,
                        priority: NotificationPriority.HIGH,
                        link: NOTIFICATION_ROUTES.EA_DASHBOARD,
                    },
                });

                await tx.auditLog.create({
                    data: {
                        adminId: adminUser.id,
                        action: "LICENSE_ISSUED_BY_ADMIN",
                        targetType: "EALicense",
                        targetId: upsertedLicense.id,
                        details: {
                            targetUserEmail: targetUser.email,
                            accountNumber,
                            broker,
                            accountType: resolvedAccountType,
                            licenseKeyMasked: `${ensured.licenseKey.slice(0, 8)}-****-${ensured.licenseKey.slice(-4)}`,
                        },
                    },
                });

                return {
                    licenseKey: ensured.licenseKey,
                    licenseId: upsertedLicense.id,
                };
            },
            { maxWait: 10_000, timeout: 20_000 }
        );

        const github = await syncLicenseBackupOrQueue({
            eventKey: buildSyncEventKey("issue", licenseId),
            sheetOp: {
                type: "upsert",
                accountNumber: accountNumber.trim(),
                accountType: resolvedAccountType,
                status: true,
                startDay: DEFAULT_GSN_SHEET_START_DAY,
                expiryDate: formatSheetExpiryDate(effectiveExpiryDate),
                note: approvedNote,
                name: formatSheetDisplayName({
                    telegramId: identity.telegramId,
                    name: targetUser.name,
                    email: targetUser.email,
                }),
                broker,
            },
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/dashboard/trading-systems");
        return {
            success: true,
            dbUpdated: true,
            accountRetained: false,
            licenseKey,
            ...syncFields(github),
        };
    } catch (error) {
        console.error("adminIssueLicense error:", error);
        return mutationFailure(ErrorCode.INTERNAL_ERROR);
    }
}

export interface VerifyExnessLicenseAdminResult {
    success: boolean;
    outcome: "APPROVED" | "NOT_FOUND" | "SKIPPED" | "ERROR";
    message: string;
}

export async function verifyExnessLicenseAdmin(
    licenseId: string
): Promise<VerifyExnessLicenseAdminResult> {
    try {
        const { isAuthorized, user } = await checkAdmin();
        if (!isAuthorized || !user) {
            return {
                success: false,
                outcome: "ERROR",
                message: ErrorCode.NOT_ADMIN,
            };
        }

        const license = await prisma.eALicense.findUnique({
            where: { id: licenseId },
            include: {
                user: {
                    select: {
                        email: true,
                        name: true,
                    },
                },
            },
        });

        if (!license) {
            return {
                success: false,
                outcome: "ERROR",
                message: ErrorCode.ACCOUNT_NOT_FOUND,
            };
        }

        const candidates = await prisma.tradingAccount.findMany({
            where: {
                userId: license.userId,
                accountNumber: license.accountNumber.trim(),
            },
            select: {
                id: true,
                broker: true,
                server: true,
                accountType: true,
            },
        });
        const matchedTa = filterAccountsByBroker(candidates, license.broker)[0];

        if (!isExnessBroker(license.broker)) {
            return {
                success: false,
                outcome: "SKIPPED",
                message:
                    "Only Exness accounts can be verified via the Exness Partner API.",
            };
        }

        if (
            isDemoTradingAccount({
                accountType: matchedTa?.accountType,
                server: matchedTa?.server,
                broker: license.broker,
            })
        ) {
            return {
                success: false,
                outcome: "SKIPPED",
                message:
                    "Demo accounts cannot be verified via the Exness Partner IB API.",
            };
        }

        const result = await tryAutoApproveExnessRealAccount({
            userId: license.userId,
            accountNumber: license.accountNumber,
            broker: license.broker,
            server: matchedTa?.server,
            accountType: matchedTa?.accountType || "REAL",
            email: license.user?.email,
            fullName: license.user?.name,
            tradingAccountId: matchedTa?.id || null,
            licenseId: license.id,
            bypassRateLimit: true,
            triggeredByAdminId: user.id,
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/admin/ib/pipeline");
        revalidatePath("/admin/ib/traders");
        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/dashboard/accounts");

        if (result.outcome === "APPROVED") {
            await notifyAdminsOfExnessAutoApprove({
                userId: license.userId,
                accountNumber: license.accountNumber,
                broker: license.broker,
                accountType:
                    result.verification.clientAccountType ||
                    matchedTa?.accountType ||
                    "REAL",
                userEmail: license.user?.email,
                userName: license.user?.name,
                partnerCode: result.verification.partnerCode ?? null,
                clientUid: result.verification.clientUid ?? null,
                volumeLots: result.verification.volumeLots ?? null,
                rewardAmount: result.verification.rewardUsd ?? null,
                licenseId: result.licenseId ?? license.id,
                sourceFlow: "license_request",
                triggeredBy: "admin_verify",
            });
            return {
                success: true,
                outcome: "APPROVED",
                message: `Account #${license.accountNumber} verified under Exness IB and approved.`,
            };
        }

        if (result.outcome === "NOT_FOUND") {
            return {
                success: false,
                outcome: "NOT_FOUND",
                message: "Exness API: NOT FOUND — status kept as PENDING",
            };
        }

        if (result.outcome === "SKIPPED") {
            return {
                success: false,
                outcome: "SKIPPED",
                message:
                    result.message ||
                    `Exness verification skipped (${result.reason}).`,
            };
        }

        return {
            success: false,
            outcome: "ERROR",
            message: result.error || "Failed to verify Exness account.",
        };
    } catch (error) {
        console.error("verifyExnessLicenseAdmin error:", error);
        return {
            success: false,
            outcome: "ERROR",
            message: ErrorCode.INTERNAL_ERROR,
        };
    }
}
