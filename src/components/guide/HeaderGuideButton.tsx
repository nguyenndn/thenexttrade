"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";

const ContextualHelpDrawer = dynamic(
    () =>
        import("./ContextualHelpDrawer").then(
            (m) => m.ContextualHelpDrawer
        ),
    { ssr: false }
);

export function HeaderGuideButton() {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(false);
    const [hasOpened, setHasOpened] = useState(false);

    useEffect(() => {
        setIsOpen(false);
    }, [pathname]);

    if (!pathname?.startsWith("/dashboard")) {
        return null;
    }

    const handleOpen = () => {
        setHasOpened(true);
        setIsOpen(true);
    };

    return (
        <>
            <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleOpen}
                aria-label="Open User Guide"
                title="User Guide & Quick Help"
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-amber-600 dark:hover:text-gold hover:bg-gold/10"
            >
                <HelpCircle size={15} />
                <span className="hidden xl:inline">Guide</span>
            </Button>

            {hasOpened && (
                <ContextualHelpDrawer
                    isOpen={isOpen}
                    onClose={() => setIsOpen(false)}
                />
            )}
        </>
    );
}
