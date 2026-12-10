"use client";

import { useId, useMemo } from "react";
import { dashboardMenuItems, type DashboardSidebarSection } from "@/config/navigation";
import { useFeatureFlags } from "@/lib/dashboard-context";
import type {
    GuideModuleId,
    GuideReplayPanel,
    GuideReplayStep,
} from "@/lib/guide/dashboard-guide-types";
import { cn } from "@/lib/utils";

interface GuideReplayStageProps {
    moduleId: GuideModuleId;
    topBarTitle: string;
    topBarBadge: string;
    panels: GuideReplayPanel[];
    activeStep: GuideReplayStep;
    compact?: boolean;
    className?: string;
}

type PanelTone = NonNullable<GuideReplayPanel["tone"]>;

const TONE_MAP: Record<PanelTone, { stroke: string; soft: string; solid: string; text: string }> = {
    gold: { stroke: "#D97706", soft: "rgba(245, 158, 11, 0.14)", solid: "#F59E0B", text: "#D97706" },
    emerald: { stroke: "#089981", soft: "rgba(8, 153, 129, 0.14)", solid: "#089981", text: "#089981" },
    blue: { stroke: "#2563EB", soft: "rgba(37, 99, 235, 0.13)", solid: "#2563EB", text: "#2563EB" },
    rose: { stroke: "#E11D48", soft: "rgba(225, 29, 72, 0.13)", solid: "#E11D48", text: "#E11D48" },
    slate: { stroke: "var(--stage-border)", soft: "var(--stage-surface)", solid: "var(--stage-surface-alt)", text: "var(--stage-text)" },
};

const HREF_TO_MODULE_ID: Record<string, GuideModuleId> = {
    "/dashboard": "dashboard",
    "/dashboard/accounts": "accounts",
    "/dashboard/journal": "journal",
    "/dashboard/strategies": "strategies",
    "/dashboard/analytics": "analytics",
    "/dashboard/academy": "academy",
    "/dashboard/leaderboard": "leaderboard",
    "/dashboard/trading-systems": "trading-systems",
    "/dashboard/loyalty": "loyalty",
};

const SECTION_ORDER: DashboardSidebarSection[] = ["TRADING", "GROWTH"];

function clamp(val: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, val));
}

function PanelNode({ panel, isTarget, clipId }: { panel: GuideReplayPanel; isTarget: boolean; clipId: string }) {
    const tone = TONE_MAP[panel.tone ?? "slate"];
    const { x, y, w, h, kind, label, sublabel } = panel;
    const isToned = Boolean(panel.tone && panel.tone !== "slate");
    const isSolidBtn = kind === "button" && isToned;
    const isControl = kind === "button" || kind === "input" || kind === "tab" || kind === "badge";
    const visualH = isControl ? Math.min(h, 17) : h;
    const visualY = y + (h - visualH) / 2;
    const fill = isSolidBtn
        ? tone.solid
        : kind === "badge" || kind === "tab"
          ? tone.soft
          : kind === "input"
            ? "var(--stage-surface-alt)"
            : isControl
              ? "var(--stage-surface)"
              : "var(--stage-surface)";
    const rx =
        kind === "badge"
            ? Math.min(visualH / 2, 6)
            : kind === "tab"
              ? 3
              : kind === "button" || kind === "input"
                ? 4
                : 5;
    const strokeColor = isTarget
        ? "#F59E0B"
        : isSolidBtn
          ? tone.solid
          : isControl && isToned
            ? tone.stroke
            : "var(--stage-border)";
    const textFill = isSolidBtn ? "#FFFFFF" : isToned ? tone.text : "var(--stage-text)";
    const isCentered = kind === "button" || kind === "badge" || kind === "tab";

    const cardCols = w >= 280 ? 4 : w >= 180 ? 3 : 2;
    const tileGap = 6;
    const tileW = (w - 16 - tileGap * (cardCols - 1)) / cardCols;
    const tileY = visualY + (sublabel ? 28 : 20);
    const tileH = Math.max(14, visualY + visualH - tileY - 7);

    const chartTop = visualY + (sublabel ? 30 : 22);
    const chartBot = visualY + visualH - 9;
    const chartMidY = (chartTop + chartBot) / 2;
    const chartPoints = [
        [x + 10, chartBot - 2],
        [x + w * 0.28, chartMidY + 4],
        [x + w * 0.48, chartBot - 5],
        [x + w * 0.72, chartMidY - 5],
        [x + w - 10, chartTop + 3],
    ];
    const chartPolyline = chartPoints.map(([px, py]) => `${px},${py}`).join(" ");
    const chartArea = `${x + 10},${chartBot} ${chartPolyline} ${x + w - 10},${chartBot}`;

    return (
        <g>
            {isTarget && (
                <rect
                    x={x - 2}
                    y={visualY - 2}
                    width={w + 4}
                    height={visualH + 4}
                    rx={rx + 1.5}
                    fill="rgba(245, 158, 11, 0.08)"
                    stroke="#F59E0B"
                    strokeWidth={1.2}
                    className="animate-pulse"
                />
            )}
            <clipPath id={clipId}>
                <rect x={x + 2} y={visualY + 1} width={Math.max(4, w - 4)} height={Math.max(4, visualH - 2)} rx={rx} />
            </clipPath>
            <rect
                x={x}
                y={visualY}
                width={w}
                height={visualH}
                rx={rx}
                fill={fill}
                stroke={strokeColor}
                strokeWidth={isTarget ? 1.15 : 0.75}
            />
            <g clipPath={`url(#${clipId})`}>
                {isCentered ? (
                    <>
                        <text
                            x={x + w / 2}
                            y={visualY + visualH / 2 + 2.2}
                            textAnchor="middle"
                            fontSize={kind === "badge" ? 5.8 : 6.2}
                            fontWeight={700}
                            fill={textFill}
                            className="tabular-nums"
                        >
                            {label}
                        </text>
                        {kind === "tab" && (isTarget || isToned) && (
                            <rect x={x + 6} y={visualY + visualH - 2} width={Math.max(8, w - 12)} height={1.5} rx={0.75} fill={tone.stroke} />
                        )}
                    </>
                ) : (
                    <>
                        {kind !== "input" && isToned && (
                            <circle cx={x + 9.5} cy={visualY + 9.5} r={2} fill={tone.stroke} />
                        )}
                        <text
                            x={x + (kind !== "input" && isToned ? 14.5 : 8)}
                            y={visualY + (kind === "input" ? visualH / 2 + 2.3 : 12)}
                            fontSize={kind === "input" ? 6.4 : 6.8}
                            fontWeight={700}
                            fill={kind === "input" ? "var(--stage-muted)" : "var(--stage-text)"}
                            className="tabular-nums"
                        >
                            {label}
                        </text>
                        {sublabel && kind !== "input" && (
                            <text
                                x={x + 8}
                                y={visualY + 21}
                                fontSize={5.5}
                                fontWeight={600}
                                fill={isToned ? tone.text : "var(--stage-muted)"}
                                className="tabular-nums"
                            >
                                {sublabel}
                            </text>
                        )}
                        {kind === "card" && visualH >= 44 && (
                            <g>
                                {Array.from({ length: cardCols }).map((_, idx) => {
                                    const tx = x + 8 + idx * (tileW + tileGap);
                                    const accentBar = idx === 0 && isToned ? tone.stroke : idx % 2 === 0 ? "#089981" : "#F59E0B";
                                    return (
                                        <g key={idx}>
                                            <rect
                                                x={tx}
                                                y={tileY}
                                                width={tileW}
                                                height={tileH}
                                                rx={3}
                                                fill="var(--stage-bg)"
                                                stroke="var(--stage-border)"
                                                strokeWidth={0.55}
                                            />
                                            <rect x={tx + 5} y={tileY + 5} width={Math.max(12, tileW * 0.46)} height={2.5} rx={1.25} fill="var(--stage-muted)" fillOpacity={0.35} />
                                            <rect x={tx + 5} y={tileY + Math.min(tileH - 6, 11)} width={Math.max(14, tileW * 0.6)} height={3.5} rx={1.5} fill={accentBar} fillOpacity={0.75} />
                                        </g>
                                    );
                                })}
                            </g>
                        )}
                        {kind === "chart" && visualH >= 48 && (
                            <g>
                                <line x1={x + 8} x2={x + w - 8} y1={chartMidY} y2={chartMidY} stroke="var(--stage-border)" strokeDasharray="2 2" strokeWidth={0.5} />
                                <line x1={x + 8} x2={x + w - 8} y1={chartBot} y2={chartBot} stroke="var(--stage-border)" strokeWidth={0.5} />
                                <polygon points={chartArea} fill={isToned ? tone.soft : "rgba(8, 153, 129, 0.1)"} />
                                <polyline
                                    points={chartPolyline}
                                    fill="none"
                                    stroke={isToned ? tone.stroke : "#089981"}
                                    strokeWidth={1.25}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </g>
                        )}
                        {kind === "table" && visualH >= 48 && (
                            <g>
                                <rect x={x + 8} y={visualY + (sublabel ? 26 : 19)} width={w - 16} height={8} rx={2} fill="var(--stage-surface-alt)" />
                                {[0, 1, 2].map((idx) => {
                                    const rowY = visualY + (sublabel ? 38 : 31) + idx * Math.min(13, Math.max(9, (visualH - 36) / 3));
                                    if (rowY + 7 > visualY + visualH) return null;
                                    return (
                                        <g key={idx}>
                                            <line x1={x + 8} x2={x + w - 8} y1={rowY} y2={rowY} stroke="var(--stage-border)" strokeWidth={0.5} />
                                            <rect x={x + 10} y={rowY + 3} width={Math.max(20, w * 0.34)} height={3} rx={1.5} fill="var(--stage-muted)" fillOpacity={0.35} />
                                            <rect x={x + w - 34} y={rowY + 2.5} width={22} height={4} rx={2} fill={idx === 1 ? "rgba(225,29,72,0.45)" : "rgba(8,153,129,0.5)"} />
                                        </g>
                                    );
                                })}
                            </g>
                        )}
                    </>
                )}
            </g>
        </g>
    );
}

export function GuideReplayStage({ moduleId, topBarTitle, topBarBadge, panels, activeStep, compact = false, className }: GuideReplayStageProps) {
    const uid = useId().replace(/:/g, "");
    const { isEnabled } = useFeatureFlags();
    const sidebarGroups = useMemo(() => {
        const visible = dashboardMenuItems.filter(
            (item) => !item.featureFlag || isEnabled(item.featureFlag)
        );
        return SECTION_ORDER.map((section) => ({
            section,
            items: visible.filter((item) => item.section === section),
        })).filter((group) => group.items.length > 0);
    }, [isEnabled]);

    const sidebarRows = useMemo(() => {
        const rows: Array<
            | { kind: "section"; label: string; y: number }
            | { kind: "item"; label: string; targetModuleId: GuideModuleId | undefined; y: number }
        > = [];
        let cursorY = 33;
        sidebarGroups.forEach((group, groupIdx) => {
            if (groupIdx > 0) cursorY += 4;
            rows.push({ kind: "section", label: group.section, y: cursorY });
            cursorY += 10;
            for (const item of group.items) {
                rows.push({
                    kind: "item",
                    label: item.name,
                    targetModuleId: HREF_TO_MODULE_ID[item.href],
                    y: cursorY,
                });
                cursorY += 15;
            }
        });
        return rows;
    }, [sidebarGroups]);

    const cx = clamp(activeStep.cursorX, 14, 546);
    const cy = clamp(activeStep.cursorY, 14, 232);
    const badgeW = clamp(activeStep.calloutText.length * 3.9 + 16, 66, 168);
    const badgeH = 15.5;
    const badgeX = clamp(cx + 11 + badgeW > 550 ? cx - badgeW - 9 : cx + 11, 8, 552 - badgeW);
    const badgeY = clamp(cy + 10 + badgeH > 236 ? cy - badgeH - 7 : cy + 10, 8, 238 - badgeH);
    const sidebarClipId = `sidebar-clip-${uid}`;

    return (
        <div
            className={cn(
                "w-full flex flex-col select-none bg-white dark:bg-[#131722]",
                "[--stage-bg:#F8FAFC] dark:[--stage-bg:#0E121B]",
                "[--stage-sidebar:#F1F5F9] dark:[--stage-sidebar:#131825]",
                "[--stage-surface:#FFFFFF] dark:[--stage-surface:#181E2E]",
                "[--stage-surface-alt:#EEF2F6] dark:[--stage-surface-alt:#20273B]",
                "[--stage-border:#E2E8F0] dark:[--stage-border:#2B3348]",
                "[--stage-text:#0F172A] dark:[--stage-text:#E2E8F0]",
                "[--stage-muted:#64748B] dark:[--stage-muted:#94A3B8]",
                className
            )}
        >
            <div className={cn("px-3 shrink-0 flex items-center justify-between gap-2 border-b border-[#E0E3EB] dark:border-[#2A2E39]", compact ? "h-6" : "h-7")}>
                <div className="flex items-center gap-2 min-w-0">
                    <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    <span className="text-[11px] font-bold text-[#131722] dark:text-[#E2E8F0] truncate">{topBarTitle}</span>
                </div>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-amber-500/12 text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                    {topBarBadge}
                </span>
            </div>

            <div className="relative w-full aspect-[560/246] bg-[var(--stage-bg)]">
                <svg viewBox="0 0 560 246" className="w-full h-full block" role="img" aria-label={`${topBarTitle} interactive walkthrough preview`}>
                    <rect x={0} y={0} width={560} height={246} fill="var(--stage-bg)" />
                    <rect x={6} y={8} width={90} height={230} rx={6} fill="var(--stage-sidebar)" stroke="var(--stage-border)" strokeWidth={1} />
                    <clipPath id={sidebarClipId}>
                        <rect x={8} y={10} width={86} height={226} rx={4} />
                    </clipPath>
                    <g clipPath={`url(#${sidebarClipId})`}>
                        <circle cx={17} cy={19} r={3.2} fill="#F59E0B" />
                        <text x={24} y={21.8} fontSize={7.2} fontWeight={800} fill="var(--stage-text)">TheNextTrade</text>

                        {sidebarRows.map((row) => {
                            if (row.kind === "section") {
                                return (
                                    <text key={`sec-${row.label}`} x={14} y={row.y + 4} fontSize={5.2} fontWeight={800} letterSpacing={0.5} fill="var(--stage-muted)">
                                        {row.label}
                                    </text>
                                );
                            }
                            const active = row.targetModuleId === moduleId;
                            return (
                                <g key={row.label}>
                                    {active && (
                                        <>
                                            <rect x={10} y={row.y} width={82} height={13} rx={3} fill="rgba(245, 158, 11, 0.16)" />
                                            <rect x={10} y={row.y + 2} width={2} height={9} rx={1} fill="#F59E0B" />
                                        </>
                                    )}
                                    <rect x={15} y={row.y + 4} width={5} height={5} rx={1.2} fill={active ? "#F59E0B" : "var(--stage-muted)"} fillOpacity={active ? 1 : 0.45} />
                                    <text x={23} y={row.y + 8.6} fontSize={6.1} fontWeight={active ? 700 : 600} fill={active ? "#D97706" : "var(--stage-muted)"}>
                                        {row.label}
                                    </text>
                                </g>
                            );
                        })}

                        <line x1={12} x2={90} y1={214} y2={214} stroke="var(--stage-border)" strokeWidth={0.8} />
                        <rect x={15} y={221} width={5} height={5} rx={1.2} fill="var(--stage-muted)" fillOpacity={0.55} />
                        <text x={23} y={225.5} fontSize={6.1} fontWeight={600} fill="var(--stage-muted)">User Guide</text>
                    </g>

                    {panels.map((panel) => (
                        <PanelNode key={panel.id} panel={panel} isTarget={panel.id === activeStep.targetId} clipId={`clip-${uid}-${panel.id}`} />
                    ))}

                    <g style={{ transform: `translate(${badgeX}px, ${badgeY}px)` }} className="transition-all duration-500 ease-out pointer-events-none">
                        <rect x={0} y={0} width={badgeW} height={badgeH} rx={3.5} fill="#0F172A" stroke="#F59E0B" strokeWidth={0.85} />
                        <text x={badgeW / 2} y={10} textAnchor="middle" fontSize={6.2} fontWeight={700} fill="#F8FAFC" className="tabular-nums">
                            {activeStep.calloutText}
                        </text>
                    </g>

                    <g style={{ transform: `translate(${cx}px, ${cy}px)` }} className="transition-all duration-500 ease-out pointer-events-none">
                        <circle r={7.5} fill="none" stroke="#F59E0B" strokeWidth={1.1} className="animate-ping" style={{ animationDuration: "1.8s" }} />
                        <circle r={3} fill="rgba(245, 158, 11, 0.25)" stroke="#F59E0B" strokeWidth={0.95} />
                        <path transform="scale(0.75)" d="M 0 0 L 0 13.5 L 3.4 10.2 L 6.2 15.2 L 8.2 14.1 L 5.4 9.1 L 10.2 9.1 Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth={1.1} strokeLinejoin="round" />
                    </g>
                </svg>
            </div>
        </div>
    );
}
