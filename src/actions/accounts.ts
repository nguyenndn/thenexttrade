"use server";

import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getAuthUser } from "@/lib/auth-cache";
import { generateApiKey, generateSyncApiKey } from "@/lib/utils/api-key";
import { revalidatePath, revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { getAccountsProEligibility } from "@/lib/pro-eligibility";
import { getUserProAccess, hasVerifiedPartnerPro } from "@/lib/pro-access";
import { POPULAR_MT5_SERVERS } from "@/lib/constants/mt5-servers";
import { detectBroker } from "@/lib/ea/broker-detection";
import { notifyAdminsOfNewAccount } from "@/lib/admin/admin-notification.server";
import {
    filterAccountsByBroker,
    normalizeBrokerKey,
} from "@/lib/trading-account-identity";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { isTradingAccountKeyApproved } from "@/lib/trading-account-license.server";
import {
    isCentCurrencyOrServer,
    isTradingAccountIdentityLocked,
} from "@/lib/trading-account-lock.server";

const accountSchema = z.object({
    name: z.string().min(1).max(50),
    broker: z.string().optional(),
    server: z.string().max(100).optional(),
    accountNumber: z.string().max(20).optional(),
    balance: z.number().min(0),
    currency: z.string().length(3),
    platform: z.string().optional(),
    isDefault: z.boolean().optional(),
    color: z.string().optional(),
});

async function acquireUserQuotaLock(
    tx: { $executeRaw?: Prisma.TransactionClient["$executeRaw"] },
    userId: string
): Promise<void> {
    if (typeof tx.$executeRaw === "function") {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota:${userId}`}))`;
    }
}

export async function getTradingAccounts(page = 1, limit = 12) {
    const user = await getAuthUser();
    if (!user)
        return { accounts: [], meta: { total: 0, page, limit, totalPages: 0 } };

    const safePage = Number.isInteger(page) && page > 0 ? page : 1;
    const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 12;
    const skip = (safePage - 1) * safeLimit;

    const [accounts, total, globalEntitlement, eaLicenses] = await Promise.all([
        prisma.tradingAccount.findMany({
            where: { userId: user.id },
            // Default account first so "accounts[0]" (used to auto-set the
            // main account) resolves to the user's chosen default, not just
            // the oldest one.
            orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
            select: {
                id: true,
                name: true,
                color: true,
                platform: true,
                broker: true,
                accountNumber: true,
                status: true,
                lastHeartbeat: true,
                lastSync: true,
                totalTrades: true,
                autoSync: true,
                createdAt: true,
                server: true,
                balance: true,
                equity: true,
                accountType: true,
                useForLeaderboard: true,
                apiKey: false,
                syncSource: true,
                appLastHeartbeat: true,
                eaVersion: true,
                currency: true,
                isDefault: true,
                maxDailyLoss: true,
                maxDailyTrades: true,
                maxRiskPercent: true,
                cooldownAfterLosses: true,
                weeklyTarget: true,
                weeklyTargetType: true,
                monthlyTarget: true,
                monthlyTargetType: true,
                initialBalance: true,
                _count: {
                    select: { journalEntries: true },
                },
                credential: {
                    select: {
                        accountId: true,
                        encryptedPassword: true,
                        keyVersion: true,
                    },
                },
                mt5ImportJobs: {
                    orderBy: { createdAt: "desc" as const },
                    take: 1,
                    select: {
                        id: true,
                        status: true,
                        message: true,
                        progressPercent: true,
                        dealsReceived: true,
                        errorMessage: true,
                        errorCode: true,
                        createdAt: true,
                        completedAt: true,
                    },
                },
                // Pro/VIP status joins
                proEntitlement: {
                    select: { status: true, source: true, expiresAt: true },
                },
                vipRequests: {
                    select: { status: true },
                    orderBy: { createdAt: "desc" as const },
                    take: 1,
                },
            },
            skip,
            take: limit,
        }),
        prisma.tradingAccount.count({ where: { userId: user.id } }),
        prisma.proEntitlement.findFirst({
            where: {
                userId: user.id,
                tradingAccountId: null,
                OR: [
                    { accountNumber: null, broker: null },
                    { source: "MANUAL_ADMIN" },
                ],
                status: { in: ["ACTIVE", "GRACE"] },
            },
            select: { status: true, source: true, expiresAt: true },
        }),
        prisma.eALicense?.findMany
            ? prisma.eALicense.findMany({
                  where: { userId: user.id },
                  select: {
                      accountNumber: true,
                      broker: true,
                      status: true,
                      approvedBy: true,
                      expiryDate: true,
                  },
              })
            : Promise.resolve([]),
    ]);

    // Fetch eligibility for all accounts
    const eligibilityMap = await getAccountsProEligibility(user.id);
    const now = new Date();

    // Enrich with connection + Pro/EA/VIP status + eligibility
    const accountsWithStatus = accounts.map((acc) => {
        const vipStatus = acc.vipRequests?.[0]?.status || null;
        const isDemoAcc = isDemoTradingAccount(acc);
        const hasDirectEntitlement = Boolean(
            acc.proEntitlement &&
                (acc.proEntitlement.status === "ACTIVE" ||
                    acc.proEntitlement.status === "GRACE")
        );
        // Do not let a user-level/global grant mark Demo accounts as Pro or
        // mask an unapproved account-specific Partner Pro request as active Pro.
        const effectiveEntitlement = isDemoAcc
            ? null
            : vipStatus === "PENDING" && !hasDirectEntitlement
              ? acc.proEntitlement
              : acc.proEntitlement || globalEntitlement;
        // Treat expired GRACE as EXPIRED here instead of reading the raw status,
        // so the account list doesn't keep reporting "GRACE / Pro / EA INCLUDED"
        // after the grace window passes (mirrors getAccountProAccess auto-expire).
        const rawProStatus = effectiveEntitlement?.status || "NONE";
        const proExpired =
            rawProStatus === "GRACE" &&
            effectiveEntitlement?.expiresAt &&
            new Date(effectiveEntitlement.expiresAt).getTime() <= Date.now();
        const proStatus = proExpired ? "EXPIRED" : rawProStatus;
        const proSource = effectiveEntitlement?.source || null;
        const proExpiresAt = effectiveEntitlement?.expiresAt?.toISOString() || null;
        const isPro = proStatus === "ACTIVE" || proStatus === "GRACE";
        const eaAccess: "INCLUDED" | "NOT_INCLUDED" = isPro
            ? "INCLUDED"
            : "NOT_INCLUDED";
        const cleanAcctNum = acc.accountNumber?.trim() || "";
        const accBrokerKey = normalizeBrokerKey(acc.broker);
        const acctLicenseCandidates = cleanAcctNum
            ? eaLicenses.filter(
                  (lic) => lic.accountNumber.trim() === cleanAcctNum
              )
            : [];
        const matchedLicense =
            acctLicenseCandidates.find(
                (lic) =>
                    accBrokerKey &&
                    normalizeBrokerKey(lic.broker) === accBrokerKey
            ) ||
            (acctLicenseCandidates.length === 1
                ? acctLicenseCandidates[0]
                : undefined);
        const isLicenseExpired = Boolean(
            matchedLicense &&
                matchedLicense.status === "APPROVED" &&
                matchedLicense.expiryDate &&
                new Date(matchedLicense.expiryDate).getTime() < now.getTime()
        );
        const eaLicenseStatus = matchedLicense
            ? isLicenseExpired
                ? "EXPIRED"
                : matchedLicense.status
            : null;
        const isDemoAutoApproved = Boolean(
            eaLicenseStatus === "APPROVED" &&
                matchedLicense?.approvedBy === "SYSTEM_DEMO_AUTO"
        );
        const eligibility = eligibilityMap[acc.id] || null;
        const effectiveTotalTrades = Math.max(
            acc.totalTrades || 0,
            acc._count?.journalEntries || 0
        );

        const rawJob = acc.mt5ImportJobs?.[0] || null;
        let latestJob = rawJob
            ? {
                  id: rawJob.id,
                  status: rawJob.status,
                  message: rawJob.message,
                  progressPercent: rawJob.progressPercent,
                  dealsReceived: rawJob.dealsReceived,
                  errorMessage: rawJob.errorMessage,
                  errorCode: rawJob.errorCode || null,
                  createdAt: rawJob.createdAt.toISOString(),
                  completedAt: rawJob.completedAt
                      ? rawJob.completedAt.toISOString()
                      : null,
              }
            : null;

        // Auto-expire stale PENDING (60s) or PROCESSING (120s) jobs
        if (
            latestJob &&
            (latestJob.status === "PENDING" || latestJob.status === "PROCESSING")
        ) {
            const ageMs = Date.now() - new Date(latestJob.createdAt).getTime();
            const isPending = latestJob.status === "PENDING";
            const STALE_THRESHOLD_MS = isPending ? 60 * 1000 : 600 * 1000;
            if (ageMs > STALE_THRESHOLD_MS) {
                const timeoutMsg = "Unable to sync trade history. Please try again or request sync support.";

                // Persist FAILED state to database so it doesn't linger
                prisma.mt5ImportJob
                    .update({
                        where: { id: latestJob.id },
                        data: {
                            status: "FAILED",
                            errorCode: "JOB_TIMEOUT",
                            errorMessage: timeoutMsg,
                            completedAt: new Date(),
                        },
                    })
                    .catch(() => {});

                latestJob = {
                    ...latestJob,
                    status: "FAILED",
                    errorCode: "JOB_TIMEOUT",
                    errorMessage: timeoutMsg,
                };
            }
        }

        return {
            ...acc,
            totalTrades: effectiveTotalTrades,
            platform: acc.platform || "MetaTrader 4",
            lastHeartbeat: acc.lastHeartbeat
                ? acc.lastHeartbeat.toISOString()
                : null,
            lastSync: acc.lastSync ? acc.lastSync.toISOString() : null,
            appLastHeartbeat: acc.appLastHeartbeat
                ? acc.appLastHeartbeat.toISOString()
                : null,
            createdAt: acc.createdAt.toISOString(),
            isConnected: acc.lastHeartbeat
                ? Date.now() - new Date(acc.lastHeartbeat).getTime() <
                  10 * 60 * 1000
                : false,
            hasCredentials: Boolean(
                acc.credential?.encryptedPassword || acc.credential?.accountId
            ),
            hasSavedPassword: Boolean(acc.credential?.encryptedPassword),
            latestJob,
            // Pro/VIP/EA enrichment
            proStatus,
            proSource,
            proExpiresAt,
            vipStatus,
            eaAccess,
            eaLicenseStatus,
            isDemoAutoApproved,
            eligibility,
            // Remove raw relations from serialized output
            credential: undefined,
            mt5ImportJobs: undefined,
            proEntitlement: undefined,
            vipRequests: undefined,
            _count: undefined,
        };
    });

    return {
        accounts: accountsWithStatus,
        meta: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        },
    };
}

export async function createTradingAccount(
    data: z.infer<typeof accountSchema>
) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const validation = accountSchema.safeParse(data);
    if (!validation.success) return { error: "Invalid data" };

    const {
        name,
        broker,
        server,
        accountNumber,
        balance,
        currency,
        platform,
        isDefault,
        color,
    } = validation.data;

    try {
        const cleanAccountNumber = accountNumber?.trim() || null;

        // Auto-resolve broker from server name if not explicitly provided
        let resolvedBroker = broker?.trim() || null;
        if (!resolvedBroker && server) {
            const matched = POPULAR_MT5_SERVERS.find(
                (s) => s.name.toLowerCase() === server.trim().toLowerCase()
            );
            if (matched?.broker) {
                resolvedBroker = matched.broker;
            } else {
                resolvedBroker = detectBroker(server, "");
            }
        }

        const txResult = await prisma.$transaction(async (tx) => {
            await acquireUserQuotaLock(tx, user.id);

            // Enforce account connection quota: Free tier is limited to 3 accounts
            const existingCount = await tx.tradingAccount.count({
                where: { userId: user.id },
            });

            if (existingCount >= 3) {
                const proAccess = await getUserProAccess(user.id);
                if (!hasVerifiedPartnerPro(proAccess)) {
                    return {
                        error: "Free tier is limited to 3 connected accounts. Upgrade to Partner Pro for unlimited accounts.",
                    };
                }
            }

            // Enforce active Demo account cap (max 3 per user, regardless of Free/Pro tier)
            if (isDemoTradingAccount({ server, broker: resolvedBroker })) {
                const demoCount = await tx.tradingAccount.count({
                    where: {
                        userId: user.id,
                        OR: [
                            { accountType: { equals: "DEMO", mode: "insensitive" } },
                            { accountType: { equals: "CONTEST", mode: "insensitive" } },
                            { server: { contains: "demo", mode: "insensitive" } },
                            { server: { contains: "trial", mode: "insensitive" } },
                            { server: { contains: "contest", mode: "insensitive" } },
                            { server: { contains: "evaluation", mode: "insensitive" } },
                        ],
                    },
                });
                if (demoCount >= 3) {
                    return {
                        error: "You can have up to 3 active Demo accounts at a time. Remove an existing Demo account before adding a new one.",
                    };
                }
            }

            // Reject duplicate account numbers within the same user. The schema
            // has no unique constraint (prod may already contain dupes), so we
            // guard at the code level.
            if (cleanAccountNumber) {
                const existing = await tx.tradingAccount.findFirst({
                    where: {
                        userId: user.id,
                        accountNumber: cleanAccountNumber,
                    },
                    select: { id: true },
                });
                if (existing) {
                    return {
                        error: `An account with number ${cleanAccountNumber} already exists`,
                    };
                }

                if (resolvedBroker) {
                    const otherUserAccount = await tx.tradingAccount.findFirst({
                        where: {
                            userId: { not: user.id },
                            accountNumber: cleanAccountNumber,
                            broker: {
                                equals: resolvedBroker,
                                mode: "insensitive",
                            },
                        },
                        select: { id: true },
                    });
                    if (otherUserAccount) {
                        return {
                            error: "This account number is already registered by another user.",
                        };
                    }
                }
            }

            // Handle Default Account Logic
            if (isDefault) {
                await tx.tradingAccount.updateMany({
                    where: { userId: user.id, isDefault: true },
                    data: { isDefault: false },
                });
            }

            // Auto-generate user-level syncApiKey if not yet created
            const existingUser = await tx.user.findUnique({
                where: { id: user.id },
                select: { syncApiKey: true },
            });

            let syncApiKey = existingUser?.syncApiKey ?? null;

            if (!syncApiKey) {
                syncApiKey = generateSyncApiKey();
                await tx.user.update({
                    where: { id: user.id },
                    data: {
                        syncApiKey,
                        syncApiKeyCreatedAt: new Date(),
                    },
                });
            }

            // Legacy: still generate per-account key for backward compatibility
            // but it is no longer shown in the UI setup flow
            const legacyApiKey = generateApiKey();

            const created = await tx.tradingAccount.create({
                data: {
                    userId: user.id,
                    name,
                    broker: resolvedBroker,
                    server: server || null,
                    accountNumber: cleanAccountNumber,
                    balance,
                    currency,
                    platform: platform || "MT5",
                    isDefault: isDefault || false,
                    apiKey: legacyApiKey,
                    color: color || "hsl(var(--primary))",
                },
            });

            return { account: created };
        });

        if ("error" in txResult) {
            return { error: txResult.error };
        }
        const account = txResult.account;

        // Notify Admins about the newly connected account (awaited so the
        // write can't be dropped when the serverless function freezes)
        await notifyAdminsOfNewAccount({
            accountId: account.id,
            userId: user.id,
            broker: resolvedBroker,
            accountNumber: cleanAccountNumber,
            server: server || null,
            userEmail: user.email,
            userName: user.name,
        });

        revalidatePath("/dashboard/accounts");
        return {
            success: true,
            account: {
                ...account,
                apiKey: null, // Never expose sync/legacy key before IB/license approval
                createdAt: account.createdAt.toISOString(),
            },
        };
    } catch (error) {
        console.error("Create account error:", error);
        return { error: "Failed to create account" };
    }
}

export async function regenerateAccountKey(id: string) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };
    if (user.isImpersonated) {
        return { error: "Action not permitted during impersonation" };
    }

    try {
        const account = await prisma.tradingAccount.findFirst({
            where: { id, userId: user.id },
            select: {
                id: true,
                accountNumber: true,
                broker: true,
                ibAttribution: true,
                proEntitlement: {
                    select: { status: true, expiresAt: true },
                },
            },
        });

        if (!account) {
            return { error: "Account not found" };
        }

        const isApproved = await isTradingAccountKeyApproved(user.id, account);
        if (!isApproved) {
            return { error: "License key unlocks after Admin approval." };
        }

        const apiKey = generateApiKey();

        await prisma.tradingAccount.update({
            where: { id, userId: user.id },
            data: { apiKey },
        });

        // No need to revalidate list for key, but maybe for status if it changes?
        return { success: true, apiKey };
    } catch {
        return { error: "Failed to regenerate key" };
    }
}

// Alias for backwards compatibility
export const regenerateApiKey = regenerateAccountKey;

export async function updateTradingAccount(
    id: string,
    data: z.infer<typeof accountSchema>
) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const validation = accountSchema.safeParse(data);
    if (!validation.success) return { error: "Invalid data" };

    try {
        const currentAccount = await prisma.tradingAccount.findFirst({
            where: { id, userId: user.id },
            select: {
                id: true,
                accountNumber: true,
                broker: true,
                server: true,
                accountType: true,
                currency: true,
                platform: true,
                ibAttribution: true,
                totalTrades: true,
                proEntitlement: {
                    select: { id: true, status: true, expiresAt: true },
                },
                _count: {
                    select: { journalEntries: true },
                },
            },
        });
        if (!currentAccount) {
            return { error: "Account not found" };
        }

        const nextAccountNumber = validation.data.accountNumber?.trim();
        const prevAccountNumber = currentAccount.accountNumber?.trim() || "";
        const isChangingAccountNumber =
            validation.data.accountNumber !== undefined &&
            (nextAccountNumber || "") !== prevAccountNumber;
        const isChangingBroker =
            validation.data.broker !== undefined &&
            (validation.data.broker?.trim() || "") !==
                (currentAccount.broker?.trim() || "");
        const isChangingServer =
            validation.data.server !== undefined &&
            (validation.data.server?.trim() || "") !==
                (currentAccount.server?.trim() || "");
        const isChangingCurrency =
            validation.data.currency.trim().toUpperCase() !==
            (currentAccount.currency || "USD").trim().toUpperCase();

        if (
            isChangingAccountNumber ||
            isChangingBroker ||
            isChangingServer ||
            isChangingCurrency
        ) {
            const approvedLicense = prevAccountNumber
                ? await prisma.eALicense.findFirst({
                      where: {
                          userId: user.id,
                          accountNumber: prevAccountNumber,
                          status: "APPROVED",
                      },
                      select: { id: true },
                  })
                : null;

            const identityLocked = isTradingAccountIdentityLocked({
                ibAttribution: currentAccount.ibAttribution,
                proEntitlement: currentAccount.proEntitlement,
                hasApprovedLicense: Boolean(approvedLicense),
                totalTrades: currentAccount.totalTrades,
                journalEntriesCount: currentAccount._count.journalEntries,
            });

            if (identityLocked) {
                return {
                    error: "Account identity fields (number, broker, server, currency) are locked after trades or verification. Add a new MT5 account instead.",
                };
            }
        }

        // Prevent Cent -> Standard currency switching (100x P&L/balance distortion)
        const wasCentAccount = isCentCurrencyOrServer(
            currentAccount.currency,
            currentAccount.server
        );
        if (wasCentAccount) {
            const nextIsCent = isCentCurrencyOrServer(
                validation.data.currency,
                validation.data.server ?? currentAccount.server
            );
            if (!nextIsCent) {
                return {
                    error: "Cent accounts cannot be converted to standard non-Cent currency.",
                };
            }
        }
        if (nextAccountNumber && nextAccountNumber !== prevAccountNumber) {
            const targetPlatform =
                validation.data.platform || currentAccount.platform || "MT5";
            const duplicate = await prisma.tradingAccount.findFirst({
                where: {
                    userId: user.id,
                    platform: targetPlatform,
                    accountNumber: nextAccountNumber,
                    id: { not: id },
                },
                select: { id: true },
            });
            if (duplicate) {
                return {
                    error: `An account with number ${nextAccountNumber} already exists`,
                };
            }
        }

        const updateData = {
            ...validation.data,
            ...(validation.data.accountNumber !== undefined
                ? { accountNumber: nextAccountNumber || null }
                : {}),
        };
        if (!updateData.broker && updateData.server) {
            const matched = POPULAR_MT5_SERVERS.find(
                (s) => s.name.toLowerCase() === updateData.server?.trim().toLowerCase()
            );
            if (matched?.broker) {
                updateData.broker = matched.broker;
            } else {
                const detected = detectBroker(updateData.server, "");
                if (detected) updateData.broker = detected;
            }
        }

        const wasDemo = isDemoTradingAccount({
            accountType: currentAccount.accountType,
            server: currentAccount.server,
            broker: currentAccount.broker,
        });
        const willBeDemo = isDemoTradingAccount({
            accountType: currentAccount.accountType,
            server: updateData.server ?? currentAccount.server,
            broker: updateData.broker ?? currentAccount.broker,
        });

        if (!wasDemo && willBeDemo) {
            const demoLimitErr = await prisma.$transaction(async (tx) => {
                await acquireUserQuotaLock(tx, user.id);
                const demoCount = await tx.tradingAccount.count({
                    where: {
                        userId: user.id,
                        id: { not: id },
                        OR: [
                            { accountType: { equals: "DEMO", mode: "insensitive" } },
                            { accountType: { equals: "CONTEST", mode: "insensitive" } },
                            { server: { contains: "demo", mode: "insensitive" } },
                            { server: { contains: "trial", mode: "insensitive" } },
                            { server: { contains: "contest", mode: "insensitive" } },
                            { server: { contains: "evaluation", mode: "insensitive" } },
                        ],
                    },
                });
                if (demoCount >= 3) {
                    return "You can have up to 3 active Demo accounts at a time. Remove an existing Demo account before adding a new one.";
                }
                if (data.isDefault) {
                    await tx.tradingAccount.updateMany({
                        where: { userId: user.id, isDefault: true, id: { not: id } },
                        data: { isDefault: false },
                    });
                }
                await tx.tradingAccount.update({
                    where: { id, userId: user.id },
                    data: updateData,
                });
                return null;
            });
            if (demoLimitErr) {
                return { error: demoLimitErr };
            }
        } else {
            if (data.isDefault) {
                await prisma.tradingAccount.updateMany({
                    where: { userId: user.id, isDefault: true, id: { not: id } },
                    data: { isDefault: false },
                });
            }

            await prisma.tradingAccount.update({
                where: { id, userId: user.id },
                data: updateData,
            });
        }

        revalidatePath("/dashboard");
        revalidatePath("/dashboard/accounts");
        revalidatePath("/dashboard/trading-systems");
        revalidateTag("dashboard-stats", "max");
        return { success: true };
    } catch (error) {
        return { error: "Failed to update account" };
    }
}

export async function deleteTradingAccount(id: string) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };
    if (user.isImpersonated) {
        return { error: "Action not permitted during impersonation" };
    }

    try {
        const target = await prisma.tradingAccount.findUnique({
            where: { id, userId: user.id },
            select: {
                id: true,
                accountNumber: true,
                broker: true,
                ibAttribution: true,
                proEntitlement: {
                    select: { status: true },
                },
            },
        });

        if (!target) {
            return { error: "Account not found" };
        }

        const cleanAcct = target.accountNumber?.trim();
        // Only remove the license rows that belong to this account's broker.
        const licenseCandidates = cleanAcct
            ? await prisma.eALicense.findMany({
                  where: {
                      userId: user.id,
                      accountNumber: cleanAcct,
                  },
                  select: { id: true, broker: true, status: true },
              })
            : [];
        const scopedLicenses = filterAccountsByBroker(
            licenseCandidates,
            target.broker
        );
        const scopedLicenseIds = scopedLicenses.map((license) => license.id);

        const pendingVipCandidates =
            (await prisma.vipRequest.findMany({
                where: {
                    userId: user.id,
                    status: "PENDING",
                    OR: [
                        { tradingAccountId: id },
                        ...(cleanAcct ? [{ accountNumber: cleanAcct }] : []),
                    ],
                },
                select: {
                    id: true,
                    tradingAccountId: true,
                    broker: true,
                },
            })) ?? [];
        const directLinkedPendingIds = new Set(
            pendingVipCandidates
                .filter((req) => req.tradingAccountId === id)
                .map((req) => req.id)
        );
        const unlinkedAccountPendingMatches = filterAccountsByBroker(
            pendingVipCandidates.filter(
                (req) =>
                    !directLinkedPendingIds.has(req.id) &&
                    !req.tradingAccountId
            ),
            target.broker
        );
        const pendingVipIdsToCancel = Array.from(
            new Set([
                ...directLinkedPendingIds,
                ...unlinkedAccountPendingMatches.map((req) => req.id),
            ])
        );

        const normalizedAttr = (target.ibAttribution || "").trim().toUpperCase();
        const entStatus = (target.proEntitlement?.status || "").trim().toUpperCase();
        const wasApprovedOrEntitled =
            scopedLicenses.some((license) => license.status === "APPROVED") ||
            normalizedAttr === "VERIFIED" ||
            normalizedAttr === "CONFIRMED" ||
            entStatus === "ACTIVE" ||
            entStatus === "GRACE";

        const [otherAccountsCount, totalClosedTrades] = await Promise.all([
            prisma.tradingAccount.count({
                where: { userId: user.id, id: { not: id } },
            }),
            prisma.journalEntry.count({
                where: {
                    userId: user.id,
                    status: "CLOSED",
                },
            }),
        ]);
        const shouldPurgeAllCoachArtifacts =
            otherAccountsCount === 0 && totalClosedTrades === 0;

        await prisma.$transaction([
            prisma.profile.updateMany({
                where: { userId: user.id, mainTradingAccountId: id },
                data: { mainTradingAccountId: null },
            }),
            prisma.proEntitlement.updateMany({
                where: {
                    tradingAccountId: id,
                    status: { in: ["REVOKED", "EXPIRED"] },
                },
                data: { tradingAccountId: null },
            }),
            prisma.proEntitlement.updateMany({
                where: {
                    tradingAccountId: id,
                    status: { in: ["ACTIVE", "GRACE"] },
                },
                data: { status: "REVOKED", tradingAccountId: null },
            }),
            ...(pendingVipIdsToCancel.length > 0
                ? [
                      prisma.vipRequest.updateMany({
                          where: {
                              id: { in: pendingVipIdsToCancel },
                              status: "PENDING",
                          },
                          data: {
                              status: "CANCELLED",
                              tradingAccountId: null,
                              adminNote:
                                  "Cancelled by user (trading account deleted)",
                          },
                      }),
                  ]
                : []),
            prisma.vipRequest.updateMany({
                where: { tradingAccountId: id },
                data: { tradingAccountId: null },
            }),
            prisma.ibLead.updateMany({
                where: { tradingAccountId: id },
                data: { tradingAccountId: null },
            }),
            prisma.importHistory.updateMany({
                where: { accountId: id },
                data: { accountId: null },
            }),
            prisma.journalEntry.updateMany({
                where: { accountId: id },
                data: { accountId: null },
            }),
            prisma.traderInsightSnapshot.deleteMany({
                where: shouldPurgeAllCoachArtifacts
                    ? { userId: user.id }
                    : { userId: user.id, accountId: id },
            }),
            prisma.improvementExperiment.deleteMany({
                where: shouldPurgeAllCoachArtifacts
                    ? { userId: user.id }
                    : { userId: user.id, accountId: id },
            }),
            prisma.traderSignal.deleteMany({
                where: shouldPurgeAllCoachArtifacts
                    ? { userId: user.id }
                    : otherAccountsCount === 0
                      ? {
                            userId: user.id,
                            OR: [
                                { sourceId: id },
                                { signalType: "SYNC_STALE" },
                            ],
                        }
                      : { userId: user.id, sourceId: id },
            }),
            ...(shouldPurgeAllCoachArtifacts
                ? [
                      prisma.coachActionPlan.deleteMany({
                          where: { userId: user.id },
                      }),
                      prisma.notification.deleteMany({
                          where: {
                              userId: user.id,
                              OR: [
                                  { dedupeKey: { startsWith: "COACH_" } },
                                  { dedupeKey: { startsWith: "SIGNAL:" } },
                              ],
                          },
                      }),
                  ]
                : []),
            ...(scopedLicenseIds.length > 0
                ? [
                      prisma.eALicense.deleteMany({
                          where: { id: { in: scopedLicenseIds } },
                      }),
                  ]
                : []),
            prisma.tradingAccount.delete({
                where: { id, userId: user.id },
            }),
        ]);

        if (cleanAcct && (scopedLicenseIds.length > 0 || wasApprovedOrEntitled)) {
            let shouldDeleteSheetRow = false;
            if (/^\d{4,20}$/.test(cleanAcct)) {
                const remainingApprovedCount = await prisma.eALicense.count({
                    where: {
                        userId: user.id,
                        accountNumber: cleanAcct,
                        status: "APPROVED",
                    },
                });
                shouldDeleteSheetRow = remainingApprovedCount === 0;
            }
            const { syncLicenseBackupOrQueue } = await import(
                "@/lib/ea/license-github-sync-outbox.server"
            );
            await syncLicenseBackupOrQueue({
                eventKey: `license-sync:delete-trading-account:${id}:${Date.now()}`,
                removedAccountNumber: cleanAcct,
                ...(target.broker ? { removedBroker: target.broker } : {}),
                ...(shouldDeleteSheetRow
                    ? {
                          sheetOp: {
                              type: "delete",
                              accountNumber: cleanAcct,
                              ...(target.broker ? { broker: target.broker } : {}),
                              note: "Trading account deleted by user",
                          },
                      }
                    : {}),
            }).catch(() => {});
        }

        try {
            const cookieStore = await cookies();
            if (cookieStore.get("last_account_id")?.value === id) {
                cookieStore.delete("last_account_id");
            }
        } catch {
            // Safe no-op when invoked outside a Next.js request scope
        }

        revalidatePath("/dashboard");
        revalidatePath("/dashboard/accounts");
        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/admin");
        revalidatePath("/admin/ib");
        revalidatePath("/admin/ib/pipeline");
        revalidatePath(`/admin/users/${user.id}`);
        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidateTag("dashboard-stats", "max");
        return { success: true };
    } catch (error) {
        console.error("deleteTradingAccount error:", error);
        return { error: "Failed to delete account" };
    }
}
// ... deleteTradingAccount ...

export async function revealApiKey(id: string) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };
    if (user.isImpersonated) {
        return { error: "Action not permitted during impersonation" };
    }

    try {
        const account = await prisma.tradingAccount.findUnique({
            where: { id, userId: user.id },
            select: {
                apiKey: true,
                accountNumber: true,
                broker: true,
                ibAttribution: true,
                proEntitlement: {
                    select: { status: true, expiresAt: true },
                },
            },
        });

        if (!account) return { error: "Account not found" };

        const isIbApproved =
            user.profile?.role === "ADMIN" ||
            (await isTradingAccountKeyApproved(user.id, account));

        if (!isIbApproved) {
            return { error: "License key unlocks after Admin approval." };
        }

        return { success: true, apiKey: account.apiKey };
    } catch (error) {
        return { error: "Failed to reveal key" };
    }
}

export async function requestAccountSync(
    accountId: string,
    range: "TODAY" | "3D" | "1W" | "1M" = "3D"
) {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    try {
        await prisma.tradingAccount.update({
            where: { id: accountId, userId: user.id },
            data: { resyncRequest: range },
        });
        return { success: true };
    } catch (error) {
        console.error("Sync request error:", error);
        return { error: "Failed to request sync" };
    }
}
