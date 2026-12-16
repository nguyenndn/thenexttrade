import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeSyncApiKey } from "@/lib/utils/api-key";
import { detectBroker } from "@/lib/ea/broker-detection";
import { parseBrokerNumber } from "@/lib/utils";
import { recordEaProductTelemetry } from "@/lib/ea/telemetry.server";
import { AccountStatus } from "@prisma/client";
import {
    isDemoTradingAccount,
    isNonLiveTradingPayload,
} from "@/lib/trading-account-classification";
import { normalizeBrokerKey } from "@/lib/pro-access";
import { normalizeCurrencyCode } from "@/lib/utils/cent-account";
import { isCentCurrencyOrServer } from "@/lib/trading-account-lock.server";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";
import {
    EA_TELEMETRY_NONCE_HEADER,
    EA_TELEMETRY_SIGNATURE_HEADER,
    EA_TELEMETRY_TIMESTAMP_HEADER,
    consumeEaTelemetryNonce,
    isEaTelemetryHmacConfigured,
    verifyEaTelemetrySignature,
} from "@/lib/ea/telemetry-hmac.server";

const verifyIpLimiter = rateLimit({
    interval: 60_000,
    uniqueTokenPerInterval: 500,
});

const verifyKeyLimiter = rateLimit({
    interval: 60_000,
    uniqueTokenPerInterval: 500,
});

const SYSTEM_DEMO_APPROVED_BY = "SYSTEM_DEMO_AUTO";
const CLOUD_SYNC_AUTHORITY_MS = 24 * 60 * 60 * 1000; // 24h
const MAX_TELEMETRY_BALANCE = 100_000_000; // Supports Cent accounts up to $1M USD (100M USC)

function isSaneTelemetryAmount(value: number | undefined): value is number {
    return (
        value !== undefined &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= MAX_TELEMETRY_BALANCE
    );
}

function demoOnlyLicenseResponse(accountNumber: string) {
    return NextResponse.json(
        {
            success: false,
            valid: false,
            state: "REVOKED",
            code: "DEMO_ONLY_LICENSE",
            accountNumber,
            message: `Account #${accountNumber} is authorized for Demo only. Live accounts require IB approval on Trading Systems.`,
        },
        { status: 403 }
    );
}

function getRequestClientIp(request: NextRequest): string {
    return getClientIpFromHeaders(request.headers);
}

interface VerifyLicensePayload {
    licenseKey?: string | null;
    apiKey?: string | null;
    accountNumber?: string | number | null;
    broker?: string | null;
    server?: string | null;
    accountTradeMode?: string | number | null;
    platform?: string | null;
    balance?: string | number | null;
    equity?: string | number | null;
    currency?: string | null;
    productSlug?: string | null;
    eaName?: string | null;
    eaVersion?: string | null;
}

interface PresenceTelemetryAccount {
    id: string;
    broker: string | null;
    server: string | null;
    currency: string | null;
    status: string | null;
    lastSync: Date | null;
    accountType: string | null;
    platform: string | null;
}

/**
 * Records presence telemetry (heartbeat timestamp + optional eaVersion +
 * EAProductAccess/EAProductUsageEvent). When HMAC-SHA256 verified and Cloud Sync
 * is absent or stale (>24h), also writes sane balance/equity, cent-safe currency,
 * and PENDING/DISCONNECTED -> CONNECTED status promotion, and captures capital
 * snapshots. Never writes broker, server, accountType, accountNumber,
 * fundingVerifiedAt, or proEntitlement.
 */
async function recordVerifyPresenceTelemetry(params: {
    userId: string;
    account: PresenceTelemetryAccount | null;
    rawAccount: string;
    payload: VerifyLicensePayload;
    detectedBroker: string | null;
    resolvedAccountType: "DEMO" | "REAL";
    isDemo: boolean;
    now: Date;
    syncSource: "EA_LICENSE_VERIFY" | "EA_LICENSE_VERIFY_KEYLESS";
    hmacVerified: boolean;
    safeBalance?: number;
    safeEquity?: number;
}): Promise<void> {
    const {
        userId,
        account,
        rawAccount,
        payload,
        detectedBroker,
        resolvedAccountType,
        isDemo,
        now,
        syncSource,
        hmacVerified,
        safeBalance,
        safeEquity,
    } = params;

    const canMutateAccount =
        account !== null && !(isDemo && !isDemoTradingAccount(account));
    const hasFreshCloudSync = Boolean(
        account?.lastSync &&
            now.getTime() - new Date(account.lastSync).getTime() <=
                CLOUD_SYNC_AUTHORITY_MS
    );
    const allowSignedBalanceWrite = Boolean(
        hmacVerified && canMutateAccount && !hasFreshCloudSync
    );

    const effectiveServer = account?.server || payload.server || null;
    const wasCentAccount = isCentCurrencyOrServer(
        account?.currency,
        effectiveServer
    );
    const normalizedCurrency = payload.currency
        ? normalizeCurrencyCode(payload.currency, effectiveServer)
        : undefined;
    const canUpdateCurrency = Boolean(
        normalizedCurrency &&
            (!wasCentAccount || isCentCurrencyOrServer(normalizedCurrency))
    );

    if (canMutateAccount && account) {
        const safeEaVersion =
            typeof payload.eaVersion === "string"
                ? payload.eaVersion.trim().slice(0, 20)
                : "";
        const shouldPromoteStatus =
            account.status === "PENDING" || account.status === "DISCONNECTED";

        await prisma.tradingAccount
            .update({
                where: { id: account.id },
                data: {
                    lastHeartbeat: now,
                    ...(safeEaVersion ? { eaVersion: safeEaVersion } : {}),
                    ...(allowSignedBalanceWrite
                        ? {
                              ...(isSaneTelemetryAmount(safeBalance)
                                  ? { balance: safeBalance }
                                  : {}),
                              ...(isSaneTelemetryAmount(safeEquity)
                                  ? { equity: safeEquity }
                                  : {}),
                              ...(canUpdateCurrency && normalizedCurrency
                                  ? { currency: normalizedCurrency }
                                  : {}),
                              ...(shouldPromoteStatus
                                  ? { status: "CONNECTED" }
                                  : {}),
                          }
                        : {}),
                },
            })
            .catch(() => {});
    }

    await recordEaProductTelemetry({
        userId,
        tradingAccountId: account?.id ?? null,
        accountNumber: rawAccount,
        eventType: "HEARTBEAT",
        productSlug: payload.productSlug || null,
        eaName: payload.eaName || null,
        eaVersion: payload.eaVersion || null,
        broker: account?.broker || detectedBroker || payload.broker || null,
        server: account?.server || payload.server || null,
        platform: payload.platform || account?.platform || "MT5",
        accountType: resolvedAccountType,
        ...(allowSignedBalanceWrite
            ? {
                  balance: isSaneTelemetryAmount(safeBalance)
                      ? safeBalance
                      : undefined,
                  equity: isSaneTelemetryAmount(safeEquity)
                      ? safeEquity
                      : undefined,
                  currency:
                      (canUpdateCurrency
                          ? normalizedCurrency
                          : account?.currency) || null,
                  syncSource:
                      syncSource === "EA_LICENSE_VERIFY_KEYLESS"
                          ? "EA_LICENSE_VERIFY_HMAC"
                          : syncSource,
                  skipCapitalSnapshot: false,
              }
            : {
                  syncSource,
                  skipCapitalSnapshot: true,
              }),
    });
}

async function handleVerifyLicense(
    request: NextRequest,
    payload: VerifyLicensePayload,
    rawBody = ""
) {
    const headerKey =
        request.headers.get("X-License-Key") ||
        request.headers.get("X-API-Key") ||
        request.headers.get("X-Sync-Key");
    const rawKey = headerKey || payload.licenseKey || payload.apiKey || null;
    const normalizedKey = normalizeSyncApiKey(rawKey);
    const clientIp = getRequestClientIp(request);

    // Enforce IP + optional key rate limits BEFORE running any Prisma DB queries
    try {
        await verifyIpLimiter.check(
            normalizedKey ? 60 : 45,
            normalizedKey
                ? `ea-verify-ip:${clientIp}`
                : `ea-verify-account:${clientIp}`
        );
        if (normalizedKey) {
            await verifyKeyLimiter.check(60, `ea-verify-key:${normalizedKey}`);
        }
    } catch {
        return NextResponse.json(
            {
                success: false,
                valid: false,
                state: "UNKNOWN",
                code: "RATE_LIMIT_EXCEEDED",
                message:
                    "Too many license verification requests. Please try again shortly.",
            },
            { status: 429 }
        );
    }

    const rawAccount =
        payload.accountNumber !== undefined && payload.accountNumber !== null
            ? String(payload.accountNumber).trim()
            : "";

    if (!rawAccount || rawAccount === "0") {
        return NextResponse.json(
            {
                success: false,
                valid: false,
                state: "UNKNOWN",
                code: "MISSING_ACCOUNT_NUMBER",
                message: "Missing MT5 accountNumber in request.",
            },
            { status: 400 }
        );
    }

    const payloadIsDemo = isNonLiveTradingPayload({
        accountTradeMode: payload.accountTradeMode,
        server: payload.server,
        broker: payload.broker,
    });
    const detectedBroker = detectBroker(
        payload.server || "",
        payload.broker || ""
    );
    const requestedBrokerKey = normalizeBrokerKey(
        detectedBroker || payload.broker
    );
    const safeBalance = parseBrokerNumber(payload.balance) ?? undefined;
    const safeEquity = parseBrokerNumber(payload.equity) ?? undefined;

    // 1. Look up EALicense rows for this accountNumber (and check known REAL accounts if payload claims DEMO).
    // Licenses are unique per (broker, accountNumber), so the broker must match too — the same
    // login at another broker is a different account.
    const [allEaLicenses, knownRealAccount] = await Promise.all([
        prisma.eALicense.findMany({
            where: { accountNumber: rawAccount },
            orderBy: { updatedAt: "desc" },
        }),
        payloadIsDemo
            ? prisma.tradingAccount.findFirst({
                  where: {
                      accountNumber: rawAccount,
                      accountType: { equals: "REAL", mode: "insensitive" },
                  },
                  select: {
                      id: true,
                      broker: true,
                      server: true,
                      accountType: true,
                  },
              })
            : Promise.resolve(null),
    ]);
    const eaLicenses = requestedBrokerKey
        ? allEaLicenses.filter(
              (lic) =>
                  normalizeBrokerKey(lic.broker) === requestedBrokerKey
          )
        : allEaLicenses;

    const allowTelemetryWrite = request.method !== "GET";
    const now = new Date();
    const hmacResult = rawBody
        ? verifyEaTelemetrySignature({
              rawBody,
              timestampHeader: request.headers.get(
                  EA_TELEMETRY_TIMESTAMP_HEADER
              ),
              signatureHeader: request.headers.get(
                  EA_TELEMETRY_SIGNATURE_HEADER
              ),
              nowMs: now.getTime(),
          })
        : { valid: false, reason: "missing_headers" as const };

    const nonceHeader = request.headers.get(EA_TELEMETRY_NONCE_HEADER)?.trim();
    if (hmacResult.valid && nonceHeader) {
        const nonceAccepted = await consumeEaTelemetryNonce(
            nonceHeader,
            now.getTime()
        );
        if (!nonceAccepted) {
            return NextResponse.json(
                {
                    success: false,
                    valid: false,
                    state: "UNKNOWN",
                    code: "REPLAY_NONCE",
                    message: "Duplicate telemetry nonce.",
                },
                { status: 401 }
            );
        }
    }
    const approvedEaLicense = eaLicenses.find(
        (lic) =>
            lic.status === AccountStatus.APPROVED &&
            (!lic.expiryDate || lic.expiryDate >= now)
    );
    const explicitlyRevokedLicense = eaLicenses.find(
        (lic) =>
            lic.status === AccountStatus.REJECTED ||
            lic.status === AccountStatus.SUSPENDED ||
            lic.status === AccountStatus.EXPIRED ||
            (lic.status === AccountStatus.APPROVED &&
                lic.expiryDate &&
                lic.expiryDate < now)
    );
    const hasRejectedOrSuspendedLicense = allEaLicenses.some(
        (lic) =>
            lic.status === AccountStatus.REJECTED ||
            lic.status === AccountStatus.SUSPENDED
    );
    const matchesKnownRealAccount = Boolean(
        knownRealAccount && !isDemoTradingAccount(knownRealAccount)
    );

    // Block isDemo: true spoofing if accountNumber matches a known REAL account or REJECTED/SUSPENDED license
    let isDemo =
        payloadIsDemo &&
        !matchesKnownRealAccount &&
        !hasRejectedOrSuspendedLicense;
    let resolvedAccountType: "DEMO" | "REAL" = isDemo ? "DEMO" : "REAL";

    // 2. Legacy compatibility: if a key was provided (per-account TradingAccount.apiKey or User.syncApiKey), validate it
    if (normalizedKey) {
        const accountByKey = await prisma.tradingAccount.findUnique({
            where: { apiKey: normalizedKey },
            select: {
                id: true,
                userId: true,
                accountNumber: true,
                broker: true,
                server: true,
                currency: true,
                accountType: true,
                platform: true,
                ibAttribution: true,
                proEntitlement: {
                    select: {
                        status: true,
                        expiresAt: true,
                    },
                },
            },
        });

        if (accountByKey) {
            if (
                isDemo &&
                String(accountByKey.accountType || "").toUpperCase() ===
                    "REAL" &&
                !isDemoTradingAccount(accountByKey)
            ) {
                isDemo = false;
                resolvedAccountType = "REAL";
            }

            const accountBrokerKey = normalizeBrokerKey(
                accountByKey.broker || detectedBroker || payload.broker
            );
            // The account key itself identifies the broker, so search the
            // unfiltered license list and compare against the account broker.
            const approvedAccountLicense = allEaLicenses.find(
                (lic) =>
                    lic.userId === accountByKey.userId &&
                    normalizeBrokerKey(lic.broker) === accountBrokerKey &&
                    lic.status === AccountStatus.APPROVED &&
                    (!lic.expiryDate || lic.expiryDate >= now)
            );
            const revokedAccountLicense = allEaLicenses.find(
                (lic) =>
                    lic.userId === accountByKey.userId &&
                    normalizeBrokerKey(lic.broker) === accountBrokerKey &&
                    (lic.status === AccountStatus.REJECTED ||
                        lic.status === AccountStatus.SUSPENDED ||
                        lic.status === AccountStatus.EXPIRED ||
                        (lic.status === AccountStatus.APPROVED &&
                            lic.expiryDate &&
                            lic.expiryDate < now))
            );

            // STRICT 1-TO-1 ACCOUNT BINDING FOR BOTH DEMO AND REAL ACCOUNTS:
            // A legacy per-account key issued for Account A cannot be used on Account B
            if (
                accountByKey.accountNumber &&
                accountByKey.accountNumber.trim() !== rawAccount
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        valid: false,
                        state: "REVOKED",
                        code: "ACCOUNT_MISMATCH",
                        actualAccount: rawAccount,
                        message: `This key belongs to a different trading account and cannot be used on #${rawAccount}. Please register and approve MT5 account #${rawAccount} on Trading Systems (no per-account license key is required).`,
                    },
                    { status: 403 }
                );
            }

            // Check if explicitly revoked/rejected in EALicense
            if (revokedAccountLicense && !approvedAccountLicense) {
                const revokedReason =
                    revokedAccountLicense.status === AccountStatus.APPROVED &&
                    revokedAccountLicense.expiryDate &&
                    revokedAccountLicense.expiryDate < now
                        ? "expired"
                        : revokedAccountLicense.status.toLowerCase();
                return NextResponse.json(
                    {
                        success: false,
                        valid: false,
                        state: "REVOKED",
                        code: "LICENSE_REVOKED",
                        accountNumber: rawAccount,
                        message: `License for account #${rawAccount} is ${revokedReason}.`,
                    },
                    { status: 403 }
                );
            }

            const hasActivePro =
                accountByKey.proEntitlement &&
                (accountByKey.proEntitlement.status === "ACTIVE" ||
                    accountByKey.proEntitlement.status === "GRACE") &&
                (!accountByKey.proEntitlement.expiresAt ||
                    accountByKey.proEntitlement.expiresAt >= now);

            const isIbApproved =
                Boolean(approvedAccountLicense) ||
                accountByKey.ibAttribution === "VERIFIED" ||
                accountByKey.ibAttribution === "CONFIRMED" ||
                Boolean(hasActivePro);

            if (!isIbApproved) {
                return NextResponse.json(
                    {
                        success: false,
                        valid: false,
                        state: "REVOKED",
                        code: "ACCOUNT_NOT_APPROVED_UNDER_IB",
                        accountNumber: rawAccount,
                        message: `Trading account #${rawAccount} is pending Admin approval. Please submit or wait for approval on Trading Systems.`,
                    },
                    { status: 403 }
                );
            }

            if (
                approvedAccountLicense?.approvedBy ===
                    SYSTEM_DEMO_APPROVED_BY &&
                !payloadIsDemo
            ) {
                return demoOnlyLicenseResponse(rawAccount);
            }

            const storedIsNonLive = isDemoTradingAccount(accountByKey);
            const effectiveServer = accountByKey.server || payload.server || null;
            const wasCentAccount = isCentCurrencyOrServer(
                accountByKey.currency,
                effectiveServer
            );
            const normalizedCurrency = payload.currency
                ? normalizeCurrencyCode(payload.currency, effectiveServer)
                : undefined;
            const canUpdateCurrency = Boolean(
                normalizedCurrency &&
                    (!wasCentAccount ||
                        isCentCurrencyOrServer(normalizedCurrency))
            );

            // Prevent a non-live/evaluation/demo payload from mutating a stored live account record
            if (allowTelemetryWrite) {
                if (!(isDemo && !storedIsNonLive)) {
                    await prisma.tradingAccount
                        .update({
                            where: { id: accountByKey.id },
                            data: {
                                lastHeartbeat: now,
                                status: "CONNECTED",
                                accountNumber:
                                    accountByKey.accountNumber || rawAccount,
                                ...(safeBalance !== undefined &&
                                Number.isFinite(safeBalance)
                                    ? { balance: safeBalance }
                                    : {}),
                                ...(safeEquity !== undefined &&
                                Number.isFinite(safeEquity)
                                    ? { equity: safeEquity }
                                    : {}),
                                ...(!accountByKey.broker &&
                                (detectedBroker || payload.broker)
                                    ? {
                                          broker:
                                              detectedBroker || payload.broker,
                                      }
                                    : {}),
                                ...(!accountByKey.server && payload.server
                                    ? { server: payload.server }
                                    : {}),
                                ...(canUpdateCurrency && normalizedCurrency
                                    ? { currency: normalizedCurrency }
                                    : {}),
                                ...(!storedIsNonLive && !isDemo
                                    ? { accountType: resolvedAccountType }
                                    : {}),
                            },
                        })
                        .catch(() => {});
                }

                await recordEaProductTelemetry({
                    userId: accountByKey.userId,
                    tradingAccountId: accountByKey.id,
                    accountNumber: rawAccount,
                    eventType: "HEARTBEAT",
                    productSlug: payload.productSlug || null,
                    eaName: payload.eaName || null,
                    eaVersion: payload.eaVersion || null,
                    balance: safeBalance,
                    equity: safeEquity,
                    currency:
                        (canUpdateCurrency
                            ? normalizedCurrency
                            : accountByKey.currency) || null,
                    broker:
                        accountByKey.broker ||
                        detectedBroker ||
                        payload.broker ||
                        null,
                    server: accountByKey.server || payload.server || null,
                    platform:
                        payload.platform || accountByKey.platform || "MT5",
                    accountType: resolvedAccountType,
                    syncSource: "EA_LICENSE_VERIFY",
                });
            }

            const expiryYmd = approvedAccountLicense?.expiryDate
                ? approvedAccountLicense.expiryDate.toISOString().slice(0, 10)
                : "2099-12-31";

            return NextResponse.json({
                success: true,
                valid: true,
                state: "VALID",
                code: "LICENSE_VALID",
                accountNumber: rawAccount,
                expiryDate: expiryYmd,
                message: isDemo
                    ? `Demo account #${rawAccount} license verified.`
                    : `Account #${rawAccount} license verified (Lifetime IB Access).`,
            });
        }

        // Fallback: Check if user entered their User.syncApiKey
        const userBySyncKey = await prisma.user.findUnique({
            where: { syncApiKey: normalizedKey },
            select: { id: true },
        });

        if (userBySyncKey) {
            // Even with User.syncApiKey, this SPECIFIC accountNumber (Demo or Real) MUST be Admin-approved!
            const matchingCandidates = await prisma.tradingAccount.findMany({
                where: {
                    userId: userBySyncKey.id,
                    accountNumber: rawAccount,
                },
                select: {
                    id: true,
                    broker: true,
                    server: true,
                    currency: true,
                    status: true,
                    lastSync: true,
                    accountType: true,
                    platform: true,
                    ibAttribution: true,
                    proEntitlement: {
                        select: { status: true, expiresAt: true },
                    },
                },
                take: 25,
            });
            const brokerScopedCandidates = requestedBrokerKey
                ? matchingCandidates.filter(
                      (candidate) =>
                          normalizeBrokerKey(candidate.broker) ===
                          requestedBrokerKey
                  )
                : matchingCandidates;

            if (brokerScopedCandidates.length > 1) {
                return NextResponse.json(
                    {
                        success: false,
                        valid: false,
                        state: "REVOKED",
                        code: "ACCOUNT_AMBIGUOUS",
                        accountNumber: rawAccount,
                        message: `Account #${rawAccount} has duplicate records at broker ${detectedBroker || payload.broker}. Contact support to resolve the duplicate.`,
                    },
                    { status: 409 }
                );
            }

            const matchingAccount =
                brokerScopedCandidates[0] ||
                (matchingCandidates.length === 1 &&
                !normalizeBrokerKey(matchingCandidates[0].broker)
                    ? matchingCandidates[0]
                    : null);

            const userApprovedLicense = eaLicenses.find(
                (lic) =>
                    lic.userId === userBySyncKey.id &&
                    normalizeBrokerKey(lic.broker) ===
                        normalizeBrokerKey(
                            matchingAccount?.broker ||
                                detectedBroker ||
                                payload.broker
                        ) &&
                    lic.status === AccountStatus.APPROVED &&
                    (!lic.expiryDate || lic.expiryDate >= now)
            );

            const hasActivePro =
                matchingAccount?.proEntitlement &&
                (matchingAccount.proEntitlement.status === "ACTIVE" ||
                    matchingAccount.proEntitlement.status === "GRACE") &&
                (!matchingAccount.proEntitlement.expiresAt ||
                    matchingAccount.proEntitlement.expiresAt >= now);

            const isSpecificAccountApproved =
                Boolean(userApprovedLicense) ||
                matchingAccount?.ibAttribution === "VERIFIED" ||
                matchingAccount?.ibAttribution === "CONFIRMED" ||
                Boolean(hasActivePro);

            if (!isSpecificAccountApproved) {
                return NextResponse.json(
                    {
                        success: false,
                        valid: false,
                        state: "REVOKED",
                        code: "ACCOUNT_NOT_LICENSED_UNDER_IB",
                        accountNumber: rawAccount,
                        message: `Account #${rawAccount} is not approved under our IB network. Please submit MT5 account #${rawAccount} for approval on Trading Systems.`,
                    },
                    { status: 403 }
                );
            }

            const isDemoOnlyUserApproval =
                userApprovedLicense?.approvedBy === SYSTEM_DEMO_APPROVED_BY ||
                (!userApprovedLicense &&
                    Boolean(matchingAccount) &&
                    isDemoTradingAccount(matchingAccount));
            if (isDemoOnlyUserApproval && !payloadIsDemo) {
                return demoOnlyLicenseResponse(rawAccount);
            }

            if (allowTelemetryWrite) {
                await recordVerifyPresenceTelemetry({
                    userId: userBySyncKey.id,
                    account: matchingAccount,
                    rawAccount,
                    payload,
                    detectedBroker,
                    resolvedAccountType,
                    isDemo,
                    now,
                    syncSource: "EA_LICENSE_VERIFY",
                    hmacVerified: hmacResult.valid,
                    safeBalance,
                    safeEquity,
                });
            }

            return NextResponse.json({
                success: true,
                valid: true,
                state: "VALID",
                code: "LICENSE_VALID",
                accountNumber: rawAccount,
                expiryDate: userApprovedLicense?.expiryDate
                    ? userApprovedLicense.expiryDate.toISOString().slice(0, 10)
                    : "2099-12-31",
                telemetrySigned: hmacResult.valid,
            });
        }

        // Key is completely invalid
        return NextResponse.json(
            {
                success: false,
                valid: false,
                state: "REVOKED",
                code: "INVALID_LICENSE_KEY",
                accountNumber: rawAccount,
                message:
                    "Invalid key provided. Remove the key (EAs authorize automatically by approved MT5 account number) or verify your Sync Key on Trading Systems.",
            },
            { status: 403 }
        );
    }

    // 3. Primary authorization path (MT5 accountNumber + broker — requires Admin approval for both Demo and Real)
    if (approvedEaLicense) {
        if (
            approvedEaLicense.approvedBy === SYSTEM_DEMO_APPROVED_BY &&
            !payloadIsDemo
        ) {
            return demoOnlyLicenseResponse(rawAccount);
        }

        const licenseBrokerKey =
            normalizeBrokerKey(approvedEaLicense.broker) || requestedBrokerKey;
        const licenseAccountCandidates =
            (await prisma.tradingAccount.findMany({
                where: {
                    userId: approvedEaLicense.userId,
                    accountNumber: rawAccount,
                },
                select: {
                    id: true,
                    broker: true,
                    server: true,
                    currency: true,
                    status: true,
                    lastSync: true,
                    accountType: true,
                    platform: true,
                },
                take: 10,
            })) || [];
        const scopedLicenseAccounts = licenseBrokerKey
            ? licenseAccountCandidates.filter(
                  (candidate) =>
                      normalizeBrokerKey(candidate.broker) === licenseBrokerKey
              )
            : licenseAccountCandidates;
        const matchedLicenseAccount: PresenceTelemetryAccount | null =
            scopedLicenseAccounts.length === 1
                ? scopedLicenseAccounts[0]
                : scopedLicenseAccounts.length === 0 &&
                    licenseAccountCandidates.length === 1 &&
                    !normalizeBrokerKey(licenseAccountCandidates[0].broker)
                  ? licenseAccountCandidates[0]
                  : null;

        const skipUnauthenticatedKeylessWrite =
            isEaTelemetryHmacConfigured() && !hmacResult.valid;

        if (allowTelemetryWrite && !skipUnauthenticatedKeylessWrite) {
            await recordVerifyPresenceTelemetry({
                userId: approvedEaLicense.userId,
                account: matchedLicenseAccount,
                rawAccount,
                payload,
                detectedBroker,
                resolvedAccountType,
                isDemo,
                now,
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
                hmacVerified: hmacResult.valid,
                safeBalance,
                safeEquity,
            });
        }

        return NextResponse.json({
            success: true,
            valid: true,
            state: "VALID",
            code: "LICENSE_VALID",
            accountNumber: rawAccount,
            expiryDate: approvedEaLicense.expiryDate
                ? approvedEaLicense.expiryDate.toISOString().slice(0, 10)
                : "2099-12-31",
            telemetrySigned: hmacResult.valid,
            message: isDemo
                ? `Demo account #${rawAccount} authorized.`
                : `Account #${rawAccount} authorized.`,
        });
    }

    if (explicitlyRevokedLicense) {
        const revokedReason =
            explicitlyRevokedLicense.status === AccountStatus.APPROVED &&
            explicitlyRevokedLicense.expiryDate &&
            explicitlyRevokedLicense.expiryDate < now
                ? "expired"
                : explicitlyRevokedLicense.status.toLowerCase();
        return NextResponse.json(
            {
                success: false,
                valid: false,
                state: "REVOKED",
                code: "LICENSE_REVOKED",
                accountNumber: rawAccount,
                message: `Access for account #${rawAccount} is ${revokedReason}.`,
            },
            { status: 403 }
        );
    }

    // Check if account is IB-verified in TradingAccount or has an active ProEntitlement
    const verifiedCandidates = await prisma.tradingAccount.findMany({
        where: {
            accountNumber: rawAccount,
            OR: [
                { ibAttribution: { in: ["VERIFIED", "CONFIRMED"] } },
                {
                    proEntitlement: {
                        is: {
                            status: { in: ["ACTIVE", "GRACE"] },
                            OR: [
                                { expiresAt: null },
                                { expiresAt: { gte: now } },
                            ],
                        },
                    },
                },
            ],
        },
        select: {
            id: true,
            userId: true,
            broker: true,
            server: true,
            currency: true,
            status: true,
            lastSync: true,
            accountType: true,
            platform: true,
            ibAttribution: true,
            proEntitlement: {
                select: {
                    status: true,
                    expiresAt: true,
                },
            },
        },
        take: 25,
    });
    const activeCandidates = verifiedCandidates.filter((candidate) => {
        const hasIbApproval =
            candidate.ibAttribution === "VERIFIED" ||
            candidate.ibAttribution === "CONFIRMED";
        const hasActivePro =
            Boolean(candidate.proEntitlement) &&
            (candidate.proEntitlement?.status === "ACTIVE" ||
                candidate.proEntitlement?.status === "GRACE") &&
            (!candidate.proEntitlement?.expiresAt ||
                candidate.proEntitlement.expiresAt >= now);
        return hasIbApproval || hasActivePro;
    });
    const verifiedScoped = requestedBrokerKey
        ? activeCandidates.filter(
              (candidate) =>
                  normalizeBrokerKey(candidate.broker) === requestedBrokerKey
          )
        : activeCandidates;

    if (verifiedScoped.length > 1) {
        return NextResponse.json(
            {
                success: false,
                valid: false,
                state: "REVOKED",
                code: "ACCOUNT_AMBIGUOUS",
                accountNumber: rawAccount,
                message: `Account #${rawAccount} has duplicate records at broker ${detectedBroker || payload.broker}. Contact support to resolve the duplicate.`,
            },
            { status: 409 }
        );
    }

    const verifiedTradingAccount =
        verifiedScoped[0] ||
        (activeCandidates.length === 1 &&
        !normalizeBrokerKey(activeCandidates[0].broker)
            ? activeCandidates[0]
            : null);

    if (verifiedTradingAccount) {
        if (isDemoTradingAccount(verifiedTradingAccount) && !payloadIsDemo) {
            return demoOnlyLicenseResponse(rawAccount);
        }

        const skipUnauthenticatedKeylessWrite =
            isEaTelemetryHmacConfigured() && !hmacResult.valid;

        if (allowTelemetryWrite && !skipUnauthenticatedKeylessWrite) {
            await recordVerifyPresenceTelemetry({
                userId: verifiedTradingAccount.userId,
                account: verifiedTradingAccount,
                rawAccount,
                payload,
                detectedBroker,
                resolvedAccountType,
                isDemo,
                now,
                syncSource: "EA_LICENSE_VERIFY_KEYLESS",
                hmacVerified: hmacResult.valid,
                safeBalance,
                safeEquity,
            });
        }

        const isIbVerified =
            verifiedTradingAccount.ibAttribution === "VERIFIED" ||
            verifiedTradingAccount.ibAttribution === "CONFIRMED";
        const expiryYmd =
            !isIbVerified && verifiedTradingAccount.proEntitlement?.expiresAt
                ? verifiedTradingAccount.proEntitlement.expiresAt
                      .toISOString()
                      .slice(0, 10)
                : "2099-12-31";
        return NextResponse.json({
            success: true,
            valid: true,
            state: "VALID",
            code: "LICENSE_VALID",
            accountNumber: rawAccount,
            expiryDate: expiryYmd,
            telemetrySigned: hmacResult.valid,
            message: isDemo
                ? `Demo account #${rawAccount} authorized.`
                : `Account #${rawAccount} authorized.`,
        });
    }

    return NextResponse.json(
        {
            success: false,
            valid: false,
            state: "REVOKED",
            code: "ACCOUNT_NOT_AUTHORIZED",
            accountNumber: rawAccount,
            message: `Account #${rawAccount} is not authorized. Please register and approve your MT5 account on Trading Systems.`,
        },
        { status: 403 }
    );
}

export async function POST(request: NextRequest) {
    try {
        const rawBody = await request.text();
        const body = (rawBody ? JSON.parse(rawBody) : {}) as VerifyLicensePayload;
        return await handleVerifyLicense(request, body, rawBody);
    } catch (error) {
        console.error("POST /api/ea/license/verify error:", error);
        return NextResponse.json(
            {
                success: false,
                valid: false,
                state: "UNKNOWN",
                error: "License verification error",
            },
            { status: 500 }
        );
    }
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const queryKey =
            searchParams.get("licenseKey") || searchParams.get("apiKey");
        if (queryKey && process.env.NODE_ENV === "production") {
            return NextResponse.json(
                {
                    success: false,
                    valid: false,
                    state: "UNKNOWN",
                    error: "Pass license key via X-License-Key header or POST JSON body instead of query parameters.",
                },
                { status: 400 }
            );
        }
        const payload: VerifyLicensePayload = {
            licenseKey: queryKey,
            accountNumber:
                searchParams.get("accountNumber") ||
                searchParams.get("account"),
            broker: searchParams.get("broker"),
            server: searchParams.get("server"),
            accountTradeMode: searchParams.get("accountTradeMode"),
            platform: searchParams.get("platform"),
            productSlug: searchParams.get("productSlug"),
            eaName: searchParams.get("eaName"),
            eaVersion: searchParams.get("eaVersion"),
        };
        return await handleVerifyLicense(request, payload, "");
    } catch (error) {
        console.error("GET /api/ea/license/verify error:", error);
        return NextResponse.json(
            {
                success: false,
                valid: false,
                state: "UNKNOWN",
                error: "License verification error",
            },
            { status: 500 }
        );
    }
}
