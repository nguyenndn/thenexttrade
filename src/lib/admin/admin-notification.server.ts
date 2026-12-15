import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { NotificationType, NotificationPriority } from "@prisma/client";
import { NOTIFICATION_ROUTES } from "@/lib/notification-routes";
import {
    type AdminTelegramPayload,
    sendAdminTelegramNotification,
} from "./admin-telegram.server";

const NOTIFICATION_MAX_ATTEMPTS = 3;

function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function scheduleTelegramDispatch(payload: AdminTelegramPayload): void {
    const dispatch = () => {
        void sendAdminTelegramNotification(payload).catch((err) => {
            console.error("[AdminTelegram] Async dispatch error:", err);
        });
    };

    try {
        after(dispatch);
    } catch {
        dispatch();
    }
}

async function persistAdminNotifications(
    notificationsData: Array<{
        userId: string;
        type: NotificationType;
        title: string;
        message: string;
        link: string;
        priority: NotificationPriority;
        dedupeKey: string;
    }>,
    context: string
): Promise<boolean> {
    let lastError: unknown = null;

    for (let attempt = 1; attempt <= NOTIFICATION_MAX_ATTEMPTS; attempt++) {
        try {
            await prisma.notification.createMany({
                data: notificationsData,
                skipDuplicates: true,
            });
            return true;
        } catch (error) {
            lastError = error;
            if (attempt < NOTIFICATION_MAX_ATTEMPTS) {
                await sleep(100 * attempt);
            }
        }
    }

    console.error(
        `[${context}] Failed to persist admin notifications after ${NOTIFICATION_MAX_ATTEMPTS} attempts:`,
        lastError
    );

    // Durable failure record for operations. Notification delivery must not
    // roll back the business action that triggered it.
    try {
        if (typeof prisma.securityLog?.create === "function") {
            await prisma.securityLog.create({
                data: {
                    type: "ADMIN_NOTIFICATION_FAILED",
                    ip: "system",
                    path: context,
                    detail: JSON.stringify({
                        adminCount: notificationsData.length,
                        title: notificationsData[0]?.title ?? null,
                        error:
                            lastError instanceof Error
                                ? lastError.message
                                : String(lastError),
                    }),
                },
            });
        }
    } catch (logError) {
        console.error(
            `[${context}] Failed to record notification delivery failure:`,
            logError
        );
    }

    return false;
}

interface NotifyNewUserParams {
    userId: string;
    email?: string | null;
    name?: string | null;
    country?: string | null;
    source?: string | null;
}

/**
 * Sends in-app notification + Telegram alert whenever a new user completes registration.
 */
export async function notifyAdminsOfNewUser(params: NotifyNewUserParams) {
    try {
        const traderIdentifier =
            params.name?.trim() || params.email?.trim() || "New Trader";
        const emailLabel = params.email?.trim() || "No email";
        const methodLabel = params.source?.trim() || "Email OTP";
        const title = `New User Registered: ${traderIdentifier}`;
        const countryStr = params.country ? ` · ${params.country}` : "";
        const message = `${traderIdentifier} (${emailLabel}) registered via ${methodLabel}${countryStr}.`;
        const link = `${NOTIFICATION_ROUTES.ADMIN_USERS}/${params.userId}`;
        const telegramDedupeKey = `admin-new-user-${params.userId}`;

        scheduleTelegramDispatch({
            eventKey: "new_user",
            dedupeKey: telegramDedupeKey,
            priority: "NORMAL",
            title,
            message,
            link,
            fields: [
                { label: "Trader", value: traderIdentifier },
                { label: "Email", value: emailLabel },
                { label: "Method", value: methodLabel },
                ...(params.country
                    ? [{ label: "Country", value: params.country }]
                    : []),
            ],
        });

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });
        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link,
            priority: NotificationPriority.NORMAL,
            dedupeKey: `admin-new-user-${params.userId}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfNewUser"
        );
    } catch (error) {
        console.error("[notifyAdminsOfNewUser error]:", error);
    }
}

interface NotifyVipRequestParams {
    vipRequestId: string;
    userId: string;
    broker: string;
    accountNumber: string;
    balance?: string | null;
    userEmail?: string | null;
    userName?: string | null;
    registrationType?: string | null;
    exnessStatusNote?: string | null;
}

/**
 * Sends in-app high-priority notification + Telegram alert to all ADMIN users
 * whenever a trader submits a new VIP request.
 */
export async function notifyAdminsOfVipRequest(params: NotifyVipRequestParams) {
    try {
        const traderIdentifier =
            params.userName || params.userEmail || "A trader";
        const typeLabel =
            params.registrationType === "NEW_ACCOUNT"
                ? "Direct IB Link"
                : params.registrationType === "IB_TRANSFER"
                  ? "IB Transfer (Broker Processing)"
                  : null;
        const exnessNote = params.exnessStatusNote?.trim() || null;
        const title = `New VIP Request: ${params.broker} (${params.accountNumber})`;
        const balanceStr = params.balance ? ` • Balance: $${params.balance}` : "";
        const typeStr = typeLabel ? ` • Type: ${typeLabel}` : "";
        const exnessStr = exnessNote ? ` • ${exnessNote}` : "";
        const message = `${traderIdentifier} requested VIP Partner Pro for ${params.broker} account ${params.accountNumber}${balanceStr}${typeStr}${exnessStr}.`;
        const link = `${NOTIFICATION_ROUTES.ADMIN_USERS}/${params.userId}?tab=vip-broker`;

        scheduleTelegramDispatch({
            eventKey: "vip_request",
            dedupeKey: `admin-vip-req-${params.vipRequestId}`,
            priority: "HIGH",
            title,
            message,
            link,
            fields: [
                { label: "Trader", value: traderIdentifier },
                ...(params.userEmail
                    ? [{ label: "Email", value: params.userEmail }]
                    : []),
                { label: "Broker", value: params.broker },
                { label: "Account", value: `#${params.accountNumber}` },
                ...(typeLabel ? [{ label: "Type", value: typeLabel }] : []),
                ...(params.balance
                    ? [{ label: "Balance", value: `$${params.balance}` }]
                    : []),
                ...(exnessNote
                    ? [{ label: "Exness API", value: exnessNote }]
                    : []),
            ],
        });

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link,
            priority: NotificationPriority.HIGH,
            dedupeKey: `admin-vip-req-${params.vipRequestId}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfVipRequest"
        );
    } catch (error) {
        console.error("[notifyAdminsOfVipRequest error]:", error);
    }
}

interface NotifyLicenseRequestParams {
    licenseId: string;
    userId: string;
    broker: string;
    accountNumber: string;
    userEmail?: string | null;
    userName?: string | null;
    submittedAtMs?: number | null;
    exnessStatusNote?: string | null;
}

/**
 * Sends in-app high-priority notification + Telegram alert whenever a
 * trader submits (or re-opens) an EA license request.
 */
export async function notifyAdminsOfLicenseRequest(
    params: NotifyLicenseRequestParams
) {
    try {
        const traderIdentifier =
            params.userName || params.userEmail || "A trader";
        const exnessNote = params.exnessStatusNote?.trim() || null;
        const exnessStr = exnessNote ? ` • ${exnessNote}` : "";
        const title = `New License Request: ${params.broker} (${params.accountNumber})`;
        const message = `${traderIdentifier} requested an EA license for ${params.broker} account ${params.accountNumber}${exnessStr}.`;

        scheduleTelegramDispatch({
            eventKey: "license_request",
            dedupeKey: `admin-license-req-${params.licenseId}-${params.submittedAtMs ?? "init"}`,
            priority: "HIGH",
            title,
            message,
            link: NOTIFICATION_ROUTES.EA_PENDING_ADMIN,
            fields: [
                { label: "Trader", value: traderIdentifier },
                ...(params.userEmail
                    ? [{ label: "Email", value: params.userEmail }]
                    : []),
                { label: "Broker", value: params.broker },
                { label: "Account", value: `#${params.accountNumber}` },
                ...(exnessNote
                    ? [{ label: "Exness API", value: exnessNote }]
                    : []),
            ],
        });

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link: NOTIFICATION_ROUTES.EA_PENDING_ADMIN,
            priority: NotificationPriority.HIGH,
            dedupeKey: `admin-license-req-${params.licenseId}-${params.submittedAtMs ?? "init"}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfLicenseRequest"
        );
    } catch (error) {
        console.error("[notifyAdminsOfLicenseRequest error]:", error);
    }
}

interface NotifyNewAccountParams {
    accountId: string;
    userId: string;
    broker?: string | null;
    accountNumber?: string | null;
    server?: string | null;
    accountType?: string | null;
    userEmail?: string | null;
    userName?: string | null;
    link?: string | null;
    skipTelegram?: boolean;
}

/**
 * Sends in-app notification + Telegram alert whenever a trader connects
 * a new trading account (Free, Partner Pro or API flow).
 */
export async function notifyAdminsOfNewAccount(params: NotifyNewAccountParams) {
    try {
        const traderIdentifier =
            params.userName || params.userEmail || "A trader";
        const brokerLabel = params.broker || "Unknown broker";
        const accountLabel = params.accountNumber
            ? ` #${params.accountNumber}`
            : "";
        const title = `New Trading Account: ${brokerLabel}${
            params.accountNumber ? ` (${params.accountNumber})` : ""
        }`;
        const serverStr = params.server ? ` • Server: ${params.server}` : "";
        const message = `${traderIdentifier} connected a new trading account (${brokerLabel}${accountLabel})${serverStr}.`;
        const targetLink =
            params.link ||
            `${NOTIFICATION_ROUTES.ADMIN_USERS}/${params.userId}?tab=accounts`;

        if (!params.skipTelegram) {
            scheduleTelegramDispatch({
                eventKey: "new_trading_account",
                dedupeKey: `admin-new-account-${params.accountId}`,
                priority: "NORMAL",
                title,
                message,
                link: targetLink,
                fields: [
                    { label: "Trader", value: traderIdentifier },
                    ...(params.userEmail
                        ? [{ label: "Email", value: params.userEmail }]
                        : []),
                    { label: "Broker", value: brokerLabel },
                    ...(params.accountNumber
                        ? [{ label: "Account", value: `#${params.accountNumber}` }]
                        : []),
                    ...(params.server
                        ? [{ label: "Server", value: params.server }]
                        : []),
                    ...(params.accountType
                        ? [{ label: "Type", value: params.accountType }]
                        : []),
                ],
            });
        }

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link: targetLink,
            priority: NotificationPriority.NORMAL,
            dedupeKey: `admin-new-account-${params.accountId}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfNewAccount"
        );
    } catch (error) {
        console.error("[notifyAdminsOfNewAccount error]:", error);
    }
}

interface NotifySyncFailureParams {
    jobId: string;
    userId: string;
    broker: string;
    accountNumber: string;
    server?: string | null;
    errorMessage: string;
}

/**
 * Sends in-app urgent notification + Telegram alert when
 * MT5 sync fails after 5 handshake attempts.
 */
export async function notifyAdminsOfSyncFailure(params: NotifySyncFailureParams) {
    try {
        const title = `Cloud Sync 5x Timeout: ${params.broker} #${params.accountNumber}`;
        const serverStr = params.server ? ` (${params.server})` : "";
        const message = `Account #${params.accountNumber}${serverStr} on ${params.broker} failed 5 connection attempts. Reason: ${params.errorMessage}`;
        const link = `/admin/cloud-sync-logs?q=${encodeURIComponent(params.accountNumber)}`;

        scheduleTelegramDispatch({
            eventKey: "sync_failure",
            dedupeKey: `admin-sync-fail-${params.jobId}`,
            priority: "URGENT",
            title,
            message,
            link,
            fields: [
                { label: "Broker", value: params.broker },
                { label: "Account", value: `#${params.accountNumber}` },
                ...(params.server
                    ? [{ label: "Server", value: params.server }]
                    : []),
                { label: "Error", value: params.errorMessage.slice(0, 200) },
            ],
        });

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link,
            priority: NotificationPriority.URGENT,
            dedupeKey: `admin-sync-fail-${params.jobId}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfSyncFailure"
        );
    } catch (error) {
        console.error("[notifyAdminsOfSyncFailure error]:", error);
    }
}

interface NotifyLoyaltyClaimParams {
    claimId: string;
    userId: string;
    level: number;
    tierName: string;
    rewardTitle: string;
    cashAmount?: number | null;
    accountNumber?: string | null;
    broker?: string | null;
    userEmail?: string | null;
    userName?: string | null;
}

/**
 * Sends in-app high-priority notification + Telegram alert when a trader
 * submits a Loyalty Milestone reward claim.
 */
export async function notifyAdminsOfLoyaltyClaim(
    params: NotifyLoyaltyClaimParams
) {
    try {
        const traderIdentifier =
            params.userName || params.userEmail || "A trader";
        const accountSuffix = params.accountNumber
            ? ` (${params.broker || "MT5"} #${params.accountNumber})`
            : "";
        const title = `New Loyalty Claim: Level ${params.level} (${params.tierName})`;
        const message = `${traderIdentifier} requested ${params.rewardTitle}${accountSuffix} for USDT dispatch review.`;

        scheduleTelegramDispatch({
            eventKey: "loyalty_claim",
            dedupeKey: `admin-loyalty-claim-${params.claimId}`,
            priority: "HIGH",
            title,
            message,
            link: "/admin/loyalty",
            fields: [
                { label: "Trader", value: traderIdentifier },
                {
                    label: "Tier",
                    value: `Level ${params.level} (${params.tierName})`,
                },
                { label: "Reward", value: params.rewardTitle },
                ...(params.accountNumber
                    ? [
                          {
                              label: "Account",
                              value: `${params.broker || "MT5"} #${params.accountNumber}`,
                          },
                      ]
                    : []),
            ],
        });

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link: "/admin/loyalty",
            priority: NotificationPriority.HIGH,
            dedupeKey: `admin-loyalty-claim-${params.claimId}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfLoyaltyClaim"
        );
    } catch (error) {
        console.error("[notifyAdminsOfLoyaltyClaim error]:", error);
    }
}

interface NotifyContactMessageParams {
    messageId: string;
    senderName: string;
    senderEmail: string;
    subject: string;
}

/**
 * Sends in-app notification + Telegram alert when a visitor or trader
 * submits a Contact Message.
 */
export async function notifyAdminsOfContactMessage(
    params: NotifyContactMessageParams
) {
    try {
        const title = `New Contact Inquiry: ${params.subject.slice(0, 60)}`;
        const message = `${params.senderName} (${params.senderEmail}) sent a message via the Contact form.`;

        scheduleTelegramDispatch({
            eventKey: "contact_message",
            dedupeKey: `admin-contact-msg-${params.messageId}`,
            priority: "NORMAL",
            title,
            message,
            link: "/admin/messages",
            fields: [
                { label: "Sender", value: params.senderName },
                { label: "Email", value: params.senderEmail },
                { label: "Subject", value: params.subject },
            ],
        });

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link: "/admin/messages",
            priority: NotificationPriority.NORMAL,
            dedupeKey: `admin-contact-msg-${params.messageId}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfContactMessage"
        );
    } catch (error) {
        console.error("[notifyAdminsOfContactMessage error]:", error);
    }
}

interface NotifyFeedbackParams {
    feedbackId: string;
    userId: string;
    type: "BUG" | "FEATURE";
    message: string;
    pagePath?: string | null;
    userEmail?: string | null;
    userName?: string | null;
}

/**
 * Sends in-app notification + Telegram alert when a trader submits Feedback / Bug Report.
 */
export async function notifyAdminsOfFeedback(params: NotifyFeedbackParams) {
    try {
        const label = params.type === "BUG" ? "Bug Report" : "Feature Request";
        const preview =
            params.message.length > 80
                ? `${params.message.slice(0, 80)}…`
                : params.message;
        const traderIdentifier =
            params.userName || params.userEmail || "A trader";
        const cleanPagePath = params.pagePath?.trim() || null;
        const title = `New Feedback: ${label}`;
        const priority =
            params.type === "BUG"
                ? NotificationPriority.HIGH
                : NotificationPriority.NORMAL;

        scheduleTelegramDispatch({
            eventKey: "feedback",
            dedupeKey: `admin-feedback-${params.feedbackId}`,
            priority: params.type === "BUG" ? "HIGH" : "NORMAL",
            title,
            message: `${traderIdentifier}: ${preview}`,
            link: NOTIFICATION_ROUTES.FEEDBACK_ADMIN,
            fields: [
                { label: "Type", value: label },
                { label: "Trader", value: traderIdentifier },
                ...(params.userEmail
                    ? [{ label: "Email", value: params.userEmail }]
                    : []),
                ...(cleanPagePath
                    ? [{ label: "Page", value: cleanPagePath }]
                    : []),
                { label: "Message", value: params.message.slice(0, 240) },
            ],
        });

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.FEEDBACK_RECEIVED,
            title,
            message: preview,
            priority,
            link: NOTIFICATION_ROUTES.FEEDBACK_ADMIN,
            dedupeKey: `admin-feedback-${params.feedbackId}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfFeedback"
        );
    } catch (error) {
        console.error("[notifyAdminsOfFeedback error]:", error);
    }
}

interface NotifyCompetitionJoinParams {
    participantId: string;
    competitionId: string;
    competitionTitle: string;
    userId: string;
    userName?: string | null;
    userEmail?: string | null;
    accountNumber?: string | null;
    broker?: string | null;
}

/**
 * Sends in-app notification to all ADMIN users when a trader enrolls
 * an MT5 account into a Trading Competition / Sprint.
 */
export async function notifyAdminsOfCompetitionJoin(
    params: NotifyCompetitionJoinParams
) {
    try {
        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const traderIdentifier =
            params.userName || params.userEmail || "A trader";
        const accountLabel = params.accountNumber
            ? `${params.broker || "MT5"} #${params.accountNumber}`
            : params.broker || "MT5 account";
        const title = `Competition Entry: ${params.competitionTitle}`;
        const message = `${traderIdentifier} enrolled ${accountLabel} in ${params.competitionTitle}.`;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link: "/admin/competitions",
            priority: NotificationPriority.NORMAL,
            dedupeKey: `admin-comp-join-${params.participantId}-${params.accountNumber || "acc"}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfCompetitionJoin"
        );
    } catch (error) {
        console.error("[notifyAdminsOfCompetitionJoin error]:", error);
    }
}

interface NotifyExnessAutoApproveParams {
    userId: string;
    accountNumber: string;
    broker?: string | null;
    accountType?: string | null;
    userEmail?: string | null;
    userName?: string | null;
    partnerCode?: string | null;
    clientUid?: string | null;
    volumeLots?: number | string | null;
    rewardAmount?: number | string | null;
    licenseId?: string | null;
    vipRequestId?: string | null;
    sourceFlow?: "vip_request" | "license_request";
    triggeredBy?: "user_submit" | "admin_verify";
}

/**
 * Sends in-app notification + Telegram alert whenever a REAL Exness account
 * is verified via the Exness Partner API and auto-approved for Pro/EA access.
 */
export async function notifyAdminsOfExnessAutoApprove(
    params: NotifyExnessAutoApproveParams
) {
    try {
        const traderIdentifier =
            params.userName?.trim() || params.userEmail?.trim() || "A trader";
        const brokerLabel = params.broker?.trim() || "EXNESS";
        const accountTypeLabel = params.accountType?.trim() || "REAL";
        const partnerCode = params.partnerCode?.trim() || null;
        const clientUid = params.clientUid?.trim() || null;
        const volumeStr =
            params.volumeLots !== null &&
            params.volumeLots !== undefined &&
            String(params.volumeLots).trim() !== ""
                ? `${params.volumeLots} lots`
                : null;
        const rewardStr =
            params.rewardAmount !== null &&
            params.rewardAmount !== undefined &&
            String(params.rewardAmount).trim() !== ""
                ? `$${params.rewardAmount}`
                : null;

        const title = `Exness IB Auto-Approved: ${brokerLabel} (${params.accountNumber})`;
        const partnerPart = partnerCode ? ` · Partner: ${partnerCode}` : "";
        const volumePart = volumeStr ? ` · Volume: ${volumeStr}` : "";
        const rewardPart = rewardStr ? ` · Reward: ${rewardStr}` : "";
        const message = `${traderIdentifier} auto-approved on ${brokerLabel} #${params.accountNumber} (${accountTypeLabel})${partnerPart}${volumePart}${rewardPart}.`;
        const link =
            params.sourceFlow === "vip_request"
                ? `${NOTIFICATION_ROUTES.ADMIN_USERS}/${params.userId}?tab=vip-broker`
                : "/admin/trading-systems/accounts";
        const targetKey =
            params.vipRequestId || params.licenseId || params.accountNumber;

        const methodLabel =
            params.triggeredBy === "admin_verify"
                ? "Exness Partner API (Admin Verify)"
                : "Exness Partner API (Auto)";

        scheduleTelegramDispatch({
            eventKey:
                params.sourceFlow === "vip_request"
                    ? "vip_request"
                    : "license_request",
            dedupeKey: `admin-exness-auto-approve-${targetKey}`,
            priority: "HIGH",
            title,
            message,
            link,
            fields: [
                { label: "Method", value: methodLabel },
                { label: "Trader", value: traderIdentifier },
                ...(params.userEmail?.trim()
                    ? [{ label: "Email", value: params.userEmail.trim() }]
                    : []),
                { label: "Broker", value: brokerLabel },
                {
                    label: "Account",
                    value: `#${params.accountNumber} (${accountTypeLabel})`,
                },
                ...(partnerCode
                    ? [{ label: "Partner Code", value: partnerCode }]
                    : []),
                ...(clientUid
                    ? [{ label: "Client UID", value: clientUid }]
                    : []),
                ...(volumeStr ? [{ label: "Volume", value: volumeStr }] : []),
                ...(rewardStr ? [{ label: "Reward", value: rewardStr }] : []),
            ],
        });

        const admins = await prisma.profile.findMany({
            where: { role: "ADMIN" },
            select: { userId: true },
        });

        if (!admins.length) return;

        const notificationsData = admins.map((admin) => ({
            userId: admin.userId,
            type: NotificationType.ANNOUNCEMENT,
            title,
            message,
            link,
            priority: NotificationPriority.HIGH,
            dedupeKey: `admin-exness-auto-approve-${targetKey}-${admin.userId}`,
        }));

        await persistAdminNotifications(
            notificationsData,
            "notifyAdminsOfExnessAutoApprove"
        );
    } catch (error) {
        console.error("[notifyAdminsOfExnessAutoApprove error]:", error);
    }
}
