"use client";

import {
    AlertTriangle,
    ArrowRight,
    Check,
    CheckCircle2,
    Clock,
    Globe,
    KeyRound,
    Lock,
    ShieldCheck,
    Sparkles,
    Terminal,
} from "lucide-react";

export function Mt5InvestorPasswordVisual() {
    return (
        <div className="space-y-3">
            {/* Mock MT5 Change Password Dialog */}
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-gray-200 dark:border-white/10 bg-gray-100/80 dark:bg-[#10141E]">
                    <div className="flex items-center gap-2">
                        <KeyRound size={14} className="text-amber-500 shrink-0" />
                        <span className="text-xs font-bold text-gray-800 dark:text-white">
                            MT5: Change Password
                        </span>
                    </div>
                    <span className="rounded-sm bg-gray-200/80 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600 dark:text-gray-300">
                        Tools -&gt; Options -&gt; Server
                    </span>
                </div>

                <div className="p-3 space-y-2">
                    {/* Muted option: Master Password */}
                    <div className="rounded-lg border border-gray-200/80 dark:border-white/10 bg-white/60 dark:bg-[#1E2028]/50 px-3 py-2 flex items-center justify-between gap-2 opacity-70">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-3.5 w-3.5 rounded-full border border-gray-300 dark:border-white/25 shrink-0" />
                            <div className="min-w-0">
                                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 truncate">
                                    Change master password
                                </p>
                            </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-sm bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                            <Lock size={10} />
                            <span>Do not share</span>
                        </span>
                    </div>

                    {/* Highlighted option: Investor (read-only) password */}
                    <div className="rounded-lg border border-emerald-500/45 bg-emerald-500/10 px-3 py-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-emerald-500 bg-emerald-500 shrink-0">
                                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            </span>
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 truncate">
                                    Change investor (read-only) password
                                </p>
                            </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                            <ShieldCheck size={10} />
                            <span>Use this one</span>
                        </span>
                    </div>
                </div>
            </div>

            {/* 2-Tab Add Account Modal & 1-Step Smart Connect Visual */}
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-3 space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-100/80 dark:bg-[#10141E] p-1">
                    <div className="rounded-sm bg-amber-500 px-2.5 py-1.5 text-center text-[11px] font-bold text-white">
                        Connect MT5 Account
                    </div>
                    <div className="rounded-sm px-2.5 py-1.5 text-center text-[11px] font-semibold text-gray-600 dark:text-gray-300">
                        Get Pro
                    </div>
                </div>

                <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/5 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-emerald-500/15 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            1
                        </span>
                        <span className="text-xs font-bold text-gray-800 dark:text-white">
                            Verify &amp; Connect MT5
                        </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <ArrowRight size={12} className="shrink-0" />
                        <span>Verifies login, syncs trades &amp; checks Pro</span>
                    </span>
                </div>

                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 flex items-start gap-2">
                    <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-snug">
                        For manual re-syncs on weekends (Sat/Sun) when markets are closed, pick{" "}
                        <strong className="font-bold">Last 30 Days</strong> or{" "}
                        <strong className="font-bold">All Time</strong> instead of Today.
                    </p>
                </div>
            </div>
        </div>
    );
}

export function Mt5WebRequestSetupVisual() {
    return (
        <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-gray-200 dark:border-white/10 bg-gray-100/80 dark:bg-[#10141E]">
                <div className="flex items-center gap-2">
                    <Terminal size={14} className="text-amber-500 shrink-0" />
                    <span className="text-xs font-bold text-gray-800 dark:text-white">
                        MT5: Tools -&gt; Options -&gt; Expert Advisors
                    </span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>Algo Trading: ON</span>
                </span>
            </div>

            <div className="p-3 space-y-2.5">
                <div className="space-y-1.5">
                    <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] px-3 py-2 flex items-center gap-2.5">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm bg-emerald-500 text-white">
                            <Check size={11} strokeWidth={3} />
                        </span>
                        <span className="text-xs font-semibold text-gray-800 dark:text-white">
                            Allow Algorithmic Trading
                        </span>
                    </div>

                    <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/5 px-3 py-2 flex items-center gap-2.5">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm bg-emerald-500 text-white">
                            <Check size={11} strokeWidth={3} />
                        </span>
                        <span className="text-xs font-bold text-gray-800 dark:text-white">
                            Allow WebRequest for listed URL
                        </span>
                    </div>
                </div>

                <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <Globe size={13} className="text-blue-500 shrink-0" />
                            <span className="text-xs font-bold text-gray-800 dark:text-white truncate">
                                https://thenexttrade.app
                            </span>
                        </div>
                        <span className="rounded-sm bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300 shrink-0">
                            Main Server
                        </span>
                    </div>
                    <p className="text-[11px] text-gray-600 dark:text-gray-400 leading-snug">
                        Also add the Backup Servers listed in Settings -&gt; Sync Settings for failover connectivity.
                    </p>
                </div>
            </div>
        </div>
    );
}

export function PartnerProUnlockPathVisual() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Path 1: Demo Testing (Free) */}
            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#151925] p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="rounded-sm bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                            Path 1
                        </span>
                        <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 tabular-nums">
                            Free
                        </span>
                    </div>
                    <h4 className="text-sm font-bold text-gray-800 dark:text-white">
                        Demo Testing (Free)
                    </h4>
                    <div className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300">
                        <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] px-2.5 py-1.5 font-medium tabular-nums">
                            Up to 3 Demo MT5 accounts
                        </div>
                        <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 size={13} className="shrink-0" />
                            <span>Auto-approved</span>
                        </div>
                    </div>
                </div>
                <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 dark:text-blue-300">
                    Outcome: Test EAs on Demo
                </div>
            </div>

            {/* Path 2: Exness Real */}
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                            Path 2
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            <Sparkles size={10} />
                            <span>Fastest</span>
                        </span>
                    </div>
                    <h4 className="text-sm font-bold text-gray-800 dark:text-white">
                        Exness Real (Partner Link / Telegram)
                    </h4>
                    <div className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300">
                        <div className="rounded-lg border border-emerald-500/25 bg-white dark:bg-[#1E2028] px-2.5 py-1.5 font-medium leading-snug">
                            Pick &ldquo;Yes, I have an account (Registered via Partner Link)&rdquo;
                        </div>
                        <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 size={13} className="shrink-0" />
                            <span>Auto-approved in seconds</span>
                        </div>
                    </div>
                </div>
                <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                    Outcome: Live EAs + Loyalty USDT
                </div>
            </div>

            {/* Path 3: Vantage / VT / Ultima (or IB Transfer) */}
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="rounded-sm bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            Path 3
                        </span>
                        <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                            $200+ funded
                        </span>
                    </div>
                    <h4 className="text-sm font-bold text-gray-800 dark:text-white">
                        Vantage / VT / Ultima (or IB Transfer)
                    </h4>
                    <div className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300">
                        <div className="rounded-lg border border-amber-500/25 bg-white dark:bg-[#1E2028] px-2.5 py-1.5 font-medium leading-snug tabular-nums">
                            Open via Partner Link or transfer IB ($200+ funded)
                        </div>
                        <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
                            <Clock size={13} className="shrink-0" />
                            <span>Admin review</span>
                        </div>
                    </div>
                </div>
                <div className="rounded-lg bg-amber-500/15 border border-amber-500/30 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    Outcome: Live EAs + Loyalty USDT
                </div>
            </div>
        </div>
    );
}
