import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { convertToUsdEquivalent } from "@/lib/utils/cent-account";
import { getRulesComplianceStats } from "@/actions/rulebook";
import {
    BLOOM_REQUIRED_TRADES,
    matchPresetToUserStrategy,
} from "@/lib/academy/knowledge-tree";
import { KNOWLEDGE_TREE_LESSONS } from "@/lib/academy/knowledge-tree-curriculum";
import {
    PLAYBOOK_PRESETS,
    getAllStrategyMatchKeys,
    getPlaybookPresetById,
    stripStrategyNumberPrefix,
} from "@/lib/strategies/playbook-presets";
import { getPlaybookDeepGuide } from "@/lib/strategies/playbook-guides";
import type { PlaybookDetailTelemetry, PlaybookRuleStat } from "@/lib/strategies/playbook-guides-types";
import { SCHEMATIC_SCENES } from "@/components/strategies/schematic-scenes";
import { PlaybookDetailWorkspace } from "@/components/strategies/detail/PlaybookDetailWorkspace";

export const dynamic = "force-dynamic";

const LEGACY_SLUG_REDIRECTS: Record<string, string> = {
    "ict-htf-poi-ote": "h4-zone-liquidity-sweep-fvg",
    "bb-snr-confluence": "fresh-snr-zone",
    "bb-snr-wick-rejection": "fresh-snr-zone",
};
const REMOVED_SLUGS = new Set(["trade-manager-split-tp"]);

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const preset = getPlaybookPresetById(LEGACY_SLUG_REDIRECTS[slug] ?? slug);
    if (!preset) return { title: "Strategy Not Found | TheNextTrade" };
    return {
        title: `${preset.name} | Strategy Playbook | TheNextTrade`,
        description: preset.description,
    };
}

export default async function PlaybookTemplateDetailPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const user = await getAuthUser();
    if (!user) redirect("/auth/login");

    const { slug } = await params;
    if (REMOVED_SLUGS.has(slug)) redirect("/dashboard/strategies?tab=templates");
    if (LEGACY_SLUG_REDIRECTS[slug]) redirect(`/dashboard/strategies/templates/${LEGACY_SLUG_REDIRECTS[slug]}`);
    const preset = getPlaybookPresetById(slug);
    const guide = preset ? getPlaybookDeepGuide(preset.id) : undefined;
    if (!preset || !guide) notFound();

    const presetIndex = PLAYBOOK_PRESETS.findIndex((p) => p.id === preset.id);
    const prevPreset = presetIndex > 0 ? PLAYBOOK_PRESETS[presetIndex - 1] : null;
    const nextPreset =
        presetIndex >= 0 && presetIndex < PLAYBOOK_PRESETS.length - 1
            ? PLAYBOOK_PRESETS[presetIndex + 1]
            : null;
    const relatedLesson = KNOWLEDGE_TREE_LESSONS.find((l) => l.presetIds.includes(preset.id)) ?? null;

    const [userStrategies, userAccounts, closedTrades, complianceStats] = await Promise.all([
        prisma.strategy.findMany({ where: { userId: user.id }, select: { id: true, name: true } }),
        prisma.tradingAccount.findMany({ where: { userId: user.id }, select: { id: true, currency: true, server: true } }),
        prisma.journalEntry.findMany({
            where: { userId: user.id, status: "CLOSED", strategy: { not: null } },
            select: {
                id: true, accountId: true, strategy: true, symbol: true, type: true,
                entryPrice: true, exitPrice: true, pnl: true, commission: true, swap: true,
                exitDate: true, createdAt: true,
            },
            orderBy: { createdAt: "desc" },
        }),
        getRulesComplianceStats(),
    ]);

    const targetKeys = getAllStrategyMatchKeys(preset.name);
    const matchesPresetName = (candidate: string | null | undefined) => {
        if (!candidate) return false;
        const lower = candidate.trim().toLowerCase();
        const base = stripStrategyNumberPrefix(candidate).trim().toLowerCase();
        return targetKeys.some(
            (t) => lower === t || base === t || lower.startsWith(`${t} (copy`) || base.startsWith(`${t} (copy`)
        );
    };

    const isCloned = Boolean(matchPresetToUserStrategy(preset.name, userStrategies));
    const accountMap = new Map(userAccounts.map((a) => [a.id, a]));
    const matchingTrades = closedTrades.filter((t) => matchesPresetName(t.strategy));

    let wins = 0;
    let totalPnL = 0;
    const normalized = matchingTrades.map((t) => {
        const acc = t.accountId ? accountMap.get(t.accountId) : undefined;
        const netPnl = convertToUsdEquivalent((t.pnl || 0) + (t.commission || 0) + (t.swap || 0), acc?.currency, acc?.server);
        if (netPnl > 0.01) wins++;
        totalPnL += netPnl;
        return {
            id: t.id,
            symbol: t.symbol,
            type: t.type,
            entryPrice: t.entryPrice,
            exitPrice: t.exitPrice,
            netPnl: Number(netPnl.toFixed(2)),
            dateIso: (t.exitDate ?? t.createdAt).toISOString(),
        };
    });

    const telemetry: PlaybookDetailTelemetry = {
        totalTrades: normalized.length,
        winRate: normalized.length > 0 ? (wins / normalized.length) * 100 : 0,
        totalPnL: Number(totalPnL.toFixed(2)),
        requiredTrades: BLOOM_REQUIRED_TRADES,
        recentTrades: normalized,
    };

    const matchedIds = new Set(userStrategies.filter((s) => matchesPresetName(s.name)).map((s) => s.id));
    const ruleStatsByTitle: Record<string, PlaybookRuleStat> = {};
    for (const stat of complianceStats) {
        if ((stat.strategyId && matchedIds.has(stat.strategyId)) || matchesPresetName(stat.strategyName)) {
            ruleStatsByTitle[stat.ruleTitle.trim().toLowerCase()] = {
                complianceRate: stat.complianceRate,
                gradedCount: stat.gradedCount,
                followed: stat.followed,
            };
        }
    }

    const primaryDirection = SCHEMATIC_SCENES[preset.schematicType]?.direction ?? "LONG";

    return (
        <div className="w-full space-y-5 pb-10">
            <PlaybookDetailWorkspace
                preset={preset}
                guide={guide}
                primaryDirection={primaryDirection}
                isInitiallyCloned={isCloned}
                telemetry={telemetry}
                ruleStatsByTitle={ruleStatsByTitle}
                relatedLesson={relatedLesson ? { slug: relatedLesson.slug, title: relatedLesson.title } : null}
                prevPreset={prevPreset ? { id: prevPreset.id, name: prevPreset.name } : null}
                nextPreset={nextPreset ? { id: nextPreset.id, name: nextPreset.name } : null}
            />
        </div>
    );
}
