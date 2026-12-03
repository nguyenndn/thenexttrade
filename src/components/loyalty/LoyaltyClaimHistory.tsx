"use client";

import { useState } from "react";
import type { LoyaltyClaimRecord } from "@/lib/loyalty/loyalty.types";
import { Button } from "@/components/ui/Button";
import {
  Receipt,
  CheckCircle2,
  Clock,
  XCircle,
  Copy,
  Check,
  ExternalLink,
  Coins,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";

interface LoyaltyClaimHistoryProps {
  claims?: LoyaltyClaimRecord[];
}

export function LoyaltyClaimHistory({ claims = [] }: LoyaltyClaimHistoryProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Wallet address copied to clipboard");
    setTimeout(() => setCopiedId(null), 1800);
  };

  const getExplorerUrl = (network: string | null | undefined, txHash: string) => {
    const net = (network || "BEP20").toUpperCase();
    if (net.includes("BEP") || net.includes("BSC")) {
      return `https://bscscan.com/tx/${txHash}`;
    }
    if (net.includes("TRC") || net.includes("TRON")) {
      return `https://tronscan.org/#/transaction/${txHash}`;
    }
    if (net.includes("ERC") || net.includes("ETH")) {
      return `https://etherscan.io/tx/${txHash}`;
    }
    return `https://bscscan.com/tx/${txHash}`;
  };

  return (
    <div className="w-full rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1E2028] p-3.5 sm:p-7 shadow-sm space-y-3 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 pb-3 sm:pb-4 border-b border-gray-100 dark:border-white/10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1 rounded-lg bg-gold/10 text-amber-600 dark:text-gold border border-gold/20">
              <Receipt size={14} />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-gold">
              Disbursement Ledger
            </span>
          </div>
          <h2 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">
            My Claimed Rewards & USDT Receipts
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Cryptographic receipts and blockchain transaction hashes for all approved milestone cash rewards.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-lg text-xs font-mono tabular-nums font-bold bg-gray-50/80 dark:bg-[#151925] border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300">
            {claims.length} {claims.length === 1 ? "Disbursement Record" : "Disbursement Records"}
          </span>
        </div>
      </div>

      {/* Main Content: Table or Zero-State */}
      {claims.length === 0 ? (
        <div className="p-8 sm:p-12 text-center rounded-lg border border-dashed border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#151925] space-y-4">
          <div className="w-12 h-12 rounded-lg bg-gold/10 border border-gold/20 text-amber-600 dark:text-gold flex items-center justify-center mx-auto shadow-xs">
            <Receipt size={24} />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-bold text-gray-900 dark:text-white">
              No Milestone Rewards Claimed Yet
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
              Once your cumulative trading lots reach qualifying milestones, click &quot;Claim Reward&quot; in the roadmap ladder. Your USDT payouts, blockchain network records, and TxID confirmations will appear here.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 text-[11px] text-gray-600 dark:text-gray-300">
            <ShieldCheck size={14} className="text-amber-600 dark:text-gold shrink-0" />
            <span>Funded 100% from institutional broker rebate allocations.</span>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-100 dark:border-white/5">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 dark:border-white/5 bg-gray-50/80 dark:bg-[#151925] text-[11px] font-bold uppercase tracking-wider text-gray-400">
                <th className="p-3 sm:p-4 whitespace-nowrap">Milestone Tier</th>
                <th className="hidden md:table-cell p-3 sm:p-4 whitespace-nowrap">Date Claimed</th>
                <th className="p-3 sm:p-4 whitespace-nowrap">Reward Amount</th>
                <th className="hidden lg:table-cell p-3 sm:p-4 whitespace-nowrap">USDT Destination</th>
                <th className="p-3 sm:p-4 whitespace-nowrap">Status</th>
                <th className="hidden sm:table-cell p-3 sm:p-4 text-right whitespace-nowrap">Blockchain TxID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-sm">
              {claims.map((claim) => {
                const isCopied = copiedId === claim.id;
                const formattedDate = new Date(claim.claimedAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });

                return (
                  <tr
                    key={claim.id}
                    className="hover:bg-gray-50/50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    {/* Milestone Tier */}
                    <td className="p-3 sm:p-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded-lg bg-gold/10 text-amber-600 dark:text-gold border border-gold/20 shrink-0 whitespace-nowrap">
                          L{claim.level}
                        </span>
                        <div>
                          <p className="font-bold text-gray-900 dark:text-white leading-tight">
                            {claim.tierName}
                          </p>
                          <span className="text-[11px] font-mono tabular-nums text-gray-400">
                            {claim.actualLots.toLocaleString()} XAUUSD Lots
                            {claim.accountNumber
                              ? ` · #${claim.accountNumber} (${claim.broker || "IB"})`
                              : ""}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Date Claimed */}
                    <td className="hidden md:table-cell p-3 sm:p-4 whitespace-nowrap">
                      <span className="text-xs font-mono tabular-nums text-gray-600 dark:text-gray-300 font-medium">
                        {formattedDate}
                      </span>
                    </td>

                    {/* Reward Amount */}
                    <td className="p-3 sm:p-4 whitespace-nowrap">
                      {claim.cashAmount && claim.cashAmount > 0 ? (
                        <span className="font-mono tabular-nums text-sm font-black text-amber-600 dark:text-gold flex items-center gap-1.5 whitespace-nowrap">
                          <Coins size={14} className="shrink-0 text-amber-600 dark:text-gold" />
                          ${claim.cashAmount.toLocaleString()} USDT
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                          {claim.rewardTitle}
                        </span>
                      )}
                    </td>

                    {/* USDT Destination */}
                    <td className="hidden lg:table-cell p-3 sm:p-4 whitespace-nowrap">
                      {claim.usdtAddress ? (
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded-lg text-[10px] font-mono tabular-nums font-bold bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-white/10 uppercase shrink-0 whitespace-nowrap">
                            {claim.network || "BEP20"}
                          </span>
                          <span className="font-mono tabular-nums text-xs text-gray-600 dark:text-gray-300">
                            {claim.usdtAddress.slice(0, 6)}...{claim.usdtAddress.slice(-4)}
                          </span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-6 w-6 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white shrink-0"
                            onClick={() => handleCopy(claim.id, claim.usdtAddress || "")}
                            aria-label="Copy wallet address"
                          >
                            {isCopied ? (
                              <Check size={12} className="text-emerald-500 shrink-0" />
                            ) : (
                              <Copy size={12} className="shrink-0" />
                            )}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">System Perk / License</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="p-3 sm:p-4 whitespace-nowrap">
                      {claim.status === "COMPLETED" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 shrink-0 whitespace-nowrap">
                          <CheckCircle2 size={13} className="shrink-0" />
                          Completed
                        </span>
                      ) : claim.status === "APPROVED" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 shrink-0 whitespace-nowrap">
                          <CheckCircle2 size={13} className="shrink-0" />
                          Approved
                        </span>
                      ) : claim.status === "REJECTED" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 shrink-0 whitespace-nowrap">
                          <XCircle size={13} className="shrink-0" />
                          Rejected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-amber-600 dark:text-gold bg-gold/10 border border-gold/20 shrink-0 whitespace-nowrap">
                          <Clock size={13} className="shrink-0" />
                          Pending Review
                        </span>
                      )}
                    </td>

                    {/* Blockchain TxID */}
                    <td className="hidden sm:table-cell p-3 sm:p-4 text-right whitespace-nowrap">
                      {claim.transactionRef ? (
                        <a
                          href={getExplorerUrl(claim.network, claim.transactionRef)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-bold text-amber-600 dark:text-gold hover:underline shrink-0 whitespace-nowrap"
                        >
                          <span>
                            {claim.transactionRef.slice(0, 6)}...{claim.transactionRef.slice(-4)}
                          </span>
                          <ExternalLink size={12} className="shrink-0" />
                        </a>
                      ) : claim.status === "COMPLETED" ? (
                        <span className="text-xs text-gray-400 font-mono">Dispatched</span>
                      ) : (
                        <span className="text-xs text-gray-400">Awaiting Tx</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
