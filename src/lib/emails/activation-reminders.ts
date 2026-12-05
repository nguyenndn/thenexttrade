/**
 * Email templates builder for onboarding activation reminders
 */
import {
    buildUnifiedEmailHtml,
    GOLD_CTA_BUTTON_STYLE,
} from "../services/email.service";
import { escapeHtml } from "../sanitize";

export type ActivationReminderType =
    | "NO_ACCOUNT_24H"
    | "NO_FIRST_DATA_24H"
    | "STILL_NO_FIRST_VALUE_72H"
    | "MOBILE_SYNC_FALLBACK";

/**
 * Returns subject line based on reminder type
 */
export function buildActivationEmailSubject(
    type: ActivationReminderType
): string {
    switch (type) {
        case "NO_ACCOUNT_24H":
            return "Complete your TheNextTrade setup";
        case "NO_FIRST_DATA_24H":
            return "Dashboard is waiting: Sync your first trade";
        case "STILL_NO_FIRST_VALUE_72H":
            return "Activate your live trading analytics";
        case "MOBILE_SYNC_FALLBACK":
            return "Finish your MT5 Auto-Sync setup on desktop";
    }
}

/**
 * Builds HTML template for transactional emails
 */
export function buildActivationEmailHtml(
    type: ActivationReminderType,
    name: string | null,
    preferredSyncMethod: "EA_SYNC" | "MANUAL",
    link: string
): string {
    const userName = escapeHtml(name || "Trader");
    const safeLink = /^https?:\/\//i.test(link.trim()) || link.trim().startsWith("/")
        ? link.trim().replace(/["'<>\\\r\n]/g, "")
        : "https://thenexttrade.app/dashboard";
    const appUrl =
        safeLink.split("/dashboard")[0] ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "https://thenexttrade.app";
    const btnStyles = `${GOLD_CTA_BUTTON_STYLE} margin: 16px 0;`;

    let bodyHtml = "";

    if (type === "NO_ACCOUNT_24H") {
        bodyHtml = `
 <p>Hi ${userName},</p>
 <p>Your TheNextTrade journal is ready, and you can connect your MT5 account in 60 seconds using <strong>1-Click Cloud Sync</strong>.</p>
 <p>Cloud Sync only uses your <strong>read-only MT5 Investor Password</strong> — it cannot place trades, modify orders, or withdraw funds, and works on both mobile and desktop.</p>
 <p style="text-align: center; margin: 24px 0;">
 <a href="${safeLink}" style="${btnStyles}">Connect MT5 Read-Only</a>
 </p>
 <p>Once connected, your trade history, drawdown telemetry, and session edge metrics update automatically.</p>
 `;
    } else if (type === "NO_FIRST_DATA_24H") {
        const isManual = preferredSyncMethod === "MANUAL";
        const bodyLead = isManual
            ? "Your account is linked! Log your first closed trade manually so we can start tracking your discipline, session performance, and R-multiple stats."
            : "Your MT5 account is linked! Run a quick <strong>Cloud Sync</strong> with your read-only Investor Password (or sync from MT5) to pull in your closed trades automatically.";

        bodyHtml = `
 <p>Hi ${userName},</p>
 <p>${bodyLead}</p>
 <p>As soon as your first trades are imported, you will see your profit factor, worst drawdown windows, and weekly review breakdown.</p>
 <p style="text-align: center; margin: 24px 0;">
 <a href="${safeLink}" style="${btnStyles}">${isManual ? "Log Your First Trade" : "Sync Your MT5 Trades"}</a>
 </p>
 `;
    } else if (type === "STILL_NO_FIRST_VALUE_72H") {
        bodyHtml = `
 <p>Hi ${userName},</p>
 <p>Your account still has no synced trades yet. Connect your MT5 account via <strong>read-only Cloud Sync</strong> (takes 60 seconds using your Investor Password — zero trading or withdrawal permissions) to find out which sessions and habits are costing you money:</p>
 <ul style="padding-left: 20px; margin: 16px 0; color: #374151;">
 <li style="margin-bottom: 8px;"><strong>Behavioral Leak Radar</strong>: Spot revenge trades, over-sizing, and early exits costing you R.</li>
 <li style="margin-bottom: 8px;"><strong>Session &amp; Pair Breakdown</strong>: See exact P&amp;L across London, New York, and Asian sessions.</li>
 <li style="margin-bottom: 8px;"><strong>Sunday Weekly Reviews</strong>: A focused performance recap and next-week priority every Sunday.</li>
 </ul>
 <p>No card required — connect your MT5 Investor Password or log a trade in less than a minute.</p>
 <p style="text-align: center; margin: 24px 0;">
 <a href="${safeLink}" style="${btnStyles}">Connect via Cloud Sync</a>
 </p>
 `;
    } else if (type === "MOBILE_SYNC_FALLBACK") {
        bodyHtml = `
 <p>Hi ${userName},</p>
 <p>You do not have to wait for a desktop computer to sync your MT5 history.</p>
 <p>You can connect right now from your phone using <strong>1-Click Cloud Sync</strong> with your <strong>read-only MT5 Investor Password</strong> (no trading or withdrawal access).</p>
 <p style="text-align: center; margin: 24px 0;">
 <a href="${safeLink}" style="${btnStyles}">Connect Cloud Sync Now</a>
 </p>
 <p style="margin-top: 16px;">If you also want live trade execution utilities, you can install the Trade Manager EA later on a Windows Desktop or VPS.</p>
 `;
    }

    return buildUnifiedEmailHtml({
        subject: buildActivationEmailSubject(type),
        bodyHtml,
        appUrl,
    });
}

/**
 * Builds plain text version for email fallback
 */
export function buildActivationEmailText(
    type: ActivationReminderType,
    name: string | null,
    preferredSyncMethod: "EA_SYNC" | "MANUAL",
    link: string
): string {
    const userName = name || "Trader";

    if (type === "NO_ACCOUNT_24H") {
        return [
            `Hi ${userName},`,
            "",
            "Your TheNextTrade journal is ready, and you can connect your MT5 account in 60 seconds using 1-Click Cloud Sync.",
            "Cloud Sync only uses your read-only MT5 Investor Password (it cannot place trades or withdraw funds) and works on mobile and desktop.",
            "",
            `Connect MT5 Read-Only: ${link}`,
            "",
            "Once connected, your trade history, drawdown telemetry, and session edge metrics update automatically.",
        ].join("\n");
    } else if (type === "NO_FIRST_DATA_24H") {
        const isManual = preferredSyncMethod === "MANUAL";
        return [
            `Hi ${userName},`,
            "",
            isManual
                ? "Your account is linked! Log your first closed trade manually to start tracking discipline, session performance, and R-multiple stats."
                : "Your MT5 account is linked! Run a quick Cloud Sync with your read-only Investor Password to pull in your closed trades automatically.",
            "",
            `${isManual ? "Log Your First Trade" : "Sync Your MT5 Trades"}: ${link}`,
        ].join("\n");
    } else if (type === "STILL_NO_FIRST_VALUE_72H") {
        return [
            `Hi ${userName},`,
            "",
            "Your account still has no synced trades yet. Connect your MT5 account via read-only Cloud Sync (takes 60 seconds using your Investor Password — zero trading permissions):",
            "- Behavioral Leak Radar: Spot revenge trades and early exits costing you R.",
            "- Session & Pair Breakdown: See P&L across London, New York, and Asian sessions.",
            "- Sunday Weekly Reviews: A focused performance recap and next-week priority every Sunday.",
            "",
            `Connect via Cloud Sync: ${link}`,
        ].join("\n");
    } else if (type === "MOBILE_SYNC_FALLBACK") {
        return [
            `Hi ${userName},`,
            "",
            "You do not have to wait for a desktop computer to sync your MT5 history.",
            "Connect right now from your phone using 1-Click Cloud Sync with your read-only MT5 Investor Password (no trading or withdrawal access).",
            "",
            `Connect Cloud Sync Now: ${link}`,
            "",
            "If you also want live trade execution utilities, you can install the Trade Manager EA later on a Windows Desktop or VPS.",
        ].join("\n");
    }

    return "";
}
