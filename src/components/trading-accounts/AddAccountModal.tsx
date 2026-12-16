"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { SPRING_SOFT, backdropVariants, panelVariants } from "@/lib/animations";
import { X, Check, ChevronDown, Loader2, AlertCircle, CloudSync, Wallet, Crown } from "lucide-react";
import { toast } from "sonner";
import { PremiumInput } from "@/components/ui/PremiumInput";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { addAndVerifyTradingAccount } from "@/actions/cloud-sync";
import { SupportedBroker } from "@/lib/validations/vip-request";
import { ServerCombobox } from "@/components/trading-accounts/ServerCombobox";
import { PartnerBrokerGuideTab, PartnerSetupPath } from "./add-account/PartnerBrokerGuideTab";
import { SmartConnectResultView, SmartConnectResultData } from "./add-account/SmartConnectResultView";
import { QuickPartnerVerifyForm } from "./add-account/QuickPartnerVerifyForm";
import { cn } from "@/lib/utils";

const ACCOUNT_COLORS = [
    "hsl(var(--primary))", "#10B981", "#3B82F6", "#0EA5E9", "#6366F1",
    "#8B5CF6", "#A855F7", "#D946EF", "#EC4899", "#F43F5E",
    "#EF4444", "#F97316", "#F59E0B", "#EAB308", "#84CC16",
    "#14B8A6", "#06B6D4", "#64748B", "#475569", "#1E293B",
];

const BROKER_LABELS: Record<SupportedBroker, string> = {
    EXNESS: "Exness",
    VANTAGE: "Vantage",
    VTMARKETS: "VT Markets",
    ULTIMAMARKETS: "Ultima Markets",
};

interface AddAccountModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (account: any) => void;
    initialMode?: "chooser" | "free" | "pro" | "upgrade-pro";
    setupSyncMethod?: "TNT_CONNECT" | "EA_SYNC" | "MANUAL";
    sourceAccount?: {
        id: string;
        name: string;
        broker: string | null;
        accountNumber: string | null;
        balance?: number | null;
        accountType?: string | null;
        server?: string | null;
    };
    userEmail?: string;
    userName?: string;
    userTelegramId?: string;
    userCountry?: string;
}

export function AddAccountModal({
    isOpen,
    onClose,
    onSuccess,
    initialMode = "chooser",
    sourceAccount,
    userEmail = "",
    userName = "",
    userTelegramId = "",
    userCountry = "",
}: AddAccountModalProps) {
    const [activeTab, setActiveTab] = useState<"connect" | "partner">(initialMode === "pro" ? "partner" : "connect");
    const [isPending, startTransition] = useTransition();
    const [name, setName] = useState("");
    const [accountNumber, setAccountNumber] = useState("");
    const [server, setServer] = useState("");
    const [broker, setBroker] = useState<string>("");
    const [color, setColor] = useState("hsl(var(--primary))");
    const [colorPickerOpen, setColorPickerOpen] = useState(false);
    const [investorPassword, setInvestorPassword] = useState("");
    const [selectedBroker, setSelectedBroker] = useState<SupportedBroker | null>(null);
    const [partnerStatus, setPartnerStatus] = useState<PartnerSetupPath | null>(null);
    const [connectResult, setConnectResult] = useState<SmartConnectResultData | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [errorCode, setErrorCode] = useState<string | null>(null);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);

    const sessionIdRef = useRef<string>("");
    useEffect(() => {
        if (isOpen && !sessionIdRef.current) sessionIdRef.current = crypto.randomUUID();
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        document.body.style.overflow = "hidden";
        setActiveTab(initialMode === "pro" ? "partner" : "connect");
        setName("");
        setAccountNumber("");
        setServer("");
        setBroker("");
        setColor("hsl(var(--primary))");
        setColorPickerOpen(false);
        setInvestorPassword("");
        setSelectedBroker(null);
        setPartnerStatus(null);
        setConnectResult(null);
        setError(null);
        setErrorCode(null);
        setElapsedSeconds(0);
    }, [isOpen, initialMode]);

    useEffect(() => {
        if (!isPending) {
            setElapsedSeconds(0);
            return;
        }
        setElapsedSeconds(0);
        const timer = setInterval(() => {
            setElapsedSeconds((prev) => prev + 1);
        }, 1000);
        return () => clearInterval(timer);
    }, [isPending]);

    useEffect(() => () => { document.body.style.overflow = "unset"; }, []);
    const releaseLock = () => { document.body.style.overflow = "unset"; };

    const handleConnectSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setErrorCode(null);
        if (!accountNumber.trim()) {
            const msg = "MT5 Account Number is required.";
            setError(msg);
            toast.error(msg);
            return;
        }
        if (!server.trim()) {
            const msg = "Broker Server is required.";
            setError(msg);
            toast.error(msg);
            return;
        }
        if (!investorPassword.trim()) {
            const msg = "Investor Password is required.";
            setError(msg);
            toast.error(msg);
            return;
        }

        startTransition(async () => {
            try {
                const res = await addAndVerifyTradingAccount({
                    name: name.trim() || undefined,
                    accountNumber: accountNumber.trim(),
                    server: server.trim(),
                    investorPassword: investorPassword.trim(),
                    broker: broker || selectedBroker || null,
                    color,
                    platform: "MT5",
                });
                if (!res.success) {
                    const msg = res.error || "Failed to connect MT5 account.";
                    setError(msg);
                    setErrorCode(res.code ?? null);
                    toast.error(msg);
                    return;
                }
                if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("tnt_accounts_updated"));
                }
                setConnectResult(res);
            } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : "Failed to connect MT5 account.";
                setError(msg);
                setErrorCode(null);
                toast.error(msg);
            }
        });
    };

    const handleModalDismiss = () => {
        if (isPending) return;
        if (connectResult) {
            onClose();
            onSuccess({
                ...connectResult.account,
                platform: "MT5",
                hasCloudSync: true,
                alreadyToasted: true,
            });
            return;
        }
        onClose();
    };

    const isUpgradePro = initialMode === "upgrade-pro" && Boolean(sourceAccount);
    const isTwoTabView = !isUpgradePro && !connectResult;
    const headerTitle = isUpgradePro
        ? "Partner Pro Verification"
        : connectResult
          ? "Account Connected"
          : activeTab === "partner"
            ? "Get Pro Access"
            : "Connect MT5 Account";
    const headerDesc = isUpgradePro
        ? `Verify ${sourceAccount?.name || sourceAccount?.accountNumber || "your account"} for Partner Pro`
        : connectResult
          ? "Review your verified MT5 account status and next steps"
          : activeTab === "partner"
            ? "Trade on a Partner Broker Real account ($200+ balance) to unlock Unlimited Live accounts & EAs."
            : "Connect any Demo or Real MT5 account from any broker. Pro unlocks automatically if eligible.";

    return (
        <AnimatePresence onExitComplete={releaseLock}>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <motion.div
                        variants={backdropVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={{ type: "tween", duration: 0.2 }}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
                        onClick={!isPending ? handleModalDismiss : undefined}
                    />
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        variants={panelVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        transition={SPRING_SOFT}
                        className={cn(
                            "relative z-10 bg-white dark:bg-[#1E2028] rounded-2xl w-full max-w-2xl border border-dashboard shadow-2xl flex flex-col max-h-[90vh]",
                            isTwoTabView ? "sm:h-[min(710px,90vh)] overflow-hidden" : "overflow-y-auto"
                        )}
                    >
                        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-3.5 border-b border-dashboard shrink-0">
                            <div className="min-w-0">
                                <h2 className="text-base sm:text-[17px] font-bold leading-snug text-gray-800 dark:text-white truncate">{headerTitle}</h2>
                                <p className="text-xs text-gray-500 dark:text-gray-400 leading-snug mt-0.5">{headerDesc}</p>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={handleModalDismiss}
                                disabled={isPending}
                                aria-label="Close modal"
                                className="shrink-0 h-8 w-8 rounded-lg"
                            >
                                <X size={16} />
                            </Button>
                        </div>

                        {isUpgradePro && sourceAccount ? (
                            <div className="p-4 sm:p-6 space-y-5">
                                <QuickPartnerVerifyForm
                                    account={{ id: sourceAccount.id, name: sourceAccount.name, broker: sourceAccount.broker, accountNumber: sourceAccount.accountNumber, server: sourceAccount.server, balance: sourceAccount.balance ?? null }}
                                    userEmail={userEmail}
                                    userName={userName}
                                    userTelegramId={userTelegramId}
                                    userCountry={userCountry}
                                    onSuccess={(payload) => {
                                        if (typeof window !== "undefined") {
                                            window.dispatchEvent(new CustomEvent("tnt_accounts_updated"));
                                        }
                                        onClose();
                                        onSuccess({ id: payload.accountId || sourceAccount.id, isNewAccount: false, alreadyToasted: true });
                                    }}
                                    onCancel={onClose}
                                    cancelLabel="Cancel"
                                />
                            </div>
                        ) : connectResult ? (
                            <div className="p-4 sm:p-6 space-y-5">
                                <SmartConnectResultView
                                    result={connectResult}
                                    userEmail={userEmail}
                                    userName={userName}
                                    userTelegramId={userTelegramId}
                                    userCountry={userCountry}
                                    onDone={() => {
                                        if (typeof window !== "undefined") {
                                            window.dispatchEvent(new CustomEvent("tnt_accounts_updated"));
                                        }
                                        onClose();
                                        onSuccess({ ...connectResult.account, platform: "MT5", hasCloudSync: true, alreadyToasted: true });
                                    }}
                                    onOpenExnessIbGuide={() => {
                                        setConnectResult(null);
                                        setActiveTab("partner");
                                        setSelectedBroker("EXNESS");
                                        setPartnerStatus("ib_transfer");
                                    }}
                                />
                            </div>
                        ) : (
                            <>
                                <div className="px-4 sm:px-6 pt-3.5 pb-2 shrink-0">
                                    <Tabs
                                        value={activeTab}
                                        onValueChange={(next) => {
                                            if (isPending) return;
                                            setError(null);
                                            setErrorCode(null);
                                            setActiveTab(next === "partner" ? "partner" : "connect");
                                        }}
                                        tabsId="add-account-modal-tabs"
                                    >
                                        <TabsList className="grid grid-cols-2 w-full bg-gray-100 dark:bg-[#151925] border border-gray-200 dark:border-white/10 rounded-lg p-1 gap-1">
                                            <TabsTrigger
                                                value="connect"
                                                className="justify-center py-2 rounded-sm text-xs sm:text-sm font-bold"
                                                activeIndicatorClassName="!bg-gold shadow-md shadow-amber-500/20 border-0"
                                                activeTextClassName="!text-white"
                                            >
                                                <Wallet size={15} />
                                                <span>Connect MT5 Account</span>
                                            </TabsTrigger>
                                            <TabsTrigger
                                                value="partner"
                                                className="justify-center py-2 rounded-sm text-xs sm:text-sm font-bold"
                                                activeIndicatorClassName="!bg-gold shadow-md shadow-amber-500/20 border-0"
                                                activeTextClassName="!text-white"
                                            >
                                                <Crown size={15} />
                                                <span>Get Pro</span>
                                            </TabsTrigger>
                                        </TabsList>
                                    </Tabs>
                                </div>

                                <div
                                    data-testid="add-account-tab-panel"
                                    className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pb-4 pt-1.5 flex flex-col"
                                >
                                    {activeTab === "connect" ? (
                                        <form autoComplete="off" onSubmit={handleConnectSubmit} className="flex flex-col flex-1 justify-between gap-3">
                                            <div className={cn(error ? "space-y-2.5" : "space-y-3.5")}>
                                                <input type="text" name="prevent_autofill_username" tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only pointer-events-none" />
                                                <input type="password" name="prevent_autofill_password" tabIndex={-1} autoComplete="new-password" aria-hidden="true" className="sr-only pointer-events-none" />

                                                <PremiumInput
                                                    id="tnt-trading-account-name"
                                                    name="tnt_trading_account_name"
                                                    label="Account Name"
                                                    value={name}
                                                    onChange={(e) => { setName(e.target.value); if (error) setError(null); }}
                                                    autoComplete="off"
                                                    helperText="Optional label. Leave blank to auto-name from your broker and account number."
                                                    prefix={
                                                        <Popover open={colorPickerOpen} onOpenChange={setColorPickerOpen}>
                                                            <PopoverTrigger asChild>
                                                                <Button type="button" variant="ghost" size="sm" aria-label="Choose account label color" className="h-auto p-0 flex items-center gap-1.5 px-2 py-1 rounded-lg">
                                                                    <span className="w-4 h-4 rounded-full border border-black/15 dark:border-white/20 shrink-0" style={{ backgroundColor: color }} />
                                                                    <ChevronDown size={11} className="text-gray-400 shrink-0" />
                                                                </Button>
                                                            </PopoverTrigger>
                                                            <PopoverContent className="w-64 p-3 bg-white dark:bg-[#1E2028] border border-dashboard shadow-2xl rounded-xl z-[150]" align="start" sideOffset={8}>
                                                                <div className="grid grid-cols-5 gap-2">
                                                                    {ACCOUNT_COLORS.map((c) => (
                                                                        <Button key={c} type="button" variant="ghost" size="icon" onClick={() => { setColor(c); setColorPickerOpen(false); }} aria-label={`Select color ${c}`} className="w-8 h-8 p-0 rounded-full" style={{ backgroundColor: c }}>
                                                                            {color === c && <Check size={14} className="text-white" />}
                                                                        </Button>
                                                                    ))}
                                                                </div>
                                                            </PopoverContent>
                                                        </Popover>
                                                    }
                                                />

                                                <PremiumInput
                                                    id="tnt-mt5-account-number"
                                                    name="tnt_mt5_account_number"
                                                    label="MT5 Account Number *"
                                                    value={accountNumber}
                                                    onChange={(e) => { setAccountNumber(e.target.value.replace(/\D/g, "")); if (error) setError(null); }}
                                                    autoComplete="off"
                                                    helperText="Find this in MT5 Navigator under Accounts."
                                                />

                                                <ServerCombobox
                                                    value={server}
                                                    onChange={(srv, detectedBkr) => { setServer(srv); if (detectedBkr) setBroker(detectedBkr); if (error) setError(null); }}
                                                    brokerFilter={selectedBroker}
                                                    label="Select Server"
                                                    required={true}
                                                    labelRight={
                                                        selectedBroker ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-amber-50/80 dark:bg-gold/10 border border-amber-200 dark:border-gold/25 text-[11px] leading-none">
                                                                <span className="font-semibold text-amber-700 dark:text-gold">
                                                                    Broker filter: {BROKER_LABELS[selectedBroker]}
                                                                </span>
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => setSelectedBroker(null)}
                                                                    className="h-auto px-1 py-0 text-[11px] leading-none font-bold"
                                                                >
                                                                    Clear filter
                                                                </Button>
                                                            </span>
                                                        ) : undefined
                                                    }
                                                    helperText="Required MT5 broker server name for live verification & Cloud Sync."
                                                />

                                                <div className="space-y-2 pt-2 border-t border-dashboard">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                                                            <CloudSync size={13} className="text-primary shrink-0" />
                                                            Automated Cloud Sync
                                                        </span>
                                                        <span className="text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-sm uppercase">Required</span>
                                                    </div>
                                                    <PremiumInput
                                                        id="tnt-investor-password"
                                                        name="tnt_investor_password"
                                                        type="password"
                                                        label="Investor Password *"
                                                        value={investorPassword}
                                                        onChange={(e) => { setInvestorPassword(e.target.value); if (error) setError(null); }}
                                                        autoComplete="new-password"
                                                        helperText="Read-only Investor Password (or Master Password). Verified live against your MT5 server for 24/7 Cloud Sync."
                                                    />
                                                </div>

                                                {error && (
                                                    <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-sm text-red-700 dark:text-red-400 space-y-2">
                                                        <div className="flex items-start gap-2">
                                                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                                                            <span className="leading-snug">{error}</span>
                                                        </div>
                                                        {errorCode === "QUOTA_EXCEEDED" && (
                                                            <div className="pl-6">
                                                                <Link
                                                                    href="/dashboard/accounts"
                                                                    onClick={onClose}
                                                                    className={cn(
                                                                        buttonVariants({ variant: "outline", size: "sm" }),
                                                                        "h-7 px-2.5 text-xs font-bold rounded-lg"
                                                                    )}
                                                                >
                                                                    Manage Accounts to Free a Slot
                                                                </Link>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="space-y-1.5">
                                                <Button type="submit" variant="primary" size="smd" disabled={isPending} className="w-full font-bold tabular-nums">
                                                    {isPending ? (
                                                        <>
                                                            <Loader2 size={16} className="animate-spin" />
                                                            <span>
                                                                Verifying &amp; Connecting...
                                                                {elapsedSeconds > 0 ? ` (${elapsedSeconds}s)` : ""}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        "Verify & Connect MT5"
                                                    )}
                                                </Button>
                                                {isPending && elapsedSeconds >= 5 && (
                                                    <p className="text-[11px] text-center text-gray-500 dark:text-gray-400">
                                                        Connecting to your MT5 server and verifying trade history — please keep this window open.
                                                    </p>
                                                )}
                                            </div>
                                        </form>
                                    ) : (
                                        <PartnerBrokerGuideTab
                                            selectedBroker={selectedBroker}
                                            onSelectBroker={(b) => { setSelectedBroker(b); setPartnerStatus(null); }}
                                            accountStatus={partnerStatus}
                                            onSelectStatus={setPartnerStatus}
                                            onConnectBroker={(b) => { setSelectedBroker(b); setBroker(b); setActiveTab("connect"); setError(null); }}
                                            sessionId={sessionIdRef.current}
                                        />
                                    )}
                                </div>
                            </>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
