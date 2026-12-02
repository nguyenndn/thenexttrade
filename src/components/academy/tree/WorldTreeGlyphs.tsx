"use client";

import type { BranchBloomState } from "@/lib/academy/knowledge-tree";

export function WorldTreeDefs() {
    return (
        <defs>
            <linearGradient id="emerald-gem-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6EE7B7" /><stop offset="50%" stopColor="#10B981" /><stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <linearGradient id="gold-gem-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE68A" /><stop offset="55%" stopColor="#F59E0B" /><stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id="locked-gem-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#334155" /><stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="lotus-petal-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FEF3C7" /><stop offset="50%" stopColor="#FBBF24" /><stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="sap-active-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10B981" /><stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <radialGradient id="tree-vignette" cx="50%" cy="48%" r="65%">
                <stop offset="60%" stopColor="#090F1A" stopOpacity="0" /><stop offset="100%" stopColor="#050811" stopOpacity="0.62" />
            </radialGradient>
            <filter id="tree-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4.5" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
        </defs>
    );
}

export function FoliageCluster({ x, y, angle, active }: { x: number; y: number; angle: number; active: boolean }) {
    if (!active) return null;
    return (
        <g transform={`translate(${x} ${y}) rotate(${angle})`} pointerEvents="none">
            <circle cx={0} cy={0} r={28} fill="#10B981" fillOpacity={0.22} />
            <path d="M0 -4 C-14 -24 -24 -12 -6 4 Z" fill="#34D399" fillOpacity={0.85} />
            <path d="M0 -6 C0 -28 16 -24 6 -2 Z" fill="#10B981" fillOpacity={0.9} />
            <path d="M4 -2 C20 -16 26 2 6 8 Z" fill="#059669" fillOpacity={0.85} />
        </g>
    );
}

interface SkillGemNodeProps {
    x: number; y: number; index: number; title: string;
    status: "completed" | "available" | "locked"; isFocused: boolean; leafAngle: number; onSelect: () => void;
}

export function SkillGemNode({ x, y, index, title, status, isFocused, leafAngle, onSelect }: SkillGemNodeProps) {
    const dOuter = `${x},${y - 20} ${x + 17},${y - 6} ${x + 13},${y + 15} ${x - 13},${y + 15} ${x - 17},${y - 6}`;
    const dInner = `${x},${y - 12} ${x + 10},${y - 3} ${x + 7},${y + 9} ${x - 7},${y + 9} ${x - 10},${y - 3}`;
    const fillId = status === "completed" ? "url(#emerald-gem-grad)" : status === "available" ? "url(#gold-gem-grad)" : "url(#locked-gem-grad)";
    const stroke = status === "completed" ? "#A7F3D0" : status === "available" ? "#FEF3C7" : "rgba(255,255,255,0.28)";
    const onKey = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onSelect(); }
    };

    return (
        <g role="button" tabIndex={0} aria-label={`${title} (${status})`} onClick={(e) => { e.stopPropagation(); onSelect(); }} onKeyDown={onKey} className="cursor-pointer focus:outline-none">
            <FoliageCluster x={x} y={y} angle={leafAngle} active={status === "completed"} />
            {status !== "locked" && (
                <circle cx={x} cy={y} r={24} fill={status === "completed" ? "#10B981" : "#F59E0B"} fillOpacity={status === "available" ? 0.25 : 0.18} className={status === "available" ? "animate-pulse" : undefined} />
            )}
            {isFocused && <circle cx={x} cy={y} r={28} fill="none" stroke="#FEF3C7" strokeWidth={2.5} strokeDasharray="5 3" />}
            <polygon points={dOuter} fill={fillId} stroke={stroke} strokeWidth={isFocused ? 2.4 : 1.7} filter={status !== "locked" ? "url(#tree-glow)" : undefined} />
            <polygon points={dInner} fill="#FFFFFF" fillOpacity={status === "locked" ? 0.06 : 0.22} />
            {status === "locked" ? (
                <circle cx={x} cy={y + 1} r={3.5} fill="rgba(255,255,255,0.28)" />
            ) : (
                <text x={x} y={y + 6} textAnchor="middle" fill="#FFFFFF" fontSize={13} fontWeight="800" className="tabular-nums pointer-events-none">
                    {status === "completed" ? "✓" : index + 1}
                </text>
            )}
        </g>
    );
}

export function CrownBloomMedallion({ x, y, state, isSelected }: { x: number; y: number; state: BranchBloomState; isSelected: boolean }) {
    if (state === "dormant") {
        return (
            <g pointerEvents="none">
                <circle cx={x} cy={y} r={20} fill="#0F172A" fillOpacity={0.82} stroke={isSelected ? "#F59E0B" : "rgba(255,255,255,0.25)"} strokeWidth={isSelected ? 2.2 : 1.5} />
                <circle cx={x} cy={y} r={11} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={1.2} strokeDasharray="3 3" />
            </g>
        );
    }
    if (state === "budding") {
        return (
            <g filter="url(#tree-glow)" pointerEvents="none">
                <circle cx={x} cy={y} r={30} fill="#F59E0B" fillOpacity={0.22} />
                <path d={`M${x} ${y - 20} C${x - 14} ${y - 6} ${x - 12} ${y + 12} ${x} ${y + 14} C${x + 12} ${y + 12} ${x + 14} ${y - 6} ${x} ${y - 20} Z`} fill="url(#lotus-petal-grad)" stroke="#FEF3C7" strokeWidth={1.4} />
                <circle cx={x} cy={y - 2} r={5} fill="#FFFBEB" />
            </g>
        );
    }
    return (
        <g filter="url(#tree-glow)" pointerEvents="none">
            <circle cx={x} cy={y} r={38} fill="#F59E0B" fillOpacity={0.28} className="animate-pulse" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <ellipse key={deg} cx={x} cy={y - 16} rx={7.5} ry={14} transform={`rotate(${deg} ${x} ${y})`} fill="url(#lotus-petal-grad)" stroke="#FEF3C7" strokeWidth={1} />
            ))}
            <circle cx={x} cy={y} r={8.5} fill="#FFFBEB" stroke="#F59E0B" strokeWidth={2} />
        </g>
    );
}

export function BranchCrestPlaque({
    x, y, label, completed, total, isSelected, isUnlocked, onSelect,
}: {
    x: number; y: number; label: string; completed: number; total: number; isSelected: boolean; isUnlocked: boolean; onSelect: () => void;
}) {
    const stroke = isSelected ? "#F59E0B" : isUnlocked ? "rgba(16,185,129,0.45)" : "rgba(255,255,255,0.18)";
    const onKey = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onSelect(); }
    };
    return (
        <g role="button" tabIndex={0} aria-label={`Select ${label} branch`} onClick={(e) => { e.stopPropagation(); onSelect(); }} onKeyDown={onKey} className="cursor-pointer focus:outline-none">
            <rect x={x - 108} y={y - 19} width={216} height={38} rx={10} fill="#0B111E" fillOpacity={0.86} stroke={stroke} strokeWidth={isSelected ? 2.2 : 1.4} />
            <text x={x} y={y + 5} textAnchor="middle" fill={isSelected ? "#FDE68A" : "#F8FAFC"} fontSize={14} fontWeight="800" className="uppercase tracking-wider tabular-nums pointer-events-none">
                {label} · {completed}/{total}
            </text>
        </g>
    );
}
