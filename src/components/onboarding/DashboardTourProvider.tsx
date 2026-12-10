"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import { usePathname } from "next/navigation";
import { type DashboardTourState } from "@/lib/onboarding/tour-state";
import {
    type ResolvedTourStep,
    resolveVisibleTourSteps,
} from "./tour-steps";
import { persistTourState } from "./tour-storage";
import { SpotlightOverlay } from "./SpotlightOverlay";

interface DashboardTourContextValue {
    isOpen: boolean;
    startTour: () => void;
}

const DashboardTourContext = createContext<DashboardTourContextValue>({
    isOpen: false,
    startTour: () => {},
});

export function useDashboardTour() {
    return useContext(DashboardTourContext);
}

export function DashboardTourProvider({
    children,
    initialTourState,
    onEnsureSidebarExpanded,
}: {
    children: React.ReactNode;
    initialTourState: DashboardTourState;
    onEnsureSidebarExpanded?: () => void;
}) {
    const pathname = usePathname();
    const [, setTourState] = useState<DashboardTourState>(initialTourState);
    const [steps, setSteps] = useState<ResolvedTourStep[]>([]);
    const [stepIndex, setStepIndex] = useState(0);
    const [isOpen, setIsOpen] = useState(false);

    const openWithFreshSteps = useCallback(() => {
        onEnsureSidebarExpanded?.();
        setTimeout(() => {
            const visible = resolveVisibleTourSteps();
            if (visible.length === 0) return;
            setSteps(visible);
            setStepIndex(0);
            setIsOpen(true);
        }, 120);
    }, [onEnsureSidebarExpanded]);

    useEffect(() => {
        if (pathname !== "/dashboard") {
            setIsOpen(false);
        }
    }, [pathname]);

    const markCompletedAndClose = useCallback(() => {
        setIsOpen(false);
        setTourState((prev) => {
            const updated: DashboardTourState = {
                completed: true,
                views: Math.max(1, prev.views),
            };
            persistTourState(updated);
            return updated;
        });
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsOpen(false);
            if (e.key === "ArrowRight") {
                if (stepIndex >= steps.length - 1) markCompletedAndClose();
                else setStepIndex((i) => i + 1);
            }
            if (e.key === "ArrowLeft" && stepIndex > 0) {
                setStepIndex((i) => i - 1);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, stepIndex, steps.length, markCompletedAndClose]);

    const value = useMemo(
        () => ({ isOpen, startTour: openWithFreshSteps }),
        [isOpen, openWithFreshSteps]
    );
    const activeStep = isOpen ? steps[stepIndex] : undefined;

    return (
        <DashboardTourContext.Provider value={value}>
            {children}
            {activeStep && (
                <SpotlightOverlay
                    step={activeStep}
                    stepIndex={stepIndex}
                    totalSteps={steps.length}
                    onNext={() => {
                        if (stepIndex >= steps.length - 1) {
                            markCompletedAndClose();
                        } else {
                            setStepIndex((i) => i + 1);
                        }
                    }}
                    onPrev={() => setStepIndex((i) => Math.max(0, i - 1))}
                    onSkip={markCompletedAndClose}
                    onClose={() => setIsOpen(false)}
                />
            )}
        </DashboardTourContext.Provider>
    );
}
