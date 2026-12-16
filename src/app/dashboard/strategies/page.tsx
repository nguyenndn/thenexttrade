import { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getAuthUser } from "@/lib/auth-cache";
import { StrategyManager, StrategiesHubTab } from "@/components/strategies/StrategyManager";
import { DashboardFilter } from "@/components/dashboard/DashboardFilter";
import { getStrategies, getStrategyPerformance } from "@/actions/strategies";
import { getTradingRulesList, getRulesComplianceStats } from "@/actions/rulebook";
import { resolveDefaultAccountId } from "@/actions/main-account";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Strategies & Trading Rulebook | TheNextTrade",
    description:
        "Define systematic trade setups, enforce global risk rules, and audit strategy compliance.",
};

const VALID_TABS: ReadonlySet<StrategiesHubTab> = new Set([
    "strategies",
    "templates",
    "global-rules",
    "compliance",
]);

export default async function StrategiesPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const user = await getAuthUser();
    if (!user) {
        redirect("/auth/login");
    }

    const resolvedParams = await searchParams;
    const page =
        typeof resolvedParams.page === "string"
            ? parseInt(resolvedParams.page) || 1
            : 1;
    const limit =
        typeof resolvedParams.limit === "string"
            ? parseInt(resolvedParams.limit) || 15
            : 15;
    const rawAccountId =
        typeof resolvedParams.accountId === "string"
            ? resolvedParams.accountId
            : undefined;
    const rawTab =
        typeof resolvedParams.tab === "string" ? resolvedParams.tab : undefined;
    const initialTab: StrategiesHubTab =
        rawTab && VALID_TABS.has(rawTab as StrategiesHubTab)
            ? (rawTab as StrategiesHubTab)
            : "strategies";

    const [accounts, cookieStore] = await Promise.all([
        prisma.tradingAccount.findMany({
            where: { userId: user.id },
            select: { id: true, name: true, accountNumber: true },
            orderBy: { createdAt: "asc" },
        }),
        cookies(),
    ]);

    const rawSavedAccountId = cookieStore.get("last_account_id")?.value;
    const isAllAccounts =
        rawAccountId === "all" ||
        (!rawAccountId && rawSavedAccountId === "all");

    let effectiveAccountId: string | undefined;
    if (isAllAccounts) {
        effectiveAccountId = undefined;
    } else if (
        rawAccountId &&
        accounts.some((acc) => acc.id === rawAccountId)
    ) {
        effectiveAccountId = rawAccountId;
    } else {
        const validSavedAccountId =
            rawSavedAccountId &&
            accounts.some((acc) => acc.id === rawSavedAccountId)
                ? rawSavedAccountId
                : undefined;
        const resolvedDefault = await resolveDefaultAccountId(
            user.id,
            validSavedAccountId
        );
        effectiveAccountId =
            resolvedDefault &&
            accounts.some((acc) => acc.id === resolvedDefault)
                ? resolvedDefault
                : undefined;
    }

    const filterAccountId = isAllAccounts
        ? "all"
        : (effectiveAccountId ?? undefined);

    const [{ strategies, meta }, perfResult, rules, complianceStats] =
        await Promise.all([
            getStrategies(page, limit),
            getStrategyPerformance(effectiveAccountId),
            getTradingRulesList(),
            getRulesComplianceStats(effectiveAccountId),
        ]);

    return (
        <StrategyManager
            initialStrategies={strategies}
            meta={meta}
            initialPerformance={perfResult.performance || []}
            initialSummary={perfResult.summary}
            currency={perfResult.currency || "USD"}
            initialTab={initialTab}
            initialRules={rules}
            initialComplianceStats={complianceStats}
            accounts={accounts}
            currentAccountId={filterAccountId}
            accountFilter={
                <DashboardFilter
                    currentAccountId={filterAccountId}
                    hideDateFilter
                />
            }
        />
    );
}
