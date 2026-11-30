import { ReactNode } from "react";
import { FadeInObserver } from "./FadeInObserver";

interface FadeInProps {
    children: ReactNode;
    delay?: number;
    direction?: "up" | "down" | "left" | "right" | "none";
    duration?: number;
    className?: string;
}

export function FadeIn({
    children,
    delay = 0,
    direction = "up",
    duration = 0.4,
    className,
}: FadeInProps) {
    return (
        <div
            data-tnt-reveal={direction}
            data-tnt-delay={delay ? String(delay) : undefined}
            data-tnt-duration={duration !== 0.4 ? String(duration) : undefined}
            className={className}
        >
            <FadeInObserver />
            {children}
        </div>
    );
}
