"use client";

import { Suspense } from "react";
import {
    FileText,
    ClipboardCheck,
    Bookmark,
    MessageSquare,
    FolderTree,
    Quote,
    type LucideIcon,
} from "lucide-react";
import { TabBar } from "@/components/ui/TabBar";
import { ADMIN_CONTENT_TABS } from "@/config/navigation";

const CONTENT_TAB_ICONS: Record<string, LucideIcon> = {
    "/admin/articles": FileText,
    "/admin/articles/ops": ClipboardCheck,
    "/admin/articles/shortcuts": Bookmark,
    "/admin/comments": MessageSquare,
    "/admin/taxonomy": FolderTree,
    "/admin/quotes": Quote,
};

const ADMIN_CONTENT_TAB_ITEMS = ADMIN_CONTENT_TABS.map((tab) => ({
    ...tab,
    icon: CONTENT_TAB_ICONS[tab.href],
}));

export function AdminContentTabs() {
    return (
        <div className="overflow-x-auto scrollbar-hide flex">
            <Suspense fallback={<div className="h-[42px]" aria-hidden="true" />}>
                <TabBar
                    tabs={ADMIN_CONTENT_TAB_ITEMS}
                    preserveAccount={false}
                    className="shrink-0"
                />
            </Suspense>
        </div>
    );
}
