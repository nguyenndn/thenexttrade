import partnersData from "@/config/partners.json";

export interface BrokerLogoConfig {
    name: string;
    logo: string;
    color: string;
}

export const BROKERS: Record<
    string,
    {
        name: string;
        logo: string;
        ibDashboardUrl: string;
        color: string;
    }
> = {
    EXNESS: {
        name: "Exness",
        logo: "/images/brokers/exness.png",
        ibDashboardUrl: "https://my.exness.com/pa/",
        color: "#FFD700",
    },
    VANTAGE: {
        name: "Vantage",
        logo: "/images/brokers/vantage.png",
        ibDashboardUrl: "https://portal.vantagemarkets.com/",
        color: "#1E90FF",
    },
    VTMARKETS: {
        name: "VTmarkets",
        logo: "/images/brokers/vtmarkets.png",
        ibDashboardUrl: "https://portal.vtmarkets.com/",
        color: "#00CED1",
    },
};

interface PartnerLogoEntry {
    active?: boolean;
    name: string;
    logo?: string;
}

const DEFAULT_PARTNER_FALLBACK_COLOR = "#64748b";

function normalizeCompact(val: string): string {
    return val.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const RAW_PARTNER_ITEMS: PartnerLogoEntry[] = [
    ...(partnersData.brokers?.items ?? []),
    ...(partnersData.cryptoExchanges?.items ?? []),
];

const ACTIVE_PARTNER_ITEMS: PartnerLogoEntry[] = RAW_PARTNER_ITEMS.filter(
    (item) => item.active !== false && Boolean(item.logo)
);

/**
 * Resolves a broker's logo metadata from the core `BROKERS` map first, then
 * falls back to active CFD brokers and crypto exchanges shown on `/brokers`.
 */
export function resolveBrokerLogoConfig(
    broker: string | null | undefined
): BrokerLogoConfig | null {
    const trimmed = (broker || "").trim();
    if (!trimmed) return null;

    const directKey = trimmed.toUpperCase();
    const direct = BROKERS[directKey];
    if (direct) {
        return {
            name: direct.name,
            logo: direct.logo,
            color: direct.color,
        };
    }

    const inputCompact = normalizeCompact(trimmed);
    if (!inputCompact) return null;

    for (const [key, cfg] of Object.entries(BROKERS)) {
        const keyCompact = normalizeCompact(key);
        if (
            inputCompact === keyCompact ||
            (keyCompact.length >= 4 && inputCompact.startsWith(keyCompact))
        ) {
            return {
                name: cfg.name,
                logo: cfg.logo,
                color: cfg.color,
            };
        }
    }

    for (const item of ACTIVE_PARTNER_ITEMS) {
        if (!item.logo) continue;
        const itemCompact = normalizeCompact(item.name);
        if (!itemCompact) continue;

        const isShortXmMatch =
            itemCompact === "xm" &&
            /^xm(\b|[\s_-]|global|group|markets|trading)/i.test(trimmed);

        const isMatch =
            inputCompact === itemCompact ||
            (itemCompact.length >= 3 && inputCompact.startsWith(itemCompact)) ||
            (inputCompact.length >= 4 && itemCompact.startsWith(inputCompact)) ||
            isShortXmMatch;

        if (isMatch) {
            return {
                name: item.name,
                logo: item.logo,
                color: DEFAULT_PARTNER_FALLBACK_COLOR,
            };
        }
    }

    return null;
}
