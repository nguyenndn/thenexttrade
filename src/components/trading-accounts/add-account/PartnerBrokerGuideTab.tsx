"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowRight, CheckCircle2, ChevronDown, Copy, ExternalLink, RefreshCw, ShieldCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { trackBrokerClick } from "@/actions/ib-lead";
import { BROKER_INFO, SUPPORTED_BROKERS, SupportedBroker } from "@/lib/validations/vip-request";
import { cn } from "@/lib/utils";

export type PartnerSetupPath = "registered_ib" | "new" | "ib_transfer";

const BROKER_DISPLAY_NAMES: Record<SupportedBroker, string> = {
    EXNESS: "Exness",
    VANTAGE: "Vantage",
    VTMARKETS: "VT Markets",
    ULTIMAMARKETS: "Ultima Markets",
};

interface PartnerBrokerGuideTabProps {
    selectedBroker: SupportedBroker | null;
    onSelectBroker: (broker: SupportedBroker) => void;
    accountStatus: PartnerSetupPath | null;
    onSelectStatus: (status: PartnerSetupPath) => void;
    onConnectBroker: (broker: SupportedBroker) => void;
    sessionId: string;
}

export function PartnerBrokerGuideTab({
    selectedBroker,
    onSelectBroker,
    accountStatus,
    onSelectStatus,
    onConnectBroker,
    sessionId,
}: PartnerBrokerGuideTabProps) {
    const [copied, setCopied] = useState(false);
    const info = selectedBroker ? BROKER_INFO[selectedBroker] : null;
    const displayName = selectedBroker ? BROKER_DISPLAY_NAMES[selectedBroker] : "";

    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="flex flex-col min-h-full gap-3">
            {!selectedBroker && (
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                    <ShieldCheck size={15} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                    <p>Fund $200+ on any Partner IB Real account to unlock Partner Pro, Unlimited Live accounts, and Live EAs at $0/mo.</p>
                </div>
            )}

            <div className={cn("grid gap-2.5", selectedBroker ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 flex-1 gap-3")}>
                {SUPPORTED_BROKERS.map((broker) => {
                    const item = BROKER_INFO[broker];
                    const active = selectedBroker === broker;
                    return (
                        <Button
                            key={broker}
                            type="button"
                            variant="ghost"
                            onClick={() => onSelectBroker(broker)}
                            className={cn(
                                "h-auto flex flex-col items-center justify-center rounded-xl border-2 transition-all text-center whitespace-normal",
                                selectedBroker ? "gap-2 py-4 px-3" : "gap-3 p-5",
                                active ? "border-amber-400 dark:border-gold bg-amber-50/60 dark:bg-gold/10" : "border-dashboard bg-white dark:bg-[#1E2028] hover:border-amber-300 dark:hover:border-gold/40"
                            )}
                        >
                            <Image
                                src={item.logo}
                                alt={BROKER_DISPLAY_NAMES[broker]}
                                width={136}
                                height={72}
                                className={cn("rounded-lg object-contain w-auto dark:brightness-0 dark:invert", selectedBroker ? "h-11 max-h-11" : "h-14 max-h-14")}
                            />
                            <div className="space-y-0.5">
                                <p className={cn("font-bold text-gray-800 dark:text-white leading-tight", selectedBroker ? "text-sm" : "text-base")}>{BROKER_DISPLAY_NAMES[broker]}</p>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400 font-normal tabular-nums">Min. ${item.minDeposit} USD</p>
                                {!selectedBroker && broker === "EXNESS" && (
                                    <span className="inline-block px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                        Auto check &amp; approval
                                    </span>
                                )}
                            </div>
                        </Button>
                    );
                })}
            </div>

            {selectedBroker && info && (
                <div className="space-y-2.5 pt-2 border-t border-dashboard">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">How is your {displayName} account set up?</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <Button type="button" variant="ghost" onClick={() => onSelectStatus("registered_ib")} className={`h-auto flex flex-col items-start gap-1 p-2.5 rounded-xl border-2 text-left whitespace-normal ${accountStatus === "registered_ib" ? "border-emerald-400 bg-emerald-50/60 dark:bg-emerald-500/10" : "border-dashboard bg-white dark:bg-[#1E2028]"}`}>
                            <div className="flex items-center gap-2 font-bold text-xs text-gray-800 dark:text-white"><CheckCircle2 size={15} className="text-emerald-500 shrink-0" /><span>Yes, I have an account</span></div>
                            <span className="text-[11px] text-gray-500 dark:text-gray-400 font-normal">Registered via our Partner Link</span>
                        </Button>
                        <Button type="button" variant="ghost" onClick={() => onSelectStatus("new")} className={`h-auto flex flex-col items-start gap-1 p-2.5 rounded-xl border-2 text-left whitespace-normal ${accountStatus === "new" ? "border-amber-400 bg-amber-50/60 dark:bg-amber-500/10" : "border-dashboard bg-white dark:bg-[#1E2028]"}`}>
                            <div className="flex items-center gap-2 font-bold text-xs text-gray-800 dark:text-white"><UserPlus size={15} className="text-amber-500 shrink-0" /><span>No, create a new account</span></div>
                            <span className="text-[11px] text-gray-500 dark:text-gray-400 font-normal tabular-nums">Register via Partner Link (Min. ${info.minDeposit})</span>
                        </Button>
                    </div>

                    <Button type="button" variant="ghost" onClick={() => onSelectStatus("ib_transfer")} className={`w-full h-auto flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border-2 text-left whitespace-normal ${accountStatus === "ib_transfer" ? "border-blue-400 bg-blue-50/60 dark:bg-blue-500/10" : "border-dashboard bg-white dark:bg-[#1E2028]"}`}>
                        <span className="flex items-center gap-2 text-xs font-bold text-gray-800 dark:text-white"><RefreshCw size={14} className="text-blue-500 shrink-0" /><span>Have an existing {displayName} account not under our IB?</span></span>
                        <ChevronDown size={15} className={`shrink-0 text-gray-400 transition-transform ${accountStatus === "ib_transfer" ? "rotate-180 text-blue-500" : ""}`} />
                    </Button>

                    {accountStatus === "registered_ib" && (
                        <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 space-y-2.5 text-xs">
                            <p className="font-bold text-emerald-700 dark:text-emerald-300">Ready to connect your {displayName} account</p>
                            <p className="text-emerald-800/90 dark:text-emerald-200">
                                Partner IB Code: <strong className="tabular-nums">{info.ibCode}</strong>.{" "}
                                {selectedBroker === "EXNESS" ? "Exness Real accounts under our Partner Link are verified and approved automatically right after connecting." : "Connect your MT5 account next and finish verification in 1 step."}
                            </p>
                            <Button type="button" variant="primary" size="smd" onClick={() => onConnectBroker(selectedBroker)} className="w-full font-bold">
                                <span>Connect {displayName} MT5 Account</span><ArrowRight size={15} />
                            </Button>
                        </div>
                    )}

                    {accountStatus === "new" && (
                        <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 space-y-2.5 text-xs">
                            <p className="font-bold text-amber-800 dark:text-amber-300">Open your {displayName} Partner account</p>
                            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 list-decimal list-inside text-amber-700 dark:text-amber-200">{info.registerGuide.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                <Button type="button" variant="outline" size="smd" onClick={() => { trackBrokerClick({ broker: selectedBroker, affiliateUrl: info.affiliateUrl, source: "DASHBOARD", sessionId }); window.open(info.affiliateUrl, "_blank", "noopener,noreferrer"); }} className="font-bold">
                                    <span>Open {displayName}</span><ExternalLink size={13} />
                                </Button>
                                <Button type="button" variant="primary" size="smd" onClick={() => onConnectBroker(selectedBroker)} className="flex-1 font-bold">
                                    <span>Connect {displayName} MT5 Account</span><ArrowRight size={15} />
                                </Button>
                            </div>
                        </div>
                    )}

                    {accountStatus === "ib_transfer" && (
                        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 space-y-1.5 text-xs">
                            <p className="font-bold text-blue-700 dark:text-blue-300">How to transfer IB: {displayName}</p>
                            <ol className={cn("gap-x-4 gap-y-1 list-decimal list-inside text-blue-700 dark:text-blue-200", info.ibTransferGuide.steps.length >= 2 ? "grid grid-cols-1 sm:grid-cols-2" : "space-y-1")}>
                                {info.ibTransferGuide.steps.map((s, i) => <li key={i} className="break-words">{s}</li>)}
                            </ol>
                            {info.ibTransferGuide.emails && (
                                <div className="p-2 rounded-lg bg-white dark:bg-[#1E2028] border border-blue-200/70 dark:border-blue-500/20 space-y-0.5 text-[11px] leading-tight text-gray-700 dark:text-gray-300">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="truncate"><strong>To:</strong> {info.ibTransferGuide.emails.to}{info.ibTransferGuide.emails.cc ? ` · CC: ${info.ibTransferGuide.emails.cc}` : ""}</p>
                                        <Button type="button" variant="outline" size="sm" onClick={() => handleCopy(info.ibTransferGuide.emails!.body)} className="h-6 px-2 text-[11px] font-bold shrink-0">
                                            <Copy size={11} /><span>{copied ? "Copied!" : "Copy email"}</span>
                                        </Button>
                                    </div>
                                    <p className="truncate"><strong>Subject:</strong> {info.ibTransferGuide.emails.subject}</p>
                                    <p className="whitespace-pre-line">{info.ibTransferGuide.emails.body}</p>
                                </div>
                            )}
                            {info.ibTransferGuide.note && <p className="text-[11px] leading-tight text-amber-700 dark:text-amber-300 whitespace-pre-line">{info.ibTransferGuide.note}</p>}
                            <Button type="button" variant="primary" size="smd" onClick={() => onConnectBroker(selectedBroker)} className="w-full font-bold">
                                <span>Connect {displayName} MT5 Account</span><ArrowRight size={15} />
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
