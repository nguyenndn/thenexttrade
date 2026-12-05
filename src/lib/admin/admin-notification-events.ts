export type AdminTelegramEventKey =
    | "new_user"
    | "new_trading_account"
    | "vip_request"
    | "license_request"
    | "loyalty_claim"
    | "contact_message"
    | "feedback"
    | "sync_failure";

export type AdminTelegramEventMap = Record<AdminTelegramEventKey, boolean>;

export type AdminEventPriority = "NORMAL" | "HIGH" | "URGENT";

export interface AdminNotificationEventMeta {
    key: AdminTelegramEventKey;
    label: string;
    description: string;
    category: "growth" | "revenue" | "support" | "ops";
    defaultPriority: AdminEventPriority;
    adminPath: string;
    sampleSummary: string;
}

export const DEFAULT_TELEGRAM_EVENTS: AdminTelegramEventMap = {
    new_user: true,
    new_trading_account: true,
    vip_request: true,
    license_request: true,
    loyalty_claim: true,
    contact_message: true,
    feedback: true,
    sync_failure: true,
};

export const ADMIN_NOTIFICATION_EVENTS: AdminNotificationEventMeta[] = [
    {
        key: "new_user",
        label: "New User Registration",
        description:
            "Triggered once when a trader completes account registration via Email OTP or Magic Link.",
        category: "growth",
        defaultPriority: "NORMAL",
        adminPath: "/admin/users",
        sampleSummary: "Trader: Nguyen Van A (trader@example.com) · Method: Email OTP",
    },
    {
        key: "new_trading_account",
        label: "New Trading Account",
        description:
            "Triggered when a trader connects a Free, Partner Pro, or API MT5 account.",
        category: "growth",
        defaultPriority: "NORMAL",
        adminPath: "/admin/users",
        sampleSummary: "Broker: Exness · Account: #452022125 · Server: Exness-MT5Real48",
    },
    {
        key: "vip_request",
        label: "VIP / Partner Pro Request",
        description:
            "Triggered when a trader submits an IB Partner Pro verification or upgrade request.",
        category: "revenue",
        defaultPriority: "HIGH",
        adminPath: "/admin/ib/pipeline",
        sampleSummary: "Broker: VantageMarkets · Account: #8891204 · Balance: $1,250",
    },
    {
        key: "license_request",
        label: "EA License Request",
        description:
            "Triggered when a trader submits or re-opens an automated EA license approval request.",
        category: "revenue",
        defaultPriority: "HIGH",
        adminPath: "/admin/trading-systems/accounts",
        sampleSummary: "Broker: Exness · Account: #452022125 · Status: Pending Review",
    },
    {
        key: "loyalty_claim",
        label: "Loyalty USDT Claim",
        description:
            "Triggered when a trader claims a milestone USDT reward requiring payout approval.",
        category: "revenue",
        defaultPriority: "HIGH",
        adminPath: "/admin/loyalty",
        sampleSummary: "Level 3 (Gold) · Reward: $100 USDT · Exness #452022125",
    },
    {
        key: "contact_message",
        label: "Contact Inquiry",
        description:
            "Triggered when a visitor or trader submits a message through the Contact form.",
        category: "support",
        defaultPriority: "NORMAL",
        adminPath: "/admin/messages",
        sampleSummary: "From: Minho Tran (minho@example.com) · Subject: IB Transfer Question",
    },
    {
        key: "feedback",
        label: "Feedback & Bug Report",
        description:
            "Triggered when a logged-in trader reports a bug or submits a feature request.",
        category: "support",
        defaultPriority: "NORMAL",
        adminPath: "/admin/feedback",
        sampleSummary: "Type: Bug Report · Message: Sync chart tooltip overlaps on mobile",
    },
    {
        key: "sync_failure",
        label: "Cloud Sync 5x Failure",
        description:
            "Urgent alert when Cloud Sync fails 5 consecutive MT5 handshake attempts.",
        category: "ops",
        defaultPriority: "URGENT",
        adminPath: "/admin/cloud-sync-logs",
        sampleSummary: "Exness #452022125 (Exness-MT5Real48) · Reason: Handshake timeout",
    },
];

export const ADMIN_TELEGRAM_EVENT_KEYS: AdminTelegramEventKey[] =
    ADMIN_NOTIFICATION_EVENTS.map((e) => e.key);

export function isAdminTelegramEventKey(
    value: string
): value is AdminTelegramEventKey {
    return (ADMIN_TELEGRAM_EVENT_KEYS as string[]).includes(value);
}

export function mergeTelegramEvents(raw: unknown): AdminTelegramEventMap {
    const merged: AdminTelegramEventMap = { ...DEFAULT_TELEGRAM_EVENTS };
    if (!raw || typeof raw !== "object") {
        return merged;
    }

    const record = raw as Record<string, unknown>;
    for (const key of ADMIN_TELEGRAM_EVENT_KEYS) {
        if (typeof record[key] === "boolean") {
            merged[key] = record[key] as boolean;
        }
    }
    return merged;
}
