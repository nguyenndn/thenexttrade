"use server";

import { prisma } from "@/lib/prisma";
import { getAuthUser, verifyAdminSession } from "@/lib/auth-cache";
import { revalidatePath } from "next/cache";
import { NotificationType, NotificationPriority } from "@prisma/client";
import { maskAccountNumber, findOrMatchTradingAccount } from "@/lib/pro-access";
import { NOTIFICATION_ROUTES } from "@/lib/notification-routes";
import { resolveIbDateFilter, type IbStatsFilter } from "@/lib/admin/ib/date-filter";
import { escapeHtml } from "@/lib/sanitize";
import { notifyAdminsOfExnessAutoApprove } from "@/lib/admin/admin-notification.server";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import { isExnessBroker } from "@/lib/ea/exness-partner-api.server";
import { tryAutoApproveExnessRealAccount } from "@/lib/ea/exness-auto-approve.server";

// ============================================================================
// USER ACTIONS
// ============================================================================

export async function getMyVipRequest(tradingAccountId?: string) {
    const user = await getAuthUser();
    if (!user) return null;

    const request = await prisma.vipRequest.findFirst({
        where: {
            userId: user.id,
            // Scope to specific account if provided, otherwise get latest non-orphaned
            ...(tradingAccountId
                ? { tradingAccountId }
                : { tradingAccountId: { not: null } }),
        },
        orderBy: { createdAt: "desc" },
    });

    return request;
}

// VIP Telegram group invite link — env-configurable. Without VIP_TELEGRAM_URL
// the function returns null so the product never surfaces a fake invite link.
// The owner must set VIP_TELEGRAM_URL in env for the "Join VIP Telegram" button
// to appear for entitled users.
const VIP_TELEGRAM_URL = process.env.VIP_TELEGRAM_URL || null;

export async function getVipLink() {
    const user = await getAuthUser();
    if (!user) return null;

    // Only entitled users see the invite: an ACTIVE/GRACE entitlement (account
    // or user-level) OR an approved request. Manual grants have no approved
    // VipRequest, so the entitlement check is the source of truth.
    const [activeEntitlement, approvedRequest] = await Promise.all([
        prisma.proEntitlement.findFirst({
            where: {
                userId: user.id,
                status: { in: ["ACTIVE", "GRACE"] },
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            select: { id: true },
        }),
        prisma.vipRequest.findFirst({
            where: { userId: user.id, status: "APPROVED" },
            select: { id: true },
        }),
    ]);

    if (!activeEntitlement && !approvedRequest) return null;
    if (!VIP_TELEGRAM_URL) return null;

    return VIP_TELEGRAM_URL;
}

// ============================================================================
// ADMIN ACTIONS
// ============================================================================

export async function getVipRequestStats(range: IbStatsFilter = "30d") {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return null;

    const { start: rangeStart, end: rangeEnd } = resolveIbDateFilter(range);
    const rangeWhere = rangeStart
        ? rangeEnd
            ? { createdAt: { gte: rangeStart, lte: rangeEnd } }
            : { createdAt: { gte: rangeStart } }
        : rangeEnd
          ? { createdAt: { lte: rangeEnd } }
          : {};

    const [total, pending, approved, rejected, cancelled] = await Promise.all([
        prisma.vipRequest.count({ where: rangeWhere }),
        prisma.vipRequest.count({ where: { status: "PENDING", ...rangeWhere } }),
        prisma.vipRequest.count({
            where: { status: "APPROVED", ...rangeWhere },
        }),
        prisma.vipRequest.count({
            where: { status: "REJECTED", ...rangeWhere },
        }),
        prisma.vipRequest.count({
            where: { status: "CANCELLED", ...rangeWhere },
        }),
    ]);

    return { total, pending, approved, rejected, cancelled };
}

/**
 * Approve a VIP request — creates account-scoped ProEntitlement.
 */
export async function approveVipRequest(requestId: string) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return { error: adminCheck.error };
    const user = { id: adminCheck.id };

    // Status guard — only a PENDING request can be approved. Re-approving an
    // already-reviewed request would flip status in place and re-grant.
    const vipRequest = await prisma.vipRequest.findUnique({
        where: { id: requestId },
    });
    if (!vipRequest) return { error: "Not found" };
    if (vipRequest.status !== "PENDING") {
        return {
            error: `Cannot approve a request in status "${vipRequest.status}"`,
        };
    }

    // If no tradingAccountId on the request, try to match now
    let accountId = vipRequest.tradingAccountId;
    if (!accountId) {
        accountId = await findOrMatchTradingAccount(
            vipRequest.userId,
            vipRequest.broker,
            vipRequest.accountNumber
        );
    }

    // Wrap the whole approval in ONE transaction: entitlement + product grants +
    // audit + notification + status flip commit together, so a failure anywhere
    // rolls back everything and the request stays PENDING (no half-granted state).
    // Product-grant failures are now surfaced to the admin instead of swallowed.
    try {
        await prisma.$transaction(async (tx) => {
        // Create or update ProEntitlement (account-scoped)
        if (accountId) {
            await tx.proEntitlement.upsert({
                where: { tradingAccountId: accountId },
                create: {
                    userId: vipRequest.userId,
                    tradingAccountId: accountId,
                    status: "ACTIVE",
                    source: "IB_VERIFIED",
                    vipRequestId: requestId,
                    broker: vipRequest.broker,
                    accountNumber: vipRequest.accountNumber,
                    accountNumberMasked: maskAccountNumber(
                        vipRequest.accountNumber
                    ),
                    startsAt: new Date(),
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                },
                update: {
                    status: "ACTIVE",
                    source: "IB_VERIFIED",
                    vipRequestId: requestId,
                    broker: vipRequest.broker,
                    accountNumber: vipRequest.accountNumber,
                    accountNumberMasked: maskAccountNumber(
                        vipRequest.accountNumber
                    ),
                    startsAt: new Date(),
                    expiresAt: null,
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                },
            });
        } else {
            // Fallback: create user-level entitlement (legacy, no account linked)
            await tx.proEntitlement.create({
                data: {
                    userId: vipRequest.userId,
                    status: "ACTIVE",
                    source: "IB_VERIFIED",
                    vipRequestId: requestId,
                    broker: vipRequest.broker,
                    accountNumber: vipRequest.accountNumber,
                    accountNumberMasked: maskAccountNumber(
                        vipRequest.accountNumber
                    ),
                    startsAt: new Date(),
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                },
            });
        }

        // Link the matched account back onto the request
        if (accountId && vipRequest.tradingAccountId !== accountId) {
            await tx.vipRequest.update({
                where: { id: requestId },
                data: { tradingAccountId: accountId },
            });
        }

        // Grant product-level access for canonical products. If this throws, the
        // transaction aborts — the request stays PENDING and no entitlement/status
        // change is committed.
        const { grantUserProductAccess } = await import(
            "@/lib/admin/ib/product-usage.server"
        );
        const { ToolAccessSource } = await import("@prisma/client");
        await grantUserProductAccess({
            adminUserId: user.id,
            targetUserId: vipRequest.userId,
            productSlug: "goldscalperninja",
            tradingAccountId: accountId || null,
            source: ToolAccessSource.IB_VERIFIED,
        });
        await grantUserProductAccess({
            adminUserId: user.id,
            targetUserId: vipRequest.userId,
            productSlug: "trade-manager",
            tradingAccountId: accountId || null,
            source: ToolAccessSource.IB_VERIFIED,
        });
        await grantUserProductAccess({
            adminUserId: user.id,
            targetUserId: vipRequest.userId,
            productSlug: "gsn-phoenix-grid",
            tradingAccountId: accountId || null,
            source: ToolAccessSource.IB_VERIFIED,
        });

        // Audit log
        await tx.auditLog.create({
            data: {
                adminId: user.id,
                action: "APPROVE_VIP_REQUEST",
                targetType: "VIP_REQUEST",
                targetId: requestId,
                details: {
                    userId: vipRequest.userId,
                    tradingAccountId: accountId,
                },
            },
        });

        // Notify user
        await tx.notification.create({
            data: {
                userId: vipRequest.userId,
                type: NotificationType.VIP_APPROVED,
                title: "VIP Access Activated!",
                message:
                    "Your VIP request has been approved. You now have full Partner Pro access — open Trading Systems to download EAs and join the VIP Telegram community.",
                priority: NotificationPriority.HIGH,
                link: NOTIFICATION_ROUTES.VIP_COMMUNITY,
            },
        });

        // Flip status LAST — everything above succeeded
        await tx.vipRequest.update({
            where: { id: requestId },
            data: {
                status: "APPROVED",
                reviewedBy: user.id,
                reviewedAt: new Date(),
            },
        });
        });

        // Also ensure EALicense is APPROVED + LicenseKey exists + sync to GitHub & Google Sheet
        try {
            const { ensureTradingAccountLicenseKey } = await import(
                "@/lib/ea/github-license-sync.server"
            );
            const { syncLicenseBackupOrQueue } = await import(
                "@/lib/ea/license-github-sync-outbox.server"
            );
            const {
                DEFAULT_GSN_SHEET_START_DAY,
                resolveSheetAccountType,
            } = await import("@/lib/ea/gsn-sheet-license-sync.server");
            const {
                formatApprovedLicenseNote,
                formatSheetDisplayName,
                resolveLicenseUserIdentity,
            } = await import("@/lib/ea/license-note.server");
            const cleanAccountNum = vipRequest.accountNumber.trim();
            const cleanBrokerName = vipRequest.broker.trim();
            const identity = await resolveLicenseUserIdentity({
                userId: vipRequest.userId,
                accountNumber: cleanAccountNum,
                fallbackTelegramId: vipRequest.telegramId,
            });
            const linkedTa = accountId
                ? await prisma.tradingAccount.findUnique({
                      where: { id: accountId },
                      select: { accountType: true, server: true },
                  })
                : null;
            const resolvedAcctType = resolveSheetAccountType({
                accountType: linkedTa?.accountType,
                server: linkedTa?.server,
                broker: cleanBrokerName,
            });
            const approvedNote = formatApprovedLicenseNote({
                ...identity,
                accountType: resolvedAcctType,
            });
            const ensured = await ensureTradingAccountLicenseKey({
                userId: vipRequest.userId,
                broker: cleanBrokerName,
                accountNumber: cleanAccountNum,
                accountType: resolvedAcctType,
                isApproved: true,
                approvedBy: user.id,
            });
            const existingLicense = await prisma.eALicense.findFirst({
                where: {
                    userId: vipRequest.userId,
                    accountNumber: cleanAccountNum,
                },
                select: { id: true },
            });
            if (existingLicense) {
                await prisma.eALicense.update({
                    where: { id: existingLicense.id },
                    data: {
                        status: "APPROVED",
                        isVerified: true,
                        verifiedAt: new Date(),
                        approvedBy: user.id,
                        approvedAt: new Date(),
                        note: approvedNote,
                        rejectedBy: null,
                        rejectedAt: null,
                        rejectReason: null,
                    },
                });
            } else {
                await prisma.eALicense.upsert({
                    where: {
                        broker_accountNumber: {
                            broker: cleanBrokerName,
                            accountNumber: cleanAccountNum,
                        },
                    },
                    create: {
                        userId: vipRequest.userId,
                        broker: cleanBrokerName,
                        accountNumber: cleanAccountNum,
                        status: "APPROVED",
                        isVerified: true,
                        verifiedAt: new Date(),
                        approvedBy: user.id,
                        approvedAt: new Date(),
                        startDate: new Date(),
                        expiryDate: null,
                        note: approvedNote,
                    },
                    update: {
                        status: "APPROVED",
                        isVerified: true,
                        verifiedAt: new Date(),
                        approvedBy: user.id,
                        approvedAt: new Date(),
                        note: approvedNote,
                        rejectedBy: null,
                        rejectedAt: null,
                        rejectReason: null,
                    },
                });
            }
            await syncLicenseBackupOrQueue({
                eventKey: `license-sync:vip-approve:${requestId}:${Date.now()}`,
                sheetOp: /^\d{4,20}$/.test(cleanAccountNum)
                    ? {
                          type: "upsert",
                          accountNumber: cleanAccountNum,
                          accountType: resolvedAcctType,
                          status: true,
                          startDay: DEFAULT_GSN_SHEET_START_DAY,
                          expiryDate: "",
                          note: approvedNote,
                          name: formatSheetDisplayName({
                              telegramId: identity.telegramId,
                              name: vipRequest.fullName,
                              email: vipRequest.email,
                              fallback: "VIP Trader",
                          }),
                          broker: cleanBrokerName,
                      }
                    : undefined,
            });

            // Dispatch VIP & EA License activation email to the trader (non-blocking)
            const targetEmail = vipRequest.email?.trim();
            if (targetEmail && ensured.licenseKey) {
                try {
                    const {
                        sendEmailWithDetails,
                        buildEALicenseEmailHtml,
                    } = await import("@/lib/services/email.service");
                    const appUrl =
                        process.env.NEXT_PUBLIC_APP_URL ||
                        "https://thenexttrade.app";
                    const emailHtml = buildEALicenseEmailHtml({
                        userName: vipRequest.fullName || "Trader",
                        eaName: "Partner Pro & GoldScalperNinja MT5",
                        licenseKey: ensured.licenseKey,
                        mt5Account: `${cleanAccountNum} (${cleanBrokerName})`,
                        downloadUrl: `${appUrl}/dashboard/trading-systems`,
                        guideUrl: `${appUrl}/dashboard/trading-systems`,
                    });
                    await sendEmailWithDetails({
                        to: targetEmail,
                        subject: "VIP Partner Pro Approved & Lifetime EA License Key",
                        html: emailHtml,
                    });
                } catch (emailErr) {
                    console.warn(
                        "[approveVipRequest] Non-fatal email dispatch error:",
                        emailErr
                    );
                }
            }
        } catch (syncErr) {
            console.error("Non-fatal EA license / GitHub sync error after VIP approval:", syncErr);
        }
    } catch (err) {
        console.error("Failed to approve VIP request:", err);
        return { error: "Approval failed. Please try again." };
    }

    revalidatePath(`/admin/users/${vipRequest.userId}`);
    revalidatePath("/admin/ib/pipeline");
    revalidatePath("/admin/ib/traders");
    revalidatePath("/admin/trading-systems");
    revalidatePath("/admin/trading-systems/accounts");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/trading-systems");
    return { success: true };
}

export async function rejectVipRequest(requestId: string, reason?: string) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return { error: adminCheck.error };
    const user = { id: adminCheck.id };

    const cleanReason = reason?.trim() || null;

    // Status guard — mirror of approveVipRequest. Only a PENDING request can be
    // rejected; re-rejecting a reviewed request would overwrite its state.
    const existing = await prisma.vipRequest.findUnique({
        where: { id: requestId },
    });
    if (!existing) return { error: "Not found" };
    if (existing.status !== "PENDING") {
        return {
            error: `Cannot reject a request in status "${existing.status}"`,
        };
    }

    const vipRequest = await prisma.vipRequest.update({
        where: { id: requestId },
        data: {
            status: "REJECTED",
            rejectReason: cleanReason,
            reviewedBy: user.id,
            reviewedAt: new Date(),
        },
    });

    // Notify user
    await prisma.notification.create({
        data: {
            userId: vipRequest.userId,
            type: NotificationType.VIP_REJECTED,
            title: "VIP Request Rejected",
            message: cleanReason
                ? `Your VIP request was rejected. Reason: ${cleanReason}`
                : "Your VIP request was not approved.",
            priority: NotificationPriority.NORMAL,
            link: NOTIFICATION_ROUTES.VIP_ACCOUNTS,
        },
    });

    // Dispatch VIP rejection email to the trader (non-blocking)
    if (vipRequest.email?.trim()) {
        try {
            const {
                sendEmailWithDetails,
                buildUnifiedEmailHtml,
                GOLD_CTA_BUTTON_STYLE,
            } = await import("@/lib/services/email.service");
            const appUrl =
                process.env.NEXT_PUBLIC_APP_URL ||
                "https://thenexttrade.app";
            const subject = `Update on your Partner Pro Verification (${vipRequest.broker} #${vipRequest.accountNumber})`;
            const bodyHtml = `
              <div style="padding: 6px 0;">
                <h2 style="margin: 0 0 8px 0; font-size: 20px; font-weight: 800; color: #111827;">Partner Pro Verification Update</h2>
                <p style="font-size: 14px; color: #374151; line-height: 1.6;">
                  Hi <strong>${escapeHtml(vipRequest.fullName || "Trader")}</strong>, we reviewed your Partner Pro verification request for <strong>${escapeHtml(vipRequest.broker)} #${escapeHtml(vipRequest.accountNumber)}</strong>, and could not approve it at this time.
                </p>
                <div style="background: #FEF2F2; border: 1px solid #FECACA; border-radius: 12px; padding: 16px; margin: 18px 0; font-size: 14px; color: #991B1B;">
                  <strong>Reason:</strong> ${escapeHtml(cleanReason || "Account could not be verified under our partner IB code or minimum deposit criteria.")}
                </div>
                <p style="font-size: 13px; color: #6B7280; line-height: 1.6;">
                  You can update your account details or submit a new verification request anytime from your Accounts page.
                </p>
                <div style="text-align: center; margin: 24px 0 12px 0;">
                  <a href="${appUrl}/dashboard/accounts" style="${GOLD_CTA_BUTTON_STYLE}">
                    Review Account Status →
                  </a>
                </div>
              </div>
            `;
            await sendEmailWithDetails({
                to: vipRequest.email.trim(),
                subject,
                html: buildUnifiedEmailHtml({
                    subject,
                    preheader: `Your Partner Pro verification request for ${vipRequest.broker} #${vipRequest.accountNumber} requires attention.`,
                    bodyHtml,
                    appUrl,
                }),
            });
        } catch (emailErr) {
            console.warn("[rejectVipRequest] Non-fatal email error:", emailErr);
        }
    }

    revalidatePath(`/admin/users/${vipRequest.userId}`);
    revalidatePath("/admin/ib/pipeline");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/trading-systems");
    return { success: true };
}

export async function deleteVipRequest(requestId: string) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return { error: adminCheck.error };
    const user = { id: adminCheck.id };

    const existingRequest = await prisma.vipRequest.findUnique({
        where: { id: requestId },
    });

    if (!existingRequest) return { error: "Not found" };

    // Clean up associated ProEntitlement so user reverts to "Free Plan".
    // Match by vipRequestId ONLY — the old OR(tradingAccountId) arm could delete
    // entitlements belonging to OTHER pending requests on the same account.
    await prisma.proEntitlement.deleteMany({
        where: { vipRequestId: requestId },
    });

    // Only revoke product-level access and suspend EALicense if the deleted
    // request was the APPROVED one (so deleting old REJECTED/PENDING rows
    // never breaks an already-approved account).
    if (existingRequest.status === "APPROVED") {
        try {
            const { revokeUserProductAccess } = await import(
                "@/lib/admin/ib/product-usage.server"
            );
            await revokeUserProductAccess({
                adminUserId: user.id,
                targetUserId: existingRequest.userId,
                productSlug: "goldscalperninja",
                tradingAccountId: existingRequest.tradingAccountId || null,
            });
            await revokeUserProductAccess({
                adminUserId: user.id,
                targetUserId: existingRequest.userId,
                productSlug: "trade-manager",
                tradingAccountId: existingRequest.tradingAccountId || null,
            });
            await revokeUserProductAccess({
                adminUserId: user.id,
                targetUserId: existingRequest.userId,
                productSlug: "gsn-phoenix-grid",
                tradingAccountId: existingRequest.tradingAccountId || null,
            });
            await prisma.eAProductAccess.updateMany({
                where: {
                    userId: existingRequest.userId,
                    status: "GRANTED",
                    ...(existingRequest.tradingAccountId
                        ? { tradingAccountId: existingRequest.tradingAccountId }
                        : {}),
                },
                data: {
                    status: "REVOKED",
                },
            });

            if (existingRequest.accountNumber) {
                const cleanAcct = existingRequest.accountNumber.trim();
                await prisma.eALicense.updateMany({
                    where: {
                        userId: existingRequest.userId,
                        accountNumber: cleanAcct,
                    },
                    data: {
                        status: "SUSPENDED",
                        isVerified: false,
                        rejectReason: "VIP Request deleted by Admin",
                    },
                });
                await prisma.tradingAccount.updateMany({
                    where: {
                        userId: existingRequest.userId,
                        accountNumber: cleanAcct,
                    },
                    data: {
                        ibAttribution: "UNVERIFIED",
                    },
                });
                const cleanBroker = existingRequest.broker?.trim() || undefined;
                const { syncLicenseBackupOrQueue } = await import(
                    "@/lib/ea/license-github-sync-outbox.server"
                );
                await syncLicenseBackupOrQueue({
                    eventKey: `license-sync:vip-delete:${requestId}:${Date.now()}`,
                    removedAccountNumber: cleanAcct,
                    ...(cleanBroker ? { removedBroker: cleanBroker } : {}),
                    ...(/^\d{4,20}$/.test(cleanAcct)
                        ? {
                              sheetOp: {
                                  type: "revoke",
                                  accountNumber: cleanAcct,
                                  note: "VIP Request deleted by Admin",
                              },
                          }
                        : {}),
                });
            }
        } catch (err) {
            console.error("Failed to revoke product access on VIP request delete:", err);
        }
    }

    await prisma.vipRequest.delete({
        where: { id: requestId },
    });

    revalidatePath(`/admin/users/${existingRequest.userId}`);
    revalidatePath("/admin/ib/pipeline");
    revalidatePath("/admin/ib/traders");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/trading-systems");
    return { success: true };
}

export async function clearRejectedVipRequests(userId: string) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return { error: adminCheck.error };

    const deleted = await prisma.vipRequest.deleteMany({
        where: {
            userId,
            status: "REJECTED",
        },
    });

    revalidatePath(`/admin/users/${userId}`);
    revalidatePath("/admin/ib/pipeline");
    return { success: true, deletedCount: deleted.count };
}

// ============================================================================
// PRO ENTITLEMENT ADMIN ACTIONS (Account-Scoped)
// ============================================================================

/**
 * Grant grace period for a specific trading account.
 * If no tradingAccountId, grants user-level grace (legacy).
 */
export async function grantGracePeriod(
    userId: string,
    days: number = 14,
    tradingAccountId?: string
) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return { error: adminCheck.error };
    const user = { id: adminCheck.id };

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);

    if (tradingAccountId) {
        const targetAcc = await prisma.tradingAccount.findUnique({
            where: { id: tradingAccountId },
            select: {
                broker: true,
                accountNumber: true,
                accountType: true,
                server: true,
                user: { select: { name: true, email: true } },
            },
        });
        const cleanAcct = targetAcc?.accountNumber?.trim() || null;
        const cleanBroker = targetAcc?.broker?.trim() || null;

        await prisma.proEntitlement.upsert({
            where: { tradingAccountId },
            create: {
                userId,
                tradingAccountId,
                status: "GRACE",
                source: "MANUAL_ADMIN",
                broker: cleanBroker,
                accountNumber: cleanAcct,
                accountNumberMasked: cleanAcct ? maskAccountNumber(cleanAcct) : null,
                startsAt: new Date(),
                expiresAt,
                lastReviewedAt: new Date(),
                reviewedBy: user.id,
            },
            update: {
                status: "GRACE",
                source: "MANUAL_ADMIN",
                broker: cleanBroker,
                accountNumber: cleanAcct,
                accountNumberMasked: cleanAcct ? maskAccountNumber(cleanAcct) : null,
                startsAt: new Date(),
                expiresAt,
                lastReviewedAt: new Date(),
                reviewedBy: user.id,
            },
        });
    } else {
        // Legacy user-level grace — upsert by userId to avoid stacking duplicate
        // user-level entitlements (the @@unique([userId, tradingAccountId]) allows
        // multiple rows where tradingAccountId IS NULL in Postgres).
        const existingUserLevel = await prisma.proEntitlement.findFirst({
            where: { userId, tradingAccountId: null },
            orderBy: { createdAt: "desc" },
        });
        if (existingUserLevel) {
            await prisma.proEntitlement.update({
                where: { id: existingUserLevel.id },
                data: {
                    status: "GRACE",
                    source: "MANUAL_ADMIN",
                    startsAt: new Date(),
                    expiresAt,
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                },
            });
        } else {
            await prisma.proEntitlement.create({
                data: {
                    userId,
                    status: "GRACE",
                    source: "MANUAL_ADMIN",
                    startsAt: new Date(),
                    expiresAt,
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                },
            });
        }
    }

    await prisma.notification.create({
        data: {
            userId,
            type: NotificationType.VIP_APPROVED,
            title: "Temporary VIP Access Granted",
            message: `You have been granted ${days}-day temporary VIP access. Complete your verification to keep access permanently.`,
            priority: NotificationPriority.NORMAL,
            link: NOTIFICATION_ROUTES.VIP_UNLOCK_PRO,
        },
    });

    revalidatePath(`/admin/users/${userId}`);
    revalidatePath("/admin/ib/pipeline");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/trading-systems");
    return { success: true };
}

/**
 * Revoke Pro access for a specific trading account or entitlement.
 * - If entitlementId is provided: marks that specific entitlement as REVOKED.
 * - If tradingAccountId is provided: marks the entitlement associated with that account as REVOKED.
 * - If neither is provided: marks all entitlements for the user as REVOKED (or creates a REVOKED marker to end 7-day trial).
 */
export async function revokeProAccess(
    userId: string,
    reason?: string,
    tradingAccountId?: string,
    entitlementId?: string
) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return { error: adminCheck.error };
    const user = { id: adminCheck.id };

    let effectiveTradingAccountId: string | null = null;

    // 1. If entitlementId is provided directly, mark REVOKED by primary key
    if (entitlementId) {
        const ent = await prisma.proEntitlement.findUnique({
            where: { id: entitlementId },
            select: { id: true, tradingAccountId: true },
        });
        if (ent) {
            effectiveTradingAccountId = ent.tradingAccountId;
            await prisma.proEntitlement.update({
                where: { id: ent.id },
                data: {
                    status: "REVOKED",
                    expiresAt: new Date(),
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                    adminNote: reason || "Revoked by Admin",
                },
            });
        }
    } else if (tradingAccountId) {
        // Defensive check: was a ProEntitlement ID accidentally passed as tradingAccountId?
        const entByCandidateId = await prisma.proEntitlement.findUnique({
            where: { id: tradingAccountId },
            select: { id: true, tradingAccountId: true },
        });

        if (entByCandidateId) {
            effectiveTradingAccountId = entByCandidateId.tradingAccountId;
            await prisma.proEntitlement.update({
                where: { id: entByCandidateId.id },
                data: {
                    status: "REVOKED",
                    expiresAt: new Date(),
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                    adminNote: reason || "Revoked by Admin",
                },
            });
        } else {
            // It is an actual tradingAccountId
            effectiveTradingAccountId = tradingAccountId;
            const targetAcct = await prisma.tradingAccount.findUnique({
                where: { id: tradingAccountId },
                select: { broker: true, accountNumber: true },
            });
            const updated = await prisma.proEntitlement.updateMany({
                where: targetAcct?.accountNumber
                    ? {
                          userId,
                          OR: [
                              { tradingAccountId },
                              {
                                  tradingAccountId: null,
                                  accountNumber: targetAcct.accountNumber.trim(),
                              },
                          ],
                      }
                    : { tradingAccountId },
                data: {
                    status: "REVOKED",
                    expiresAt: new Date(),
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                    adminNote: reason || "Revoked by Admin",
                },
            });
            if (updated.count === 0) {
                await prisma.proEntitlement.create({
                    data: {
                        userId,
                        tradingAccountId,
                        status: "REVOKED",
                        source: "MANUAL_ADMIN",
                        broker: targetAcct?.broker?.trim() || null,
                        accountNumber: targetAcct?.accountNumber?.trim() || null,
                        accountNumberMasked: targetAcct?.accountNumber
                            ? maskAccountNumber(targetAcct.accountNumber.trim())
                            : null,
                        startsAt: new Date(),
                        expiresAt: new Date(),
                        lastReviewedAt: new Date(),
                        reviewedBy: user.id,
                        adminNote: reason || "Set to Free Plan by Admin",
                    },
                });
            }
        }
    } else {
        // Revoke all user entitlements (or end 7-day trial immediately)
        const updated = await prisma.proEntitlement.updateMany({
            where: { userId },
            data: {
                status: "REVOKED",
                expiresAt: new Date(),
                lastReviewedAt: new Date(),
                reviewedBy: user.id,
                adminNote: reason || "Set to Free Plan by Admin",
            },
        });
        if (updated.count === 0) {
            await prisma.proEntitlement.create({
                data: {
                    userId,
                    status: "REVOKED",
                    source: "MANUAL_ADMIN",
                    startsAt: new Date(),
                    expiresAt: new Date(),
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                    adminNote: reason || "Set to Free Plan by Admin",
                },
            });
        }
    }

    // Clean up any APPROVED vipRequest for this account/user to avoid stale approved state
    try {
        if (effectiveTradingAccountId) {
            await prisma.vipRequest.updateMany({
                where: {
                    tradingAccountId: effectiveTradingAccountId,
                    status: "APPROVED",
                },
                data: {
                    status: "REJECTED",
                    rejectReason: reason || "Access revoked by admin",
                    reviewedAt: new Date(),
                    reviewedBy: user.id,
                },
            });
        } else {
            await prisma.vipRequest.updateMany({
                where: {
                    userId,
                    status: "APPROVED",
                },
                data: {
                    status: "REJECTED",
                    rejectReason: reason || "Access revoked by admin",
                    reviewedAt: new Date(),
                    reviewedBy: user.id,
                },
            });
        }
    } catch (err) {
        console.error("Failed to update vipRequest status during revokeProAccess:", err);
    }

    // Also revoke product-level access for canonical products
    try {
        const { revokeUserProductAccess } = await import(
            "@/lib/admin/ib/product-usage.server"
        );
        await revokeUserProductAccess({
            adminUserId: user.id,
            targetUserId: userId,
            productSlug: "goldscalperninja",
            tradingAccountId: effectiveTradingAccountId,
        });
        await revokeUserProductAccess({
            adminUserId: user.id,
            targetUserId: userId,
            productSlug: "trade-manager",
            tradingAccountId: effectiveTradingAccountId,
        });
        await revokeUserProductAccess({
            adminUserId: user.id,
            targetUserId: userId,
            productSlug: "gsn-phoenix-grid",
            tradingAccountId: effectiveTradingAccountId,
        });
        await prisma.eAProductAccess.updateMany({
            where: {
                userId,
                status: "GRANTED",
                ...(effectiveTradingAccountId
                    ? { tradingAccountId: effectiveTradingAccountId }
                    : {}),
            },
            data: {
                status: "REVOKED",
            },
        });

        // Synchronize EALicense -> SUSPENDED and TradingAccount.ibAttribution -> UNVERIFIED
        const revokeAccountNumbers: string[] = [];
        if (effectiveTradingAccountId) {
            const targetAcc = await prisma.tradingAccount.findUnique({
                where: { id: effectiveTradingAccountId },
                select: { accountNumber: true },
            });
            await prisma.tradingAccount.updateMany({
                where: { id: effectiveTradingAccountId },
                data: { ibAttribution: "UNVERIFIED" },
            });
            if (targetAcc?.accountNumber) {
                const cleanNum = targetAcc.accountNumber.trim();
                if (/^\d{4,20}$/.test(cleanNum)) {
                    revokeAccountNumbers.push(cleanNum);
                }
                await prisma.eALicense.updateMany({
                    where: {
                        userId,
                        accountNumber: cleanNum,
                    },
                    data: {
                        status: "SUSPENDED",
                        isVerified: false,
                        rejectReason: reason || "Pro/VIP access revoked by Admin",
                    },
                });
            }
        } else {
            const userAccounts = await prisma.tradingAccount.findMany({
                where: { userId, accountNumber: { not: null } },
                select: { accountNumber: true },
            });
            for (const ua of userAccounts) {
                const cleanNum = ua.accountNumber?.trim();
                if (cleanNum && /^\d{4,20}$/.test(cleanNum)) {
                    revokeAccountNumbers.push(cleanNum);
                }
            }
            await prisma.tradingAccount.updateMany({
                where: { userId },
                data: { ibAttribution: "UNVERIFIED" },
            });
            await prisma.eALicense.updateMany({
                where: { userId },
                data: {
                    status: "SUSPENDED",
                    isVerified: false,
                    rejectReason: reason || "Pro/VIP access revoked by Admin",
                },
            });
        }

        const { syncLicenseBackupOrQueue } = await import(
            "@/lib/ea/license-github-sync-outbox.server"
        );
        await syncLicenseBackupOrQueue({
            eventKey: `license-sync:vip-revoke:${userId}:${Date.now()}`,
            sheetOps: revokeAccountNumbers.map((acct) => ({
                type: "revoke" as const,
                accountNumber: acct,
                note: reason || "Pro/VIP access revoked by Admin",
            })),
        });
    } catch (err) {
        console.error("Failed to revoke product access during revokeProAccess:", err);
    }

    await prisma.notification.create({
        data: {
            userId,
            type: NotificationType.VIP_REJECTED,
            title: "Pro Access Updated",
            message: reason
                ? `Your account plan has been updated to Free Tier. Reason: ${reason}`
                : "Your account plan has been updated to Free Tier. You can apply again anytime with an eligible trading account.",
            priority: NotificationPriority.NORMAL,
            link: NOTIFICATION_ROUTES.VIP_ACCOUNTS,
        },
    });

    revalidatePath(`/admin/users/${userId}`);
    revalidatePath("/admin/ib/pipeline");
    revalidatePath("/admin/ib/traders");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/trading-systems");
    return { success: true };
}

/**
 * Grant manual Pro for a specific trading account.
 */
export async function grantManualPro(
    userId: string,
    note?: string,
    tradingAccountId?: string
) {
    const adminCheck = await verifyAdminSession();
    if (!adminCheck.ok) return { error: adminCheck.error };
    const user = { id: adminCheck.id };

    if (tradingAccountId) {
        const targetAcc = await prisma.tradingAccount.findUnique({
            where: { id: tradingAccountId },
            select: {
                broker: true,
                accountNumber: true,
                accountType: true,
                server: true,
                user: { select: { name: true, email: true } },
            },
        });
        const cleanAcct = targetAcc?.accountNumber?.trim() || null;
        const cleanBroker = targetAcc?.broker?.trim() || null;

        await prisma.proEntitlement.upsert({
            where: { tradingAccountId },
            create: {
                userId,
                tradingAccountId,
                status: "ACTIVE",
                source: "MANUAL_ADMIN",
                broker: cleanBroker,
                accountNumber: cleanAcct,
                accountNumberMasked: cleanAcct ? maskAccountNumber(cleanAcct) : null,
                startsAt: new Date(),
                lastReviewedAt: new Date(),
                reviewedBy: user.id,
                adminNote: note || null,
            },
            update: {
                status: "ACTIVE",
                source: "MANUAL_ADMIN",
                broker: cleanBroker,
                accountNumber: cleanAcct,
                accountNumberMasked: cleanAcct ? maskAccountNumber(cleanAcct) : null,
                startsAt: new Date(),
                expiresAt: null,
                lastReviewedAt: new Date(),
                reviewedBy: user.id,
                adminNote: note || null,
            },
        });

        try {
            const { grantUserProductAccess } = await import(
                "@/lib/admin/ib/product-usage.server"
            );
            const { ToolAccessSource } = await import("@prisma/client");
            for (const slug of [
                "goldscalperninja",
                "trade-manager",
                "gsn-phoenix-grid",
            ]) {
                await grantUserProductAccess({
                    adminUserId: user.id,
                    targetUserId: userId,
                    productSlug: slug,
                    tradingAccountId,
                    source: ToolAccessSource.MANUAL_ADMIN,
                });
            }
            if (cleanAcct && cleanBroker) {
                const { ensureTradingAccountLicenseKey } = await import(
                    "@/lib/ea/github-license-sync.server"
                );
                const { syncLicenseBackupOrQueue } = await import(
                    "@/lib/ea/license-github-sync-outbox.server"
                );
                const {
                    DEFAULT_GSN_SHEET_START_DAY,
                    resolveSheetAccountType,
                } = await import("@/lib/ea/gsn-sheet-license-sync.server");
                const {
                    formatApprovedLicenseNote,
                    formatSheetDisplayName,
                    resolveLicenseUserIdentity,
                } = await import("@/lib/ea/license-note.server");
                const identity = await resolveLicenseUserIdentity({
                    userId,
                    accountNumber: cleanAcct,
                });
                const upperBroker = cleanBroker.toUpperCase();
                const resolvedAcctType = resolveSheetAccountType({
                    accountType: targetAcc?.accountType,
                    server: targetAcc?.server,
                    broker: cleanBroker,
                });
                const approvedNote = formatApprovedLicenseNote({
                    ...identity,
                    accountType: resolvedAcctType,
                });
                await ensureTradingAccountLicenseKey({
                    userId,
                    broker: upperBroker,
                    accountNumber: cleanAcct,
                    accountType: resolvedAcctType,
                    isApproved: true,
                    approvedBy: user.id,
                });
                const existingLic = await prisma.eALicense.findFirst({
                    where: {
                        userId,
                        accountNumber: cleanAcct,
                    },
                    select: { id: true },
                });
                if (existingLic) {
                    await prisma.eALicense.update({
                        where: { id: existingLic.id },
                        data: {
                            status: "APPROVED",
                            isVerified: true,
                            verifiedAt: new Date(),
                            approvedBy: user.id,
                            approvedAt: new Date(),
                            note: approvedNote,
                            rejectedBy: null,
                            rejectedAt: null,
                            rejectReason: null,
                        },
                    });
                } else {
                    await prisma.eALicense.upsert({
                        where: {
                            broker_accountNumber: {
                                broker: upperBroker,
                                accountNumber: cleanAcct,
                            },
                        },
                        create: {
                            userId,
                            broker: upperBroker,
                            accountNumber: cleanAcct,
                            status: "APPROVED",
                            isVerified: true,
                            verifiedAt: new Date(),
                            approvedBy: user.id,
                            approvedAt: new Date(),
                            startDate: new Date(),
                            note: approvedNote,
                        },
                        update: {
                            status: "APPROVED",
                            isVerified: true,
                            verifiedAt: new Date(),
                            approvedBy: user.id,
                            approvedAt: new Date(),
                            note: approvedNote,
                            rejectedBy: null,
                            rejectedAt: null,
                            rejectReason: null,
                        },
                    });
                }
                await syncLicenseBackupOrQueue({
                    eventKey: `license-sync:manual-pro:${tradingAccountId}:${Date.now()}`,
                    sheetOp: /^\d{4,20}$/.test(cleanAcct)
                        ? {
                              type: "upsert",
                              accountNumber: cleanAcct,
                              accountType: resolvedAcctType,
                              status: true,
                              startDay: DEFAULT_GSN_SHEET_START_DAY,
                              expiryDate: "",
                              note: approvedNote,
                              name: formatSheetDisplayName({
                                  telegramId: identity.telegramId,
                                  name: targetAcc?.user?.name,
                                  email: targetAcc?.user?.email,
                                  fallback: "VIP Trader",
                              }),
                              broker: upperBroker,
                          }
                        : undefined,
                });
            }
        } catch (err) {
            console.error("Non-fatal EA sync error in grantManualPro:", err);
        }
    } else {
        // Legacy user-level grant — upsert by userId to avoid stacking duplicate
        // user-level entitlements (same null tradingAccountId caveat as grace).
        const existingUserLevel = await prisma.proEntitlement.findFirst({
            where: { userId, tradingAccountId: null },
            orderBy: { createdAt: "desc" },
        });
        if (existingUserLevel) {
            await prisma.proEntitlement.update({
                where: { id: existingUserLevel.id },
                data: {
                    status: "ACTIVE",
                    source: "MANUAL_ADMIN",
                    startsAt: new Date(),
                    expiresAt: null,
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                    adminNote: note || null,
                },
            });
        } else {
            await prisma.proEntitlement.create({
                data: {
                    userId,
                    status: "ACTIVE",
                    source: "MANUAL_ADMIN",
                    startsAt: new Date(),
                    lastReviewedAt: new Date(),
                    reviewedBy: user.id,
                    adminNote: note || null,
                },
            });
        }
    }

    revalidatePath(`/admin/users/${userId}`);
    revalidatePath("/admin/ib/pipeline");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/accounts");
    revalidatePath("/dashboard/trading-systems");
    return { success: true };
}

export interface VerifyExnessVipRequestAdminResult {
    success: boolean;
    outcome: "APPROVED" | "NOT_FOUND" | "SKIPPED" | "ERROR";
    message: string;
}

export async function verifyExnessVipRequestAdmin(
    requestId: string
): Promise<VerifyExnessVipRequestAdminResult> {
    try {
        const adminCheck = await verifyAdminSession();
        if (!adminCheck.ok) {
            return {
                success: false,
                outcome: "ERROR",
                message: adminCheck.error,
            };
        }

        const vipRequest = await prisma.vipRequest.findUnique({
            where: { id: requestId },
            include: {
                tradingAccount: {
                    select: {
                        id: true,
                        broker: true,
                        server: true,
                        accountType: true,
                    },
                },
            },
        });

        if (!vipRequest) {
            return {
                success: false,
                outcome: "ERROR",
                message: "VIP request not found.",
            };
        }

        if (vipRequest.status !== "PENDING") {
            return {
                success: false,
                outcome: "SKIPPED",
                message: `Cannot verify a request in status "${vipRequest.status}".`,
            };
        }

        const linkedTa = vipRequest.tradingAccount;

        if (!isExnessBroker(vipRequest.broker)) {
            return {
                success: false,
                outcome: "SKIPPED",
                message:
                    "Only Exness accounts can be verified via the Exness Partner API.",
            };
        }

        if (
            isDemoTradingAccount({
                accountType: linkedTa?.accountType,
                server: linkedTa?.server,
                broker: vipRequest.broker,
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
            userId: vipRequest.userId,
            accountNumber: vipRequest.accountNumber,
            broker: vipRequest.broker,
            server: linkedTa?.server,
            accountType: linkedTa?.accountType || "REAL",
            email: vipRequest.email,
            fullName: vipRequest.fullName,
            telegramId: vipRequest.telegramId,
            tradingAccountId: vipRequest.tradingAccountId,
            vipRequestId: vipRequest.id,
            bypassRateLimit: true,
            triggeredByAdminId: adminCheck.id,
        });

        revalidatePath("/admin/trading-systems");
        revalidatePath("/admin/trading-systems/accounts");
        revalidatePath("/admin/ib/pipeline");
        revalidatePath("/admin/ib/traders");
        revalidatePath("/dashboard/trading-systems");
        revalidatePath("/dashboard/accounts");

        if (result.outcome === "APPROVED") {
            await notifyAdminsOfExnessAutoApprove({
                userId: vipRequest.userId,
                accountNumber: vipRequest.accountNumber,
                broker: vipRequest.broker,
                accountType:
                    result.verification.clientAccountType ||
                    linkedTa?.accountType ||
                    "REAL",
                userEmail: vipRequest.email,
                userName: vipRequest.fullName,
                partnerCode: result.verification.partnerCode ?? null,
                clientUid: result.verification.clientUid ?? null,
                volumeLots: result.verification.volumeLots ?? null,
                rewardAmount: result.verification.rewardUsd ?? null,
                vipRequestId: vipRequest.id,
                licenseId: result.licenseId,
                sourceFlow: "vip_request",
                triggeredBy: "admin_verify",
            });
            return {
                success: true,
                outcome: "APPROVED",
                message: `Account #${vipRequest.accountNumber} verified under Exness IB and approved.`,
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
        console.error("verifyExnessVipRequestAdmin error:", error);
        return {
            success: false,
            outcome: "ERROR",
            message: "Failed to verify Exness account.",
        };
    }
}
