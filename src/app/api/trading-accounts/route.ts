import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-cache";
import { prisma } from "@/lib/prisma";
import { generateApiKey } from "@/lib/utils/api-key";
import { notifyAdminsOfNewAccount } from "@/lib/admin/admin-notification.server";
import { getUserProAccess, hasVerifiedPartnerPro } from "@/lib/pro-access";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";

// GET - List user's trading accounts
export async function GET(request: NextRequest) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const rawPage = parseInt(searchParams.get("page") || "1", 10);
        const rawLimit = parseInt(searchParams.get("limit") || "12", 10);
        // Clamp so malformed/negative/huge values can't produce NaN skips or
        // an unbounded query.
        const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
        const limit =
            Number.isFinite(rawLimit) && rawLimit > 0
                ? Math.min(rawLimit, 100)
                : 12;
        const skip = (page - 1) * limit;

        const [accounts, total, profile] = await Promise.all([
            prisma.tradingAccount.findMany({
                where: { userId: user.id },
                orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
                select: {
                    id: true,
                    name: true,
                    color: true, // Custom color
                    platform: true,
                    broker: true,
                    accountNumber: true,
                    status: true,
                    lastHeartbeat: true,
                    lastSync: true,
                    totalTrades: true,
                    autoSync: true,
                    createdAt: true,
                    server: true,
                    currency: true,
                    balance: true,
                    equity: true,
                    accountType: true,
                    isDefault: true,
                    useForLeaderboard: true,
                    // Don't expose full API key
                    apiKey: false,
                },
                skip,
                take: limit,
            }),
            prisma.tradingAccount.count({ where: { userId: user.id } }),
            prisma.profile.findUnique({
                where: { userId: user.id },
                select: { mainTradingAccountId: true },
            }),
        ]);

        const mainAccountId = profile?.mainTradingAccountId ?? null;

        // Calculate connection status based on heartbeat and mark Main Account
        const accountsWithStatus = accounts
            .map((acc) => ({
                ...acc,
                isMain:
                    acc.id === mainAccountId ||
                    (!mainAccountId && Boolean(acc.isDefault)),
                isConnected: acc.lastHeartbeat
                    ? Date.now() - new Date(acc.lastHeartbeat).getTime() <
                      10 * 60 * 1000 // 10 min
                    : false,
            }))
            .sort((a, b) => (a.isMain === b.isMain ? 0 : a.isMain ? -1 : 1));

        return NextResponse.json({
            accounts: accountsWithStatus,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error("Trading accounts list error:", error);
        return NextResponse.json(
            { error: "Failed to fetch accounts" },
            { status: 500 }
        );
    }
}

// POST - Create new trading account
export async function POST(request: NextRequest) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const body = await request.json();
        const { name, platform, broker, accountNumber, color, server } = body;

        // Validate platform
        const validPlatforms = ["MT5", "CTRADER"];
        if (!validPlatforms.includes(platform)) {
            return NextResponse.json(
                { error: "Invalid platform" },
                { status: 400 }
            );
        }

        // Legacy per-account key for backward compatibility (hidden from UI)
        const legacyApiKey = generateApiKey();

        // Enforce account connection quota: Free tier is limited to 3 accounts
        const existingCount = await prisma.tradingAccount.count({
            where: { userId: user.id },
        });

        if (existingCount >= 3) {
            const proAccess = await getUserProAccess(user.id);
            if (!hasVerifiedPartnerPro(proAccess)) {
                return NextResponse.json(
                    {
                        error: "Free tier is limited to 3 connected accounts. Upgrade to Partner Pro for unlimited accounts.",
                    },
                    { status: 403 }
                );
            }
        }

        // Enforce active Demo account cap (max 3 per user, regardless of Free/Pro tier)
        if (isDemoTradingAccount({ server, broker })) {
            const demoCount = await prisma.tradingAccount.count({
                where: {
                    userId: user.id,
                    OR: [
                        { accountType: { equals: "DEMO", mode: "insensitive" } },
                        { accountType: { equals: "CONTEST", mode: "insensitive" } },
                        { server: { contains: "demo", mode: "insensitive" } },
                        { server: { contains: "trial", mode: "insensitive" } },
                        { server: { contains: "contest", mode: "insensitive" } },
                        { server: { contains: "evaluation", mode: "insensitive" } },
                    ],
                },
            });
            if (demoCount >= 3) {
                return NextResponse.json(
                    {
                        error: "You can have up to 3 active Demo accounts at a time. Remove an existing Demo account before adding a new one.",
                    },
                    { status: 403 }
                );
            }
        }

        // Reject duplicate account numbers within the same user.
        if (accountNumber) {
            const existing = await prisma.tradingAccount.findFirst({
                where: {
                    userId: user.id,
                    accountNumber: String(accountNumber),
                },
                select: { id: true },
            });
            if (existing) {
                return NextResponse.json(
                    { error: `An account with number ${accountNumber} already exists` },
                    { status: 400 }
                );
            }
        }

        const account = await prisma.tradingAccount.create({
            data: {
                userId: user.id,
                name: name || `${platform} Account`,
                color: color || "hsl(var(--primary))",
                platform,
                broker,
                accountNumber,
                apiKey: legacyApiKey,
            },
        });

        // Notify Admins about the newly connected account (awaited so the
        // write can't be dropped when the serverless function freezes)
        await notifyAdminsOfNewAccount({
            accountId: account.id,
            userId: user.id,
            broker,
            accountNumber,
            server: null,
            userEmail: user.email,
            userName: user.name,
        });

        return NextResponse.json({
            success: true,
            account: {
                id: account.id,
                name: account.name,
                platform: account.platform,
                apiKey: null, // Never expose sync/legacy key before IB/license approval
            },
        });
    } catch (error) {
        console.error("Create trading account error:", error);
        return NextResponse.json(
            { error: "Failed to create account" },
            { status: 500 }
        );
    }
}
