"use server";

import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getAuthUser } from "@/lib/auth-cache";
import { revalidatePath } from "next/cache";
import {
    vipRequestSchema,
    SUPPORTED_BROKERS,
    normalizeVipRegistrationType,
} from "@/lib/validations/vip-request";
import { z } from "zod";
import { verifyTurnstile } from "@/lib/turnstile";
import { generateApiKey } from "@/lib/utils/api-key";
import { linkIbLeadToVipRequest } from "@/actions/ib-lead";
import {
    notifyAdminsOfExnessAutoApprove,
    notifyAdminsOfNewAccount,
    notifyAdminsOfVipRequest,
} from "@/lib/admin/admin-notification.server";
import { getUserProAccess } from "@/lib/pro-access";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { isExnessBroker } from "@/lib/ea/exness-partner-api.server";
import { tryAutoApproveExnessRealAccount } from "@/lib/ea/exness-auto-approve.server";

async function acquireUserQuotaLock(
    tx: { $executeRaw?: Prisma.TransactionClient["$executeRaw"] },
    userId: string
): Promise<void> {
    if (typeof tx.$executeRaw === "function") {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota:${userId}`}))`;
    }
}

// ============================================================================
// CREATE PARTNER PRO ACCOUNT — Unified flow for Account Hub
// ============================================================================

interface PartnerProResult {
    success?: boolean;
    error?: string;
    accountId?: string;
    apiKey?: string;
    isNewAccount?: boolean;
    autoApproved?: boolean;
    exnessStatus?: "APPROVED" | "NOT_FOUND" | "PENDING";
}

interface FinalizePartnerProNotificationParams {
    userId: string;
    tradingAccountId: string;
    vipRequestId: string;
    broker: string;
    accountNumber: string;
    server?: string | null;
    accountType?: string | null;
    balance: string;
    email: string;
    telegramId: string;
    fullName?: string | null;
    registrationType: ReturnType<typeof normalizeVipRegistrationType>;
    apiKey?: string;
    isNewAccount: boolean;
}

async function finalizePartnerProExnessAndNotify(
    params: FinalizePartnerProNotificationParams
): Promise<PartnerProResult> {
    let exnessStatusNote: string | null = null;
    let exnessStatus: "APPROVED" | "NOT_FOUND" | "PENDING" | undefined;

    if (
        isExnessBroker(params.broker) &&
        !isDemoTradingAccount({
            broker: params.broker,
            server: params.server,
            accountType: params.accountType,
        })
    ) {
        const effectiveAccountType = params.accountType || "REAL";
        const exnessRes = await tryAutoApproveExnessRealAccount({
            userId: params.userId,
            accountNumber: params.accountNumber,
            broker: params.broker,
            server: params.server,
            accountType: effectiveAccountType,
            email: params.email,
            fullName: params.fullName || null,
            telegramId: params.telegramId,
            tradingAccountId: params.tradingAccountId,
            vipRequestId: params.vipRequestId,
        });

        if (exnessRes.outcome === "APPROVED") {
            await notifyAdminsOfExnessAutoApprove({
                userId: params.userId,
                accountNumber: params.accountNumber,
                broker: params.broker,
                accountType:
                    exnessRes.verification.clientAccountType ||
                    effectiveAccountType,
                userEmail: params.email,
                userName: params.fullName || null,
                partnerCode: exnessRes.verification.partnerCode ?? null,
                clientUid: exnessRes.verification.clientUid ?? null,
                volumeLots: exnessRes.verification.volumeLots ?? null,
                rewardAmount: exnessRes.verification.rewardUsd ?? null,
                licenseId: exnessRes.licenseId,
                vipRequestId: params.vipRequestId,
                sourceFlow: "vip_request",
            });

            revalidatePath("/dashboard/accounts");
            revalidatePath("/dashboard/trading-systems");
            revalidatePath("/dashboard/pro");
            revalidatePath("/admin/ib");
            revalidatePath("/admin/ib/pipeline");
            revalidatePath("/admin/ib/traders");
            revalidatePath("/admin/trading-systems");
            revalidatePath("/admin/trading-systems/accounts");
            revalidatePath("/admin");

            return {
                success: true,
                accountId: params.tradingAccountId,
                apiKey: params.isNewAccount ? params.apiKey : undefined,
                isNewAccount: params.isNewAccount,
                autoApproved: true,
                exnessStatus: "APPROVED",
            };
        }

        exnessStatusNote =
            exnessRes.outcome === "NOT_FOUND" ? exnessRes.note : null;
        exnessStatus =
            exnessRes.outcome === "NOT_FOUND" ? "NOT_FOUND" : "PENDING";
    }

    // Notify Admins (awaited: a floating promise can be dropped once the
    // serverless function freezes right after the response is sent)
    await notifyAdminsOfVipRequest({
        vipRequestId: params.vipRequestId,
        userId: params.userId,
        broker: params.broker,
        accountNumber: params.accountNumber,
        balance: params.balance,
        userEmail: params.email,
        userName: params.fullName || null,
        registrationType: params.registrationType,
        ...(exnessStatus ? { exnessStatusNote } : {}),
    });

    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/trading-systems");
    revalidatePath("/dashboard/pro");
    revalidatePath("/admin/ib");
    revalidatePath("/admin/ib/pipeline");
    revalidatePath("/admin");

    return {
        success: true,
        accountId: params.tradingAccountId,
        apiKey: params.isNewAccount ? params.apiKey : undefined,
        isNewAccount: params.isNewAccount,
        ...(exnessStatus ? { autoApproved: false, exnessStatus } : {}),
    };
}

/**
 * Creates a TradingAccount (or reuses existing) + VipRequest in one action.
 * Called from the unified Add Account wizard's Partner Pro path.
 */
export async function createPartnerProAccount(
    formData: FormData
): Promise<PartnerProResult> {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    // Verify Turnstile
    const turnstileToken = formData.get("cf-turnstile-response") as string;
    const turnstileResult = await verifyTurnstile(turnstileToken);
    if (!turnstileResult.success) {
        return { error: turnstileResult.error || "Verification failed" };
    }

    // Parse form data
    const raw = {
        broker: formData.get("broker") as string,
        accountNumber: formData.get("accountNumber") as string,
        balance: formData.get("balance") as string,
        email: formData.get("email") as string,
        telegramId: formData.get("telegramId") as string,
        fullName: (formData.get("fullName") as string) || undefined,
        country: (formData.get("country") as string) || undefined,
        screenshotUrl: (formData.get("screenshotUrl") as string) || undefined,
        server: (formData.get("server") as string) || undefined,
    };

    // Validate using shared VIP request schema
    const parsed = vipRequestSchema.safeParse(raw);
    if (!parsed.success) {
        const firstError = parsed.error.issues[0];
        return { error: firstError?.message || "Invalid input" };
    }

    const registrationType = normalizeVipRegistrationType(
        formData.get("registrationType") as string | null
    );

    const {
        broker,
        accountNumber,
        balance,
        email,
        telegramId,
        fullName,
        country,
        screenshotUrl,
        server,
    } = parsed.data;

    if (server && isDemoTradingAccount({ server })) {
        return {
            error: "Demo accounts are not eligible for Partner Pro. Please use Free Account for instant Demo EA approval.",
        };
    }

    try {
        // Check if another user owns this account number + broker
        const otherUserAccount = await prisma.tradingAccount.findFirst({
            where: {
                broker: { equals: broker, mode: "insensitive" },
                accountNumber,
                userId: { not: user.id },
            },
            select: { id: true },
        });

        if (otherUserAccount) {
            return {
                error: "This account number is already registered by another user.",
            };
        }

        // Resolve the target account WITHOUT writing anything yet: the
        // duplicate-request guards below must run before a TradingAccount is
        // created/updated, otherwise a rejected request leaves an orphan
        // account behind and the admin never sees a reviewable VipRequest.
        const existingAccount = await prisma.tradingAccount.findFirst({
            where: {
                userId: user.id,
                broker: { equals: broker, mode: "insensitive" },
                accountNumber,
            },
            select: { id: true, server: true, accountType: true },
        });

        if (
            existingAccount &&
            isDemoTradingAccount({
                accountType: existingAccount.accountType,
                server: existingAccount.server,
                broker,
            })
        ) {
            return {
                error: "Demo accounts are not eligible for Partner Pro. Please use Free Account for instant Demo EA approval.",
            };
        }

        // 1. Check if this specific account already has an ACTIVE/GRACE entitlement
        const existingAccountPro = existingAccount
            ? await prisma.proEntitlement.findFirst({
                  where: {
                      userId: user.id,
                      tradingAccountId: existingAccount.id,
                      status: { in: ["ACTIVE", "GRACE"] },
                  },
                  select: { status: true },
              })
            : null;

        if (existingAccountPro) {
            return {
                error: `This account already has ${existingAccountPro.status.toLowerCase()} Pro access. No further upgrade request is needed.`,
            };
        }

        // 2. Check for an unlinked approved ProEntitlement matching this broker + accountNumber
        const unlinkedPro = await prisma.proEntitlement.findFirst({
            where: {
                userId: user.id,
                status: { in: ["ACTIVE", "GRACE"] },
                tradingAccountId: null,
                accountNumber,
                broker: { equals: broker, mode: "insensitive" },
            },
        });

        // 3. Block duplicate pending VipRequest for the same broker & account number
        const pendingVipRequest = await prisma.vipRequest.findFirst({
            where: {
                userId: user.id,
                accountNumber,
                broker: { equals: broker, mode: "insensitive" },
                status: "PENDING",
            },
        });

        if (pendingVipRequest) {
            return {
                error: "You already have a pending verification request for this account. Please wait for review.",
            };
        }

        // 4. Find or create TradingAccount (writes happen only after all guards pass)
        let tradingAccountId: string;
        let apiKey: string | undefined;
        let isNewAccount = false;

        if (existingAccount) {
            tradingAccountId = existingAccount.id;
            if (server && !existingAccount.server) {
                await prisma.tradingAccount.update({
                    where: { id: existingAccount.id },
                    data: {
                        server,
                    },
                });
            }
        } else {
            // Create new TradingAccount
            apiKey = generateApiKey();
            const newAccount = await prisma.tradingAccount.create({
                data: {
                    userId: user.id,
                    name: `${broker} ${accountNumber.slice(-4)}`,
                    broker,
                    server: server || null,
                    accountNumber,
                    platform: "MT5",
                    balance: parseFloat(balance) || 0,
                    currency: "USD",
                    apiKey,
                    color: "hsl(var(--primary))",
                },
            });
            tradingAccountId = newAccount.id;
            isNewAccount = true;
        }

        // 5. If an unlinked approved Pro record exists for this exact account, auto-link it immediately!
        if (unlinkedPro) {
            await prisma.proEntitlement.update({
                where: { id: unlinkedPro.id },
                data: { tradingAccountId },
            });
            await notifyAdminsOfNewAccount({
                accountId: tradingAccountId,
                userId: user.id,
                broker,
                accountNumber,
                server: server || null,
                userEmail: email,
                userName: fullName || null,
            });
            revalidatePath("/dashboard/accounts");
            revalidatePath("/dashboard");
            return {
                success: true,
                accountId: tradingAccountId,
                apiKey: isNewAccount ? apiKey : undefined,
                isNewAccount,
            };
        }

        // Create VipRequest linked to TradingAccount
        const vipRequest = await prisma.vipRequest.create({
            data: {
                userId: user.id,
                tradingAccountId,
                broker,
                accountNumber,
                balance,
                email,
                telegramId,
                fullName: fullName || null,
                country: country || null,
                screenshotUrl: screenshotUrl || null,
                registrationType,
            },
        });

        // Link latest IbLead (fire-and-forget)
        linkIbLeadToVipRequest(broker).catch(() => {});

        // Notify Admins about the connected account itself (new accounts only).
        // Skip duplicate Telegram ping because notifyAdminsOfVipRequest fires right below.
        if (isNewAccount) {
            await notifyAdminsOfNewAccount({
                accountId: tradingAccountId,
                userId: user.id,
                broker,
                accountNumber,
                server: server || null,
                userEmail: email,
                userName: fullName || null,
                link: `/admin/users/${user.id}?tab=vip-broker`,
                skipTelegram: true,
            });
        }

        return await finalizePartnerProExnessAndNotify({
            userId: user.id,
            tradingAccountId,
            vipRequestId: vipRequest.id,
            broker,
            accountNumber,
            server: server || existingAccount?.server || null,
            accountType: existingAccount?.accountType || null,
            balance,
            email,
            telegramId,
            fullName: fullName || null,
            registrationType,
            apiKey,
            isNewAccount,
        });
    } catch (error: any) {
        console.error("[createPartnerProAccount error]:", error);
        return { error: "Failed to create partner account. Please try again." };
    }
}

/**
 * Normalize broker display value to canonical SUPPORTED_BROKERS enum string.
 * Handles stored display names like "Vantage", "VantageMarkets", "VT Markets", "Exness".
 */
function normalizeBroker(raw: string | null | undefined): string {
    if (!raw) return "";
    const upper = raw.trim().toUpperCase().replace(/[\s-]/g, "");
    if (upper.startsWith("EXNESS")) return "EXNESS";
    if (upper.startsWith("VANTAGE")) return "VANTAGE";
    if (upper.startsWith("VTMARKET") || upper.startsWith("VT"))
        return "VTMARKETS";
    if (upper.startsWith("ULTIMA")) return "ULTIMAMARKETS";
    return raw.trim(); // pass through unchanged — let schema validation catch unknown values
}

// ============================================================================
// UPGRADE EXISTING ACCOUNT TO PARTNER PRO — Decoupled from create flow
// ============================================================================

/**
 * Validation schema for upgrade-only fields.
 * Broker & accountNumber come from DB (source of truth), NOT from the form.
 */
const upgradeFormSchema = z.object({
    email: z.string().email("Invalid email address"),
    telegramId: z.string().min(1, "Telegram ID is required").max(100),
    fullName: z.string().max(100).optional(),
    country: z.string().max(100).optional(),
    screenshotUrl: z.string().url().max(500).optional().or(z.literal("")),
    server: z.string().max(100).optional(),
});

/**
 * Upgrade an existing Free TradingAccount to Partner Pro.
 * Fully independent from createPartnerProAccount — NEVER creates a new TradingAccount.
 * Uses the DB record as source of truth for broker/accountNumber.
 */
export async function upgradeToPartnerPro(
    accountId: string,
    formData: FormData
): Promise<PartnerProResult> {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    // 1. Verify Turnstile
    const turnstileToken = formData.get("cf-turnstile-response") as string;
    const turnstileResult = await verifyTurnstile(turnstileToken);
    if (!turnstileResult.success) {
        return { error: turnstileResult.error || "Verification failed" };
    }

    // 2. Verify account belongs to user — DB is source of truth
    const account = await prisma.tradingAccount.findFirst({
        where: { id: accountId, userId: user.id },
        select: {
            id: true,
            broker: true,
            server: true,
            accountType: true,
            accountNumber: true,
            balance: true,
        },
    });

    if (!account) return { error: "Account not found" };

    if (
        isDemoTradingAccount({
            accountType: account.accountType,
            server: account.server,
            broker: account.broker,
        })
    ) {
        return {
            error: "Demo accounts are not eligible for Partner Pro. Please connect a Live (Real) Partner broker account instead.",
        };
    }

    // 3. Validate user-submitted fields only
    const parsed = upgradeFormSchema.safeParse({
        email: formData.get("email") as string,
        telegramId: formData.get("telegramId") as string,
        fullName: (formData.get("fullName") as string) || undefined,
        country: (formData.get("country") as string) || undefined,
        screenshotUrl: (formData.get("screenshotUrl") as string) || undefined,
        server: (formData.get("server") as string) || undefined,
    });

    if (!parsed.success) {
        const firstError = parsed.error.issues[0];
        return { error: firstError?.message || "Invalid input" };
    }

    const { email, telegramId, fullName, country, screenshotUrl } = parsed.data;

    if (parsed.data.server && isDemoTradingAccount({ server: parsed.data.server })) {
        return {
            error: "Demo accounts are not eligible for Partner Pro. Please connect a Live (Real) Partner broker account instead.",
        };
    }

    const registrationType = normalizeVipRegistrationType(
        (formData.get("registrationType") as string | null) || "IB_TRANSFER"
    );

    // Normalize broker for VipRequest storage (admin-facing)
    const normalizedBroker = normalizeBroker(account.broker);
    const accountNumber = (account.accountNumber ?? "").trim();
    const balanceStr = String(account.balance ?? 0);

    try {
        // 4. Require a supported broker — a UI-created Free account has broker=null,
        // and submitting an upgrade with empty/invalid broker creates a VipRequest
        // the IB pipeline can never verify (silent dead end).
        if (
            !normalizedBroker ||
            !(SUPPORTED_BROKERS as readonly string[]).includes(normalizedBroker)
        ) {
            return {
                error: "Your trading account is missing a supported broker. Add your broker in Account Settings before applying for Pro access.",
            };
        }

        if (accountNumber) {
            const otherUserAccount = await prisma.tradingAccount.findFirst({
                where: {
                    broker: { equals: normalizedBroker, mode: "insensitive" },
                    accountNumber,
                    userId: { not: user.id },
                },
                select: { id: true },
            });
            if (otherUserAccount) {
                return {
                    error: "This account number is already registered by another user.",
                };
            }
        }

        const effectiveBroker = normalizedBroker || account.broker || "";

        const txOutcome = await prisma.$transaction(async (tx) => {
            await acquireUserQuotaLock(tx, user.id);

            // 4b. Block redundant requests when this account already has an ACTIVE/GRACE entitlement
            const existingPro = await tx.proEntitlement.findFirst({
                where: {
                    userId: user.id,
                    status: { in: ["ACTIVE", "GRACE"] },
                    tradingAccountId: account.id,
                },
                select: { status: true },
            });
            if (existingPro) {
                return {
                    kind: "ERROR" as const,
                    error: `This account already has ${existingPro.status.toLowerCase()} Pro access. No further upgrade request is needed.`,
                };
            }

            // Auto-link if an unlinked approved ProEntitlement matches this broker & accountNumber
            if (accountNumber) {
                const unlinkedPro = await tx.proEntitlement.findFirst({
                    where: {
                        userId: user.id,
                        status: { in: ["ACTIVE", "GRACE"] },
                        tradingAccountId: null,
                        accountNumber,
                        broker: { equals: normalizedBroker, mode: "insensitive" },
                    },
                });
                if (unlinkedPro) {
                    await tx.proEntitlement.update({
                        where: { id: unlinkedPro.id },
                        data: { tradingAccountId: account.id },
                    });
                    return { kind: "AUTO_LINKED" as const };
                }
            }

            // 4c. Block duplicate pending VipRequest for this exact account
            const existingRequest = await tx.vipRequest.findFirst({
                where: {
                    userId: user.id,
                    tradingAccountId: account.id,
                    status: "PENDING",
                },
            });

            if (existingRequest) {
                return {
                    kind: "ERROR" as const,
                    error: "You already have a pending verification request for this account. Please wait for review.",
                };
            }

            // 4d. Update server only if not already set
            if (parsed.data.server && !account.server) {
                await tx.tradingAccount.update({
                    where: { id: account.id },
                    data: { server: parsed.data.server },
                });
            }

            // 5. Create VipRequest linked to the EXISTING TradingAccount
            const vipRequest = await tx.vipRequest.create({
                data: {
                    userId: user.id,
                    tradingAccountId: account.id,
                    broker: effectiveBroker,
                    accountNumber,
                    balance: balanceStr,
                    email,
                    telegramId,
                    fullName: fullName || null,
                    country: country || null,
                    screenshotUrl: screenshotUrl || null,
                    registrationType,
                },
            });

            return {
                kind: "CREATED" as const,
                vipRequestId: vipRequest.id,
            };
        });

        if (txOutcome.kind === "ERROR") {
            return { error: txOutcome.error };
        }

        if (txOutcome.kind === "AUTO_LINKED") {
            await notifyAdminsOfNewAccount({
                accountId: account.id,
                userId: user.id,
                broker: normalizedBroker,
                accountNumber,
                server: parsed.data.server || null,
                userEmail: email,
                userName: fullName || null,
            });
            revalidatePath("/dashboard/accounts");
            revalidatePath("/dashboard");
            revalidatePath("/dashboard/pro");
            return {
                success: true,
                accountId: account.id,
                isNewAccount: false,
            };
        }

        // 6. Link latest IbLead (fire-and-forget)
        linkIbLeadToVipRequest(effectiveBroker).catch(() => {});

        return await finalizePartnerProExnessAndNotify({
            userId: user.id,
            tradingAccountId: account.id,
            vipRequestId: txOutcome.vipRequestId,
            broker: effectiveBroker,
            accountNumber,
            server: parsed.data.server || account.server || null,
            accountType: account.accountType || null,
            balance: balanceStr,
            email,
            telegramId,
            fullName: fullName || null,
            registrationType,
            isNewAccount: false,
        });
    } catch (error: unknown) {
        console.error("[upgradeToPartnerPro error]:", error);
        return { error: "Failed to submit upgrade request. Please try again." };
    }
}

export async function saveOptionalVipTelegramId(
    telegramId: string
): Promise<{ success?: boolean; error?: string; vipLink?: string | null }> {
    const user = await getAuthUser();
    if (!user) return { error: "Unauthorized" };

    const trimmed = String(telegramId || "").trim();
    if (trimmed.length < 1 || trimmed.length > 100) {
        return { error: "Telegram ID must be between 1 and 100 characters." };
    }

    try {
        await prisma.profile.upsert({
            where: { userId: user.id },
            create: {
                userId: user.id,
                telegramId: trimmed,
            },
            update: {
                telegramId: trimmed,
            },
        });

        const proAccess = await getUserProAccess(user.id);
        const canAccessVip =
            proAccess.isPro && proAccess.policyState !== "PAUSED";

        revalidatePath("/dashboard/accounts");
        revalidatePath("/dashboard/pro");

        return {
            success: true,
            vipLink: canAccessVip
                ? process.env.VIP_TELEGRAM_URL || null
                : null,
        };
    } catch (error: unknown) {
        console.error("[saveOptionalVipTelegramId error]:", error);
        return { error: "Failed to save Telegram ID. Please try again." };
    }
}
