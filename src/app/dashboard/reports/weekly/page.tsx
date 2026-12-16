import { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getAuthUser } from "@/lib/auth-cache";
import { getReports } from "@/actions/reports";
import { ReportView, type ReportData } from "@/components/reports/ReportView";
import { DashboardFilter } from "@/components/dashboard/DashboardFilter";
import { TabBar } from "@/components/ui/TabBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { ANALYTICS_TABS } from "@/config/navigation";
import { TargetProgressWidget } from "@/components/dashboard/targets/TargetProgressWidget";
import { resolveDefaultAccountId } from "@/actions/main-account";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Weekly Review | TheNextTrade",
    description: "Review your weekly trading performance and patterns",
};

export default async function WeeklyReviewPage({
    searchParams,
}: {
    searchParams?: Promise<{ accountId?: string }>;
}) {
    const user = await getAuthUser();
    if (!user) redirect("/auth/login");

    const [resolved, cookieStore, userAccounts] = await Promise.all([
        searchParams ? searchParams : Promise.resolve(undefined),
        cookies(),
        prisma.tradingAccount.findMany({
            where: { userId: user.id },
            select: { id: true },
        }),
    ]);

    const rawAccountId =
        typeof resolved?.accountId === "string"
            ? resolved.accountId
            : undefined;
    const cookieAccountId = cookieStore.get("last_account_id")?.value;
    const isAllAccounts =
        rawAccountId === "all" ||
        (!rawAccountId && cookieAccountId === "all");

    let accountId: string;
    if (isAllAccounts) {
        accountId = "all";
    } else if (
        rawAccountId &&
        userAccounts.some((acc) => acc.id === rawAccountId)
    ) {
        accountId = rawAccountId;
    } else {
        const validCookieId =
            cookieAccountId &&
            userAccounts.some((acc) => acc.id === cookieAccountId)
                ? cookieAccountId
                : undefined;
        const defaultAccId = await resolveDefaultAccountId(
            user.id,
            validCookieId
        );
        accountId =
            defaultAccId && userAccounts.some((acc) => acc.id === defaultAccId)
                ? defaultAccId
                : "all";
    }

    const { reports, total } = await getReports("WEEKLY", 1, 20, accountId);

    return (
        <div className="space-y-2 md:space-y-4">
            <PageHeader
                title="Weekly Review"
                description="Your automated weekly trading report — track progress and improve consistency."
                hideDescriptionOnMobile
            >
                <DashboardFilter
                    currentAccountId={accountId}
                    hideDateFilter
                />
            </PageHeader>
            <div className="mb-0 md:mb-4">
                <TabBar tabs={ANALYTICS_TABS} />
            </div>

            <TargetProgressWidget accountId={accountId} highlightPeriod="WEEKLY" />

            <ReportView
                reports={reports as unknown as ReportData[]}
                total={total}
                type="weekly"
                currency="USD"
            />
        </div>
    );
}
