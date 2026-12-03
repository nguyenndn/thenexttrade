import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminPageHeaderProps {
    title: string;
    description: string;
    backHref?: string;
    children?: React.ReactNode;
    className?: string;
}

export function AdminPageHeader({
    title,
    description,
    backHref,
    children,
    className,
}: AdminPageHeaderProps) {
    const hasChildren = React.Children.toArray(children).length > 0;

    return (
        <div
            className={cn(
                "flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6",
                className
            )}
        >
            <div className="flex items-center gap-4 min-w-0">
                {backHref && (
                    <Link
                        href={backHref}
                        className="p-2 -ml-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors shrink-0"
                        aria-label="Go back"
                    >
                        <ArrowLeft size={20} className="text-gray-600" />
                    </Link>
                )}
                {/* Gradient Bar */}
                <div className="w-1 self-stretch min-h-[40px] rounded-full bg-gradient-to-b from-amber-400 via-amber-500 to-amber-600 shadow-[0_0_8px_rgba(245,158,11,0.25)] shrink-0" />
                <div className="min-w-0">
                    <h1 className="text-xl font-bold text-gray-700 dark:text-white tracking-tight break-words">
                        {title}
                    </h1>
                    <p className="text-sm text-gray-600 dark:text-gray-300 mt-0.5 break-words">
                        {description}
                    </p>
                </div>
            </div>
            {hasChildren && (
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">{children}</div>
            )}
        </div>
    );
}

