"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Check, ChevronsUpDown, Layers, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/Button";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";

// Helper component for colored rendering
function AccountLabelDisplay({ account }: { account: TradingAccount }) {
    if (!account) return <span>Unknown Account</span>;

    const type = account.accountType
        ? account.accountType.toUpperCase()
        : "PERSONAL";
    const displayType = type === "PERSONAL" || type === "REAL" ? "REAL" : type;

    const broker = account.broker || account.name || "Unknown Broker";
    const accNumber = account.accountNumber ? `(${account.accountNumber})` : "";
    const platform = account.platform ? `[${account.platform}] ` : "";

    // REAL usually text-primary (TheNextTrade primary)
    // DEMO usually text-red-500
    const typeColor =
        displayType === "REAL"
            ? "text-primary font-bold"
            : "text-red-500 font-bold";

    return (
        <span className="inline-flex items-center gap-1.5 truncate max-w-full overflow-hidden">
            {platform && (
                <span className="hidden sm:inline text-gray-500 font-normal">
                    {platform}
                </span>
            )}
            <span className={cn(typeColor, "shrink-0")}>{displayType}</span>
            <span className="text-gray-600 dark:text-gray-300 truncate">
                - {broker} <span className="text-gray-500 font-mono tabular-nums">{accNumber}</span>
            </span>
        </span>
    );
}

// Define Account Type
type TradingAccount = {
    id: string;
    name: string;
    broker: string | null;
    balance: number;
    currency: string;
    isDefault: boolean;
    isMain?: boolean;
    accountNumber: string;
    platform?: string;
    accountType?: string;
};

async function fetchTradingAccounts(): Promise<TradingAccount[]> {
    const res = await fetch("/api/trading-accounts");
    if (!res.ok) throw new Error("Failed to fetch accounts");

    const data = await res.json();
    return Array.isArray(data) ? data : data.accounts || [];
}

interface AccountSelectorProps {
    currentAccountId?: string;
    className?: string;
}

export function AccountSelector({
    currentAccountId,
    className,
}: AccountSelectorProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [open, setOpen] = useState(false);
    const [accounts, setAccounts] = useState<TradingAccount[]>([]);
    const [selectedAccount, setSelectedAccount] =
        useState<TradingAccount | null>(null);
    const [isAllSelected, setIsAllSelected] = useState<boolean>(
        currentAccountId === "all"
    );
    const [isLoading, setIsLoading] = useState(true);

    const loadAccounts = useCallback(async () => {
        try {
            const accs = await fetchTradingAccounts();
            setAccounts(accs);
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Could not load trading accounts"
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Fetch accounts on mount and re-fetch immediately when accounts are added/edited/deleted
    useEffect(() => {
        void loadAccounts();

        const handleAccountsUpdated = () => {
            void loadAccounts();
        };

        window.addEventListener("tnt_accounts_updated", handleAccountsUpdated);
        return () => {
            window.removeEventListener(
                "tnt_accounts_updated",
                handleAccountsUpdated
            );
        };
    }, [loadAccounts]);

    // Raw accountId in URL vs effective accountId (including server-resolved prop)
    const rawUrlAccountId = searchParams?.get("accountId");
    const urlAccountId = rawUrlAccountId || currentAccountId;

    // Guard: prevent re-navigating after initial account selection
    const hasSetAccount = useRef(false);

    // Effect to Sync Selection
    useEffect(() => {
        if (accounts.length === 0) {
            setSelectedAccount(null);
            return;
        }

        const getCookie = (name: string) => {
            if (typeof document === "undefined") return null;
            const value = `; ${document.cookie}`;
            const parts = value.split(`; ${name}=`);
            if (parts.length === 2) return parts.pop()?.split(";").shift() || null;
            return null;
        };

        const savedAccountId = getCookie("last_account_id");
        const wantsAllAccounts =
            urlAccountId === "all" ||
            (!urlAccountId && savedAccountId === "all");

        if (wantsAllAccounts) {
            setIsAllSelected(true);
            setSelectedAccount(null);

            if (typeof window !== "undefined") {
                const event = new CustomEvent("tnt_account_changed", {
                    detail: "all",
                });
                window.dispatchEvent(event);
            }

            if (rawUrlAccountId !== "all" && !hasSetAccount.current) {
                hasSetAccount.current = true;
                const liveQuery =
                    typeof window !== "undefined"
                        ? window.location.search
                        : searchParams?.toString() || "";
                const params = new URLSearchParams(liveQuery);
                params.set("accountId", "all");
                document.cookie =
                    "last_account_id=all; path=/; max-age=31536000; SameSite=Lax";
                router.replace(`?${params.toString()}`);
            }
            return;
        }

        let active: TradingAccount | undefined;

        if (urlAccountId && urlAccountId !== "all") {
            active = accounts.find((a) => a.id === urlAccountId);
        }

        // Priority 1: Main Account set in /dashboard/accounts (isMain / isDefault)
        // Priority 2: Cookie last_account_id
        // Priority 3: First account
        if (!active && accounts.length > 0) {
            active = accounts.find((a) => a.isMain || a.isDefault);

            if (!active && savedAccountId && savedAccountId !== "all") {
                active = accounts.find((a) => a.id === savedAccountId);
            }

            if (!active) {
                active = accounts[0];
            }
        }

        if (active) {
            setIsAllSelected(false);
            setSelectedAccount(active);

            // Dispatch event to sync sidebar widget immediately on resolve
            if (typeof window !== "undefined") {
                const event = new CustomEvent("tnt_account_changed", {
                    detail: active.id,
                });
                window.dispatchEvent(event);
            }

            // Navigate ONLY if the actual browser URL param is missing/wrong AND we haven't already navigated
            if (
                (!rawUrlAccountId || active.id !== rawUrlAccountId) &&
                !hasSetAccount.current
            ) {
                hasSetAccount.current = true;
                const liveQuery =
                    typeof window !== "undefined"
                        ? window.location.search
                        : searchParams?.toString() || "";
                const params = new URLSearchParams(liveQuery);
                params.set("accountId", active.id);
                // Update cookie to correct value
                document.cookie = `last_account_id=${active.id}; path=/; max-age=31536000; SameSite=Lax`;
                // Use replace to avoid history stack pollution for default redirect
                router.replace(`?${params.toString()}`);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rawUrlAccountId, urlAccountId, accounts]);

    const handleSelectAll = useCallback(() => {
        setIsAllSelected(true);
        setSelectedAccount(null);
        setOpen(false);
        hasSetAccount.current = true;

        document.cookie =
            "last_account_id=all; path=/; max-age=31536000; SameSite=Lax";

        if (typeof window !== "undefined") {
            const event = new CustomEvent("tnt_account_changed", {
                detail: "all",
            });
            window.dispatchEvent(event);
        }

        const liveQuery =
            typeof window !== "undefined"
                ? window.location.search
                : searchParams?.toString() || "";
        const params = new URLSearchParams(liveQuery);
        params.set("accountId", "all");

        router.push(`?${params.toString()}`);
    }, [router, searchParams]);

    const handleSelect = useCallback(
        (account: TradingAccount) => {
            setIsAllSelected(false);
            setSelectedAccount(account);
            setOpen(false);
            hasSetAccount.current = true; // Prevent sync effect from re-navigating

            // 1. Set Cookie for persistence
            document.cookie = `last_account_id=${account.id}; path=/; max-age=31536000; SameSite=Lax`;

            // 2. Dispatch event to sync sidebar widget immediately
            if (typeof window !== "undefined") {
                const event = new CustomEvent("tnt_account_changed", {
                    detail: account.id,
                });
                window.dispatchEvent(event);
            }

            // 3. Update URL using live window.location.search to avoid stale searchParams closure
            const liveQuery =
                typeof window !== "undefined"
                    ? window.location.search
                    : searchParams?.toString() || "";
            const params = new URLSearchParams(liveQuery);
            params.set("accountId", account.id);

            router.push(`?${params.toString()}`);
        },
        [router, searchParams]
    );

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    role="combobox"
                    aria-expanded={open}
                    aria-label="Select trading account"
                    className={cn(
                        "flex items-center h-10 gap-2 px-3 text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-[#151925] border border-dashboard rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 transition-colors w-full min-w-0",
                        className
                    )}
                >
                    <div className="p-1.5 bg-gold/10 text-gold dark:bg-amber-500/15 dark:text-amber-400 rounded-lg shrink-0">
                        {isAllSelected ? (
                            <Layers size={16} />
                        ) : (
                            <Wallet size={16} />
                        )}
                    </div>
                    <span className="flex-1 min-w-0 text-left font-medium overflow-hidden">
                        {isAllSelected ? (
                            <span className="inline-flex items-center gap-1.5 truncate">
                                <span className="text-primary font-bold">
                                    ALL ACCOUNTS
                                </span>
                                <span className="text-gray-500 font-mono tabular-nums text-xs">
                                    (USD)
                                </span>
                            </span>
                        ) : selectedAccount ? (
                            <AccountLabelDisplay account={selectedAccount} />
                        ) : isLoading ? (
                            "Loading..."
                        ) : (
                            "Select Account"
                        )}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                className="w-[calc(100vw-32px)] sm:w-[360px] p-0"
                align="start"
                sideOffset={6}
            >
                <Command>
                    <CommandInput aria-label="Search account" />
                    <CommandList>
                        <CommandEmpty>No account found.</CommandEmpty>
                        <CommandGroup heading="My Accounts">
                            {accounts.length > 0 && (
                                <CommandItem
                                    value="all accounts usd combined portfolio"
                                    onSelect={handleSelectAll}
                                    onClick={handleSelectAll}
                                    className="cursor-pointer data-[disabled]:pointer-events-auto data-[disabled]:opacity-100"
                                >
                                    <Check
                                        className={cn(
                                            "mr-2 h-4 w-4",
                                            isAllSelected
                                                ? "opacity-100"
                                                : "opacity-0"
                                        )}
                                    />
                                    <div className="flex flex-col text-left overflow-hidden">
                                        <span className="font-bold text-sm text-primary truncate">
                                            All Accounts (USD)
                                        </span>
                                        <span className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 truncate">
                                            Combined portfolio normalized to USD
                                        </span>
                                    </div>
                                </CommandItem>
                            )}
                            {accounts.map((account) => (
                                <CommandItem
                                    key={account.id}
                                    value={`${account.name} ${account.accountNumber} ${account.broker || ""} ${account.id}`.toLowerCase()}
                                    onSelect={() => handleSelect(account)}
                                    // FORCE CLICK: Sometimes cmdk onSelect fails for mouse in Popovers
                                    onClick={() => handleSelect(account)}
                                    className="cursor-pointer data-[disabled]:pointer-events-auto data-[disabled]:opacity-100"
                                >
                                    <Check
                                        className={cn(
                                            "mr-2 h-4 w-4",
                                            !isAllSelected &&
                                                selectedAccount?.id ===
                                                    account.id
                                                ? "opacity-100"
                                                : "opacity-0"
                                        )}
                                    />
                                    <div className="flex flex-col text-left overflow-hidden">
                                        <span className="font-medium text-sm truncate">
                                            <AccountLabelDisplay
                                                account={account}
                                            />
                                        </span>
                                        <span className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 truncate">
                                            {account.name}
                                        </span>
                                    </div>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
