/**
 * Welcome Email Templates
 *
 * Defines the welcome email sequence for new users (D0, D1, D3).
 * Actual sending is handled by:
 *   - D0: onboarding.server.ts (on completion)
 *   - D1/D3: activation-reminders cron job
 *
 * Both use sendEmail() from email.service.ts (Resend SMTP).
 */

export interface WelcomeEmailTemplate {
    id: string;
    subject: string;
    triggerAfterHours: number;
    /** Only send if user has no trade data */
    requiresNoTrades: boolean;
    body: {
        headline: string;
        preheader: string;
        bodyText: string;
        ctaText: string;
        ctaHref: string;
    };
}


/**
 * D0: Sent immediately after registration completes
 */
export const WELCOME_EMAIL_D0: WelcomeEmailTemplate = {
    id: "welcome_d0",
    subject: "Welcome to TheNextTrade — Your 7-Day Partner Pro Trial Is Active",
    triggerAfterHours: 0,
    requiresNoTrades: false,
    body: {
        headline: "Welcome to TheNextTrade — Your 7-Day Pro Trial Is Live",
        preheader:
            "Your trading journal and 7-day Partner Pro trial are active right now.",
        bodyText:
            "You now have full access to a 7-day free Partner Pro trial — no card required — so you can test every analytics and execution workflow with real MT5 trade data.\n\nHere are your first 3 steps:\n\n1. Connect your MT5 account via 1-Click Cloud Sync (read-only Investor Password) or Trade Manager EA\n2. Configure your daily drawdown and risk limits\n3. Sync or log your first trade to activate Session Analytics & Weekly Reviews",
        ctaText: "Open Your Dashboard →",
        ctaHref: "/dashboard",
    },
};

/**
 * D1: Sent 24h after registration IF user hasn't logged any trades
 */
export const WELCOME_EMAIL_D1: WelcomeEmailTemplate = {
    id: "welcome_d1",
    subject: "Connect your MT5 account in 60 seconds",
    triggerAfterHours: 24,
    requiresNoTrades: true,
    body: {
        headline: "Your journal is ready for read-only MT5 sync",
        preheader:
            "Connect via Cloud Sync with your read-only MT5 Investor Password.",
        bodyText:
            "Quick reminder — your TheNextTrade journal is ready.\n\nThe fastest way to start is 1-Click Cloud Sync using your read-only MT5 Investor Password (cannot place trades or withdraw funds). Once linked, your closed trades sync automatically on mobile and desktop.\n\nYou can also log trades manually inside the Trading Journal.",
        ctaText: "Connect MT5 Read-Only →",
        ctaHref: "/dashboard/accounts",
    },
};

/**
 * D3: Sent 72h after registration IF user still hasn't logged any trades
 */
export const WELCOME_EMAIL_D3: WelcomeEmailTemplate = {
    id: "welcome_d3",
    subject: "Find your biggest trading leak in 60 seconds",
    triggerAfterHours: 72,
    requiresNoTrades: true,
    body: {
        headline: "See which habits and sessions cost you money",
        preheader:
            "Session P&L, Behavioral Leak Radar, and Sunday Weekly Reviews — unlocked with your first synced trade.",
        bodyText:
            "After syncing your first trades read-only, your dashboard unlocks:\n\n• Session P&L across London, New York, and Asian windows\n• Behavioral Leak Radar showing revenge sizing and early exits\n• Drawdown and rule-compliance tracking\n• Sunday Weekly Reviews with 1 concrete priority for next week\n\nConnect via 1-Click Cloud Sync (read-only Investor Password) or log a single trade manually.",
        ctaText: "Sync First Trades →",
        ctaHref: "/dashboard/accounts?setup=sync",
    },
};
