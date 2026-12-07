"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Users, Zap, Activity, Sparkles, Settings } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { EditProductView } from "@/components/admin/trading-systems/EditProductView";
import { ReleaseAnnouncementModal } from "@/components/admin/trading-systems/ReleaseAnnouncementModal";
import { ProductUsersTable } from "@/components/admin/trading-systems/ProductUsersTable";
import { updateAdminEAProduct } from "@/lib/admin/trading-systems/admin-ea-api.client";

interface ProductDetailClientProps {
    product: any;
}

const TYPE_LABELS: Record<string, { label: string; color: string; icon: any }> =
{
    AUTO_TRADE: {
        label: "Auto Trade",
        color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
        icon: Zap,
    },
    SEMI_AUTO: {
        label: "Semi Auto",
        color: "text-amber-600 dark:text-gold bg-gold/10 border-gold/20",
        icon: Zap,
    },
    MANUAL_ASSIST: {
        label: "Manual Assist",
        color: "text-amber-600 dark:text-gold bg-gold/10 border-gold/20",
        icon: Activity,
    },
    INDICATOR: {
        label: "Indicator",
        color: "text-amber-600 dark:text-gold bg-gold/10 border-gold/20",
        icon: Activity,
    },
};

export function ProductDetailClient({ product }: ProductDetailClientProps) {
    const router = useRouter();
    const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("config");
    const [isActive, setIsActive] = useState<boolean>(Boolean(product.isActive));
    const [isToggling, setIsToggling] = useState(false);
    const typeInfo = TYPE_LABELS[product.type] || TYPE_LABELS.AUTO_TRADE;
    const allocationsCount = (product.activeUsers || []).length;

    useEffect(() => {
        setIsActive(Boolean(product.isActive));
    }, [product.isActive]);

    const handleToggleStatus = async (nextActive: boolean) => {
        if (isToggling) return;
        const previous = isActive;
        setIsActive(nextActive);
        setIsToggling(true);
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
                setIsActive(previous);
                toast.error(
                    result.error || "Failed to update system visibility"
                );
            }
        } catch (error: unknown) {
            setIsActive(previous);
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Failed to update system visibility"
            );
        } finally {
            setIsToggling(false);
        }
    };

    return (
        <div className="space-y-6 pb-20">
            {/* Header */}
            <AdminPageHeader
                title={product.name}
                description={`${typeInfo.label} · v${product.version} · ${isActive ? "Active" : "Off"}`}
                backHref="/admin/trading-systems"
            >
                <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] px-3 h-10 flex items-center gap-2.5">
                    <span
                        className={`w-2 h-2 rounded-full ${isActive ? "bg-emerald-500" : "bg-gray-400"
                            }`}
                    />
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                        {isActive ? "On" : "Off"}
                    </span>
                    <Switch
                        checked={isActive}
                        disabled={isToggling}
                        onCheckedChange={handleToggleStatus}
                        aria-label={`Toggle ${product.name} visibility`}
                        className="data-[state=checked]:bg-emerald-500"
                    />
                </div>
                <Button
                    onClick={() => setIsAnnouncementOpen(true)}
                    className="bg-gold hover:bg-amber-600 !text-white rounded-lg px-4 py-2 font-bold flex items-center gap-2 shadow-md shadow-amber-500/20"
                >
                    <Sparkles size={16} />
                    <span>Announce Release</span>
                </Button>
            </AdminPageHeader>

            {/* Announcement Modal */}
            <ReleaseAnnouncementModal
                isOpen={isAnnouncementOpen}
                onClose={() => setIsAnnouncementOpen(false)}
                product={product}
            />

            <Tabs
                value={activeTab}
                onValueChange={setActiveTab}
                tabsId="product-detail-tabs"
                className="w-full space-y-6"
            >
                <div className="border-b border-gray-200 dark:border-white/10 pb-4">
                    <div className="overflow-x-auto scrollbar-hide flex w-full sm:w-auto">
                        <TabsList className="h-auto sm:w-auto justify-start gap-1 rounded-lg border border-gray-200 bg-[#F1F3F5] p-1.5 dark:border-white/10 dark:bg-[#1A1D27] shrink-0">
                            <TabsTrigger
                                value="config"
                                className="shrink-0 gap-2 px-4 py-2 whitespace-nowrap"
                            >
                                <Settings size={15} /> Product Configuration
                            </TabsTrigger>
                            <TabsTrigger
                                value="telemetry"
                                className="shrink-0 gap-2 px-4 py-2 whitespace-nowrap"
                            >
                                <Users size={15} /> Telemetry & Accounts
                                <span className="ml-1 rounded-lg bg-gray-200 px-1.5 py-0.5 text-[10px] tabular-nums font-bold text-gray-700 dark:bg-white/10 dark:text-gray-300">
                                    {allocationsCount}
                                </span>
                            </TabsTrigger>
                        </TabsList>
                    </div>
                </div>

                {/* TAB 1: PRODUCT CONFIGURATION */}
                <TabsContent value="config">
                    <EditProductView product={product} />
                </TabsContent>

                {/* TAB 2: TELEMETRY & ACCOUNTS */}
                <TabsContent value="telemetry">
                    <div className="space-y-6">
                        <ProductUsersTable
                            productName={product.name}
                            users={product.activeUsers || []}
                            farmStats={product.farmStats}
                        />

                        {/* Recent Downloads */}
                        <div className="bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 rounded-xl p-6 space-y-4">
                            <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/10 pb-3">
                                <h3 className="text-base font-bold text-gray-700 dark:text-white">
                                    Recent Downloads
                                </h3>
                                <span className="text-xs tabular-nums font-bold text-gray-500 bg-gray-100 dark:bg-white/5 px-2.5 py-1 rounded-lg">
                                    {product._count?.downloads || 0} total
                                </span>
                            </div>

                            {product.downloads && product.downloads.length > 0 ? (
                                <div className="divide-y divide-gray-200 dark:divide-white/10">
                                    {product.downloads.map((dl: any) => (
                                        <div
                                            key={dl.id}
                                            className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-white/5 flex items-center justify-center shrink-0">
                                                    {dl.user?.image ? (
                                                        <img
                                                            src={dl.user.image}
                                                            alt=""
                                                            className="w-8 h-8 rounded-lg object-cover"
                                                        />
                                                    ) : (
                                                        <Users
                                                            size={14}
                                                            className="text-gray-500"
                                                        />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold text-gray-700 dark:text-white truncate">
                                                        {dl.user?.name ||
                                                            dl.user?.email ||
                                                            "Unknown"}
                                                    </p>
                                                    <p className="text-[10px] text-gray-500 tabular-nums font-medium">
                                                        v{dl.version} · {dl.platform}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className="text-[10px] text-gray-500 tabular-nums font-medium whitespace-nowrap">
                                                {new Date(dl.createdAt).toLocaleDateString(
                                                    "en-GB",
                                                    {
                                                        day: "2-digit",
                                                        month: "short",
                                                    }
                                                )}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-8">
                                    <Download
                                        size={24}
                                        className="mx-auto text-gray-300 dark:text-gray-600 mb-2"
                                    />
                                    <p className="text-sm text-gray-500">
                                        No downloads yet
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
