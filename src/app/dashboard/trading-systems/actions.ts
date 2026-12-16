"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { submitAccountSchema } from "@/lib/validations/ea-license";
import { AccountStatus } from "@prisma/client";
import { syncLicenseBackupOrQueue } from "@/lib/ea/license-github-sync-outbox.server";
import {
    notifyAdminsOfExnessAutoApprove,
    notifyAdminsOfLicenseRequest,
} from "@/lib/admin/admin-notification.server";
import {
    filterAccountsByBroker,
    normalizeBrokerKey,
} from "@/lib/trading-account-identity";
import { SUPPORTED_BROKERS } from "@/lib/validations/vip-request";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { autoApproveVerifiedDemoAccount } from "@/lib/ea/demo-auto-approve.server";
import { isExnessBroker } from "@/lib/ea/exness-partner-api.server";
import { tryAutoApproveExnessRealAccount } from "@/lib/ea/exness-auto-approve.server";

function resolveUserDisplayName(user: {
    name?: string | null;
}): string | null {
    return user.name?.trim() || null;
}

async function finalizeRealLicenseExnessAndNotify(params: {
    userId: string;
    userEmail?: string | null;
    userName?: string | null;
    cleanBroker: string;
    cleanAccountNumber: string;
    matchedAcc: {
        id: string;
        server: string | null;
        accountType: string | null;
    } | null;
    savedLicense: { id: string; updatedAt: Date };
}): Promise<{
    autoApproved: boolean;
    exnessStatus?: "APPROVED" | "NOT_FOUND" | "PENDING";
}> {
    const isDemo = isDemoTradingAccount({
        accountType: params.matchedAcc?.accountType,
        server: params.matchedAcc?.server,
        broker: params.cleanBroker,
    });

    if (isExnessBroker(params.cleanBroker) && !isDemo) {
        const effectiveAccountType = params.matchedAcc?.accountType || "REAL";
        const exnessRes = await tryAutoApproveExnessRealAccount({
            userId: params.userId,
            accountNumber: params.cleanAccountNumber,
            broker: params.cleanBroker,
            server: params.matchedAcc?.server,
            accountType: effectiveAccountType,
            email: params.userEmail,
            fullName: params.userName,
            tradingAccountId: params.matchedAcc?.id || null,
            licenseId: params.savedLicense.id,
        });

        if (exnessRes.outcome === "APPROVED") {
            await notifyAdminsOfExnessAutoApprove({
                userId: params.userId,
                accountNumber: params.cleanAccountNumber,
                broker: params.cleanBroker,
                accountType:
                    exnessRes.verification.clientAccountType ||
                    effectiveAccountType,
                userEmail: params.userEmail,
                userName: params.userName,
                partnerCode: exnessRes.verification.partnerCode ?? null,
                clientUid: exnessRes.verification.clientUid ?? null,
                volumeLots: exnessRes.verification.volumeLots ?? null,
                rewardAmount: exnessRes.verification.rewardUsd ?? null,
                licenseId: exnessRes.licenseId,
                sourceFlow: "license_request",
            });
            return { autoApproved: true, exnessStatus: "APPROVED" };
        }

        await notifyAdminsOfLicenseRequest({
            licenseId: params.savedLicense.id,
            userId: params.userId,
            broker: params.cleanBroker,
            accountNumber: params.cleanAccountNumber,
            userEmail: params.userEmail,
            userName: params.userName,
            submittedAtMs: params.savedLicense.updatedAt.getTime(),
            exnessStatusNote:
                exnessRes.outcome === "NOT_FOUND" ? exnessRes.note : null,
        });

        return {
            autoApproved: false,
            exnessStatus:
                exnessRes.outcome === "NOT_FOUND" ? "NOT_FOUND" : "PENDING",
        };
    }

    await notifyAdminsOfLicenseRequest({
        licenseId: params.savedLicense.id,
        userId: params.userId,
        broker: params.cleanBroker,
        accountNumber: params.cleanAccountNumber,
        userEmail: params.userEmail,
        userName: params.userName,
        submittedAtMs: params.savedLicense.updatedAt.getTime(),
    });

    return { autoApproved: false };
}

function resolveSupportedPartnerBroker(
    rawBroker: string | null | undefined,
    activeBrokers: Array<{ name: string; slug: string }>
): string | null {
    const trimmed = (rawBroker || "").trim();
    if (!trimmed) return null;

    const compact = trimmed.toUpperCase().replace(/[\s_-]/g, "");
    let canonical = trimmed.toUpperCase();
    if (compact.startsWith("EXNESS")) canonical = "EXNESS";
    else if (compact.startsWith("VANTAGE")) canonical = "VANTAGE";
    else if (compact.startsWith("VTMARKET") || compact === "VT")
        canonical = "VTMARKETS";
    else if (compact.startsWith("ULTIMA")) canonical = "ULTIMAMARKETS";

    if ((SUPPORTED_BROKERS as readonly string[]).includes(canonical)) {
        return canonical;
    }

    const matchedActive = activeBrokers.find((b) => {
        const nameCompact = b.name.trim().toUpperCase().replace(/[\s_-]/g, "");
        const slugCompact = b.slug.trim().toUpperCase().replace(/[\s_-]/g, "");
        return compact === nameCompact || compact === slugCompact;
    });

    if (matchedActive) {
        return matchedActive.name.trim().toUpperCase();
    }

    return null;
}

function resolveRequestBrokerName(
    rawBroker: string | null | undefined,
    activeBrokers: Array<{ name: string; slug: string }>
): string | null {
    const partnerBroker = resolveSupportedPartnerBroker(
        rawBroker,
        activeBrokers
    );
    if (partnerBroker) return partnerBroker;

    const trimmed = (rawBroker || "").trim();
    return trimmed ? trimmed.toUpperCase() : null;
}

function isCloudVerifiedDemoAccount(acc: {
    syncSource: string | null;
    status: string | null;
    lastSync: Date | null;
    accountType: string | null;
    server: string | null;
    broker: string | null;
}): boolean {
    return (
        acc.syncSource === "CLOUD_WORKER" &&
        acc.status === "CONNECTED" &&
        acc.lastSync !== null &&
        (acc.accountType || "").trim().toUpperCase() === "DEMO" &&
        isDemoTradingAccount(acc)
    );
}

export interface SubmitMultipleAccountRequestsResult {
    success?: boolean;
    error?: string;
    submittedCount?: number;
    autoApprovedCount?: number;
    exnessNotFoundCount?: number;
    exnessStatus?: "APPROVED" | "NOT_FOUND" | "PENDING";
}

export async function submitMultipleAccountRequests(
    tradingAccountIds: string[]
): Promise<SubmitMultipleAccountRequestsResult> {
    const user = await getAuthUser();

    if (!user) {
        return { error: "Unauthorized" };
    }

    if (!Array.isArray(tradingAccountIds) || tradingAccountIds.length === 0) {
        return { error: "Please select at least one trading account." };
    }

    try {
        const [accounts, activeBrokers] = await Promise.all([
            prisma.tradingAccount.findMany({
                where: {
                    id: { in: tradingAccountIds },
                    userId: user.id,
                },
                select: {
                    id: true,
                    name: true,
                    broker: true,
                    server: true,
                    accountType: true,
                    accountNumber: true,
                    syncSource: true,
                    status: true,
                    lastSync: true,
                },
            }),
            prisma.eABroker.findMany({
                where: { isActive: true },
                select: { name: true, slug: true },
            }),
        ]);

        if (accounts.length === 0) {
            return { error: "Selected trading accounts were not found." };
        }

        let submittedCount = 0;
        let autoApprovedCount = 0;
        let exnessNotFoundCount = 0;
        let exnessStatus: "APPROVED" | "NOT_FOUND" | "PENDING" | undefined;
        let hasExnessAutoApproved = false;
        let missingBrokerCount = 0;
        let lastAutoApproveError: string | null = null;
        const userFullName = resolveUserDisplayName(user);

        for (const acc of accounts) {
            const cleanAccountNumber = (acc.accountNumber || "").trim();
            if (!cleanAccountNumber) {
                continue;
            }
            const cleanBroker = resolveRequestBrokerName(
                acc.broker,
                activeBrokers
            );
            if (!cleanBroker) {
                missingBrokerCount++;
                continue;
            }

            const isVerifiedDemo = isCloudVerifiedDemoAccount(acc);

            if (isVerifiedDemo) {
                const autoRes = await autoApproveVerifiedDemoAccount({
                    userId: user.id,
                    userName: userFullName,
                    userEmail: user.email || null,
                    tradingAccountId: acc.id,
                    accountNumber: cleanAccountNumber,
                    broker: cleanBroker,
                    server: acc.server,
                });

                if (autoRes.success) {
                    submittedCount++;
                    autoApprovedCount++;
                } else {
                    lastAutoApproveError = autoRes.error;
                }
                continue;
            }

            // Check if another user owns this (broker, accountNumber) license
            const existingLicense = await prisma.eALicense.findFirst({
                where: {
                    broker: { equals: cleanBroker, mode: "insensitive" },
                    accountNumber: cleanAccountNumber,
                },
            });

            if (existingLicense && existingLicense.userId !== user.id) {
                return {
                    error: `Account #${cleanAccountNumber} (${cleanBroker}) is already registered by another user.`,
                };
            }

            let savedLicense: { id: string; updatedAt: Date } | null = null;

            if (existingLicense) {
                if (
                    existingLicense.status === AccountStatus.REJECTED ||
                    existingLicense.status === AccountStatus.EXPIRED ||
                    existingLicense.status === AccountStatus.SUSPENDED
                ) {
                    savedLicense = await prisma.eALicense.update({
                        where: { id: existingLicense.id },
                        data: {
                            broker: cleanBroker,
                            status: AccountStatus.PENDING,
                            isVerified: false,
                            rejectReason: null,
                            rejectedAt: null,
                            rejectedBy: null,
                        },
                        select: { id: true, updatedAt: true },
                    });
                    submittedCount++;
                }
            } else {
                savedLicense = await prisma.eALicense.create({
                    data: {
                        userId: user.id,
                        broker: cleanBroker,
                        accountNumber: cleanAccountNumber,
                        status: AccountStatus.PENDING,
                    },
                    select: { id: true, updatedAt: true },
                });
                submittedCount++;
            }

            if (savedLicense) {
                const outcome = await finalizeRealLicenseExnessAndNotify({
                    userId: user.id,
                    userEmail: user.email,
                    userName: userFullName,
                    cleanBroker,
                    cleanAccountNumber,
                    matchedAcc: acc,
                    savedLicense,
                });
                if (outcome.autoApproved) {
                    autoApprovedCount++;
                    hasExnessAutoApproved = true;
                }
                if (outcome.exnessStatus === "NOT_FOUND") {
                    exnessNotFoundCount++;
                    exnessStatus = "NOT_FOUND";
                } else if (outcome.exnessStatus === "APPROVED" && exnessStatus !== "NOT_FOUND") {
                    exnessStatus = "APPROVED";
                } else if (outcome.exnessStatus === "PENDING" && !exnessStatus) {
                    exnessStatus = "PENDING";
                }
            }
        }

        if (submittedCount === 0) {
            if (lastAutoApproveError) {
                return { error: lastAutoApproveError };
            }
            if (missingBrokerCount > 0) {
                return {
                    error: "Selected accounts are missing a broker name. Please set the broker in Account Settings first.",
                };
            }
            return {
                error: "Selected accounts are either already submitted or missing an MT5 account number.",
            };
        }

        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/dashboard/accounts");
        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/admin/trading-systems/accounts/pending");
        if (hasExnessAutoApproved) {
            revalidatePath("/admin/ib");
            revalidatePath("/admin/ib/pipeline");
            revalidatePath("/admin/ib/traders");
        }

        return {
            success: true,
            submittedCount,
            autoApprovedCount,
            exnessNotFoundCount,
            ...(exnessStatus ? { exnessStatus } : {}),
        };
    } catch (error) {
        console.error("submitMultipleAccountRequests error:", error);
        return { error: "Failed to submit account license requests." };
    }
}

export interface SubmitAccountRequestResult {
    success?: boolean;
    error?: string;
    autoApproved?: boolean;
    exnessStatus?: "APPROVED" | "NOT_FOUND" | "PENDING";
}

export async function submitAccountRequest(
    data: z.infer<typeof submitAccountSchema>
): Promise<SubmitAccountRequestResult> {
    const user = await getAuthUser();

    if (!user) {
        return { error: "Unauthorized" };
    }

    const validation = submitAccountSchema.safeParse(data);
    if (!validation.success) {
        return {
            error:
                validation.error.issues[0]?.message ||
                validation.error.message,
        };
    }

    try {
        const { broker, accountNumber } = validation.data;
        const cleanAccountNumber = accountNumber.trim();
        const activeBrokers = await prisma.eABroker.findMany({
            where: { isActive: true },
            select: { name: true, slug: true },
        });
        const cleanBroker = resolveRequestBrokerName(
            broker,
            activeBrokers
        );

        if (!cleanBroker) {
            return {
                error: "Please enter or select a broker name.",
            };
        }

        const existing = await prisma.eALicense.findFirst({
            where: {
                broker: { equals: cleanBroker, mode: "insensitive" },
                accountNumber: cleanAccountNumber,
            },
        });

        if (existing && existing.userId !== user.id) {
            return {
                error: "This trading account is already registered by another user.",
            };
        }

        const otherUserAccount = await prisma.tradingAccount.findFirst({
            where: {
                accountNumber: cleanAccountNumber,
                broker: { equals: cleanBroker, mode: "insensitive" },
                userId: { not: user.id },
            },
            select: { id: true },
        });

        if (otherUserAccount) {
            return {
                error: "This trading account is already registered by another user.",
            };
        }

        const userAccountCandidates = await prisma.tradingAccount.findMany({
            where: {
                userId: user.id,
                accountNumber: cleanAccountNumber,
            },
            select: {
                id: true,
                broker: true,
                server: true,
                accountType: true,
                syncSource: true,
                status: true,
                lastSync: true,
            },
        });
        const matchedUserAccounts = filterAccountsByBroker(
            userAccountCandidates,
            cleanBroker
        );
        const matchedDemoAcc = matchedUserAccounts.find(
            isCloudVerifiedDemoAccount
        );

        if (matchedDemoAcc) {
            const autoRes = await autoApproveVerifiedDemoAccount({
                userId: user.id,
                userName: resolveUserDisplayName(user),
                userEmail: user.email || null,
                tradingAccountId: matchedDemoAcc.id,
                accountNumber: cleanAccountNumber,
                broker: cleanBroker,
                server: matchedDemoAcc.server,
            });

            if (!autoRes.success) {
                return { error: autoRes.error };
            }

            revalidatePath("/dashboard/trading-systems");
            revalidatePath("/dashboard/accounts");
            revalidatePath("/admin/trading-systems");
            revalidatePath("/admin/trading-systems/accounts");
            revalidatePath("/admin/trading-systems/accounts/pending");
            return { success: true, autoApproved: true };
        }

        let savedLicense: { id: string; updatedAt: Date };

        if (existing) {
            if (
                existing.status === AccountStatus.REJECTED ||
                existing.status === AccountStatus.EXPIRED ||
                existing.status === AccountStatus.SUSPENDED
            ) {
                savedLicense = await prisma.eALicense.update({
                    where: { id: existing.id },
                    data: {
                        broker: cleanBroker,
                        status: AccountStatus.PENDING,
                        isVerified: false,
                        rejectReason: null,
                        rejectedAt: null,
                        rejectedBy: null,
                    },
                    select: { id: true, updatedAt: true },
                });
            } else {
                return { error: "This trading account is already registered." };
            }
        } else {
            savedLicense = await prisma.eALicense.create({
                data: {
                    userId: user.id,
                    broker: cleanBroker,
                    accountNumber: cleanAccountNumber,
                    status: AccountStatus.PENDING,
                },
                select: { id: true, updatedAt: true },
            });
        }

        const matchedAcc =
            matchedUserAccounts.find((a) => !isDemoTradingAccount(a)) ??
            matchedUserAccounts[0] ??
            null;
        const userFullName = resolveUserDisplayName(user);

        const outcome = await finalizeRealLicenseExnessAndNotify({
            userId: user.id,
            userEmail: user.email,
            userName: userFullName,
            cleanBroker,
            cleanAccountNumber,
            matchedAcc,
            savedLicense,
        });

        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/dashboard/accounts");
        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/admin/trading-systems/accounts/pending");
        if (outcome.autoApproved) {
            revalidatePath("/admin/ib");
            revalidatePath("/admin/ib/pipeline");
            revalidatePath("/admin/ib/traders");
            return {
                success: true,
                autoApproved: true,
                exnessStatus: outcome.exnessStatus,
            };
        }

        return {
            success: true,
            ...(outcome.exnessStatus
                ? {
                      autoApproved: false,
                      exnessStatus: outcome.exnessStatus,
                  }
                : {}),
        };
    } catch {
        return { error: "Failed to submit account request." };
    }
}

export async function cancelAccountRequest(licenseId: string) {
    const user = await getAuthUser();

    if (!user) {
        return { success: false, error: "Unauthorized" };
    }

    try {
        const existing = await prisma.eALicense.findUnique({
            where: { id: licenseId },
        });

        if (!existing || existing.userId !== user.id) {
            return { success: false, error: "License not found" };
        }

        if (existing.status !== AccountStatus.PENDING) {
            return {
                success: false,
                error: "Cannot cancel a processed request.",
            };
        }

        await prisma.eALicense.delete({
            where: { id: licenseId },
        });

        revalidatePath("/dashboard/trading-systems");
        return { success: true };
    } catch {
        return { success: false, error: "Failed to cancel request." };
    }
}

export async function removeAccount(
    licenseIdOrInput:
        | string
        | {
            licenseId?: string | null;
            tradingAccountId?: string | null;
            accountNumber?: string | null;
            broker?: string | null;
        }
) {
    const user = await getAuthUser();

    if (!user) {
        return { success: false, error: "Unauthorized" };
    }

    try {
        const licenseId =
            typeof licenseIdOrInput === "string"
                ? licenseIdOrInput
                : licenseIdOrInput.licenseId || null;
        const explicitTradingAccountId =
            typeof licenseIdOrInput === "string"
                ? null
                : licenseIdOrInput.tradingAccountId || null;
        let cleanAccountNumber =
            typeof licenseIdOrInput === "string"
                ? ""
                : (licenseIdOrInput.accountNumber || "").trim();
        let cleanBroker =
            typeof licenseIdOrInput === "string"
                ? ""
                : (licenseIdOrInput.broker || "").trim();

        const { accountRetained } = await prisma.$transaction(
            async (tx) => {
                let removedAccountNumber = cleanAccountNumber;
                let removedBroker = cleanBroker;

                if (licenseId) {
                    const existing = await tx.eALicense.findUnique({
                        where: { id: licenseId },
                    });

                    if (existing && existing.userId === user.id) {
                        if (!removedAccountNumber) {
                            removedAccountNumber =
                                existing.accountNumber.trim();
                        }
                        // The license row is authoritative for the broker.
                        removedBroker = existing.broker || removedBroker;
                        await tx.eALicense.delete({
                            where: { id: licenseId },
                        });
                    }
                }

                if (explicitTradingAccountId && !removedAccountNumber) {
                    const targetAcc = await tx.tradingAccount.findFirst({
                        where: {
                            id: explicitTradingAccountId,
                            userId: user.id,
                        },
                        select: {
                            accountNumber: true,
                            broker: true,
                        },
                    });
                    if (targetAcc?.accountNumber) {
                        removedAccountNumber = targetAcc.accountNumber.trim();
                    }
                    if (!removedBroker && targetAcc?.broker) {
                        removedBroker = targetAcc.broker.trim();
                    }
                }

                if (!removedAccountNumber && !explicitTradingAccountId) {
                    return { accountRetained: false };
                }

                cleanAccountNumber = removedAccountNumber;
                cleanBroker = removedBroker;

                // Remove only the license rows for this broker; the same
                // login at another broker is a different account.
                if (removedAccountNumber) {
                    const licenseCandidates = await tx.eALicense.findMany({
                        where: {
                            userId: user.id,
                            accountNumber: removedAccountNumber,
                        },
                        select: { id: true, broker: true },
                    });
                    const scopedLicenseIds = filterAccountsByBroker(
                        licenseCandidates,
                        removedBroker
                    ).map((license) => license.id);
                    if (scopedLicenseIds.length > 0) {
                        await tx.eALicense.deleteMany({
                            where: {
                                id: { in: scopedLicenseIds },
                                userId: user.id,
                            },
                        });
                    }
                }

                const matchedCandidates = await tx.tradingAccount.findMany({
                    where: {
                        userId: user.id,
                        OR: [
                            ...(explicitTradingAccountId
                                ? [{ id: explicitTradingAccountId }]
                                : []),
                            ...(removedAccountNumber
                                ? [{ accountNumber: removedAccountNumber }]
                                : []),
                        ],
                    },
                    select: {
                        id: true,
                        broker: true,
                        ibAttributionSource: true,
                        totalTrades: true,
                        _count: { select: { journalEntries: true } },
                    },
                });
                const brokerMatched = filterAccountsByBroker(
                    matchedCandidates,
                    removedBroker
                );
                const matchedAccounts =
                    brokerMatched.length > 0
                        ? brokerMatched
                        : explicitTradingAccountId
                            ? matchedCandidates.filter(
                                (acc) => acc.id === explicitTradingAccountId
                            )
                            : matchedCandidates.length === 1
                                ? matchedCandidates
                                : [];

                const matchedAccountIds = matchedAccounts.map((a) => a.id);
                let retained = false;

                if (matchedAccountIds.length > 0) {
                    const entitlementMatchWhere = {
                        userId: user.id,
                        OR: [
                            { tradingAccountId: { in: matchedAccountIds } },
                            ...(removedAccountNumber
                                ? [
                                      {
                                          tradingAccountId: null,
                                          accountNumber: removedAccountNumber,
                                      },
                                  ]
                                : []),
                        ],
                    };

                    await tx.proEntitlement.updateMany({
                        where: {
                            ...entitlementMatchWhere,
                            status: { in: ["REVOKED", "EXPIRED"] },
                        },
                        data: {
                            tradingAccountId: null,
                        },
                    });

                    await tx.proEntitlement.updateMany({
                        where: {
                            ...entitlementMatchWhere,
                            status: { in: ["ACTIVE", "GRACE"] },
                        },
                        data: {
                            status: "REVOKED",
                            tradingAccountId: null,
                        },
                    });

                    await tx.eAProductAccess.updateMany({
                        where: {
                            userId: user.id,
                            tradingAccountId: { in: matchedAccountIds },
                            product: { isFree: false },
                        },
                        data: {
                            status: "REVOKED",
                        },
                    });

                    await tx.vipRequest.updateMany({
                        where: {
                            userId: user.id,
                            status: "APPROVED",
                            OR: [
                                { tradingAccountId: { in: matchedAccountIds } },
                                ...(removedAccountNumber
                                    ? [{ accountNumber: removedAccountNumber }]
                                    : []),
                            ],
                        },
                        data: {
                            status: "REJECTED",
                            rejectReason: "License removed by trader",
                            reviewedAt: new Date(),
                        },
                    });

                    const autoCreatedEmptyIds = matchedAccounts
                        .filter(
                            (a) =>
                                a.ibAttributionSource ===
                                "EA_LICENSE_APPROVED" &&
                                (a.totalTrades ?? 0) === 0 &&
                                (a._count?.journalEntries ?? 0) === 0
                        )
                        .map((a) => a.id);

                    const remainingIds = matchedAccountIds.filter(
                        (id) => !autoCreatedEmptyIds.includes(id)
                    );

                    if (autoCreatedEmptyIds.length > 0) {
                        await tx.profile.updateMany({
                            where: {
                                userId: user.id,
                                mainTradingAccountId: {
                                    in: autoCreatedEmptyIds,
                                },
                            },
                            data: { mainTradingAccountId: null },
                        });
                        await tx.tradingAccount.deleteMany({
                            where: {
                                id: { in: autoCreatedEmptyIds },
                                userId: user.id,
                            },
                        });
                    }

                    if (remainingIds.length > 0) {
                        await tx.tradingAccount.updateMany({
                            where: {
                                id: { in: remainingIds },
                                userId: user.id,
                            },
                            data: {
                                ibAttribution: "UNVERIFIED",
                                ibAttributionSource: null,
                                apiKey: null,
                            },
                        });
                        retained = true;
                    }
                }

                return { accountRetained: retained };
            },
            { maxWait: 10_000, timeout: 20_000 }
        );

        let github: {
            githubSynced: boolean;
            githubSkipped: boolean;
            githubError?: string;
            sheetSynced?: boolean;
            sheetSkipped?: boolean;
            sheetError?: string;
            syncJobId?: string;
        } = { githubSynced: false, githubSkipped: false };

        if (cleanAccountNumber) {
            github = await syncLicenseBackupOrQueue({
                eventKey: `license-sync:user-remove:${user.id}:${normalizeBrokerKey(cleanBroker)}:${cleanAccountNumber}:${Date.now()}`,
                removedAccountNumber: cleanAccountNumber,
                ...(cleanBroker ? { removedBroker: cleanBroker } : {}),
                sheetOp: {
                    type: "delete",
                    accountNumber: cleanAccountNumber,
                    ...(cleanBroker ? { broker: cleanBroker } : {}),
                    note: "Removed by trader on Web",
                },
            });
        }

        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/dashboard/accounts");
        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        return {
            success: true,
            dbUpdated: true,
            accountRetained,
            ...github,
        };
    } catch (error) {
        console.error("removeAccount error:", error);
        return { success: false, error: "Failed to remove account license." };
    }
}

export async function updateTradingAccountLoginNumber(
    tradingAccountId: string,
    accountNumber: string
) {
    const user = await getAuthUser();

    if (!user) {
        return { error: "Unauthorized" };
    }

    const cleanNumber = (accountNumber || "").trim();
    if (!/^\d{4,20}$/.test(cleanNumber)) {
        return {
            error: "Please enter a valid numeric MT5 Account Login ID (4-20 digits).",
        };
    }

    try {
        const account = await prisma.tradingAccount.findFirst({
            where: {
                id: tradingAccountId,
                userId: user.id,
            },
            select: {
                id: true,
                broker: true,
                accountNumber: true,
                ibAttribution: true,
                proEntitlement: {
                    select: {
                        id: true,
                        status: true,
                    },
                },
            },
        });

        if (!account) {
            return { error: "Trading account not found." };
        }

        const normalizedAttribution = (account.ibAttribution || "UNVERIFIED")
            .trim()
            .toUpperCase();
        const isAttributionLocked =
            normalizedAttribution !== "UNVERIFIED" &&
            normalizedAttribution !== "UNKNOWN";
        const hasActiveProEntitlement = Boolean(
            account.proEntitlement &&
            (account.proEntitlement.status === "ACTIVE" ||
                account.proEntitlement.status === "GRACE")
        );

        if (
            (account.accountNumber &&
                account.accountNumber.trim().length > 0) ||
            isAttributionLocked ||
            hasActiveProEntitlement
        ) {
            return {
                error: "Login number is already locked for this account. Add a new MT5 account instead.",
            };
        }

        const cleanBroker = (account.broker || "").trim();
        const [duplicateTradingAccount, duplicateOtherUserLicense] =
            await Promise.all([
                prisma.tradingAccount.findFirst({
                    where: {
                        accountNumber: cleanNumber,
                        ...(cleanBroker
                            ? {
                                broker: {
                                    equals: cleanBroker,
                                    mode: "insensitive",
                                },
                            }
                            : { broker: account.broker }),
                        id: { not: account.id },
                    },
                    select: { id: true, userId: true },
                }),
                prisma.eALicense.findFirst({
                    where: {
                        accountNumber: cleanNumber,
                        ...(cleanBroker
                            ? {
                                broker: {
                                    equals: cleanBroker,
                                    mode: "insensitive",
                                },
                            }
                            : {}),
                        userId: { not: user.id },
                    },
                    select: { id: true },
                }),
            ]);

        if (duplicateTradingAccount) {
            return {
                error:
                    duplicateTradingAccount.userId === user.id
                        ? `Account #${cleanNumber} already exists in your Trading Accounts.`
                        : `Account #${cleanNumber} is already registered by another user.`,
            };
        }

        if (duplicateOtherUserLicense) {
            return {
                error: `Account #${cleanNumber} is already registered by another user.`,
            };
        }

        await prisma.tradingAccount.update({
            where: { id: account.id },
            data: { accountNumber: cleanNumber },
        });

        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/dashboard/accounts");
        return { success: true, accountNumber: cleanNumber };
    } catch (error) {
        console.error("updateTradingAccountLoginNumber error:", error);
        return { error: "Failed to update MT5 account number." };
    }
}
