import { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getAuthUser } from "@/lib/auth-cache";
import { ReportsDashboard } from "@/components/reports/ReportsDashboard";
import { DashboardFilter } from "@/components/dashboard/DashboardFilter";
import { TabBar } from "@/components/ui/TabBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { ANALYTICS_TABS } from "@/config/navigation";
import { resolveDefaultAccountId } from "@/actions/main-account";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Performance Reports & Trade History Export | TheNextTrade",
    description: "Export execution logs, comprehensive audit reports, and trade history in PDF and CSV formats.",
};

export default async function ReportsPage({
    searchParams,
}: {
    searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const user = await getAuthUser();
    if (!user) {
        redirect("/auth/login");
    }

    const resolvedParams = searchParams ? await searchParams : undefined;
    const typeParam =
        typeof resolvedParams?.type === "string"
            ? resolvedParams.type
            : undefined;
    const rawAccountId =
        typeof resolvedParams?.accountId === "string"
            ? resolvedParams.accountId
            : undefined;

    const [cookieStore, userAccounts] = await Promise.all([
        cookies(),
        prisma.tradingAccount.findMany({
            where: { userId: user.id },
            select: { id: true },
        }),
    ]);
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

    return (
        <div className="space-y-2 md:space-y-4">
            <PageHeader
                title="Execution Reports"
                description="Generate institutional audit reports, period summaries, and trade history exports."
                hideDescriptionOnMobile
            >
                <DashboardFilter
                    currentAccountId={accountId}
                    hideDateFilter
                />
            </PageHeader>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-3 mb-0 md:mb-4">
                <TabBar tabs={ANALYTICS_TABS} />
            </div>

            <ReportsDashboard initialType={typeParam} accountId={accountId} />
        </div>
    );
}
