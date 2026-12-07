"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, Building2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AccountStatus } from "@prisma/client";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { ProductList } from "./ProductList";
import { AccountsTable } from "./AccountsTable";
import type { AdminProductItem } from "./AdminProductCard";
import type { EALicenseWithUser } from "@/types/ea-license";
import { EABrokersTabsClient } from "@/app/admin/trading-systems/brokers/EABrokersTabsClient";
import type { CommissionRateItem } from "@/app/admin/trading-systems/brokers/CommissionRatesTab";
import { updateAdminEAProduct } from "@/lib/admin/trading-systems/admin-ea-api.client";
import {
    EADashboardStatsStrip,
    type EADashboardSummaryStats,
} from "./EADashboardStatsStrip";

interface EABrokerItem {
    id: string;
    name: string;
    slug: string;
    logo: string;
    affiliateUrl: string | null;
    ibCode: string | null;
    color: string;
    isActive: boolean;
    order: number;
}

interface EADashboardClientProps {
    stats: EADashboardSummaryStats;
    products: AdminProductItem[];
    licenses: EALicenseWithUser[];
    brokerOptions: { name: string; slug: string }[];
    brokers: EABrokerItem[];
    commissionRates: CommissionRateItem[];
    initialTab?: "products" | "licenses" | "brokers";
    initialStatus?: AccountStatus | "ALL";
}

const VALID_TABS = new Set(["products", "licenses", "brokers"]);
const VALID_STATUSES = new Set([
    "PENDING",
    "APPROVED",
    "REJECTED",
    "SUSPENDED",
    "EXPIRED",
]);

export function EADashboardClient({
    stats,
    products,
    licenses,
    brokerOptions,
    brokers,
    commissionRates,
    initialTab = "products",
    initialStatus = "ALL",
}: EADashboardClientProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [activeTab, setActiveTab] = useState<string>(
        VALID_TABS.has(initialTab) ? initialTab : "products"
    );
    const [licenseStatusFilter, setLicenseStatusFilter] = useState<
        AccountStatus | "ALL"
    >(initialStatus);
    const [statusOverrides, setStatusOverrides] = useState<
        Record<string, boolean>
    >({});
    const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>(
        {}
    );

    useEffect(() => {
        setStatusOverrides({});
    }, [products]);

    const displayProducts = useMemo(() => {
        if (Object.keys(statusOverrides).length === 0) return products;
        return products.map((product) =>
            product.id in statusOverrides
                ? { ...product, isActive: statusOverrides[product.id] }
                : product
        );
    }, [products, statusOverrides]);

    const displayStats = useMemo(
        () => ({
            ...stats,
            activeProductsCount: displayProducts.filter((p) => p.isActive)
                .length,
        }),
        [stats, displayProducts]
    );

    const handleToggleProductStatus = async (
        product: AdminProductItem,
        nextActive: boolean
    ) => {
        if (togglingIds[product.id]) return;

        const previousActive =
            product.id in statusOverrides
                ? statusOverrides[product.id]
                : product.isActive;

        setTogglingIds((prev) => ({ ...prev, [product.id]: true }));
        setStatusOverrides((prev) => ({ ...prev, [product.id]: nextActive }));

        try {
            const result = await updateAdminEAProduct(product.id, {
                isActive: nextActive,
            });
            if (result.success) {
                toast.success(
                    nextActive
                        ? `${product.name} is now ON and visible publicly`
                        : `${product.name} is now OFF and hidden from users`
                );
                router.refresh();
            } else {
                setStatusOverrides((prev) => ({
                    ...prev,
                    [product.id]: previousActive,
                }));
                toast.error(
                    result.error || "Failed to update system visibility"
                );
            }
        } catch (error: unknown) {
            setStatusOverrides((prev) => ({
                ...prev,
                [product.id]: previousActive,
            }));
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Failed to update system visibility"
            );
        } finally {
            setTogglingIds((prev) => {
                const next = { ...prev };
                delete next[product.id];
                return next;
            });
        }
    };

    useEffect(() => {
        const tabParam = searchParams.get("tab");
        if (tabParam && VALID_TABS.has(tabParam)) setActiveTab(tabParam);
        const statusParam = searchParams.get("status");
        if (statusParam && VALID_STATUSES.has(statusParam)) {
            setLicenseStatusFilter(statusParam as AccountStatus);
        }
    }, [searchParams]);

    const updateTab = (nextTab: string, status?: AccountStatus | "ALL") => {
        setActiveTab(nextTab);
        if (status) setLicenseStatusFilter(status);
        const params = new URLSearchParams();
        if (nextTab !== "products") params.set("tab", nextTab);
        if (status && status !== "ALL") params.set("status", status);
        const qs = params.toString();
        router.replace(
            qs ? `/admin/trading-systems?${qs}` : "/admin/trading-systems",
            { scroll: false }
        );
    };

    const countBadgeClass = (isActive: boolean) =>
        isActive
            ? "text-[11px] px-2 py-0.5 rounded-lg font-bold tabular-nums transition-colors bg-white/20 text-white"
            : "text-[11px] px-2 py-0.5 rounded-lg font-bold tabular-nums transition-colors bg-gray-200/80 text-gray-600 dark:bg-white/10 dark:text-gray-300";

    return (
        <div className="space-y-5">
            <EADashboardStatsStrip
                stats={displayStats}
                activeTab={activeTab}
                onSelectProducts={() => updateTab("products")}
                onSelectLicenses={(status) => updateTab("licenses", status)}
            />

            <Tabs
                value={activeTab}
                onValueChange={(val) => updateTab(val)}
                tabsId="ea-command-hub-tabs"
                className="space-y-5"
            >
                <div className="overflow-x-auto scrollbar-hide flex">
                    <TabsList className="bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg p-1 gap-1 shrink-0">
                        <TabsTrigger
                            value="products"
                            className="px-4 py-1.5 rounded-lg text-sm font-bold whitespace-nowrap border border-transparent hover:border-gray-200 dark:hover:border-white/10 flex items-center gap-2 cursor-pointer transition-colors"
                            activeIndicatorClassName="!bg-gradient-to-r from-gold to-amber-600 shadow-md shadow-amber-500/20 border-0"
                            activeTextClassName="!text-white"
                        >
                            <Bot
                                size={15}
                                className={
                                    activeTab === "products"
                                        ? "text-white"
                                        : "text-gray-400 dark:text-gray-500"
                                }
                            />
                            <span>Systems Catalog</span>
                            <span className={countBadgeClass(activeTab === "products")}>
                                {displayProducts.length}
                            </span>
                        </TabsTrigger>
                        <TabsTrigger
                            value="licenses"
                            className="px-4 py-1.5 rounded-lg text-sm font-bold whitespace-nowrap border border-transparent hover:border-gray-200 dark:hover:border-white/10 flex items-center gap-2 cursor-pointer transition-colors"
                            activeIndicatorClassName="!bg-gradient-to-r from-gold to-amber-600 shadow-md shadow-amber-500/20 border-0"
                            activeTextClassName="!text-white"
                        >
                            <ShieldCheck
                                size={15}
                                className={
                                    activeTab === "licenses"
                                        ? "text-white"
                                        : "text-gray-400 dark:text-gray-500"
                                }
                            />
                            <span>Approved Accounts</span>
                            <span className={countBadgeClass(activeTab === "licenses")}>
                                {licenses.length}
                            </span>
                            {stats.pendingLicensesCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums bg-amber-500 text-white">
                                    {stats.pendingLicensesCount} new
                                </span>
                            )}
                        </TabsTrigger>
                        <TabsTrigger
                            value="brokers"
                            className="px-4 py-1.5 rounded-lg text-sm font-bold whitespace-nowrap border border-transparent hover:border-gray-200 dark:hover:border-white/10 flex items-center gap-2 cursor-pointer transition-colors"
                            activeIndicatorClassName="!bg-gradient-to-r from-gold to-amber-600 shadow-md shadow-amber-500/20 border-0"
                            activeTextClassName="!text-white"
                        >
                            <Building2
                                size={15}
                                className={
                                    activeTab === "brokers"
                                        ? "text-white"
                                        : "text-gray-400 dark:text-gray-500"
                                }
                            />
                            <span>Partner Brokers &amp; Rates</span>
                            <span className={countBadgeClass(activeTab === "brokers")}>
                                {brokers.length}
                            </span>
                        </TabsTrigger>
                    </TabsList>
                </div>

                <TabsContent value="products" className="mt-0 outline-hidden">
                    <ProductList
                        products={displayProducts}
                        onToggleStatus={handleToggleProductStatus}
                        togglingIds={togglingIds}
                    />
                </TabsContent>
                <TabsContent value="licenses" className="mt-0 space-y-4 outline-hidden">
                    <AccountsTable
                        licenses={licenses}
                        brokers={brokerOptions}
                        initialStatus={licenseStatusFilter}
                    />
                </TabsContent>
                <TabsContent value="brokers" className="mt-0 outline-hidden">
                    <EABrokersTabsClient
                        brokers={brokers}
                        commissionRates={commissionRates}
                    />
                </TabsContent>
            </Tabs>
        </div>
    );
}
