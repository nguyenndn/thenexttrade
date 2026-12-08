"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { normalizeCountryCode } from "@/lib/country-utils";

export interface CountryFlagIconProps {
    code?: string | null;
    countryName?: string | null;
    size?: "xs" | "sm" | "md";
    className?: string;
}

const SIZE_CLASSES: Record<"xs" | "sm" | "md", string> = {
    xs: "w-3.5 h-2.5",
    sm: "w-4 h-3",
    md: "w-5 h-3.5",
};

/**
 * Renders a crisp 4:3 SVG country flag via the app's whitelisted CDN,
 * falling back to a compact ISO code pill if the image fails to load.
 */
export function CountryFlagIcon({
    code,
    countryName,
    size = "sm",
    className,
}: CountryFlagIconProps) {
    const normalized = normalizeCountryCode(code);
    const [failedCode, setFailedCode] = useState<string | null>(null);

    if (!normalized) return null;

    if (failedCode === normalized) {
        return (
            <span
                title={countryName || normalized}
                className={cn(
                    "inline-flex items-center justify-center rounded-[2px] border border-dashboard bg-gray-100 dark:bg-white/10 px-1 py-0.5 text-[8px] font-bold uppercase leading-none text-gray-600 dark:text-gray-300 shrink-0",
                    className
                )}
            >
                {normalized}
            </span>
        );
    }

    return (
        <img
            src={`https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/${normalized.toLowerCase()}.svg`}
            alt={countryName || normalized}
            title={countryName || normalized}
            loading="lazy"
            decoding="async"
            onError={() => setFailedCode(normalized)}
            className={cn(
                "inline-block shrink-0 rounded-[2px] object-cover ring-1 ring-black/10 dark:ring-white/15",
                SIZE_CLASSES[size],
                className
            )}
        />
    );
}
