"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { PremiumInput } from "@/components/ui/PremiumInput";
import { toast } from "sonner";
import { processAdminClaim } from "@/actions/admin/loyalty";
import type { LoyaltyClaimRecord } from "@/lib/loyalty/loyalty.types";
import {
  Copy,
  Check,
  CheckCircle2,
  XCircle,
  Coins,
  Loader2,
  Clock,
} from "lucide-react";

interface ProcessClaimModalProps {
  isOpen: boolean;
  onClose: () => void;
  claim: LoyaltyClaimRecord | null;
  onSuccess: () => void;
}

export function ProcessClaimModal({
  isOpen,
  onClose,
  claim,
  onSuccess,
}: ProcessClaimModalProps) {
  const [transactionRef, setTransactionRef] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (claim) {
      setTransactionRef(claim.transactionRef || "");
      setAdminNotes(claim.adminNotes || "");
    } else {
      setTransactionRef("");
      setAdminNotes("");
    }
  }, [claim, isOpen]);

  if (!claim) return null;

  const handleCopyAddress = () => {
    if (!claim.usdtAddress) return;
    navigator.clipboard.writeText(claim.usdtAddress);
    setCopied(true);
    toast.success("USDT Address copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAction = async (action: "COMPLETE" | "APPROVE" | "REJECT") => {
    if (action === "REJECT" && !adminNotes.trim()) {
      toast.error("Please provide a rejection note explaining the reason.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await processAdminClaim({
        claimId: claim.id,
        action,
        transactionRef: transactionRef.trim() || undefined,
        adminNotes: adminNotes.trim() || undefined,
      });

      if (!res.success) {
        toast.error(res.error || "Failed to process claim");
        return;
      }

      toast.success(res.message || "Claim updated successfully");
      onSuccess();
      onClose();
    } catch {
      toast.error("Network error processing claim");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl bg-white dark:bg-[#1E2028] border border-gray-200 dark:border-white/10 p-6 shadow-2xl">
        <DialogHeader>
          <div className="flex items-start justify-between gap-2 sm:gap-3 mb-1 pr-7 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                <Coins size={20} />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-lg font-black text-gray-900 dark:text-white">
                  {claim.status === "PENDING"
                    ? "Review & Process Loyalty Claim"
                    : "Inspect Loyalty Claim Record"}
                </DialogTitle>
                <DialogDescription className="text-xs text-gray-500 dark:text-gray-400 break-words">
                  Claim ID: {claim.id.slice(0, 12)}... · Trader: {claim.user?.name || claim.user?.email || "Unknown"}
                </DialogDescription>
              </div>
            </div>

            {claim.status === "COMPLETED" ? (
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20 inline-flex items-center gap-1 shrink-0">
                <CheckCircle2 size={12} />
                COMPLETED
              </span>
            ) : claim.status === "REJECTED" ? (
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20 inline-flex items-center gap-1 shrink-0">
                <XCircle size={12} />
                REJECTED
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20 inline-flex items-center gap-1 shrink-0">
                <Clock size={12} />
                PENDING
              </span>
            )}
          </div>
        </DialogHeader>

        {/* 2x2 Matrix Card for Claim Details */}
        <div className="grid grid-cols-2 rounded-lg border border-gray-200 dark:border-white/10 divide-x divide-y divide-gray-200 dark:divide-white/10 bg-gray-50/50 dark:bg-white/[0.02] overflow-hidden my-3">
          <div className="p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">
              Milestone & Volume
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-gray-900 dark:text-white block">
              Level {claim.level} ({claim.tierName})
            </span>
            <span className="font-mono tabular-nums text-[11px] text-gray-500 dark:text-gray-400">
              {claim.actualLots.toLocaleString()} / {claim.requiredLots.toLocaleString()} XAUUSD Lots
            </span>
          </div>

          <div className="p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">
              IB Trading Account
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-gray-900 dark:text-white block truncate">
              {claim.accountNumber ? `#${claim.accountNumber}` : "Verified IB Account"}
            </span>
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 block truncate">
              {claim.broker || "Partner IB"}
              {claim.accountName ? ` · ${claim.accountName}` : ""}
            </span>
          </div>

          <div className="p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">
              Reward Allocation
            </span>
            <span className="font-mono tabular-nums text-sm font-black text-amber-600 dark:text-amber-400">
              {claim.cashAmount ? `$${claim.cashAmount.toLocaleString()} USDT` : claim.rewardTitle}
            </span>
          </div>

          <div className="p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">
              Network Protocol
            </span>
            <span className="font-mono tabular-nums text-sm font-bold text-amber-600 dark:text-amber-400">
              {claim.network || "USDT BEP-20"}
            </span>
          </div>
        </div>

        {/* USDT Receiving Address with 1-click Copy */}
        <div className="p-3.5 rounded-lg border border-dashed border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.015] space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Trader USDT Destination Address
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCopyAddress}
              className="h-6 px-2 text-xs font-bold text-amber-600 hover:text-amber-500 flex items-center gap-1"
              aria-label="Copy USDT destination address"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy Address"}
            </Button>
          </div>
          <p className="font-mono text-xs text-gray-900 dark:text-white break-all select-all font-bold">
            {claim.usdtAddress || "No wallet specified"}
          </p>
        </div>

        {/* Form Inputs */}
        <div className="space-y-3.5 pt-1">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Transaction Hash / Ref (TxID)
            </label>
            <PremiumInput
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              className="font-mono text-xs"
            />
            <p className="mt-1 text-[11px] text-gray-400">
              Provide blockchain TxID or internal transfer reference for the trader.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1">
              Admin Notes / Rejection Reason
            </label>
            <PremiumInput
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-2.5 pt-3 border-t border-gray-100 dark:border-white/10 mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleAction("REJECT")}
            disabled={isSubmitting}
            className="w-full sm:w-auto rounded-lg h-9 px-3.5 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 border-red-200 dark:border-red-900/30"
          >
            <XCircle size={14} />
            Reject Claim
          </Button>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto rounded-lg h-9 px-4 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => handleAction("COMPLETE")}
              disabled={isSubmitting}
              className="w-full sm:w-auto rounded-lg h-9 px-4 text-xs font-bold bg-gold hover:bg-amber-600 text-white shadow-md shadow-amber-500/20 border-none"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  {claim.status === "COMPLETED"
                    ? "Update Paid Record"
                    : "Mark Paid & Completed"}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
