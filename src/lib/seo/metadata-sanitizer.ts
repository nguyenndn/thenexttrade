const BRAND_SUFFIX_RE = /\s*[|—–-]\s*TheNextTrade\s*$/i;

const DANGLING_END_WORDS = new Set([
    "a",
    "actually",
    "always",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "better",
    "between",
    "by",
    "easily",
    "every",
    "for",
    "from",
    "how",
    "in",
    "into",
    "is",
    "its",
    "it's",
    "make",
    "makes",
    "many",
    "measuring",
    "most",
    "much",
    "never",
    "of",
    "on",
    "or",
    "over",
    "protect",
    "really",
    "safe",
    "simply",
    "starts",
    "that",
    "the",
    "their",
    "these",
    "this",
    "to",
    "under",
    "vs",
    "what",
    "when",
    "where",
    "which",
    "who",
    "why",
    "will",
    "with",
    "without",
    "your",
]);

const CONVERSATIONAL_HOOK_RE =
    /^(Ever |I still remember|I lost |Let me |Picture this|Here's a scenario|So you've decided|You open your |You're sitting|You're looking)/i;

const STORY_DIARY_RE =
    /\b(I still remember|I'd been watching|It was a Tuesday|Let me guess|You wake up early|Coffee in hand|You open your chart)\b/i;

const BANNED_CLICHE_RE =
    /(unlock your potential|elevate your trading journey|empowering traders worldwide|seamlessly integrate|deep dive into|delve into|master the art of|in today's fast-paced markets|game-changing|revolutionize|supercharge)/i;

function decodeHtmlEntities(input: string): string {
    return input
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&mdash;/gi, "—")
        .replace(/&ndash;/gi, "–");
}

function stripHtml(html: string): string {
    return decodeHtmlEntities(html.replace(/<[^>]*>/g, " "))
        .replace(/\s+/g, " ")
        .trim();
}

function cleanBaseTitle(raw: string): string {
    return raw
        .replace(BRAND_SUFFIX_RE, "")
        .replace(/\s+/g, " ")
        .trim();
}

function stripTrailingDanglingWords(text: string): string {
    let result = text.replace(/[—–\-:;,/]+$/g, "").trim();
    const parts = result.split(/\s+/).filter(Boolean);
    while (parts.length > 2) {
        const last = parts[parts.length - 1]
            .toLowerCase()
            .replace(/[^a-z0-9']/g, "");
        if (!last || DANGLING_END_WORDS.has(last)) {
            parts.pop();
        } else {
            break;
        }
    }
    result = parts.join(" ").replace(/[—–\-:;,/]+$/g, "").trim();
    return result;
}

function trimToWordBoundary(text: string, maxLength: number): string {
    if (text.length <= maxLength) {
        return stripTrailingDanglingWords(text);
    }
    const sliced = text.slice(0, maxLength + 1);
    const lastSpace = sliced.lastIndexOf(" ");
    const candidate =
        lastSpace > Math.floor(maxLength * 0.55)
            ? sliced.slice(0, lastSpace)
            : text.slice(0, maxLength);
    return stripTrailingDanglingWords(candidate);
}

/**
 * Checks whether an SEO title (without "| TheNextTrade") is missing,
 * exceeds SERP pixel/character bounds, or cuts off mid-phrase.
 */
export function isTruncatedMetaTitle(raw?: string | null): boolean {
    if (!raw || !raw.trim()) return true;
    const cleaned = cleanBaseTitle(raw);
    if (cleaned.length < 18 || cleaned.length > 62) return true;
    if (/[—–\-:;,]$/.test(cleaned) || /\.\.\.$|…$/.test(cleaned)) return true;

    const words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length < 2) return true;
    const lastWord = words[words.length - 1]
        .toLowerCase()
        .replace(/[^a-z0-9']/g, "");
    return !lastWord || DANGLING_END_WORDS.has(lastWord);
}

/**
 * Resolves a keyword-front, complete SEO title within 58 characters
 * (leaving budget for the root layout's " | TheNextTrade" template).
 */
export function resolveSeoTitle(input: {
    metaTitle?: string | null;
    title: string;
    maxLength?: number;
}): string {
    const maxLength = input.maxLength ?? 58;
    const candidateMeta = input.metaTitle ? cleanBaseTitle(input.metaTitle) : "";
    if (
        candidateMeta &&
        !isTruncatedMetaTitle(candidateMeta) &&
        candidateMeta.length <= maxLength
    ) {
        return candidateMeta;
    }

    const fullTitle = cleanBaseTitle(input.title || "Forex Trading Guide");
    if (fullTitle.length <= maxLength && !isTruncatedMetaTitle(fullTitle)) {
        return fullTitle;
    }

    const primaryClause = fullTitle.split(/\s*(?:—|–|:|\|)\s*/)[0]?.trim();
    const enrichedTrim = trimToWordBoundary(fullTitle, maxLength);
    if (
        enrichedTrim &&
        !isTruncatedMetaTitle(enrichedTrim) &&
        enrichedTrim.includes(primaryClause || "")
    ) {
        const trailingTail = enrichedTrim
            .slice((primaryClause || "").length)
            .replace(/^\s*[—–:|]\s*/, "")
            .trim();
        if (
            trailingTail.length >= 16 &&
            !/^(From |And |The |A |An |In |Why |How )/i.test(trailingTail)
        ) {
            return enrichedTrim;
        }
    }

    if (
        primaryClause &&
        primaryClause.length >= 22 &&
        primaryClause.length <= maxLength &&
        !isTruncatedMetaTitle(primaryClause)
    ) {
        return primaryClause;
    }

    const withoutParens = fullTitle.replace(/\s*(?:\([^)]*\))\s*$/g, "").trim();
    if (withoutParens.length <= maxLength && !isTruncatedMetaTitle(withoutParens)) {
        return withoutParens;
    }

    return (
        trimToWordBoundary(
            primaryClause && primaryClause.length >= 22 ? primaryClause : fullTitle,
            maxLength
        ) || fullTitle.slice(0, maxLength).trim()
    );
}

/**
 * Checks whether a meta description is missing, cut mid-sentence,
 * exceeds SERP truncation limits, or starts with weak conversational hooks.
 */
export function isTruncatedMetaDescription(raw?: string | null): boolean {
    if (!raw || !raw.trim()) return true;
    const cleaned = raw.trim().replace(/\s+/g, " ");
    if (cleaned.length < 90 || cleaned.length > 160) return true;
    if (/\.\.\.$|…$/.test(cleaned)) return true;
    if (!/[.!?"]$/.test(cleaned)) return true;
    if (CONVERSATIONAL_HOOK_RE.test(cleaned)) return true;
    if (STORY_DIARY_RE.test(cleaned)) return true;
    if (BANNED_CLICHE_RE.test(cleaned)) return true;

    const words = cleaned.replace(/[.!?"]+$/, "").split(/\s+/).filter(Boolean);
    const lastWord = words[words.length - 1]
        ?.toLowerCase()
        .replace(/[^a-z0-9']/g, "");
    if (lastWord && DANGLING_END_WORDS.has(lastWord)) return true;

    return false;
}

function extractInformativeSentences(input: {
    excerpt?: string | null;
    content?: string | null;
}): string[] {
    const rawBlocks: string[] = [];

    if (input.content) {
        const paragraphMatches =
            input.content.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
        for (const pHtml of paragraphMatches) {
            const pText = stripHtml(pHtml);
            if (pText.length < 40) continue;
            if (CONVERSATIONAL_HOOK_RE.test(pText)) continue;
            if (/^editor('|’)s note/i.test(pText)) continue;
            rawBlocks.push(pText);
            if (rawBlocks.length >= 12) break;
        }
    }

    if (rawBlocks.length === 0 && input.excerpt) {
        const cleanExcerpt = stripHtml(input.excerpt)
            .replace(/\.\.\.$|…$/, "")
            .trim();
        if (cleanExcerpt && !CONVERSATIONAL_HOOK_RE.test(cleanExcerpt)) {
            rawBlocks.push(cleanExcerpt);
        }
    }

    const objective: string[] = [];
    const fallback: string[] = [];
    const seen = new Set<string>();

    for (const block of rawBlocks) {
        const parts = block.match(/[^.!?]+[.!?]+(?=\s|$)/g) || [];
        for (const rawSentence of parts) {
            const s = rawSentence.trim();
            const key = s.toLowerCase();
            if (s.length < 32 || seen.has(key)) continue;
            seen.add(key);
            if (CONVERSATIONAL_HOOK_RE.test(s) || BANNED_CLICHE_RE.test(s)) continue;
            if (!/[.!?]$/.test(s)) continue;
            if (STORY_DIARY_RE.test(s) || /^(It was |I |Let me )/.test(s)) {
                fallback.push(s);
            } else {
                objective.push(s);
            }
        }
    }

    return objective.length > 0 ? objective : fallback;
}

/**
 * Resolves a complete, punchy meta description (120–158 characters,
 * ending cleanly on a sentence boundary without dangling words or hooks).
 */
export function resolveSeoDescription(input: {
    metaDescription?: string | null;
    excerpt?: string | null;
    content?: string | null;
    fallbackTitle: string;
}): string {
    const existing = input.metaDescription?.trim().replace(/\s+/g, " ");
    if (existing && !isTruncatedMetaDescription(existing)) {
        return existing;
    }

    const sentences = extractInformativeSentences(input);
    let assembled = "";

    for (const sentence of sentences) {
        const candidate = assembled ? `${assembled} ${sentence}` : sentence;
        if (candidate.length <= 158) {
            assembled = candidate;
            if (assembled.length >= 115) break;
        } else if (!assembled && sentence.length <= 158) {
            assembled = sentence;
            break;
        }
    }

    if (assembled.length >= 90 && assembled.length <= 158) {
        return assembled;
    }

    const firstLong = sentences[0];
    if (firstLong && firstLong.length > 158) {
        const clauses = firstLong.split(/\s*[;,—]\s*/);
        const leadClause = clauses[0]?.trim();
        if (leadClause && leadClause.length >= 85 && leadClause.length <= 155) {
            return `${leadClause.replace(/[.!?]+$/, "")}.`;
        }
        const safeSlice = trimToWordBoundary(firstLong.replace(/[.!?]+$/, ""), 156);
        if (safeSlice.length >= 85) {
            return `${safeSlice}.`;
        }
    }

    const topic = resolveSeoTitle({ title: input.fallbackTitle, maxLength: 55 });
    const suffix =
        "Learn practical Forex execution rules, risk math, and concrete MT5 chart examples on TheNextTrade.";
    const combined = `${topic}: ${suffix}`;
    if (combined.length <= 158) {
        return combined;
    }
    const compact = `${topic}. Practical Forex rules, risk math, and MT5 examples on TheNextTrade.`;
    return compact.length <= 158
        ? compact
        : `${trimToWordBoundary(topic, 68)}. Practical Forex execution rules and risk math on TheNextTrade.`;
}
