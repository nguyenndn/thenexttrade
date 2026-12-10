import { requireAdminPageAccess } from "@/lib/admin/auth.server";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { getBehaviorSegments } from "./actions";
import { BehaviorConsoleClient } from "./client";

export const dynamic = "force-dynamic";

const VALID_GROUPS = new Set([
    "ALL",
    "REGISTERED_NEVER_TRADED",
    "LOSING_STREAK",
    "WINNING_STREAK",
    "TRADING_WELL",
    "NEUTRAL",
]);

interface AdminTraderBehaviorPageProps {
    searchParams?: Promise<{
        tab?: string;
        group?: string;
        q?: string;
        page?: string;
        pageSize?: string;
    }>;
}

export default async function AdminTraderBehaviorPage({
    searchParams,
}: AdminTraderBehaviorPageProps) {
    await requireAdminPageAccess();
    const resolvedParams = searchParams ? await searchParams : {};
    const rawTab = resolvedParams.tab;
    const initialTab =
        rawTab === "radar" || rawTab === "value" ? "value" : "needs-attention";
    const initialGroup =
        resolvedParams.group && VALID_GROUPS.has(resolvedParams.group)
            ? resolvedParams.group
            : "ALL";
    const initialSearch = resolvedParams.q?.trim() ?? "";
    const parsedPage = Number.parseInt(resolvedParams.page ?? "1", 10);
    const initialPage =
        Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const parsedPageSize = Number.parseInt(
        resolvedParams.pageSize ?? "20",
        10
    );
    const initialPageSize = [10, 20, 50, 100].includes(parsedPageSize)
        ? parsedPageSize
        : 20;

    const initialRes = await getBehaviorSegments({
        tab: initialTab,
        search: initialSearch,
        groupFilter: initialGroup,
        page: initialPage,
        pageSize: initialPageSize,
    });

    return (
        <div className="space-y-6 pb-10">
            <AdminPageHeader
                title="Trader Behavior & Support Console"
                description="Spot traders who need support, stalled signups, and your most active live traders."
                backHref="/admin"
            />
            <BehaviorConsoleClient
                initialData={initialRes.data ?? null}
                initialTab={initialTab}
                initialGroup={initialGroup}
                initialSearch={initialSearch}
                initialPage={initialRes.data?.page ?? initialPage}
                initialPageSize={initialRes.data?.pageSize ?? initialPageSize}
            />
        </div>
    );
}
