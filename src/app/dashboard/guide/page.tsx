import { Suspense } from "react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth-cache";
import { PageHeader } from "@/components/ui/PageHeader";
import { getGuideProgressSummary } from "@/lib/guide/guide-progress.server";
import { GuidePageClient } from "@/components/guide/GuidePageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "User Guide | TheNextTrade",
    description:
        "Learn how TheNextTrade works, connect your MT5 account, and explore every screen and button.",
};

export default async function GuidePage() {
    const user = await getAuthUser();
    if (!user) {
        redirect("/auth/login?next=/dashboard/guide");
    }

    const progress = await getGuideProgressSummary(
        user.id,
        user.name || "",
        user.profile?.username ?? null
    );

    return (
        <div className="space-y-4 md:space-y-6">
            <PageHeader
                title="User Guide"
                description="Learn how TheNextTrade works, connect your MT5 account, and explore every screen and button."
                showOnMobile
            />
            <Suspense fallback={null}>
                <GuidePageClient progress={progress} />
            </Suspense>
        </div>
    );
}
