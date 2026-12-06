import { isValidTimeZone } from "@/lib/utils";

export type DrilldownDay =
    | "sun"
    | "mon"
    | "tue"
    | "wed"
    | "thu"
    | "fri"
    | "sat";

export type DrilldownSession =
    | "sydney"
    | "tokyo"
    | "london"
    | "new_york"
    | "asian";

export interface JournalDrilldownFilter {
    day?: DrilldownDay;
    session?: DrilldownSession;
    hour?: number;
}

export interface DrilldownFilterPill {
    key: "day" | "session" | "hour";
    label: string;
    value: string;
}

export interface DrilldownTradeLike {
    entryDate?: string | Date | null;
    exitDate?: string | Date | null;
    tradingSession?: string | null;
    account?: {
        timezone?: string | null;
    } | null;
}

export interface SearchParamsLike {
    get(name: string): string | null;
}

type SearchParamsInput =
    | SearchParamsLike
    | Record<string, string | string[] | undefined | null>
    | string
    | null
    | undefined;

const DAY_ORDER: readonly DrilldownDay[] = [
    "sun",
    "mon",
    "tue",
    "wed",
    "thu",
    "fri",
    "sat",
];

const DAY_LABELS: Record<DrilldownDay, string> = {
    sun: "Sun",
    mon: "Mon",
    tue: "Tue",
    wed: "Wed",
    thu: "Thu",
    fri: "Fri",
    sat: "Sat",
};

const DAY_ALIASES: Record<string, DrilldownDay> = {
    "0": "sun",
    sun: "sun",
    sunday: "sun",
    "1": "mon",
    mon: "mon",
    monday: "mon",
    "2": "tue",
    tue: "tue",
    tuesday: "tue",
    "3": "wed",
    wed: "wed",
    wednesday: "wed",
    "4": "thu",
    thu: "thu",
    thursday: "thu",
    "5": "fri",
    fri: "fri",
    friday: "fri",
    "6": "sat",
    sat: "sat",
    saturday: "sat",
};

const SESSION_LABELS: Record<DrilldownSession, string> = {
    sydney: "Sydney",
    tokyo: "Tokyo",
    london: "London",
    new_york: "New York",
    asian: "Asian",
};

const SESSION_ALIASES: Record<string, DrilldownSession> = {
    sydney: "sydney",
    tokyo: "tokyo",
    london: "london",
    new_york: "new_york",
    "new-york": "new_york",
    "new york": "new_york",
    newyork: "new_york",
    ny: "new_york",
    asian: "asian",
    asia: "asian",
};

const PRESERVED_SCOPE_KEYS = ["accountId", "from", "to", "range"] as const;

export function dayIndexToDrilldownDay(
    dayIndex: number
): DrilldownDay | undefined {
    if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6) {
        return undefined;
    }
    return DAY_ORDER[dayIndex];
}

export function parseDrilldownDay(
    raw: string | null | undefined
): DrilldownDay | undefined {
    if (!raw) return undefined;
    return DAY_ALIASES[raw.trim().toLowerCase()];
}

export function parseDrilldownSession(
    raw: string | null | undefined
): DrilldownSession | undefined {
    if (!raw) return undefined;
    return SESSION_ALIASES[raw.trim().toLowerCase()];
}

export function parseDrilldownHour(
    raw: string | null | undefined
): number | undefined {
    if (!raw) return undefined;
    const trimmed = raw.trim();
    const match = trimmed.match(/^(\d{1,2})(?::00|h)?$/i);
    if (!match) return undefined;
    const parsed = Number(match[1]);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 23) {
        return undefined;
    }
    return parsed;
}

function readParam(input: SearchParamsInput, key: string): string | undefined {
    if (!input) return undefined;
    if (typeof input === "string") {
        const query = input.startsWith("?") ? input.slice(1) : input;
        return new URLSearchParams(query).get(key) ?? undefined;
    }
    if (typeof (input as SearchParamsLike).get === "function") {
        return (input as SearchParamsLike).get(key) ?? undefined;
    }
    const record = input as Record<string, string | string[] | undefined | null>;
    const value = record[key];
    if (Array.isArray(value)) return value[0] ?? undefined;
    return value ?? undefined;
}

export function parseDrilldownFilters(
    input: SearchParamsInput
): JournalDrilldownFilter {
    const day = parseDrilldownDay(readParam(input, "day"));
    const session = parseDrilldownSession(readParam(input, "session"));
    const hour = parseDrilldownHour(readParam(input, "hour"));

    const result: JournalDrilldownFilter = {};
    if (day) result.day = day;
    if (session) result.session = session;
    if (hour !== undefined) result.hour = hour;
    return result;
}

export function extractJournalScopeParams(
    searchParams: SearchParamsLike | null | undefined
): Record<string, string> {
    const scoped: Record<string, string> = {};
    if (!searchParams) return scoped;
    for (const key of PRESERVED_SCOPE_KEYS) {
        const val = searchParams.get(key);
        if (val) scoped[key] = val;
    }
    return scoped;
}

export function buildJournalDrilldownUrl(
    filter: JournalDrilldownFilter,
    extraParams?:
        | SearchParamsLike
        | Record<string, string | null | undefined>
        | null
): string {
    const params = new URLSearchParams();

    if (extraParams) {
        if (typeof (extraParams as SearchParamsLike).get === "function") {
            const scoped = extractJournalScopeParams(
                extraParams as SearchParamsLike
            );
            for (const [k, v] of Object.entries(scoped)) {
                params.set(k, v);
            }
        } else {
            for (const [k, v] of Object.entries(extraParams)) {
                if (
                    v &&
                    k !== "day" &&
                    k !== "session" &&
                    k !== "hour" &&
                    k !== "page"
                ) {
                    params.set(k, v);
                }
            }
        }
    }

    if (filter.day) params.set("day", filter.day);
    if (filter.session) params.set("session", filter.session);
    if (filter.hour !== undefined && Number.isInteger(filter.hour) && filter.hour >= 0 && filter.hour <= 23) {
        params.set("hour", String(filter.hour));
    }

    const query = params.toString();
    return query ? `/dashboard/journal?${query}` : "/dashboard/journal";
}

function toValidDate(value: string | Date | null | undefined): Date | null {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function getWeekdaySlug(date: Date, timezone?: string | null): DrilldownDay {
    if (
        timezone &&
        timezone !== "UTC" &&
        timezone !== "Etc/UTC" &&
        isValidTimeZone(timezone)
    ) {
        const short = new Intl.DateTimeFormat("en-US", {
            timeZone: timezone,
            weekday: "short",
        })
            .format(date)
            .toLowerCase();
        const parsed = parseDrilldownDay(short);
        if (parsed) return parsed;
    }
    return DAY_ORDER[date.getUTCDay()];
}

/**
 * Matches the SQL CASE session buckets in `getSessionPerformance`
 * (src/lib/analytics-queries.ts) using UTC entryDate hour, plus `asian`
 * (00:00–07:59 UTC) used by IntradayHeatmapGrid and sample mode.
 */
export function resolveUtcHourSession(
    utcHour: number
): Exclude<DrilldownSession, "asian"> {
    if (utcHour >= 21 || utcHour < 6) return "sydney";
    if (utcHour >= 0 && utcHour < 9) return "tokyo";
    if (utcHour >= 8 && utcHour < 17) return "london";
    return "new_york";
}

export function matchesSessionHour(
    utcHour: number,
    session: DrilldownSession
): boolean {
    if (session === "asian") {
        return utcHour >= 0 && utcHour < 8;
    }
    return resolveUtcHourSession(utcHour) === session;
}

export function matchesDrilldownFilter(
    trade: DrilldownTradeLike,
    filter: JournalDrilldownFilter,
    options?: { timezone?: string | null }
): boolean {
    const hasDay = filter.day !== undefined;
    const hasSession = filter.session !== undefined;
    const hasHour = filter.hour !== undefined;

    if (!hasDay && !hasSession && !hasHour) return true;

    const entryDate = toValidDate(trade.entryDate);
    const exitDate = toValidDate(trade.exitDate);

    if (hasHour) {
        const hourDate = entryDate ?? exitDate;
        if (!hourDate || hourDate.getUTCHours() !== filter.hour) {
            return false;
        }
    }

    if (hasSession && filter.session) {
        const sessionDate = entryDate ?? exitDate;
        if (sessionDate) {
            if (!matchesSessionHour(sessionDate.getUTCHours(), filter.session)) {
                return false;
            }
        } else {
            const parsedStored = parseDrilldownSession(trade.tradingSession);
            if (parsedStored !== filter.session) {
                return false;
            }
        }
    }

    if (hasDay && filter.day) {
        // When paired with an hour filter (heatmap cell drilldown), day & hour
        // share the entryDate bucket; standalone day drilldowns match exitDate
        // (falling back to entryDate) to align with getDayOfWeekPerformance.
        const dayDate = hasHour ? (entryDate ?? exitDate) : (exitDate ?? entryDate);
        if (!dayDate) return false;
        const tz = hasHour
            ? "Etc/UTC"
            : options?.timezone ?? trade.account?.timezone ?? "Etc/UTC";
        if (getWeekdaySlug(dayDate, tz) !== filter.day) {
            return false;
        }
    }

    return true;
}

export function filterTradesByDrilldown<T extends DrilldownTradeLike>(
    trades: readonly T[],
    filter: JournalDrilldownFilter,
    options?: { timezone?: string | null }
): T[] {
    if (
        filter.day === undefined &&
        filter.session === undefined &&
        filter.hour === undefined
    ) {
        return [...trades];
    }
    return trades.filter((trade) =>
        matchesDrilldownFilter(trade, filter, options)
    );
}

export function getDrilldownFilterPills(
    filter: JournalDrilldownFilter
): DrilldownFilterPill[] {
    const pills: DrilldownFilterPill[] = [];
    if (filter.day) {
        pills.push({
            key: "day",
            label: `Day: ${DAY_LABELS[filter.day]}`,
            value: filter.day,
        });
    }
    if (filter.session) {
        pills.push({
            key: "session",
            label: `Session: ${SESSION_LABELS[filter.session]}`,
            value: filter.session,
        });
    }
    if (filter.hour !== undefined) {
        const formatted = `${String(filter.hour).padStart(2, "0")}:00`;
        pills.push({
            key: "hour",
            label: `Hour: ${formatted}`,
            value: String(filter.hour),
        });
    }
    return pills;
}
