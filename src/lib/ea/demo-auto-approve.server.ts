import { revalidatePath } from "next/cache";
import { AccountStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { detectBroker } from "@/lib/ea/broker-detection";
import { syncLicenseBackupOrQueue } from "@/lib/ea/license-github-sync-outbox.server";
import { DEFAULT_GSN_SHEET_START_DAY } from "@/lib/ea/gsn-sheet-license-sync.server";
import { normalizeBrokerKey } from "@/lib/trading-account-identity";
import {
    formatApprovedLicenseNote,
    formatSheetDisplayName,
    resolveLicenseUserIdentity,
} from "@/lib/ea/license-note.server";

export const MAX_DEMO_ACCOUNTS_PER_USER = 3;
export const DEMO_ADD_COOLDOWN_MS = 30 * 60 * 1000;
export const SYSTEM_DEMO_APPROVED_BY = "SYSTEM_DEMO_AUTO";
export const DEMO_AUTO_APPROVE_AUDIT_ACTION = "DEMO_ACCOUNT_AUTO_APPROVED";

export type DemoEligibilityResult =
    | {
          allowed: true;
          activeDemoCount: number;
      }
    | {
          allowed: false;
          code: "DEMO_LIMIT_REACHED" | "DEMO_COOLDOWN";
          error: string;
          retryAfterMinutes?: number;
      };

export interface CheckDemoEligibilityOptions {
    /** Exclude an already-persisted TradingAccount ID (e.g. when re-checking right after creation). */
    excludeTradingAccountId?: string;
    /** Override current time for deterministic tests. */
    now?: Date;
    /** Optional transaction client so checks run inside the same advisory-locked transaction. */
    db?: Prisma.TransactionClient;
}

async function acquireUserQuotaLock(
    tx: { $executeRaw?: Prisma.TransactionClient["$executeRaw"] },
    userId: string
): Promise<void> {
    if (typeof tx.$executeRaw === "function") {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quota:${userId}`}))`;
    }
}

/**
 * Checks whether a user is eligible to add / auto-approve another Demo account:
 * 1. At most 3 active Demo accounts/licenses at a time.
 * 2. Durable 30-minute cooldown backed by AuditLog + EALicense so deleting a Demo account
 *    never bypasses the cooldown.
 */
export async function checkDemoAccountEligibility(
    userId: string,
    options?: CheckDemoEligibilityOptions
): Promise<DemoEligibilityResult> {
    const nowMs = (options?.now ?? new Date()).getTime();
    const excludeId = options?.excludeTradingAccountId?.trim() || undefined;
    const db = options?.db ?? prisma;

    const [
        activeDemoLicenseCount,
        activeDemoAccountCount,
        latestAudit,
        latestLicense,
    ] = await Promise.all([
        db.eALicense.count({
            where: {
                userId,
                status: AccountStatus.APPROVED,
                approvedBy: SYSTEM_DEMO_APPROVED_BY,
            },
        }),
        db.tradingAccount.count({
            where: {
                userId,
                ...(excludeId ? { id: { not: excludeId } } : {}),
                OR: [
                    { accountType: { equals: "DEMO", mode: "insensitive" } },
                    { accountType: { equals: "CONTEST", mode: "insensitive" } },
                    { server: { contains: "demo", mode: "insensitive" } },
                    { server: { contains: "trial", mode: "insensitive" } },
                    { server: { contains: "contest", mode: "insensitive" } },
                    { server: { contains: "evaluation", mode: "insensitive" } },
                ],
            },
        }),
        db.auditLog.findFirst({
            where: {
                adminId: userId,
                action: DEMO_AUTO_APPROVE_AUDIT_ACTION,
            },
            orderBy: { createdAt: "desc" },
            select: { createdAt: true },
        }),
        db.eALicense.findFirst({
            where: {
                userId,
                approvedBy: SYSTEM_DEMO_APPROVED_BY,
            },
            orderBy: [{ approvedAt: "desc" }, { createdAt: "desc" }],
            select: { approvedAt: true, createdAt: true },
        }),
    ]);

    const activeDemoCount = Math.max(
        activeDemoLicenseCount,
        activeDemoAccountCount
    );

    if (activeDemoCount >= MAX_DEMO_ACCOUNTS_PER_USER) {
        return {
            allowed: false,
            code: "DEMO_LIMIT_REACHED",
            error: "You can have up to 3 active Demo accounts at a time. Remove an existing Demo account before adding a new one.",
        };
    }

    const latestAuditMs = latestAudit?.createdAt
        ? new Date(latestAudit.createdAt).getTime()
        : 0;
    const latestLicenseDate =
        latestLicense?.approvedAt ?? latestLicense?.createdAt ?? null;
    const latestLicenseMs = latestLicenseDate
        ? new Date(latestLicenseDate).getTime()
        : 0;
    const latestApprovalMs = Math.max(latestAuditMs, latestLicenseMs);

    if (latestApprovalMs > 0) {
        const elapsedMs = nowMs - latestApprovalMs;
        if (elapsedMs < DEMO_ADD_COOLDOWN_MS) {
            const remainingMs = Math.min(
                DEMO_ADD_COOLDOWN_MS,
                Math.max(1, DEMO_ADD_COOLDOWN_MS - Math.max(0, elapsedMs))
            );
            const retryAfterMinutes = Math.max(
                1,
                Math.ceil(remainingMs / 60_000)
            );
            return {
                allowed: false,
                code: "DEMO_COOLDOWN",
                retryAfterMinutes,
                error: `Please wait ${retryAfterMinutes} minute(s) before adding another Demo account (30-minute cooldown between Demo accounts).`,
            };
        }
    }

    return {
        allowed: true,
        activeDemoCount,
    };
}

export interface AutoApproveVerifiedDemoParams {
    userId: string;
    userName?: string | null;
    userEmail?: string | null;
    tradingAccountId?: string | null;
    accountNumber: string;
    broker?: string | null;
    server?: string | null;
    now?: Date;
}

export type AutoApproveVerifiedDemoResult =
    | {
          success: true;
          licenseId: string;
          alreadyApproved?: boolean;
          githubSynced: boolean;
          githubSkipped: boolean;
          sheetSynced?: boolean;
          sheetSkipped?: boolean;
          note: string;
      }
    | {
          success: false;
          error: string;
          code:
              | "DEMO_LIMIT_REACHED"
              | "DEMO_COOLDOWN"
              | "DUPLICATE_ACCOUNT"
              | "ACCOUNT_BLOCKED"
              | "INVALID_INPUT"
              | "APPROVAL_FAILED";
          retryAfterMinutes?: number;
      };

/**
 * Auto-approves a Cloud-Sync-verified MT5 Demo account for EA license access.
 *
 * SECURITY INVARIANT:
 * - Never creates or updates `ProEntitlement`.
 * - Never sets `TradingAccount.ibAttribution = "CONFIRMED"`.
 * - Never unlocks Partner Pro VIP or Farm Capital attribution.
 */
export async function autoApproveVerifiedDemoAccount(
    params: AutoApproveVerifiedDemoParams
): Promise<AutoApproveVerifiedDemoResult> {
    const cleanAccountNumber = String(params.accountNumber || "").trim();
    if (!cleanAccountNumber) {
        return {
            success: false,
            code: "INVALID_INPUT",
            error: "A valid MT5 account number is required for Demo auto-approval.",
        };
    }

    const detectedFromServer = params.server
        ? detectBroker(params.server, "")
        : null;
    const cleanBroker =
        String(params.broker || "").trim() ||
        detectedFromServer ||
        "MT5 Demo";

    const now = params.now ?? new Date();

    const txOutcome = await prisma.$transaction(async (tx) => {
        await acquireUserQuotaLock(tx, params.userId);

        const [existingLicense, otherUserAccount] = await Promise.all([
            tx.eALicense.findFirst({
                where: {
                    broker: { equals: cleanBroker, mode: "insensitive" },
                    accountNumber: cleanAccountNumber,
                },
            }),
            tx.tradingAccount.findFirst({
                where: {
                    accountNumber: cleanAccountNumber,
                    broker: { equals: cleanBroker, mode: "insensitive" },
                    userId: { not: params.userId },
                },
                select: { id: true },
            }),
        ]);

        if (
            (existingLicense && existingLicense.userId !== params.userId) ||
            otherUserAccount
        ) {
            return {
                done: true as const,
                result: {
                    success: false as const,
                    code: "DUPLICATE_ACCOUNT" as const,
                    error: `Account #${cleanAccountNumber} (${cleanBroker}) is already registered by another user.`,
                },
            };
        }

        if (
            existingLicense &&
            (existingLicense.status === AccountStatus.SUSPENDED ||
                existingLicense.status === AccountStatus.REJECTED)
        ) {
            return {
                done: true as const,
                result: {
                    success: false as const,
                    code: "ACCOUNT_BLOCKED" as const,
                    error:
                        existingLicense.rejectReason ||
                        "This account was suspended or rejected by Admin and cannot be auto-approved.",
                },
            };
        }

        if (existingLicense && existingLicense.status === AccountStatus.APPROVED) {
            return {
                done: true as const,
                result: {
                    success: true as const,
                    licenseId: existingLicense.id,
                    alreadyApproved: true,
                    githubSynced: false,
                    githubSkipped: true,
                    note: "Demo EA license is already active.",
                },
            };
        }

        const eligibility = await checkDemoAccountEligibility(params.userId, {
            excludeTradingAccountId: params.tradingAccountId || undefined,
            now,
            db: tx,
        });

        if (!eligibility.allowed) {
            return {
                done: true as const,
                result: {
                    success: false as const,
                    code: eligibility.code,
                    error: eligibility.error,
                    ...(eligibility.retryAfterMinutes !== undefined
                        ? { retryAfterMinutes: eligibility.retryAfterMinutes }
                        : {}),
                },
            };
        }

        const identity = await resolveLicenseUserIdentity({
            userId: params.userId,
            accountNumber: cleanAccountNumber,
        });
        const approvedNote = formatApprovedLicenseNote({
            ...identity,
            accountType: "DEMO",
        });

        const savedLicense = existingLicense
            ? await tx.eALicense.update({
                  where: { id: existingLicense.id },
                  data: {
                      broker: cleanBroker,
                      status: AccountStatus.APPROVED,
                      isVerified: true,
                      verifiedAt: now,
                      approvedAt: now,
                      approvedBy: SYSTEM_DEMO_APPROVED_BY,
                      startDate: now,
                      expiryDate: null,
                      note: approvedNote,
                      rejectReason: null,
                      rejectedAt: null,
                      rejectedBy: null,
                  },
                  select: { id: true },
              })
            : await tx.eALicense.create({
                  data: {
                      userId: params.userId,
                      broker: cleanBroker,
                      accountNumber: cleanAccountNumber,
                      status: AccountStatus.APPROVED,
                      isVerified: true,
                      verifiedAt: now,
                      approvedAt: now,
                      approvedBy: SYSTEM_DEMO_APPROVED_BY,
                      startDate: now,
                      expiryDate: null,
                      note: approvedNote,
                  },
                  select: { id: true },
              });

        // Durable 30-minute cooldown audit trail (persists even if user deletes the Demo account)
        await tx.auditLog.create({
            data: {
                adminId: params.userId,
                action: DEMO_AUTO_APPROVE_AUDIT_ACTION,
                targetType: "EALicense",
                targetId: savedLicense.id,
                details: {
                    tradingAccountId: params.tradingAccountId || null,
                    accountNumber: cleanAccountNumber,
                    broker: cleanBroker,
                    server: params.server || null,
                    approvedBy: SYSTEM_DEMO_APPROVED_BY,
                },
            },
        });

        return {
            done: false as const,
            licenseId: savedLicense.id,
            identity,
            approvedNote,
        };
    });

    if (txOutcome.done) {
        return txOutcome.result;
    }

    const { licenseId: savedLicenseId, identity, approvedNote } = txOutcome;

    const userLabel = formatSheetDisplayName({
        telegramId: identity.telegramId,
        name: params.userName,
        email: params.userEmail,
    });
    const syncOutcome = await syncLicenseBackupOrQueue({
        eventKey: `license-sync:demo-auto-approve:${params.userId}:${normalizeBrokerKey(cleanBroker)}:${cleanAccountNumber}:${now.getTime()}`,
        ...(/^\d{4,20}$/.test(cleanAccountNumber)
            ? {
                  sheetOp: {
                      type: "upsert",
                      accountNumber: cleanAccountNumber,
                      accountType: "DEMO",
                      status: true,
                      startDay: DEFAULT_GSN_SHEET_START_DAY,
                      expiryDate: "",
                      note: approvedNote,
                      name: userLabel,
                      broker: cleanBroker,
                  },
              }
            : {}),
    });

    try {
        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/dashboard/accounts");
        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
    } catch {
        // Safe no-op outside Next.js request context
    }

    return {
        success: true,
        licenseId: savedLicenseId,
        githubSynced: syncOutcome.githubSynced,
        githubSkipped: syncOutcome.githubSkipped,
        ...(syncOutcome.sheetSynced !== undefined
            ? { sheetSynced: syncOutcome.sheetSynced }
            : {}),
        ...(syncOutcome.sheetSkipped !== undefined
            ? { sheetSkipped: syncOutcome.sheetSkipped }
            : {}),
        note: approvedNote,
    };
}
