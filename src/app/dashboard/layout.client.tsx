"use client";

import { Sidebar } from "@/components/dashboard/Sidebar";
import { Header } from "@/components/dashboard/Header";
import { MobileSidebar } from "@/components/dashboard/MobileSidebar";
import { MobileBottomTabBar } from "@/components/dashboard/MobileBottomTabBar";
import { useCallback, useState } from "react";
import { AuthUser } from "@/lib/auth-types";
import { FloatingQuickActions } from "@/components/dashboard/FloatingQuickActions";
import { DashboardProvider } from "@/lib/dashboard-context";
import { DashboardTourProvider } from "@/components/onboarding/DashboardTourProvider";
import {
    DEFAULT_DASHBOARD_TOUR_STATE,
    type DashboardTourState,
} from "@/lib/onboarding/tour-state";
import {
    ProProvider,
    type InitialProStatus,
} from "@/components/pro/ProProvider";
import { LevelUpModal } from "@/components/dashboard/LevelUpModal";
import { MilestoneCelebrationModal } from "@/components/dashboard/MilestoneCelebrationModal";
import { WelcomeGuideModal } from "@/components/onboarding/WelcomeGuideModal";

import { ImpersonationBanner } from "@/components/admin/ImpersonationBanner";
import { DashboardButtonSizeProvider } from "@/components/providers/AdminButtonSizeProvider";
import { SampleModeProvider } from "@/components/providers/SampleModeProvider";
import { TradingStyleAutoSync } from "@/components/trading-style/TradingStyleAutoSync";

interface DashboardLayoutClientProps {
    children: React.ReactNode;
    user: AuthUser | null;
    initialProStatus?: InitialProStatus | null;
    initialDisabledFlags?: string[];
    initialTourState?: DashboardTourState;
    initialShowWelcomeGuideModal?: boolean;
}

export function DashboardLayoutClient({
    children,
    user,
    initialProStatus,
    initialDisabledFlags,
    initialTourState = DEFAULT_DASHBOARD_TOUR_STATE,
    initialShowWelcomeGuideModal = false,
}: DashboardLayoutClientProps) {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const ensureSidebarExpanded = useCallback(() => {
        setCollapsed(false);
    }, []);

    return (
        <DashboardButtonSizeProvider>
            <DashboardProvider initialDisabledFlags={initialDisabledFlags}>
                <ProProvider initialProStatus={initialProStatus}>
                    <SampleModeProvider>
                        <DashboardTourProvider
                            initialTourState={initialTourState}
                            onEnsureSidebarExpanded={ensureSidebarExpanded}
                        >
                        <TradingStyleAutoSync userId={user?.id} />
                        <div
                            className="h-dvh font-sans flex flex-col overflow-hidden"
                            style={{ backgroundColor: "var(--dashboard-bg)" }}
                        >
                    {/* Admin Impersonation Alert Banner */}
                    <ImpersonationBanner user={user} />

                    {/* Top Header - Full Width */}
                    <Header
                        onMobileMenuClick={() => setMobileMenuOpen(true)}
                        user={user}
                        collapsed={collapsed}
                        setCollapsed={setCollapsed}
                    />

                    <div className="flex flex-1 overflow-hidden">
                        {/* Sidebar for Desktop */}
                        <Sidebar
                            collapsed={collapsed}
                            setCollapsed={setCollapsed}
                        />

                        {/* Main Content Area */}
                        <main className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 sm:px-4 pt-0 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:p-4 lg:pt-0 w-full custom-scrollbar">
                            <div className="w-full max-w-full">{children}</div>
                        </main>
                    </div>

                    {/* Mobile Sidebar — with section labels */}
                    <MobileSidebar
                        isOpen={mobileMenuOpen}
                        onClose={() => setMobileMenuOpen(false)}
                    />

                    <FloatingQuickActions />

                    {/* Mobile Bottom Tab Bar */}
                    <MobileBottomTabBar />

                    {/* Level Up Celebration Modal */}
                    <LevelUpModal />

                    {/* Milestone Celebration Modal */}
                    <MilestoneCelebrationModal />

                    {/* First-Time Welcome Guide Modal */}
                    <WelcomeGuideModal
                        shouldShow={initialShowWelcomeGuideModal}
                        userName={user?.name}
                    />
                </div>
                        </DashboardTourProvider>
                </SampleModeProvider>
            </ProProvider>
        </DashboardProvider>
        </DashboardButtonSizeProvider>
    );
}
