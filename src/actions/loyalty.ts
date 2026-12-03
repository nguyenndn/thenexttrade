"use server";

import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { revalidatePath } from "next/cache";
import {
  getUserLoyaltyProgress,
  getLoyaltyTiers,
  calculateUserCumulativeLots,
  isLoyaltyEnabled,
  normalizeLoyaltyAccountNumber,
  normalizeLoyaltyBrokerKey,
} from "@/lib/loyalty/loyalty.server";
import { notifyAdminsOfLoyaltyClaim } from "@/lib/admin/admin-notification.server";
import type { ClaimRewardInput, UserLoyaltyProgress, UsdtNetwork } from "@/lib/loyalty/loyalty.types";

/**
 * Fetch loyalty data for current authenticated user
 */
export async function fetchUserLoyaltyDashboard(): Promise<{
  success: boolean;
  data?: UserLoyaltyProgress;
  error?: string;
}> {
  try {
    const [user, loyaltyEnabled] = await Promise.all([
      getAuthUser(),
      isLoyaltyEnabled(),
    ]);
    if (!user) {
      return { success: false, error: "Please log in to view Loyalty Program." };
    }

    if (!loyaltyEnabled) {
      const isAdmin =
        user.profile?.role === "ADMIN" ||
        (
          await prisma.profile.findUnique({
            where: { userId: user.id },
            select: { role: true },
          })
        )?.role === "ADMIN";

      if (!isAdmin) {
        return {
          success: false,
          error: "Loyalty program is currently unavailable",
        };
      }
    }

    const progress = await getUserLoyaltyProgress(user.id);
    return { success: true, data: progress };
  } catch (error) {
    console.error("[Loyalty Action] fetchUserLoyaltyDashboard error:", error);
    return { success: false, error: "Failed to load loyalty telemetry." };
  }
}

/**
 * Submit a claim request for an achieved milestone tier
 */
export async function submitClaimReward(input: ClaimRewardInput): Promise<{
  success: boolean;
  message?: string;
  error?: string;
}> {
  try {
    const [user, loyaltyEnabled] = await Promise.all([
      getAuthUser(),
      isLoyaltyEnabled(),
    ]);
    if (!user) {
      return { success: false, error: "Unauthorized. Please log in." };
    }
    if (user.isImpersonated) {
      return {
        success: false,
        error: "Action not permitted during impersonation.",
      };
    }
    if (!loyaltyEnabled) {
      return {
        success: false,
        error: "The Partner Loyalty & Rewards program is currently disabled.",
      };
    }

    const { level, note } = input;

    // 1. Resolve payout wallet (from input or from user.settings)
    let finalNetwork = input.network;
    let finalAddress = input.usdtAddress?.trim();

    if (!finalAddress) {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { settings: true },
      });
      const userSettings = (dbUser?.settings as Record<string, unknown>) || {};
      const saved = userSettings?.payoutWallet as { network?: UsdtNetwork; address?: string } | undefined;

      if (saved?.address) {
        finalNetwork = saved.network || "BEP20";
        finalAddress = saved.address.trim();
      }
    }

    if (!finalAddress || finalAddress.length < 24) {
      return {
        success: false,
        error: "No payout wallet found. Please configure your USDT destination wallet in Settings.",
      };
    }

    const network = finalNetwork || "BEP20";
    const cleanAddress = finalAddress;

    if (network === "TRC20" && !cleanAddress.startsWith("T")) {
      return { success: false, error: "TRC-20 address must begin with 'T'." };
    }
    if ((network === "BEP20" || network === "ERC20") && !cleanAddress.startsWith("0x")) {
      return { success: false, error: `${network} address must begin with '0x'.` };
    }

    // 2. Fetch tier specification
    const tiers = await getLoyaltyTiers();
    const targetTier = tiers.find((t) => t.level === level);
    if (!targetTier) {
      return { success: false, error: `Invalid loyalty milestone tier level: ${level}.` };
    }

    // 3. Verify user's actual cumulative XAUUSD/GOLD lots on the selected REAL IB account
    const lotData = await calculateUserCumulativeLots(user.id, input.accountId);
    if (!lotData.accountId) {
      return {
        success: false,
        error: "Only verified Partner IB REAL accounts qualify for Loyalty rewards.",
      };
    }

    const { totalLots } = lotData;
    if (totalLots < targetTier.requiredLots) {
      return {
        success: false,
        error: `Insufficient XAUUSD/GOLD volume on account #${lotData.accountNumber}. This account has ${totalLots} lots, but Level ${level} requires ${targetTier.requiredLots} lots.`,
      };
    }

    // 4. Atomically lock per (userId, accountId, level) and create/re-submit claim record
    const claimPayload = {
      tierId: targetTier.id || null,
      tierName: targetTier.name,
      requiredLots: targetTier.requiredLots,
      actualLots: totalLots,
      rewardType: targetTier.rewardType,
      rewardTitle: targetTier.rewardTitle,
      cashAmount: targetTier.cashAmount,
      payoutMethod: "USDT",
      network,
      usdtAddress: cleanAddress,
      payoutDetails: {
        accountId: lotData.accountId,
        accountNumber: lotData.accountNumber,
        broker: lotData.broker,
        accountName: lotData.accountName,
        symbolScope: "XAUUSD/GOLD",
        ...(note ? { note } : {}),
      },
      status: "PENDING" as const,
      adminNotes: null,
      transactionRef: null,
      processedBy: null,
      processedAt: null,
    };

    const normBroker = normalizeLoyaltyBrokerKey(lotData.broker);
    const normAcct = normalizeLoyaltyAccountNumber(lotData.accountNumber);
    if (!normBroker || !normAcct) {
      return {
        success: false,
        error: "Valid broker and MT5 account number are required for Loyalty claims.",
      };
    }

    const lockKey = `${user.id}:${lotData.accountId}:${level}`;
    const globalAccountLockKey = `loyalty_acct:${normBroker}:${normAcct}:${level}`;
    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${globalAccountLockKey}))`;

      const levelClaims = await tx.loyaltyClaim.findMany({
        where: { level },
        orderBy: { claimedAt: "desc" },
      });

      const matchesAccountIdentity = (
        details: Record<string, unknown>
      ): boolean => {
        if (details.accountId === lotData.accountId) return true;
        const claimBroker = normalizeLoyaltyBrokerKey(
          typeof details.broker === "string" ? details.broker : null
        );
        const claimAcct = normalizeLoyaltyAccountNumber(
          typeof details.accountNumber === "string"
            ? details.accountNumber
            : null
        );
        return claimBroker === normBroker && claimAcct === normAcct;
      };

      const existingActiveGlobal = levelClaims.find((claim) => {
        if (
          claim.status !== "PENDING" &&
          claim.status !== "APPROVED" &&
          claim.status !== "COMPLETED"
        ) {
          return false;
        }
        const details =
          (claim.payoutDetails as Record<string, unknown> | null) || {};
        return matchesAccountIdentity(details);
      });

      if (existingActiveGlobal) {
        if (existingActiveGlobal.status === "PENDING") {
          return {
            ok: false as const,
            error: `Your claim for Level ${level} on account #${lotData.accountNumber} is currently pending admin review.`,
          };
        }
        return {
          ok: false as const,
          error: `Account #${lotData.accountNumber} has already claimed the Level ${level} milestone reward.`,
        };
      }

      const existingRejectedForUser = levelClaims.find((claim) => {
        if (claim.userId !== user.id || claim.status !== "REJECTED") {
          return false;
        }
        const details =
          (claim.payoutDetails as Record<string, unknown> | null) || {};
        return matchesAccountIdentity(details);
      });

      if (existingRejectedForUser) {
        const updatedClaim = await tx.loyaltyClaim.update({
          where: { id: existingRejectedForUser.id },
          data: {
            ...claimPayload,
            claimedAt: new Date(),
          },
          select: { id: true },
        });
        return { ok: true as const, claimId: updatedClaim.id };
      }

      const createdClaim = await tx.loyaltyClaim.create({
        data: {
          userId: user.id,
          level: targetTier.level,
          ...claimPayload,
        },
        select: { id: true },
      });
      return { ok: true as const, claimId: createdClaim.id };
    });

    if (!txResult.ok) {
      return { success: false, error: txResult.error };
    }

    const savedClaimId = txResult.claimId;

    // 6. Notify user of claim receipt & notify all admins of new claim
    try {
      await prisma.notification.create({
        data: {
          userId: user.id,
          title: `Milestone Claim Submitted: Level ${targetTier.level} (${targetTier.name})`,
          message: `Your reward request for ${targetTier.rewardTitle} has been submitted for USDT dispatch verification.`,
          type: "FEATURE_UPDATE",
          link: "/dashboard/loyalty",
        },
      });
    } catch {
      // Non-critical notification failure
    }

    await notifyAdminsOfLoyaltyClaim({
      claimId: savedClaimId,
      userId: user.id,
      level: targetTier.level,
      tierName: targetTier.name,
      rewardTitle: targetTier.rewardTitle,
      cashAmount: targetTier.cashAmount,
      accountNumber: lotData.accountNumber,
      broker: lotData.broker,
      userEmail: user.email || null,
    });

    revalidatePath("/dashboard/loyalty");
    revalidatePath("/admin/loyalty");

    return {
      success: true,
      message: `Successfully requested Level ${targetTier.level} reward (${targetTier.rewardTitle}). Admin will process USDT dispatch shortly!`,
    };
  } catch (error) {
    console.error("[Loyalty Action] submitClaimReward error:", error);
    return { success: false, error: "Failed to submit claim request. Please try again." };
  }
}
