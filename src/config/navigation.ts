import {
    LayoutDashboard,
    BookOpen,
    Settings,
    LogOut,
    User as UserIcon,
    Wallet,
    GraduationCap,
    Trophy,
    Award,
    FileText,
    List,
    Users,
    Tag,
    MessageSquare,
    Bot,
    Download,
    BarChart3,
    AlertTriangle,
    FileSpreadsheet,
    Clock,
    Route,
    Bookmark,
    FolderTree,
    Quote,
    MoreHorizontal,
    ShieldAlert,
    MessageCircle,
    Crown,
    TrendingUp,
    UserCheck,
    ClipboardCheck,
    Target,
    HeartPulse,
    FileBarChart,
    Database,
    Mail,
    Bell,
    CloudSync,
} from "lucide-react";

export interface PublicMenuItem {
    name: string;
    shortName?: string;
    href: string;
    type: "link";
}

export interface AnalyticsTabItem {
    label: string;
    href: string;
}

export const ANALYTICS_TABS: AnalyticsTabItem[] = [
    { label: "Analytics", href: "/dashboard/analytics" },
    { label: "Sessions", href: "/dashboard/sessions" },
    { label: "Intelligence", href: "/dashboard/intelligence" },
    { label: "Reports", href: "/dashboard/reports" },
];

export const ADMIN_CONTENT_TABS: AnalyticsTabItem[] = [
    { label: "Articles", href: "/admin/articles" },
    { label: "Article Ops", href: "/admin/articles/ops" },
    { label: "Shortcuts", href: "/admin/articles/shortcuts" },
    { label: "Comments", href: "/admin/comments" },
    { label: "Taxonomy", href: "/admin/taxonomy" },
    { label: "Quotes", href: "/admin/quotes" },
];

export const menuItems: PublicMenuItem[] = [
    {
        name: "MT5 Systems",
        shortName: "Systems",
        href: "/trading-systems",
        type: "link",
    },
    {
        name: "Tools",
        href: "/tools",
        type: "link",
    },
    {
        name: "Trading Style",
        shortName: "Style",
        href: "/trading-style",
        type: "link",
    },
    {
        name: "Brokers",
        href: "/brokers",
        type: "link",
    },
    {
        name: "Community",
        href: "/community",
        type: "link",
    },
];

export type DashboardSidebarSection = "TRADING" | "GROWTH";

export const USER_SIDEBAR_SECTION_SLUGS: Record<
    DashboardSidebarSection,
    string
> = {
    TRADING: "trading",
    GROWTH: "growth",
};

export const dashboardMenuItems = [
    // --- TRADING ---
    {
        name: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        requiresTradeData: false,
        section: "TRADING" as DashboardSidebarSection,
    },
    {
        name: "Trading Accounts",
        href: "/dashboard/accounts",
        icon: Wallet,
        requiresTradeData: false,
        section: "TRADING" as DashboardSidebarSection,
    },
    {
        name: "Trading Journal",
        href: "/dashboard/journal",
        icon: FileText,
        requiresTradeData: true,
        section: "TRADING" as DashboardSidebarSection,
    },
    {
        name: "Strategies",
        href: "/dashboard/strategies",
        icon: Route,
        requiresTradeData: false,
        section: "TRADING" as DashboardSidebarSection,
    },
    {
        name: "Analytics Hub",
        href: "/dashboard/analytics",
        icon: BarChart3,
        requiresTradeData: true,
        section: "TRADING" as DashboardSidebarSection,
    },

    // --- GROWTH ---
    {
        name: "Academy",
        href: "/dashboard/academy",
        icon: GraduationCap,
        requiresTradeData: false,
        featureFlag: "feature_academy",
        section: "GROWTH" as DashboardSidebarSection,
    },
    {
        name: "Leaderboard",
        href: "/dashboard/leaderboard",
        icon: Trophy,
        requiresTradeData: false,
        section: "GROWTH" as DashboardSidebarSection,
    },
    {
        name: "MT5 Systems & EAs",
        href: "/dashboard/trading-systems",
        icon: Bot,
        requiresTradeData: false,
        section: "GROWTH" as DashboardSidebarSection,
    },
    {
        name: "Loyalty & Rewards",
        href: "/dashboard/loyalty",
        icon: Award,
        requiresTradeData: false,
        featureFlag: "feature_loyalty",
        section: "GROWTH" as DashboardSidebarSection,
    },
];

export const adminMenuItems = [
    // --- (No label — first item) ---
    { name: "Overview", href: "/admin", icon: LayoutDashboard },

    // --- MONITORING & AI ---
    {
        name: "AI Gateway",
        href: "/admin/ai",
        icon: Bot,
    },

    {
        name: "Monitoring",
        href: "#",
        icon: HeartPulse,
        items: [
            { name: "Release Health", href: "/admin/release-health" },
            { name: "Reports", href: "/admin/reports" },
            { name: "Analytics", href: "/admin/analytics" },
            { name: "Security", href: "/admin/security" },
        ],
    },

    // --- CONTENT ---
    {
        name: "Content",
        href: "/admin/articles",
        icon: FileText,
    },

    // --- EDUCATION ---
    { name: "Academy", href: "/admin/academy", icon: GraduationCap },

    // --- IB & VIP ---
    {
        name: "IB & VIP",
        href: "#",
        icon: Users,
        items: [
            { name: "IB Overview", href: "/admin/ib" },
            { name: "VIP Pipeline", href: "/admin/ib/pipeline" },
            { name: "Trader Monitor", href: "/admin/ib/traders" },
            { name: "Trader Behavior", href: "/admin/users/behavior" },
            { name: "Competitions", href: "/admin/competitions" },
            { name: "Loyalty & Rewards", href: "/admin/loyalty" },
        ],
    },

    // --- SYSTEM ---
    {
        name: "System",
        href: "#",
        icon: Settings,
        items: [
            { name: "Trading Systems", href: "/admin/trading-systems" },
            { name: "Cloud Sync Logs", href: "/admin/cloud-sync-logs" },
            { name: "Users", href: "/admin/users" },
            { name: "Broadcasts", href: "/admin/notifications" },
            { name: "Email Campaigns", href: "/admin/email-campaigns" },
            { name: "Feedback", href: "/admin/feedback" },
            { name: "Messages", href: "/admin/messages" },
            { name: "Settings", href: "/admin/settings" },
            { name: "Email Lab", href: "/admin/email-lab" },
            { name: "Notification Lab", href: "/admin/notification-lab" },
        ],
    },
];

// Mobile bottom tab bar groups (first 3 groups + "More" for remainder)
export const dashboardMenuGroups = [
    {
        label: "Dashboard",
        icon: LayoutDashboard,
        items: [
            { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
            {
                name: "Trading Accounts",
                href: "/dashboard/accounts",
                icon: Wallet,
            },
        ],
    },
    {
        label: "Journal",
        icon: FileText,
        items: [
            {
                name: "Trading Journal",
                href: "/dashboard/journal",
                icon: FileText,
            },
            { name: "Strategies", href: "/dashboard/strategies", icon: Route },
        ],
    },
    {
        label: "Analytics",
        icon: BarChart3,
        items: [
            {
                name: "Analytics Hub",
                href: "/dashboard/analytics",
                icon: BarChart3,
            },
        ],
    },
    {
        label: "More",
        icon: MoreHorizontal,
        items: [
            {
                name: "Academy",
                href: "/dashboard/academy",
                icon: GraduationCap,
                featureFlag: "feature_academy",
            },
            {
                name: "Leaderboard",
                href: "/dashboard/leaderboard",
                icon: Trophy,
            },
            {
                name: "MT5 Systems & EAs",
                href: "/dashboard/trading-systems",
                icon: Bot,
            },
            {
                name: "Loyalty & Rewards",
                href: "/dashboard/loyalty",
                icon: Award,
                featureFlag: "feature_loyalty",
            },
            {
                name: "User Guide",
                href: "/dashboard/guide",
                icon: BookOpen,
            },
        ],
    },
];

// Admin mobile bottom tab bar groups
export const adminMenuGroups = [
    {
        label: "Monitor",
        icon: LayoutDashboard,
        items: [
            { name: "Overview", href: "/admin", icon: LayoutDashboard },
            { name: "AI Gateway", href: "/admin/ai", icon: Bot },
            {
                name: "Release Health",
                href: "/admin/release-health",
                icon: HeartPulse,
            },
            { name: "Reports", href: "/admin/reports", icon: FileBarChart },
            { name: "Analytics", href: "/admin/analytics", icon: BarChart3 },
            { name: "Security", href: "/admin/security", icon: ShieldAlert },
        ],
    },
    {
        label: "Content",
        icon: FileText,
        items: [
            { name: "Articles", href: "/admin/articles", icon: FileText },
            {
                name: "Article Ops",
                href: "/admin/articles/ops",
                icon: ClipboardCheck,
            },
            {
                name: "Shortcuts",
                href: "/admin/articles/shortcuts",
                icon: Bookmark,
            },
            { name: "Comments", href: "/admin/comments", icon: MessageSquare },
            { name: "Taxonomy", href: "/admin/taxonomy", icon: FolderTree },
            { name: "Quotes", href: "/admin/quotes", icon: Quote },
        ],
    },
    {
        label: "IB",
        icon: Users,
        items: [
            { name: "IB Overview", href: "/admin/ib", icon: TrendingUp },
            { name: "VIP Pipeline", href: "/admin/ib/pipeline", icon: Crown },
            {
                name: "Trader Monitor",
                href: "/admin/ib/traders",
                icon: UserCheck,
            },
            {
                name: "Trader Behavior",
                href: "/admin/users/behavior",
                icon: Target,
            },
            { name: "Competitions", href: "/admin/competitions", icon: Trophy },
            { name: "Loyalty & Rewards", href: "/admin/loyalty", icon: Award },
            { name: "Users", href: "/admin/users", icon: Users },
        ],
    },
    {
        label: "More",
        icon: MoreHorizontal,
        items: [
            { name: "Academy", href: "/admin/academy", icon: GraduationCap },
            { name: "Trading Systems", href: "/admin/trading-systems", icon: Bot },
            {
                name: "Cloud Sync Logs",
                href: "/admin/cloud-sync-logs",
                icon: CloudSync,
            },
            { name: "Broadcasts", href: "/admin/notifications", icon: MessageCircle },
            { name: "Email Campaigns", href: "/admin/email-campaigns", icon: Mail },
            { name: "Feedback", href: "/admin/feedback", icon: MessageSquare },
            { name: "Messages", href: "/admin/messages", icon: Mail },
            { name: "Settings", href: "/admin/settings", icon: Settings },
            { name: "Email Lab", href: "/admin/email-lab", icon: Mail },
            {
                name: "Notification Lab",
                href: "/admin/notification-lab",
                icon: Bell,
            },
        ],
    },
];
