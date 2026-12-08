import { cn } from "@/lib/utils";

export const PODIUM_STEP_STYLES = {
    1: {
        h: "min-h-[146px] sm:min-h-[164px]",
        lid: "bg-gradient-to-b from-[#DBAF49] to-[#EBD085] dark:from-[#8C651C] dark:to-[#B8882B]",
        face: "bg-gradient-to-b from-[#F5E0A3] via-[#FBF3D5] to-[#FFFDF8] border-[#E2C26D] dark:from-[#4A3818] dark:via-[#2C2416] dark:to-[#181C28] dark:border-amber-500/35",
        shadow: "bg-amber-400/25 dark:bg-amber-500/20",
    },
    2: {
        h: "min-h-[116px] sm:min-h-[132px]",
        lid: "bg-gradient-to-b from-[#B2BCC8] to-[#D4DCE5] dark:from-[#475569] dark:to-[#64748B]",
        face: "bg-gradient-to-b from-[#DCE2EA] via-[#EFF2F6] to-[#FAFBFC] border-[#CAD3DE] dark:from-[#323C4C] dark:via-[#212734] dark:to-[#171B26] dark:border-slate-500/35",
        shadow: "bg-slate-400/20 dark:bg-slate-500/20",
    },
    3: {
        h: "min-h-[96px] sm:min-h-[110px]",
        lid: "bg-gradient-to-b from-[#C9916E] to-[#DFB294] dark:from-[#7A492C] dark:to-[#9B603D]",
        face: "bg-gradient-to-b from-[#E5C0A7] via-[#F4E1D3] to-[#FCF8F5] border-[#D6A88A] dark:from-[#452B1E] dark:via-[#2A1E1A] dark:to-[#181B26] dark:border-orange-500/35",
        shadow: "bg-orange-400/20 dark:bg-orange-500/20",
    },
} as const;

const RANK_LAUREL_COLOR: Record<1 | 2 | 3, string> = {
    1: "text-[#9A6B16] dark:text-amber-300",
    2: "text-slate-600 dark:text-slate-300",
    3: "text-[#9A5937] dark:text-orange-300",
};

const LEFT_LEAVES: Array<[number, number, number]> = [
    [25, 45, -18],
    [18, 41, -35],
    [13, 35, -52],
    [11, 28, -68],
    [12, 20, -82],
    [16, 13, -104],
    [23, 9, -125],
];

export function PodiumCrownSvg({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 40 28"
            className={cn("select-none shrink-0", className)}
            aria-hidden="true"
            data-testid="podium-crown"
        >
            <defs>
                <linearGradient id="tnt-crown-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FEF08A" />
                    <stop offset="45%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#B45309" />
                </linearGradient>
            </defs>
            <path
                d="M5 22L3 9l9.5 6.5L20 5l7.5 10.5L37 9l-2 13H5z"
                fill="url(#tnt-crown-gold)"
                stroke="#92400E"
                strokeWidth="1.2"
                strokeLinejoin="round"
            />
            <rect
                x="5"
                y="22.5"
                width="30"
                height="3.2"
                rx="1.2"
                fill="url(#tnt-crown-gold)"
                stroke="#92400E"
                strokeWidth="1"
            />
            <circle cx="3" cy="7.5" r="2" fill="#FEF08A" stroke="#92400E" strokeWidth="1" />
            <circle cx="20" cy="3.8" r="2.3" fill="#FEF08A" stroke="#92400E" strokeWidth="1" />
            <circle cx="37" cy="7.5" r="2" fill="#FEF08A" stroke="#92400E" strokeWidth="1" />
            <circle cx="13" cy="19.5" r="1.1" fill="#FEF3C7" />
            <circle cx="20" cy="18.8" r="1.3" fill="#FEF3C7" />
            <circle cx="27" cy="19.5" r="1.1" fill="#FEF3C7" />
        </svg>
    );
}

export function LaurelRankSvg({ rank }: { rank: 1 | 2 | 3 }) {
    return (
        <svg
            viewBox="0 0 64 56"
            className={cn(
                "w-12 h-10 sm:w-14 sm:h-12 select-none shrink-0",
                RANK_LAUREL_COLOR[rank]
            )}
            aria-hidden="true"
            data-testid={`laurel-rank-${rank}`}
        >
            <path
                d="M27 47 C13 41 11 21 22 9"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                opacity="0.7"
            />
            <path
                d="M37 47 C51 41 53 21 42 9"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                opacity="0.7"
            />
            <g fill="currentColor" opacity="0.88">
                {LEFT_LEAVES.map(([cx, cy, angle], idx) => (
                    <g key={idx}>
                        <ellipse
                            cx={cx}
                            cy={cy}
                            rx="4.2"
                            ry="2"
                            transform={`rotate(${angle} ${cx} ${cy})`}
                        />
                        <ellipse
                            cx={64 - cx}
                            cy={cy}
                            rx="4.2"
                            ry="2"
                            transform={`rotate(${-angle} ${64 - cx} ${cy})`}
                        />
                    </g>
                ))}
            </g>
            <path
                d="M27 48 L32 45 L37 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.75"
            />
            <text
                x="32"
                y="29"
                dy="0.35em"
                textAnchor="middle"
                fill="currentColor"
                className="text-[16px] font-black tabular-nums"
            >
                {rank}
            </text>
        </svg>
    );
}
