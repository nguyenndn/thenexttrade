"use client";

import { useEffect, useRef } from "react";

const OFFSETS: Record<string, string> = {
    up: "translate3d(0, 24px, 0)",
    down: "translate3d(0, -24px, 0)",
    left: "translate3d(24px, 0, 0)",
    right: "translate3d(-24px, 0, 0)",
    none: "translate3d(0, 0, 0)",
};

/**
 * Leaf-only intersection reveal controller attached inside a Server Component
 * wrapper (`FadeIn`). Keeping this as a zero-children client leaf prevents Next.js
 * from serializing entire Server Component trees into inline RSC payloads.
 */
export function FadeInObserver() {
    const markerRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const el = markerRef.current?.parentElement;
        if (!el) return;

        const reducedMotion =
            typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        if (reducedMotion || !("IntersectionObserver" in window)) {
            return;
        }

        // Skip animation for elements already within or near the initial viewport
        // so first paint has zero opacity flicker.
        if (el.getBoundingClientRect().top < window.innerHeight * 0.92) {
            return;
        }

        const direction = el.dataset.tntReveal || "up";
        const delay = Number(el.dataset.tntDelay || "0") || 0;
        const duration = Number(el.dataset.tntDuration || "0.4") || 0.4;
        const offset = OFFSETS[direction] ?? OFFSETS.up;

        el.style.opacity = "0";
        el.style.transform = offset;
        el.style.willChange = "opacity, transform";

        let revealed = false;
        let rafId = 0;
        let resetWillChangeTimer = 0;

        const reveal = () => {
            if (revealed) return;
            revealed = true;
            el.style.transition = `opacity ${duration}s ease-out ${delay}s, transform ${duration}s ease-out ${delay}s`;
            el.style.opacity = "1";
            el.style.transform = "translate3d(0, 0, 0)";
            resetWillChangeTimer = window.setTimeout(() => {
                el.style.willChange = "auto";
            }, Math.ceil((delay + duration) * 1000) + 50);
        };

        const fallbackTimer = window.setTimeout(reveal, 1500);

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    rafId = window.requestAnimationFrame(reveal);
                    window.clearTimeout(fallbackTimer);
                    observer.unobserve(el);
                }
            },
            { rootMargin: "120px 0px 120px 0px", threshold: 0 }
        );

        rafId = window.requestAnimationFrame(() => {
            if (!revealed) {
                observer.observe(el);
            }
        });

        return () => {
            window.clearTimeout(fallbackTimer);
            window.clearTimeout(resetWillChangeTimer);
            if (rafId) window.cancelAnimationFrame(rafId);
            observer.disconnect();
            el.style.opacity = "";
            el.style.transform = "";
            el.style.transition = "";
            el.style.willChange = "";
        };
    }, []);

    return <span ref={markerRef} hidden aria-hidden="true" />;
}
