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

const CUSTOM_PANEL_IDS = new Set([
    "kpi-strip",
    "equity-widgets",
    "account-card",
    "quota-free-pro",
    "trade-table",
    "share-trade",
    "knowledge-tree",
    "lb-podium",
    "my-rank-card",
    "loyalty-ladder",
    "analytics-chart",
    "ea-catalog",
]);

function clamp(val: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, val));
}

function CustomPanelBody({
    panel,
    visualY,
    visualH,
}: {
    panel: GuideReplayPanel;
    visualY: number;
    visualH: number;
}) {
    const { id, x, w, sublabel } = panel;
    const topY = visualY + (sublabel ? 27 : 20);
    const botY = visualY + visualH - 6;
    const bodyH = Math.max(20, botY - topY);

    if (id === "kpi-strip") {
        const kpis = [
            { label: "Net P&L", value: "+$1,240", accent: "#089981" },
            { label: "Win Rate", value: "62%", accent: "#F59E0B" },
            { label: "Profit Factor", value: "2.14", accent: "#2563EB" },
        ];
        const gap = 8;
        const tileW = (w - 16 - gap * 2) / 3;
        return (
            <g>
                {kpis.map((kpi, idx) => {
                    const tx = x + 8 + idx * (tileW + gap);
                    return (
                        <g key={kpi.label}>
                            <rect
                                x={tx}
                                y={topY}
                                width={tileW}
                                height={bodyH}
                                rx={4}
                                fill="var(--stage-bg)"
                                stroke="var(--stage-border)"
                                strokeWidth={0.6}
                            />
                            <rect x={tx} y={topY + 4} width={2.5} height={bodyH - 8} rx={1.25} fill={kpi.accent} />
                            <text x={tx + 8} y={topY + 11.5} fontSize={6} fontWeight={600} fill="var(--stage-muted)">
                                {kpi.label}
                            </text>
                            <text
                                x={tx + 8}
                                y={topY + 26}
                                fontSize={9.2}
                                fontWeight={800}
                                fill={idx === 0 ? "#089981" : "var(--stage-text)"}
                                className="tabular-nums"
                            >
                                {kpi.value}
                            </text>
                        </g>
                    );
                })}
            </g>
        );
    }

    if (id === "equity-widgets") {
        const leftW = Math.round((w - 22) * 0.46);
        const rightX = x + 8 + leftW + 6;
        const rightW = w - 16 - leftW - 6;
        const calCols = 7;
        const calRows = 3;
        const cellGap = 2.5;
        const cellW = (leftW - 14 - cellGap * (calCols - 1)) / calCols;
        const cellH = (bodyH - 18 - cellGap * (calRows - 1)) / calRows;
        const calendarPattern = [
            1, 1, -1, 1, 0, 1, 1,
            -1, 1, 1, 1, -1, 1, 0,
            1, 0, 1, -1, 1, 1, 1,
        ];
        const curveTop = topY + 15;
        const curveBot = botY - 6;
        const curveMid = (curveTop + curveBot) / 2;
        const pts = [
            [rightX + 8, curveBot - 2],
            [rightX + rightW * 0.25, curveMid + 6],
            [rightX + rightW * 0.45, curveBot - 9],
            [rightX + rightW * 0.68, curveMid - 4],
            [rightX + rightW - 8, curveTop + 2],
        ];
        const poly = pts.map(([px, py]) => `${px},${py}`).join(" ");
        const area = `${rightX + 8},${curveBot} ${poly} ${rightX + rightW - 8},${curveBot}`;

        return (
            <g>
                <rect x={x + 8} y={topY} width={leftW} height={bodyH} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={x + 14} y={topY + 10.5} fontSize={6} fontWeight={700} fill="var(--stage-muted)">
                    Profit Calendar
                </text>
                {calendarPattern.map((state, idx) => {
                    const r = Math.floor(idx / calCols);
                    const c = idx % calCols;
                    const cx = x + 14 + c * (cellW + cellGap);
                    const cy = topY + 14 + r * (cellH + cellGap);
                    const fill =
                        state > 0
                            ? "rgba(8, 153, 129, 0.65)"
                            : state < 0
                              ? "rgba(225, 29, 72, 0.58)"
                              : "var(--stage-surface-alt)";
                    return <rect key={idx} x={cx} y={cy} width={cellW} height={cellH} rx={1.6} fill={fill} />;
                })}

                <rect x={rightX} y={topY} width={rightW} height={bodyH} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={rightX + 8} y={topY + 10.5} fontSize={6} fontWeight={700} fill="var(--stage-muted)">
                    Equity Curve
                </text>
                <line x1={rightX + 8} x2={rightX + rightW - 8} y1={curveMid} y2={curveMid} stroke="var(--stage-border)" strokeDasharray="2 2" strokeWidth={0.5} />
                <polygon points={area} fill="rgba(8, 153, 129, 0.14)" />
                <polyline points={poly} fill="none" stroke="#089981" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
            </g>
        );
    }

    if (id === "account-card") {
        const innerX = x + 8;
        const innerW = w - 16;
        return (
            <g>
                <rect x={innerX} y={topY} width={innerW} height={bodyH} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                {/* Top row: Account ID + REAL pill */}
                <text x={innerX + 8} y={topY + 14} fontSize={7.2} fontWeight={800} fill="var(--stage-text)" className="tabular-nums">
                    #452052665
                </text>
                <rect x={innerX + 60} y={topY + 6.5} width={18} height={8} rx={1.8} fill="rgba(8, 153, 129, 0.15)" stroke="#089981" strokeWidth={0.55} />
                <text x={innerX + 69} y={topY + 11.9} textAnchor="middle" fontSize={4.2} fontWeight={800} fill="#089981">
                    REAL
                </text>
                <text x={innerX + 8} y={topY + 25} fontSize={5.8} fontWeight={600} fill="var(--stage-muted)">
                    Exness-MT5Real48
                </text>

                {/* 2x2 Matrix Specs */}
                <rect x={innerX + 8} y={topY + 32} width={innerW - 16} height={56} rx={3.5} fill="var(--stage-surface)" stroke="var(--stage-border)" strokeWidth={0.55} />
                <line x1={innerX + innerW / 2} x2={innerX + innerW / 2} y1={topY + 32} y2={topY + 88} stroke="var(--stage-border)" strokeWidth={0.5} />
                <line x1={innerX + 8} x2={innerX + innerW - 8} y1={topY + 60} y2={topY + 60} stroke="var(--stage-border)" strokeWidth={0.5} />

                <text x={innerX + 14} y={topY + 42.5} fontSize={5.6} fontWeight={600} fill="var(--stage-muted)">Balance</text>
                <text x={innerX + 14} y={topY + 55} fontSize={7.1} fontWeight={800} fill="var(--stage-text)" className="tabular-nums">$4,820.00</text>
                <text x={innerX + innerW / 2 + 8} y={topY + 42.5} fontSize={5.6} fontWeight={600} fill="var(--stage-muted)">Equity</text>
                <text x={innerX + innerW / 2 + 8} y={topY + 55} fontSize={7.1} fontWeight={800} fill="#089981" className="tabular-nums">$4,915.40</text>

                <text x={innerX + 14} y={topY + 71} fontSize={5.6} fontWeight={600} fill="var(--stage-muted)">Platform</text>
                <text x={innerX + 14} y={topY + 83} fontSize={6.4} fontWeight={700} fill="var(--stage-text)">MT5 Cloud</text>
                <text x={innerX + innerW / 2 + 8} y={topY + 71} fontSize={5.6} fontWeight={600} fill="var(--stage-muted)">Last Sync</text>
                <text x={innerX + innerW / 2 + 8} y={topY + 83} fontSize={6.4} fontWeight={700} fill="#089981">2m ago</text>

                {/* Action buttons: Verify + Sync */}
                <rect x={innerX + 8} y={botY - 15} width={30} height={9.5} rx={2} fill="var(--stage-surface)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={innerX + 23} y={botY - 8.7} textAnchor="middle" fontSize={4.5} fontWeight={700} fill="var(--stage-text)">
                    Verify
                </text>
                <rect x={innerX + 42} y={botY - 15} width={30} height={9.5} rx={2} fill="#089981" />
                <text x={innerX + 57} y={botY - 8.7} textAnchor="middle" fontSize={4.5} fontWeight={700} fill="#FFFFFF">
                    Sync
                </text>
            </g>
        );
    }

    if (id === "quota-free-pro") {
        const innerX = x + 8;
        const innerW = w - 16;
        const rowGap = 6;
        const rowH = Math.min(44, (bodyH - rowGap * 2) / 3);
        const r1Y = topY;
        const r2Y = topY + rowH + rowGap;
        const r3Y = topY + (rowH + rowGap) * 2;
        const barW = innerW - 12;

        return (
            <g>
                <rect x={innerX} y={r1Y} width={innerW} height={rowH} rx={3.5} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.55} />
                <text x={innerX + 6} y={r1Y + 12} fontSize={5.2} fontWeight={700} fill="var(--stage-text)">
                    Free Tier
                </text>
                <text x={innerX + innerW - 6} y={r1Y + 12} textAnchor="end" fontSize={4.8} fontWeight={700} fill="#D97706" className="tabular-nums">
                    2 / 3 Accounts
                </text>
                <rect x={innerX + 6} y={r1Y + 21} width={barW} height={5} rx={2.5} fill="var(--stage-surface-alt)" />
                <rect x={innerX + 6} y={r1Y + 21} width={barW * 0.66} height={5} rx={2.5} fill="#F59E0B" />

                <rect x={innerX} y={r2Y} width={innerW} height={rowH} rx={3.5} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.55} />
                <text x={innerX + 6} y={r2Y + 12} fontSize={5.2} fontWeight={700} fill="var(--stage-text)">
                    Demo Auto-Approve
                </text>
                <text x={innerX + innerW - 6} y={r2Y + 12} textAnchor="end" fontSize={4.8} fontWeight={700} fill="#089981" className="tabular-nums">
                    1 / 3 Demo
                </text>
                <rect x={innerX + 6} y={r2Y + 21} width={barW} height={5} rx={2.5} fill="var(--stage-surface-alt)" />
                <rect x={innerX + 6} y={r2Y + 21} width={barW * 0.34} height={5} rx={2.5} fill="#089981" />

                <rect x={innerX} y={r3Y} width={innerW} height={rowH} rx={3.5} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.55} />
                <text x={innerX + 6} y={r3Y + 12} fontSize={5.2} fontWeight={700} fill="var(--stage-text)">
                    Partner IB Pro
                </text>
                <rect x={innerX + innerW - 46} y={r3Y + 5.5} width={40} height={9.5} rx={2} fill="rgba(8, 153, 129, 0.14)" stroke="#089981" strokeWidth={0.5} />
                <text x={innerX + innerW - 26} y={r3Y + 11.9} textAnchor="middle" fontSize={4.4} fontWeight={800} fill="#089981">
                    Exness Auto
                </text>
                <text x={innerX + 6} y={r3Y + 24.5} fontSize={4.8} fontWeight={600} fill="var(--stage-muted)">
                    Unlimited Live + .ex5
                </text>
            </g>
        );
    }

    if (id === "trade-table") {
        const rows = [
            { text: "XAUUSD BUY +$142", win: true },
            { text: "EURUSD SELL -$38", win: false },
            { text: "XAUUSD BUY +$95", win: true },
        ];
        const rowH = Math.min(20, (bodyH - 16) / 3);
        return (
            <g>
                <rect x={x + 8} y={topY} width={w - 16} height={12.5} rx={2.5} fill="var(--stage-surface-alt)" />
                <text x={x + 14} y={topY + 8.5} fontSize={5.8} fontWeight={700} fill="var(--stage-muted)">
                    Symbol · Side · Net P&amp;L
                </text>
                {rows.map((row, idx) => {
                    const ry = topY + 15.5 + idx * (rowH + 3.5);
                    const badgeFill = row.win ? "rgba(8, 153, 129, 0.14)" : "rgba(225, 29, 72, 0.14)";
                    const badgeColor = row.win ? "#089981" : "#E11D48";
                    return (
                        <g key={row.text + idx}>
                            <rect x={x + 8} y={ry} width={w - 16} height={rowH} rx={3} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.55} />
                            <circle cx={x + 16} cy={ry + rowH / 2} r={2.2} fill={badgeColor} />
                            <text x={x + 23} y={ry + rowH / 2 + 2.2} fontSize={6.2} fontWeight={700} fill="var(--stage-text)" className="tabular-nums">
                                {row.text}
                            </text>
                            <rect x={x + w - 46} y={ry + (rowH - 12) / 2} width={32} height={12} rx={2.5} fill={badgeFill} />
                            <text x={x + w - 30} y={ry + rowH / 2 + 2.1} textAnchor="middle" fontSize={5.8} fontWeight={800} fill={badgeColor}>
                                {row.win ? "WIN" : "LOSS"}
                            </text>
                        </g>
                    );
                })}
            </g>
        );
    }

    if (id === "share-trade") {
        const innerX = x + 8;
        const innerW = w - 16;
        const cardH = Math.max(44, bodyH - 14.5);
        const chartBaseY = topY + 24;
        const candles = [
            { x: innerX + 18, wickTop: chartBaseY + 14, wickBot: chartBaseY + 34, bodyY: chartBaseY + 18, bodyH: 10, bull: false },
            { x: innerX + 40, wickTop: chartBaseY + 12, wickBot: chartBaseY + 32, bodyY: chartBaseY + 15, bodyH: 12, bull: true, dot: "#2563EB" },
            { x: innerX + 62, wickTop: chartBaseY + 6, wickBot: chartBaseY + 26, bodyY: chartBaseY + 9, bodyH: 11, bull: true },
            { x: innerX + 84, wickTop: chartBaseY + 8, wickBot: chartBaseY + 24, bodyY: chartBaseY + 11, bodyH: 8, bull: false },
            { x: innerX + 106, wickTop: chartBaseY + 2, wickBot: chartBaseY + 20, bodyY: chartBaseY + 4, bodyH: 11, bull: true, dot: "#089981" },
        ];

        return (
            <g>
                <rect x={innerX} y={topY} width={innerW} height={cardH} rx={3.5} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={innerX + 7} y={topY + 13} fontSize={5.4} fontWeight={800} fill="var(--stage-text)">
                    XAUUSD BUY
                </text>
                <text x={innerX + innerW - 7} y={topY + 13} textAnchor="end" fontSize={6.1} fontWeight={800} fill="#089981" className="tabular-nums">
                    +$142
                </text>
                <line x1={innerX + 8} x2={innerX + innerW - 8} y1={chartBaseY + 21} y2={chartBaseY + 21} stroke="var(--stage-border)" strokeDasharray="2 2" strokeWidth={0.5} />
                <line x1={innerX + 40} y1={chartBaseY + 21} x2={innerX + 106} y2={chartBaseY + 6} stroke="#089981" strokeDasharray="1.8 1.8" strokeWidth={0.7} strokeOpacity={0.7} />
                {candles.map((c, idx) => {
                    const color = c.bull ? "#089981" : "#E11D48";
                    return (
                        <g key={idx}>
                            <line x1={c.x} x2={c.x} y1={c.wickTop} y2={c.wickBot} stroke={color} strokeWidth={0.9} />
                            <rect x={c.x - 3} y={c.bodyY} width={6} height={c.bodyH} rx={1} fill={color} />
                            {c.dot && (
                                <circle cx={c.x} cy={c.dot === "#2563EB" ? chartBaseY + 21 : chartBaseY + 6} r={2.2} fill={c.dot} stroke="#FFFFFF" strokeWidth={0.7} />
                            )}
                        </g>
                    );
                })}
                <rect x={innerX + (innerW - 46) / 2} y={botY - 11.5} width={46} height={9.5} rx={2} fill="#F59E0B" />
                <text x={innerX + innerW / 2} y={botY - 5.2} textAnchor="middle" fontSize={4.4} fontWeight={700} fill="#FFFFFF">
                    Download PNG
                </text>
            </g>
        );
    }

    if (id === "knowledge-tree") {
        const cx = x + w / 2;
        const base = botY - 6;
        const leaves = [
            { lx: cx - 54, ly: topY + 34 },
            { lx: cx - 34, ly: topY + 20 },
            { lx: cx + 34, ly: topY + 20 },
            { lx: cx + 54, ly: topY + 34 },
            { lx: cx - 22, ly: topY + 46 },
            { lx: cx + 22, ly: topY + 46 },
        ];
        const blooms = [
            { bx: cx, by: topY + 14 },
            { bx: cx - 64, by: topY + 24 },
            { bx: cx + 64, by: topY + 24 },
        ];
        return (
            <g>
                <rect x={x + 8} y={topY} width={w - 16} height={bodyH} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                {/* Trunk & branches */}
                <path
                    d={`M ${cx} ${base} L ${cx} ${topY + 22} M ${cx} ${base - 18} Q ${cx - 26} ${base - 32} ${cx - 60} ${topY + 26} M ${cx} ${base - 18} Q ${cx + 26} ${base - 32} ${cx + 60} ${topY + 26} M ${cx} ${base - 34} Q ${cx - 16} ${topY + 30} ${cx - 34} ${topY + 20} M ${cx} ${base - 34} Q ${cx + 16} ${topY + 30} ${cx + 34} ${topY + 20}`}
                    fill="none"
                    stroke="#92400E"
                    strokeWidth={2.2}
                    strokeLinecap="round"
                />
                {/* Emerald leaves */}
                {leaves.map((leaf, idx) => (
                    <circle key={idx} cx={leaf.lx} cy={leaf.ly} r={5.5} fill="rgba(8, 153, 129, 0.28)" stroke="#089981" strokeWidth={1} />
                ))}
                {/* Gold bloom nodes */}
                {blooms.map((bloom, idx) => (
                    <g key={idx}>
                        <circle cx={bloom.bx} cy={bloom.by} r={8} fill="rgba(245, 158, 11, 0.18)" />
                        <circle cx={bloom.bx} cy={bloom.by} r={4.5} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={0.8} />
                    </g>
                ))}
            </g>
        );
    }

    if (id === "lb-podium") {
        const blocks = [
            { rank: "#2", pct: "+41%", h: 21, fill: "rgba(37, 99, 235, 0.22)", stroke: "#2563EB", text: "#2563EB" },
            { rank: "#1", pct: "+68%", h: 30, fill: "rgba(245, 158, 11, 0.28)", stroke: "#F59E0B", text: "#D97706" },
            { rank: "#3", pct: "+29%", h: 16, fill: "rgba(8, 153, 129, 0.22)", stroke: "#089981", text: "#089981" },
        ];
        const blockW = 58;
        const startX = x + 16;
        return (
            <g>
                {blocks.map((b, idx) => {
                    const bx = startX + idx * (blockW + 8);
                    const by = botY - b.h;
                    return (
                        <g key={b.rank}>
                            <rect x={bx} y={by} width={blockW} height={b.h} rx={3} fill={b.fill} stroke={b.stroke} strokeWidth={0.9} />
                            <text x={bx + blockW / 2} y={by + 9} textAnchor="middle" fontSize={6.5} fontWeight={800} fill={b.text} className="tabular-nums">
                                {b.rank}
                            </text>
                            {b.h >= 20 && (
                                <text x={bx + blockW / 2} y={by + 17.5} textAnchor="middle" fontSize={5.8} fontWeight={700} fill="var(--stage-text)" className="tabular-nums">
                                    {b.pct}
                                </text>
                            )}
                        </g>
                    );
                })}
                <rect x={x + 224} y={topY + 2} width={w - 234} height={bodyH - 2} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={x + 234} y={topY + 13.5} fontSize={6.2} fontWeight={700} fill="var(--stage-text)">
                    2-1-3 Verified Podium
                </text>
                <text x={x + 234} y={topY + 24.5} fontSize={5.8} fontWeight={600} fill="#089981">
                    Live MT5 ROI % · Sprint Active
                </text>
            </g>
        );
    }

    if (id === "my-rank-card") {
        const innerX = x + 8;
        const innerW = w - 16;
        return (
            <g>
                <rect x={innerX} y={topY} width={innerW} height={bodyH} rx={3.5} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={innerX + 8} y={topY + 17} fontSize={8.2} fontWeight={800} fill="var(--stage-text)" className="tabular-nums">
                    #12 Your Rank
                </text>
                <text x={innerX + 8} y={topY + 34} fontSize={7.6} fontWeight={800} fill="#089981" className="tabular-nums">
                    +18.4% ROI
                </text>
                <rect x={innerX + 8} y={botY - 21} width={54} height={12} rx={2} fill="rgba(8, 153, 129, 0.14)" stroke="#089981" strokeWidth={0.55} />
                <circle cx={innerX + 14.5} cy={botY - 15} r={1.7} fill="#089981" />
                <text x={innerX + 36} y={botY - 13.3} textAnchor="middle" fontSize={4.8} fontWeight={800} fill="#089981">
                    Opt-in ON
                </text>
            </g>
        );
    }

    if (id === "loyalty-ladder") {
        const innerX = x + 8;
        const innerW = w - 16;
        const barX = innerX + 8;
        const barW = innerW - 16;
        const tiers = ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10"];
        return (
            <g>
                <rect x={innerX} y={topY} width={innerW} height={bodyH} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={barX} y={topY + 13} fontSize={6.2} fontWeight={700} fill="var(--stage-text)" className="tabular-nums">
                    Tier 4 Milestone Progress
                </text>
                <rect x={innerX + innerW - 44} y={topY + 4.5} width={36} height={12} rx={2.5} fill="rgba(8, 153, 129, 0.16)" stroke="#089981" strokeWidth={0.6} />
                <text x={innerX + innerW - 26} y={topY + 12.6} textAnchor="middle" fontSize={5.8} fontWeight={800} fill="#089981">
                    USDT
                </text>

                <rect x={barX} y={topY + 23} width={barW} height={7} rx={3.5} fill="var(--stage-surface-alt)" />
                <rect x={barX} y={topY + 23} width={barW * 0.44} height={7} rx={3.5} fill="#F59E0B" />

                {tiers.map((tier, idx) => {
                    const tx = barX + (idx / (tiers.length - 1)) * (barW - 14) + 7;
                    const unlocked = idx <= 3;
                    return (
                        <g key={tier}>
                            <circle cx={tx} cy={topY + 39} r={2.1} fill={unlocked ? "#089981" : "var(--stage-border)"} />
                            <text
                                x={tx}
                                y={topY + 51}
                                textAnchor="middle"
                                fontSize={5.8}
                                fontWeight={unlocked ? 800 : 600}
                                fill={unlocked ? "#D97706" : "var(--stage-muted)"}
                                className="tabular-nums"
                            >
                                {tier}
                            </text>
                        </g>
                    );
                })}
            </g>
        );
    }

    if (id === "analytics-chart") {
        const leftW = 188;
        const rightX = x + 8 + leftW + 8;
        const rightW = w - 16 - leftW - 8;
        const sessions = [
            { label: "SYD", h: 34, fill: "#089981" },
            { label: "TOK", h: 24, fill: "#E11D48" },
            { label: "LON", h: 66, fill: "#089981" },
            { label: "NY", h: 82, fill: "#F59E0B" },
        ];
        const barBase = botY - 18;
        const barGap = 12;
        const barW = (leftW - 24 - barGap * 3) / 4;

        const curveTop = topY + 22;
        const curveBot = botY - 14;
        const curveMid = (curveTop + curveBot) / 2;
        const pts = [
            [rightX + 10, curveBot - 4],
            [rightX + rightW * 0.26, curveMid + 14],
            [rightX + rightW * 0.48, curveMid - 4],
            [rightX + rightW * 0.7, curveMid - 20],
            [rightX + rightW - 10, curveTop + 4],
        ];
        const poly = pts.map(([px, py]) => `${px},${py}`).join(" ");
        const area = `${rightX + 10},${curveBot} ${poly} ${rightX + rightW - 10},${curveBot}`;

        return (
            <g>
                <rect x={x + 8} y={topY} width={leftW} height={bodyH} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={x + 16} y={topY + 12} fontSize={6.2} fontWeight={700} fill="var(--stage-muted)">
                    Market Sessions
                </text>
                <line x1={x + 14} x2={x + leftW - 6} y1={barBase} y2={barBase} stroke="var(--stage-border)" strokeWidth={0.6} />
                {sessions.map((s, idx) => {
                    const bx = x + 20 + idx * (barW + barGap);
                    return (
                        <g key={s.label}>
                            <rect x={bx} y={barBase - s.h} width={barW} height={s.h} rx={2.5} fill={s.fill} fillOpacity={0.85} />
                            <text x={bx + barW / 2} y={barBase + 11} textAnchor="middle" fontSize={6} fontWeight={700} fill="var(--stage-text)">
                                {s.label}
                            </text>
                        </g>
                    );
                })}

                <rect x={rightX} y={topY} width={rightW} height={bodyH} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                <text x={rightX + 10} y={topY + 12} fontSize={6.2} fontWeight={700} fill="var(--stage-muted)">
                    Cumulative Equity
                </text>
                <line x1={rightX + 10} x2={rightX + rightW - 10} y1={curveMid} y2={curveMid} stroke="var(--stage-border)" strokeDasharray="2 2" strokeWidth={0.5} />
                <polygon points={area} fill="rgba(8, 153, 129, 0.14)" />
                <polyline points={poly} fill="none" stroke="#089981" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
            </g>
        );
    }

    if (id === "ea-catalog") {
        const eas = [
            { name: "Trade Manager", accent: "#089981" },
            { name: "GSN EA", accent: "#F59E0B" },
            { name: "Shadow Matrix", accent: "#2563EB" },
            { name: "SNR", accent: "#089981" },
        ];
        const colGap = 8;
        const rowGap = 7;
        const tileW = (w - 16 - colGap) / 2;
        const tileH = (bodyH - rowGap) / 2;
        return (
            <g>
                {eas.map((ea, idx) => {
                    const col = idx % 2;
                    const row = Math.floor(idx / 2);
                    const tx = x + 8 + col * (tileW + colGap);
                    const ty = topY + row * (tileH + rowGap);
                    return (
                        <g key={ea.name}>
                            <rect x={tx} y={ty} width={tileW} height={tileH} rx={4} fill="var(--stage-bg)" stroke="var(--stage-border)" strokeWidth={0.6} />
                            <circle cx={tx + 11} cy={ty + tileH / 2} r={3} fill={ea.accent} />
                            <text x={tx + 19} y={ty + tileH / 2 + 2.2} fontSize={6.5} fontWeight={700} fill="var(--stage-text)">
                                {ea.name}
                            </text>
                            <rect x={tx + tileW - 36} y={ty + (tileH - 13) / 2} width={28} height={13} rx={2.5} fill="rgba(245, 158, 11, 0.15)" stroke="#D97706" strokeWidth={0.5} />
                            <text x={tx + tileW - 22} y={ty + tileH / 2 + 2.1} textAnchor="middle" fontSize={5.8} fontWeight={800} fill="#D97706">
                                .ex5
                            </text>
                        </g>
                    );
                })}
            </g>
        );
    }

    return null;
}

function PanelNode({ panel, isTarget, clipId }: { panel: GuideReplayPanel; isTarget: boolean; clipId: string }) {
    const tone = TONE_MAP[panel.tone ?? "slate"];
    const { id, x, y, w, h, kind, label, sublabel } = panel;
    const isToned = Boolean(panel.tone && panel.tone !== "slate");
    const isSolidBtn = kind === "button" && panel.tone === "gold";
    const isOutlineBtn = kind === "button" && !isSolidBtn;
    const isControl = kind === "button" || kind === "input" || kind === "tab" || kind === "badge";
    const visualH = kind === "badge" ? Math.min(h, 8.8) : isControl ? Math.min(h, 10) : h;
    const visualY = y + (h - visualH) / 2;
    const fill = isSolidBtn
        ? tone.solid
        : isOutlineBtn
          ? "var(--stage-surface)"
          : kind === "tab"
            ? isTarget
                ? tone.soft
                : "var(--stage-surface)"
            : kind === "badge"
              ? tone.soft
              : kind === "input"
                ? "var(--stage-surface)"
                : "var(--stage-surface)";
    const rx = kind === "badge" ? 1.8 : isControl ? 2 : 4.5;
    const strokeColor = isTarget
        ? "#F59E0B"
        : isSolidBtn
          ? tone.solid
          : isOutlineBtn || kind === "tab"
            ? "var(--stage-border)"
            : kind === "badge" && isToned
              ? tone.stroke
              : "var(--stage-border)";
    const textFill = isSolidBtn
        ? "#FFFFFF"
        : isOutlineBtn
          ? "var(--stage-text)"
          : kind === "tab"
            ? isTarget && isToned
                ? tone.text
                : "var(--stage-text)"
            : isToned
              ? tone.text
              : "var(--stage-text)";
    const isCentered = kind === "button" || kind === "badge" || kind === "tab";
    const hasCustomBody = !isCentered && CUSTOM_PANEL_IDS.has(id);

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
                    x={x - 1}
                    y={visualY - 1}
                    width={w + 2}
                    height={visualH + 2}
                    rx={rx + 0.8}
                    fill="rgba(245, 158, 11, 0.08)"
                    stroke="#F59E0B"
                    strokeWidth={0.85}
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
                        {isOutlineBtn && isToned && (
                            <circle cx={x + 5} cy={visualY + visualH / 2} r={1.3} fill={tone.stroke} />
                        )}
                        <text
                            x={x + w / 2 + (isOutlineBtn && isToned ? 2 : 0)}
                            y={visualY + visualH / 2 + 1.55}
                            textAnchor="middle"
                            fontSize={kind === "badge" ? 4.3 : 4.6}
                            fontWeight={700}
                            fill={textFill}
                            className="tabular-nums"
                        >
                            {label}
                        </text>
                        {kind === "tab" && isTarget && (
                            <rect x={x + 6} y={visualY + visualH - 1.5} width={Math.max(8, w - 12)} height={1.1} rx={0.55} fill={isToned ? tone.stroke : "#F59E0B"} />
                        )}
                    </>
                ) : (
                    <>
                        {kind !== "input" && isToned && (
                            <circle cx={x + 9.5} cy={visualY + 9.5} r={2} fill={tone.stroke} />
                        )}
                        <text
                            x={x + (kind === "input" ? 5.5 : isToned ? 14.5 : 8)}
                            y={visualY + (kind === "input" ? visualH / 2 + 1.55 : 12)}
                            fontSize={kind === "input" ? 4.6 : 6.8}
                            fontWeight={kind === "input" ? 600 : 700}
                            fill={kind === "input" ? "var(--stage-muted)" : "var(--stage-text)"}
                            className="tabular-nums"
                        >
                            {label}
                        </text>
                        {kind === "input" && (
                            <path
                                d={`M ${x + w - 7.5} ${visualY + visualH / 2 - 1} L ${x + w - 5.5} ${visualY + visualH / 2 + 1} L ${x + w - 3.5} ${visualY + visualH / 2 - 1}`}
                                fill="none"
                                stroke="var(--stage-muted)"
                                strokeWidth={0.7}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        )}
                        {sublabel && kind !== "input" && (
                            <text
                                x={x + 8}
                                y={visualY + 21}
                                fontSize={5.9}
                                fontWeight={600}
                                fill={isToned ? tone.text : "var(--stage-muted)"}
                                className="tabular-nums"
                            >
                                {sublabel}
                            </text>
                        )}
                        {hasCustomBody ? (
                            <CustomPanelBody panel={panel} visualY={visualY} visualH={visualH} />
                        ) : (
                            <>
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
        let cursorY = 30;
        sidebarGroups.forEach((group, groupIdx) => {
            if (groupIdx > 0) cursorY += 7;
            rows.push({ kind: "section", label: group.section, y: cursorY });
            cursorY += 7.5;
            for (const item of group.items) {
                rows.push({
                    kind: "item",
                    label: item.name,
                    targetModuleId: HREF_TO_MODULE_ID[item.href],
                    y: cursorY,
                });
                cursorY += 13.5;
            }
        });
        return rows;
    }, [sidebarGroups]);

    const topRowPanels = panels.filter((p) => p.y <= 22);
    const minTopX = topRowPanels.length > 0 ? Math.min(...topRowPanels.map((p) => p.x)) : 0;

    const cx = clamp(activeStep.cursorX, 14, 546);
    const cy = clamp(activeStep.cursorY, 14, 232);
    const badgeW = clamp(activeStep.calloutText.length * 2.8 + 12, 46, 124);
    const badgeH = 10.5;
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
                <span className="text-[9px] font-bold tracking-wider px-1.5 py-0.5 rounded-sm bg-amber-500/12 text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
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
                        <circle cx={16} cy={18} r={2.3} fill="#F59E0B" />
                        <text x={22} y={20.2} fontSize={6.1} fontWeight={800} fill="var(--stage-text)">TheNextTrade</text>

                        {sidebarRows.map((row) => {
                            if (row.kind === "section") {
                                return (
                                    <text
                                        key={`sec-${row.label}`}
                                        x={14}
                                        y={row.y + 4.5}
                                        fontSize={4.1}
                                        fontWeight={700}
                                        letterSpacing={0.55}
                                        fill="var(--stage-muted)"
                                        fillOpacity={0.62}
                                    >
                                        {row.label}
                                    </text>
                                );
                            }
                            const active = row.targetModuleId === moduleId;
                            return (
                                <g key={row.label}>
                                    {active && (
                                        <>
                                            <rect x={10} y={row.y} width={82} height={11.5} rx={3} fill="rgba(245, 158, 11, 0.16)" />
                                            <rect x={10} y={row.y + 2} width={2} height={7.5} rx={1} fill="#F59E0B" />
                                        </>
                                    )}
                                    <rect x={15} y={row.y + 3.65} width={4.2} height={4.2} rx={1} fill={active ? "#F59E0B" : "var(--stage-muted)"} fillOpacity={active ? 1 : 0.45} />
                                    <text x={22.5} y={row.y + 7.7} fontSize={5.8} fontWeight={active ? 700 : 500} fill={active ? "#D97706" : "var(--stage-muted)"}>
                                        {row.label}
                                    </text>
                                </g>
                            );
                        })}

                        <line x1={12} x2={90} y1={214} y2={214} stroke="var(--stage-border)" strokeWidth={0.8} />
                        <rect x={15} y={221.4} width={4.2} height={4.2} rx={1} fill="var(--stage-muted)" fillOpacity={0.55} />
                        <text x={22.5} y={225.4} fontSize={5.7} fontWeight={600} fill="var(--stage-muted)">User Guide</text>
                    </g>

                    {minTopX >= 200 && (
                        <text x={110} y={23} fontSize={6.8} fontWeight={800} fill="var(--stage-text)">
                            {topBarTitle}
                        </text>
                    )}

                    {panels.map((panel) => (
                        <PanelNode key={panel.id} panel={panel} isTarget={panel.id === activeStep.targetId} clipId={`clip-${uid}-${panel.id}`} />
                    ))}

                    <g style={{ transform: `translate(${badgeX}px, ${badgeY}px)` }} className="transition-all duration-500 ease-out pointer-events-none">
                        <rect x={0} y={0} width={badgeW} height={badgeH} rx={2.5} fill="#0F172A" stroke="#F59E0B" strokeWidth={0.85} />
                        <text x={badgeW / 2} y={7.1} textAnchor="middle" fontSize={4.6} fontWeight={700} fill="#F8FAFC" className="tabular-nums">
                            {activeStep.calloutText}
                        </text>
                    </g>

                    <g style={{ transform: `translate(${cx}px, ${cy}px)` }} className="transition-all duration-500 ease-out pointer-events-none">
                        <circle r={4.8} fill="none" stroke="#F59E0B" strokeWidth={1} className="animate-ping" style={{ animationDuration: "1.8s" }} />
                        <circle r={2} fill="rgba(245, 158, 11, 0.25)" stroke="#F59E0B" strokeWidth={0.9} />
                        <path transform="scale(0.55)" d="M 0 0 L 0 13.5 L 3.4 10.2 L 6.2 15.2 L 8.2 14.1 L 5.4 9.1 L 10.2 9.1 Z" fill="#0F172A" stroke="#FFFFFF" strokeWidth={1.1} strokeLinejoin="round" />
                    </g>
                </svg>
            </div>
        </div>
    );
}
