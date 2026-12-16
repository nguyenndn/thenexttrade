"use client";

import { useProAccess } from "./ProProvider";
import { Crown, Lock, ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface ProGateProps {
    children: ReactNode;
    feature?: string;
    accountId?: string;
    fallback?: ReactNode;
    previewCount?: number;
}

const USER_LEVEL_PRO_FEATURES = new Set([
    "edge-leak",
    "rule-violations",
    "ai-coach",
    "advanced-analytics",
    "export",
]);

/**
 * Wraps Pro-only content. Shows children for Pro users,
 * shows a blurred preview + upgrade CTA for free users.
 */
export function ProGate({
    children,
    feature,
    accountId,
    fallback,
    previewCount,
}: ProGateProps) {
    const {
        isPro,
        status,
        loading,
        getAccountStatus,
        policyState: globalPolicyState,
    } = useProAccess();

    // Account-scoped check: if accountId is provided, check that specific account,
    // except for user-level Pro features when global Pro (Trial or Partner Pro) is active.
    const accountStatus = accountId ? getAccountStatus(accountId) : null;
    const isUserLevelFeature = Boolean(
        feature && USER_LEVEL_PRO_FEATURES.has(feature)
    );
    const isUnlocked = accountId
        ? Boolean(accountStatus?.isPro) || (isUserLevelFeature && isPro)
        : isPro;

    if (loading) {
        return (
            <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-gray-400 dark:text-gray-500" />
            </div>
        );
    }

    if (isUnlocked) return <>{children}</>;

    if (fallback) return <>{fallback}</>;

    const effectiveStatus = isUserLevelFeature
        ? status
        : (accountStatus?.status ?? status);
    const hasPartnerEntitlement =
        effectiveStatus === "ACTIVE" || effectiveStatus === "GRACE";
    const effectivePolicyState = isUserLevelFeature
        ? globalPolicyState
        : (accountStatus?.policyState ?? globalPolicyState);

    return (
        <ProTeaser
            feature={feature}
            isPaused={hasPartnerEntitlement && effectivePolicyState === "PAUSED"}
        />
    );
}

function ProTeaser({
    feature,
    isPaused,
}: {
    feature?: string;
    isPaused: boolean;
}) {
    const featureLabels: Record<string, string> = {
        "ai-coach": "AI Weekly Coach",
        "edge-leak": "Edge Leak Detector",
        "rule-violations": "Rule Violation Tracker",
        "advanced-analytics": "Advanced Analytics",
        export: "Data Export",
    };

    const label = feature ? featureLabels[feature] || feature : "This feature";
    const title = isPaused
        ? "Your VIP access is paused"
        : "Your 7-day trial has ended";
    const description = isPaused
        ? "Your journal history stays 100% safe. VIP pauses automatically during idle breaks or low balances and restores as soon as your account meets the active policy below."
        : `Your 7-day trial has ended. Continue using ${label} by activating VIP access.`;

    return (
        <div className="relative overflow-hidden rounded-lg border border-dashboard bg-white dark:bg-[#1E2028]">
            {/* Blurred background decoration */}
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-amber-600/5" />
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl" />

            <div className="relative flex flex-col items-center px-4 py-8 sm:px-6 sm:py-10 text-center">
                <div className="mb-4 rounded-full bg-amber-50 dark:bg-amber-500/10 p-4">
                    <Lock className="h-8 w-8 text-amber-500 dark:text-amber-400" />
                </div>

                <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                    {title}
                </h3>
                <p className="mt-2 max-w-sm text-sm text-gray-500 dark:text-gray-400">
                    {description}
                </p>
                <ul className="mt-4 space-y-2 text-left text-sm text-gray-600 dark:text-gray-300">
                    <li className="flex items-start gap-2">
                        <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        Maintain at least $200 in a REAL partner MT5 account (Exness, Vantage, VT Markets, or Ultima Markets — Standard or Raw/ECN).
                    </li>
                    <li className="flex items-start gap-2">
                        <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        Trade at least 2.0 verified lots per rolling 30 days (after your 30-day onboarding grace window).
                    </li>
                    <li className="flex items-start gap-2">
                        <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        Sync via Trade Manager EA (Sync Key, zero password) or 1-Click Cloud Sync — access auto-restores on your next qualifying sync.
                    </li>
                </ul>

                <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
                    <Link
                        href="/dashboard/pro"
                        className={cn(
                            buttonVariants({ variant: "primary", size: "md" }),
                            "inline-flex w-full sm:w-auto justify-center px-4 text-xs sm:text-sm h-auto min-h-9 py-2 gap-2 font-bold"
                        )}
                    >
                        <Crown className="h-4 w-4" />
                        Unlock Partner Pro ($0)
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                        href="/dashboard/accounts?action=add&mode=pro"
                        className={cn(
                            buttonVariants({ variant: "outline", size: "md" }),
                            "inline-flex w-full sm:w-auto justify-center px-4 text-xs sm:text-sm h-auto min-h-9 py-2 gap-2 font-bold"
                        )}
                    >
                        Connect Partner MT5
                    </Link>
                </div>

                <p className="mt-3 text-xs text-gray-400 dark:text-gray-500">
                    Demo and contest accounts never count toward funding or VIP volume.
                </p>
            </div>
        </div>
    );
}
