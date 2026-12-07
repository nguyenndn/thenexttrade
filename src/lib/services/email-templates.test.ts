import { describe, it, expect } from "vitest";
import {
    buildEALicenseEmailHtml,
    buildEAUpdateEmailHtml,
    buildAcademyCertificateEmailHtml,
    buildMilestoneAchievementEmailHtml,
    buildUnifiedEmailHtml,
    buildReportEmailHtml,
    buildReportEmailText,
    buildNudgeEmailHtml,
    buildSignupOtpEmailHtml,
    buildResendOtpEmailHtml,
    buildMagicLinkEmailHtml,
    buildForgotPasswordEmailHtml,
    buildAdminResetPasswordEmailHtml,
    buildVipTrialEndingSoonEmailHtml,
    buildVipTrialEndedEmailHtml,
    buildVipInactivityWarningEmailHtml,
    buildVipPolicyPausedEmailHtml,
    buildVipFundingGraceEmailHtml,
} from "./email.service";
import {
    buildActivationEmailHtml,
    buildActivationEmailText,
} from "../emails/activation-reminders";
import {
    getSampleEALicenseData,
    getSampleEAUpdateData,
    getSampleAcademyCertificateData,
    getSampleMilestoneData,
    getSampleReportEmailData,
    getSampleSignupOtpData,
    getSampleResendOtpData,
    getSampleMagicLinkData,
    getSampleForgotPasswordData,
    getSampleAdminResetData,
    getSampleVipTrialEndingSoonData,
    getSampleVipTrialEndedData,
    getSampleVipInactivityWarningData,
    getSampleVipPolicyPausedData,
    getSampleVipFundingGraceData,
} from "../email-lab/sample-data";

describe("Email Templates & Builder Service", () => {
    it("renders EA Account Approval email with approved MT5 account and no per-account license key", () => {
        const data = getSampleEALicenseData();
        const html = buildEALicenseEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain("logo_thenexttrade_brain.png");
        expect(html).toContain('TheNext<span style="color:#F59E0B;">Trade</span>');
        expect(html).not.toContain(">THENEXTTRADE<");
        expect(html).toContain(data.mt5Account);
        expect(html).toContain(data.downloadUrl);
        expect(html).toContain("Approved MT5 Account");
        expect(html).toContain("no license key");
        expect(html).toContain("Sync Key");
        expect(html).not.toContain("Lifetime License Key");
        expect(html).toContain("#F59E0B");
        expect(html).toContain("#D97706");
        expect(html).toContain("#FFFBEB");
        expect(html).toContain("border: 1.5px dashed #F59E0B");
        expect(html).not.toContain(">🔑</div>");
    });

    it("renders EA Version Update email with release highlights", () => {
        const data = getSampleEAUpdateData();
        const html = buildEAUpdateEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain(data.version);
        expect(html).toContain(data.eaName);
        expect(html).toContain("What's New");
        expect(html).toContain(data.downloadUrl);
    });

    it("renders Academy Certificate email with graduate name and cert ID", () => {
        const data = getSampleAcademyCertificateData();
        const html = buildAcademyCertificateEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain(data.userName);
        expect(html).toContain(data.certificateId);
        expect(html).toContain(data.pathwayName);
        expect(html).toContain("Congratulations, Graduate!");
    });

    it("renders Milestone Achievement email with badge details", () => {
        const data = getSampleMilestoneData();
        const html = buildMilestoneAchievementEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain(data.userName);
        expect(html).toContain(data.milestoneTitle);
        expect(html).toContain(data.badgeName);
        expect(html).toContain("New Milestone Unlocked!");
    });

    it("renders Weekly Report email with performance metrics", () => {
        const data = getSampleReportEmailData("WEEKLY");
        const html = buildReportEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain(data.userName);
        expect(html).toContain(data.periodLabel);
        expect(html).toContain("Win Rate");
    });

    it("renders No-Trades Nudge email with discipline reminder", () => {
        const html = buildNudgeEmailHtml("Alex Trader", "WEEKLY");

        expect(html).toContain("TheNextTrade");
        expect(html).toContain("Alex Trader");
        expect(html).toContain("No Trades This Week");
        expect(html).toContain("Open Trading Journal");
    });

    it("renders Signup OTP email with 8-digit verification code", () => {
        const data = getSampleSignupOtpData();
        const html = buildSignupOtpEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain(data.otpCode);
        expect(html).toContain("Verify Your Email Address");
        expect(html).toContain("Your 8-Digit Verification Code");
        expect(html).toContain(data.confirmUrl);
        expect(html).not.toContain(">✉️</div>");
    });

    it("renders Resend OTP email with replacement code", () => {
        const data = getSampleResendOtpData();
        const html = buildResendOtpEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain(data.otpCode);
        expect(html).toContain("Your New Verification Code");
        expect(html).toContain("New 8-Digit Code");
    });

    it("renders Magic Link email with 1-click action link", () => {
        const data = getSampleMagicLinkData();
        const html = buildMagicLinkEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain("Your Magic Sign-In Link");
        expect(html).toContain(data.magicLinkUrl);
    });

    it("renders Forgot Password email with security token link", () => {
        const data = getSampleForgotPasswordData();
        const html = buildForgotPasswordEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain("Reset Your Password");
        expect(html).toContain(data.resetUrl);
    });

    it("renders Admin Reset Password email with admin signature", () => {
        const data = getSampleAdminResetData();
        const html = buildAdminResetPasswordEmailHtml(data);

        expect(html).toContain("TheNextTrade");
        expect(html).toContain(data.adminName);
        expect(html).toContain("Password Recovery from Admin");
        expect(html).toContain(data.resetUrl);
    });

    it("builds Unified Email wrapper with preheader and responsive container", () => {
        const html = buildUnifiedEmailHtml({
            subject: "Test Subject",
            preheader: "Test Preheader",
            bodyHtml: "<p>Hello World</p>",
        });

        expect(html).toContain("<!DOCTYPE html>");
        expect(html).toContain("Test Preheader");
        expect(html).toContain("TheNextTrade");
        expect(html).toContain("<p>Hello World</p>");
        expect(html).toContain("Manage Preferences");
        expect(html).toContain("<!--[if (gte mso 9)|(IE)]>");
        expect(html).not.toContain("Breek");
    });

    // ─── VIP Lifecycle Email Template Tests ──────────────────────────────────

    it("renders VIP Trial Ending Soon email with countdown and benefit highlights", () => {
        const data = getSampleVipTrialEndingSoonData();
        const html = buildVipTrialEndingSoonEmailHtml(data);

        expect(html).toContain("Your 7-Day VIP Trial Ends Soon");
        expect(html).toContain(data.userName);
        expect(html).toContain(data.trialEndsAt);
        expect(html).toContain("AI Discipline Coaching");
        expect(html).toContain("Vantage, Exness, VTMarkets, or Ultima Markets");
        expect(html).toContain("Connect Funded Account");
    });

    it("renders VIP Trial Ended email with free plan summary & restore CTA", () => {
        const data = getSampleVipTrialEndedData();
        const html = buildVipTrialEndedEmailHtml(data);

        expect(html).toContain("Your VIP Trial Has Ended");
        expect(html).toContain(data.userName);
        expect(html).toContain("Free Plan");
        expect(html).toContain("Restore VIP Pro Access");
    });

    it("renders VIP Inactivity Warning email with days inactive & warning badge", () => {
        const data = getSampleVipInactivityWarningData();
        const html = buildVipInactivityWarningEmailHtml(data);

        expect(html).toContain(`No Trades Recorded in ${data.daysInactive} Days`);
        expect(html).toContain(data.userName);
        expect(html).toContain(`${data.daysRemainingBeforePause} days`);
        expect(html).toContain("Open Trading Dashboard");
    });

    it("renders VIP Policy Paused email with explanation and 0s auto-restore guide", () => {
        const data = getSampleVipPolicyPausedData();
        const html = buildVipPolicyPausedEmailHtml(data);

        expect(html).toContain("Your VIP Access is Temporarily Paused");
        expect(html).toContain(data.userName);
        expect(html).toContain(data.reason);
        expect(html).toContain("Instant 0-Second Auto-Restore");
        expect(html).toContain("View Account Status");
    });

    it("renders VIP Funding Grace email with $200 balance reminder & deadline", () => {
        const data = getSampleVipFundingGraceData();
        const html = buildVipFundingGraceEmailHtml(data);

        expect(html).toContain("Action Required: Top Up to Maintain VIP");
        expect(html).toContain(data.userName);
        expect(html).toContain(data.accountNumber);
        expect(html).toContain(data.broker);
        expect(html).toContain(data.graceDeadline);
        expect(html).toContain("Manage Trading Accounts");
    });

    it("renders Report email with signed USD formatting, Best/Worst Trade, Session Breakdown, and leak focus", () => {
        const monthlyData = getSampleReportEmailData("MONTHLY");
        const html = buildReportEmailHtml(monthlyData);
        const text = buildReportEmailText(monthlyData);

        expect(html).toContain("-$185");
        expect(html).not.toContain("$-185");
        expect(html).toContain("Best Trade");
        expect(html).toContain("Worst Trade");
        expect(html).toContain("Session Breakdown");
        expect(html).toContain("Asian");
        expect(html).toContain("Focus for Next Week");
        expect(html).toContain("Priority Fix: Overtrading");

        expect(text).toContain("Net P&L: -$185");
        expect(text).toContain("Session Breakdown:");
        expect(text).toContain("Priority Fix: Overtrading");

        const noMistakesHtml = buildReportEmailHtml({
            ...monthlyData,
            topMistakes: [],
        });
        expect(noMistakesHtml).toContain("Session Leak: Asian");
        expect(noMistakesHtml).not.toContain("Recurring Mistakes");
    });

    it("renders Activation Reminder emails with read-only Investor Password trust messaging and no clichés", () => {
        const noAccountHtml = buildActivationEmailHtml(
            "NO_ACCOUNT_24H",
            "Minh",
            "EA_SYNC",
            "https://thenexttrade.app/dashboard/accounts"
        );
        const noAccountText = buildActivationEmailText(
            "NO_ACCOUNT_24H",
            "Minh",
            "EA_SYNC",
            "https://thenexttrade.app/dashboard/accounts"
        );

        expect(noAccountHtml).toContain("Investor Password");
        expect(noAccountHtml).toContain("Cloud Sync");
        expect(noAccountHtml.toLowerCase()).not.toContain("command center");
        expect(noAccountText).toContain("read-only MT5 Investor Password");
        expect(noAccountText.toLowerCase()).not.toContain("command center");

        const mobileHtml = buildActivationEmailHtml(
            "MOBILE_SYNC_FALLBACK",
            "Minh",
            "EA_SYNC",
            "https://thenexttrade.app/dashboard/accounts?setup=sync"
        );
        expect(mobileHtml).toContain("Cloud Sync");
        expect(mobileHtml).toContain("Investor Password");
    });
});


