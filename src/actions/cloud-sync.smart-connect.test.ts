import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth-cache";
import { isDemoTradingAccount } from "@/lib/trading-account-classification";
import {
    notifyAdminsOfExnessAutoApprove,
    notifyAdminsOfNewAccount,
} from "@/lib/admin/admin-notification.server";
import {
    autoApproveVerifiedDemoAccount,
    checkDemoAccountEligibility,
} from "@/lib/ea/demo-auto-approve.server";
import { captureCapitalSnapshot } from "@/lib/admin/ib/capital.server";
import { tryAutoApproveExnessRealAccount } from "@/lib/ea/exness-auto-approve.server";
import { getUserProAccess } from "@/lib/pro-access";
import {
    addAndVerifyTradingAccount,
    cancelCloudSyncJob,
    saveCloudSyncCredentials,
    triggerCloudSync,
} from "./cloud-sync";
import { saveOptionalVipTelegramId } from "./account-pro";
import { GET as searchBrokersGet } from "@/app/api/mt5/brokers/search/route";

const require = createRequire(import.meta.url);
const mt5CloudSyncPath = path.resolve(process.cwd(), "mt5-cloud-sync", "index.js");
const { CloudSyncService, BrokerInfoAPI } = require(mt5CloudSyncPath) as {
    CloudSyncService: {
        getInstance: () => {
            hasWarmTradeCache: (args: {
                serverName: string;
                login: string;
            }) => Promise<boolean>;
            step2GetHistoryAndSync: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
            searchBrokersAndServers: (
                query?: string,
                region?: string
            ) => Promise<{
                success: boolean;
                servers: Array<{ name: string; isDemo: boolean }>;
            }>;
            brokerSearchVm: {
                searchBrokers: (
                    query: string,
                    region: string
                ) => Promise<{ brokers: Array<Record<string, unknown>>; trace: unknown }>;
            };
        };
    };
    BrokerInfoAPI: new (serversBase?: unknown) => {
        _runNativeBrokerSearch: (query: string) => Promise<unknown>;
        d: (
            companyQuery: string,
            region?: string
        ) => Promise<{
            rawJsonPayload: {
                result: Array<{
                    company?: string;
                    servers: Array<{ name: string; isDemo: number }>;
                }>;
            };
        }>;
    };
};

vi.mock("next/server", async () => {
    const actual = await vi.importActual<typeof import("next/server")>(
        "next/server"
    );
    return {
        ...actual,
        after: vi.fn((fn: () => void) => fn()),
    };
});

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
    rateLimit: () => ({
        check: vi.fn().mockResolvedValue(undefined),
    }),
}));

vi.mock("@/lib/prisma", () => {
    const prismaMock: Record<string, unknown> = {
        $executeRaw: vi.fn(),
        tradingAccount: {
            count: vi.fn(),
            findFirst: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        tradingAccountCredential: {
            upsert: vi.fn(),
        },
        user: {
            findUnique: vi.fn(),
            update: vi.fn(),
        },
        profile: {
            upsert: vi.fn(),
        },
        proEntitlement: {
            findFirst: vi.fn(),
        },
        vipRequest: {
            findFirst: vi.fn(),
            create: vi.fn(),
        },
        mt5ImportJob: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
        },
        eALicense: {
            findFirst: vi.fn(),
            create: vi.fn(),
        },
        journalEntry: {
            createMany: vi.fn(),
            deleteMany: vi.fn(),
        },
        syncHistory: {
            create: vi.fn(),
        },
    };
    prismaMock.$transaction = vi.fn(
        async (
            arg:
                | Promise<unknown>[]
                | ((tx: typeof prismaMock) => Promise<unknown>)
        ) => (typeof arg === "function" ? arg(prismaMock) : Promise.all(arg))
    );
    return { prisma: prismaMock };
});

vi.mock("@/lib/auth-cache", () => ({
    getAuthUser: vi.fn(),
    verifyAdminSession: vi.fn(),
}));

vi.mock("@/lib/crypto", () => ({
    encryptPassword: vi.fn((val: string) => `enc:${val}`),
    decryptPassword: vi.fn((val: string) => val.replace(/^enc:/, "")),
}));

vi.mock("@/lib/broker-adjustments", () => ({
    extractBrokerAdjustmentsFromDeals: vi.fn().mockReturnValue([]),
    syncAccountAdjustments: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/pro-access", async () => {
    const actual = await vi.importActual<typeof import("@/lib/pro-access")>(
        "@/lib/pro-access"
    );
    return {
        ...actual,
        getUserProAccess: vi.fn(),
    };
});

vi.mock("@/lib/utils/api-key", () => ({
    generateApiKey: vi.fn().mockReturnValue("API-KEY-MOCK"),
    generateSyncApiKey: vi.fn().mockReturnValue("SYNC-KEY-MOCK"),
}));

vi.mock("@/lib/admin/admin-notification.server", () => ({
    notifyAdminsOfNewAccount: vi.fn().mockResolvedValue(undefined),
    notifyAdminsOfExnessAutoApprove: vi.fn().mockResolvedValue(undefined),
    notifyAdminsOfVipRequest: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/ea/demo-auto-approve.server", () => ({
    checkDemoAccountEligibility: vi.fn(),
    autoApproveVerifiedDemoAccount: vi.fn(),
}));

vi.mock("@/lib/admin/ib/capital.server", () => ({
    captureCapitalSnapshot: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/ea/exness-auto-approve.server", () => ({
    tryAutoApproveExnessRealAccount: vi.fn(),
}));

vi.mock("@/lib/turnstile", () => ({
    verifyTurnstile: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/actions/ib-lead", () => ({
    linkIbLeadToVipRequest: vi.fn().mockResolvedValue(undefined),
}));

describe("RoboForex-Pro non-demo server classification", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("classifies RoboForex-Pro as live (not demo) while classifying Demo/Trial/Contest/Evaluation servers as demo", () => {
        expect(isDemoTradingAccount({ server: "RoboForex-Pro" })).toBe(false);
        expect(isDemoTradingAccount({ server: "RoboForex-ProCent-4" })).toBe(false);
        expect(isDemoTradingAccount({ server: "RoboForex-Demo" })).toBe(true);
        expect(isDemoTradingAccount({ server: "Exness-MT5Trial7" })).toBe(true);
        expect(isDemoTradingAccount({ server: "Broker-Contest1" })).toBe(true);
        expect(isDemoTradingAccount({ server: "Prop-Evaluation" })).toBe(true);
    });

    it("computes isDemo strictly from server name markers in BrokerInfoAPI and CloudSyncService", async () => {
        const fakeServersBase = {
            filterBrokers: vi.fn(),
            getFilteredBrokerInfos: vi.fn().mockReturnValue([
                {
                    id: "roboforex",
                    preferential: false,
                    shortName: "RoboForex",
                    logoType: 0,
                    logoText: "RF",
                    logoBg: "#000",
                    logoColor: "#fff",
                    company: "RoboForex Ltd",
                    website: "https://roboforex.com",
                    genericEmail: "",
                    registrationAddress: "",
                    officesLocation: "",
                    abuseEmail: "",
                    abuseUrl: "",
                    phone: "",
                    registrationNumber: "",
                    regulation: "",
                    regulationStatus: "",
                    legalCountry: "",
                    limitedAccess: false,
                    logoHash: "",
                    getServers: () => [
                        {
                            name: "RoboForex-Pro",
                            serverHash: "h1",
                            build: 4620,
                            access: ["1.2.3.4:443"],
                            isDemo: 1, // False positive upstream flag on shared server
                            leverage: 500,
                            group: "",
                            limitedAccess: false,
                            deposit: 0,
                        },
                    ],
                },
            ]),
        };

        const api = new BrokerInfoAPI(fakeServersBase);
        vi.spyOn(api, "_runNativeBrokerSearch").mockResolvedValue({
            rawParsed: {
                result: [
                    {
                        id: "roboforex-live",
                        company: "RoboForex Ltd",
                        shortName: "RoboForex",
                        servers: [
                            { name: "RoboForex-Pro", isDemo: 1, access: ["1.2.3.4:443"] },
                            { name: "RoboForex-Demo", isDemo: 0, access: ["1.2.3.5:443"] },
                        ],
                    },
                ],
            },
        });

        const apiResult = await api.d("RoboForex");
        const liveServers = apiResult.rawJsonPayload.result[0].servers;
        expect(liveServers.find((s) => s.name === "RoboForex-Pro")?.isDemo).toBe(0);
        expect(liveServers.find((s) => s.name === "RoboForex-Demo")?.isDemo).toBe(1);

        const service = CloudSyncService.getInstance();
        vi.spyOn(service.brokerSearchVm, "searchBrokers").mockResolvedValue({
            brokers: [
                {
                    id: "roboforex",
                    company: "RoboForex Ltd",
                    shortName: "RoboForex",
                    servers: [
                        { name: "RoboForex-Pro", isDemo: true, access: [] },
                        { name: "RoboForex-Trial", isDemo: false, access: [] },
                    ],
                },
            ],
            trace: null,
        });

        const searchRes = await service.searchBrokersAndServers("RoboForex");
        expect(searchRes.servers.find((s) => s.name === "RoboForex-Pro")?.isDemo).toBe(false);
        expect(searchRes.servers.find((s) => s.name === "RoboForex-Trial")?.isDemo).toBe(true);
    });

    it("overrides stale cached isDemo: true for RoboForex-Pro in GET /api/mt5/brokers/search", async () => {
        vi.mocked(getAuthUser).mockResolvedValue({ id: "user-1" } as never);
        vi.spyOn(fs, "existsSync").mockReturnValue(true);
        vi.spyOn(fs, "readFileSync").mockReturnValue(
            JSON.stringify({
                searchedQueries: ["roboforex"],
                servers: [
                    {
                        name: "RoboForex-Pro",
                        serverName: "RoboForex-Pro",
                        broker: "RoboForex",
                        company: "RoboForex Ltd",
                        isDemo: true, // Stale poisoned cache entry
                    },
                    {
                        name: "RoboForex-Demo",
                        serverName: "RoboForex-Demo",
                        broker: "RoboForex",
                        company: "RoboForex Ltd",
                        isDemo: false,
                    },
                ],
            })
        );

        const req = new NextRequest(
            "http://localhost:3000/api/mt5/brokers/search?q=RoboForex&mode=cache"
        );
        const res = await searchBrokersGet(req);
        const body = (await res.json()) as {
            success: boolean;
            servers: Array<{ name: string; isDemo: boolean }>;
        };

        expect(body.success).toBe(true);
        expect(body.servers.find((s) => s.name === "RoboForex-Pro")?.isDemo).toBe(false);
        expect(body.servers.find((s) => s.name === "RoboForex-Demo")?.isDemo).toBe(true);
    });
});

describe("addAndVerifyTradingAccount Smart Connect Pro Auto-Detection", () => {
    const mockUser = {
        id: "user-smart-1",
        email: "smart@example.com",
        name: "Smart Trader",
    };

    const cloudSyncInstance = CloudSyncService.getInstance();

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue(mockUser as never);
        vi.mocked(prisma.tradingAccount.count).mockResolvedValue(0);
        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValue(null);
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            syncApiKey: "SYNC-KEY-EXISTING",
        } as never);
        vi.mocked(prisma.journalEntry.createMany).mockResolvedValue({ count: 0 });
        vi.mocked(prisma.syncHistory.create).mockResolvedValue({ id: "sh-1" } as never);
        vi.mocked(prisma.tradingAccount.update).mockResolvedValue({ id: "acc-1" } as never);
        vi.mocked(checkDemoAccountEligibility).mockResolvedValue({
            allowed: true,
            activeDemoCount: 0,
        });
        vi.mocked(autoApproveVerifiedDemoAccount).mockResolvedValue({
            success: true,
            licenseId: "lic-demo-1",
            githubSynced: true,
            githubSkipped: false,
            note: "Demo approved",
        });

        vi.spyOn(cloudSyncInstance, "hasWarmTradeCache").mockResolvedValue(true);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("falls back account name cleanly when name is blank/omitted and returns EXNESS_AUTO_APPROVED when Exness API approves", async () => {
        vi.spyOn(cloudSyncInstance, "step2GetHistoryAndSync").mockResolvedValue({
            success: true,
            syncEnvelope: {
                server: "Exness-MT5Real48",
                broker: "Exness Technologies Ltd",
                currency: "USD",
                balance: 1250.5,
                equity: 1280.75,
                leverage: 2000,
                accountTradeMode: 2,
                accountTradeModeSource: "MT5_NATIVE",
                trades: [],
            },
        });

        vi.mocked(prisma.tradingAccount.create).mockResolvedValue({
            id: "acc-exness-1",
            name: "Exness #2125",
            accountNumber: "452022125",
            server: "Exness-MT5Real48",
            broker: "Exness",
            accountType: "REAL",
        } as never);

        vi.mocked(tryAutoApproveExnessRealAccount).mockResolvedValue({
            outcome: "APPROVED",
            licenseId: "lic-exness-1",
            tradingAccountId: "acc-exness-1",
            vipRequestId: null,
            verification: {
                outcome: "FOUND",
                source: "CLIENT_ACCOUNTS_REPORT",
                accountNumber: "452022125",
                partnerCode: "p_123",
                clientUid: "uid_9",
                clientAccountType: "Standard",
                volumeLots: 4.5,
                rewardUsd: 18,
            },
        });

        const result = await addAndVerifyTradingAccount({
            name: "   ",
            accountNumber: "452022125",
            server: "Exness-MT5Real48",
            investorPassword: "InvestorPassword123",
        });

        expect(prisma.tradingAccount.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    name: "Exness #2125",
                }),
            })
        );
        expect(captureCapitalSnapshot).toHaveBeenCalledWith({
            tradingAccountId: "acc-exness-1",
            balance: 1250.5,
            equity: 1280.75,
            currency: "USD",
            source: "CLOUD_VERIFY",
        });
        expect(tryAutoApproveExnessRealAccount).toHaveBeenCalledWith({
            userId: mockUser.id,
            accountNumber: "452022125",
            broker: "EXNESS",
            server: "Exness-MT5Real48",
            accountType: "REAL",
            email: mockUser.email,
            fullName: mockUser.name,
            tradingAccountId: "acc-exness-1",
            mt5OwnershipVerified: true,
        });
        expect(
            (prisma as unknown as { $executeRaw: ReturnType<typeof vi.fn> })
                .$executeRaw
        ).toHaveBeenCalledTimes(1);
        expect(notifyAdminsOfExnessAutoApprove).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: mockUser.id,
                accountNumber: "452022125",
                broker: "EXNESS",
                licenseId: "lic-exness-1",
                sourceFlow: "vip_request",
            })
        );
        expect(revalidatePath).toHaveBeenCalledWith("/dashboard/trading-systems");
        expect(revalidatePath).toHaveBeenCalledWith("/dashboard/pro");
        expect(revalidatePath).toHaveBeenCalledWith("/admin/ib");
        expect(revalidatePath).toHaveBeenCalledWith("/admin/trading-systems");
        expect(notifyAdminsOfNewAccount).toHaveBeenCalledTimes(1);

        expect(result).toEqual({
            success: true,
            account: {
                id: "acc-exness-1",
                name: "Exness #2125",
                accountNumber: "452022125",
                server: "Exness-MT5Real48",
                broker: "Exness",
                accountType: "REAL",
            },
            verifiedAccountType: "REAL",
            demoAutoApproved: false,
            syncedTradesCount: 0,
            balance: 1250.5,
            equity: 1280.75,
            currency: "USD",
            partnerBroker: "EXNESS",
            proAutoApproved: true,
            proOutcome: "EXNESS_AUTO_APPROVED",
        });
    });

    it("returns EXNESS_NOT_UNDER_IB without creating VipRequest or EALicense when Exness API returns NOT_FOUND", async () => {
        vi.spyOn(cloudSyncInstance, "step2GetHistoryAndSync").mockResolvedValue({
            success: true,
            syncEnvelope: {
                server: "Exness-MT5Real48",
                broker: "Exness",
                currency: "USD",
                balance: 500,
                equity: 500,
                accountTradeMode: 2,
                accountTradeModeSource: "MT5_NATIVE",
                trades: [],
            },
        });

        vi.mocked(prisma.tradingAccount.create).mockResolvedValue({
            id: "acc-exness-nf",
            name: "Exness #7777",
            accountNumber: "999887777",
            server: "Exness-MT5Real48",
            broker: "Exness",
            accountType: "REAL",
        } as never);

        vi.mocked(tryAutoApproveExnessRealAccount).mockResolvedValue({
            outcome: "NOT_FOUND",
            note: "Not under IB",
            verification: {
                outcome: "NOT_FOUND",
                accountNumber: "999887777",
            },
        });

        const result = await addAndVerifyTradingAccount({
            accountNumber: "999887777",
            server: "Exness-MT5Real48",
            investorPassword: "InvestorPassword123",
        });

        expect(prisma.vipRequest.create).not.toHaveBeenCalled();
        expect(prisma.eALicense.create).not.toHaveBeenCalled();
        expect(notifyAdminsOfExnessAutoApprove).not.toHaveBeenCalled();
        expect(result).toMatchObject({
            success: true,
            verifiedAccountType: "REAL",
            partnerBroker: "EXNESS",
            proAutoApproved: false,
            proOutcome: "EXNESS_NOT_UNDER_IB",
            balance: 500,
            equity: 500,
            currency: "USD",
        });
    });

    it("returns PARTNER_MANUAL_VERIFY_AVAILABLE when Exness API returns SKIPPED or ERROR", async () => {
        vi.spyOn(cloudSyncInstance, "step2GetHistoryAndSync").mockResolvedValue({
            success: true,
            syncEnvelope: {
                server: "Exness-MT5Real48",
                broker: "Exness",
                currency: "USD",
                balance: 800,
                equity: 800,
                accountTradeMode: 2,
                accountTradeModeSource: "MT5_NATIVE",
                trades: [],
            },
        });

        vi.mocked(prisma.tradingAccount.create).mockResolvedValue({
            id: "acc-exness-err",
            name: "Exness #3344",
            accountNumber: "11223344",
            server: "Exness-MT5Real48",
            broker: "Exness",
            accountType: "REAL",
        } as never);

        vi.mocked(tryAutoApproveExnessRealAccount).mockResolvedValueOnce({
            outcome: "ERROR",
            reason: "API_ERROR",
            error: "Timeout",
        });

        const errResult = await addAndVerifyTradingAccount({
            accountNumber: "11223344",
            server: "Exness-MT5Real48",
            investorPassword: "InvestorPassword123",
        });

        expect(errResult).toMatchObject({
            success: true,
            partnerBroker: "EXNESS",
            proAutoApproved: false,
            proOutcome: "PARTNER_MANUAL_VERIFY_AVAILABLE",
        });

        vi.mocked(tryAutoApproveExnessRealAccount).mockResolvedValueOnce({
            outcome: "SKIPPED",
            reason: "UNCONFIGURED",
        });

        const skipResult = await addAndVerifyTradingAccount({
            accountNumber: "11223344",
            server: "Exness-MT5Real48",
            investorPassword: "InvestorPassword123",
        });

        expect(skipResult).toMatchObject({
            success: true,
            partnerBroker: "EXNESS",
            proAutoApproved: false,
            proOutcome: "PARTNER_MANUAL_VERIFY_AVAILABLE",
        });
    });

    it.each([
        {
            brokerLabel: "Vantage",
            server: "VantageInternational-Live 3",
            expectedPartner: "VANTAGE" as const,
        },
        {
            brokerLabel: "VT Markets",
            server: "VTMarkets-Live",
            expectedPartner: "VTMARKETS" as const,
        },
        {
            brokerLabel: "Ultima Markets",
            server: "UltimaMarkets-Live",
            expectedPartner: "ULTIMAMARKETS" as const,
        },
    ])(
        "returns PARTNER_MANUAL_VERIFY_AVAILABLE for $expectedPartner REAL account",
        async ({ brokerLabel, server, expectedPartner }) => {
            vi.spyOn(cloudSyncInstance, "step2GetHistoryAndSync").mockResolvedValue({
                success: true,
                syncEnvelope: {
                    server,
                    broker: brokerLabel,
                    currency: "USD",
                    balance: 2400,
                    equity: 2420,
                    accountTradeMode: 2,
                    accountTradeModeSource: "MT5_NATIVE",
                    trades: [],
                },
            });

            vi.mocked(prisma.tradingAccount.create).mockResolvedValue({
                id: `acc-${expectedPartner}`,
                name: `${brokerLabel} #5678`,
                accountNumber: "12345678",
                server,
                broker: brokerLabel,
                accountType: "REAL",
            } as never);

            const result = await addAndVerifyTradingAccount({
                accountNumber: "12345678",
                server,
                investorPassword: "InvestorPassword123",
            });

            expect(tryAutoApproveExnessRealAccount).not.toHaveBeenCalled();
            expect(captureCapitalSnapshot).toHaveBeenCalledWith(
                expect.objectContaining({
                    tradingAccountId: `acc-${expectedPartner}`,
                    balance: 2400,
                    equity: 2420,
                    source: "CLOUD_VERIFY",
                })
            );
            expect(result).toMatchObject({
                success: true,
                verifiedAccountType: "REAL",
                partnerBroker: expectedPartner,
                proAutoApproved: false,
                proOutcome: "PARTNER_MANUAL_VERIFY_AVAILABLE",
            });
        }
    );

    it("returns EXTERNAL_FREE for non-partner REAL account like RoboForex-Pro", async () => {
        vi.spyOn(cloudSyncInstance, "step2GetHistoryAndSync").mockResolvedValue({
            success: true,
            syncEnvelope: {
                server: "RoboForex-Pro",
                broker: "RoboForex Ltd",
                currency: "USD",
                balance: 1000,
                equity: 995,
                accountTradeMode: 2,
                accountTradeModeSource: "MT5_NATIVE",
                trades: [],
            },
        });

        vi.mocked(prisma.tradingAccount.create).mockResolvedValue({
            id: "acc-robo-1",
            name: "RoboForex #4321",
            accountNumber: "87654321",
            server: "RoboForex-Pro",
            broker: "RoboForex",
            accountType: "REAL",
        } as never);

        const result = await addAndVerifyTradingAccount({
            accountNumber: "87654321",
            server: "RoboForex-Pro",
            investorPassword: "InvestorPassword123",
        });

        expect(tryAutoApproveExnessRealAccount).not.toHaveBeenCalled();
        expect(captureCapitalSnapshot).toHaveBeenCalledWith(
            expect.objectContaining({
                tradingAccountId: "acc-robo-1",
                balance: 1000,
                equity: 995,
                source: "CLOUD_VERIFY",
            })
        );
        expect(result).toMatchObject({
            success: true,
            verifiedAccountType: "REAL",
            partnerBroker: null,
            proAutoApproved: false,
            proOutcome: "EXTERNAL_FREE",
            balance: 1000,
            equity: 995,
            currency: "USD",
        });
    });

    it("returns DEMO_AUTO_APPROVED for DEMO account without calling captureCapitalSnapshot or Exness API", async () => {
        vi.spyOn(cloudSyncInstance, "step2GetHistoryAndSync").mockResolvedValue({
            success: true,
            syncEnvelope: {
                server: "Exness-MT5Trial7",
                broker: "Exness",
                currency: "USD",
                balance: 10000,
                equity: 10000,
                accountTradeMode: 0,
                accountTradeModeSource: "MT5_NATIVE",
                trades: [],
            },
        });

        vi.mocked(prisma.tradingAccount.create).mockResolvedValue({
            id: "acc-demo-1",
            name: "Demo Test",
            accountNumber: "555666777",
            server: "Exness-MT5Trial7",
            broker: "Exness",
            accountType: "DEMO",
        } as never);

        const result = await addAndVerifyTradingAccount({
            name: "Demo Test",
            accountNumber: "555666777",
            server: "Exness-MT5Trial7",
            investorPassword: "InvestorPassword123",
        });

        expect(autoApproveVerifiedDemoAccount).toHaveBeenCalledTimes(1);
        expect(captureCapitalSnapshot).not.toHaveBeenCalled();
        expect(tryAutoApproveExnessRealAccount).not.toHaveBeenCalled();
        expect(result).toEqual({
            success: true,
            account: {
                id: "acc-demo-1",
                name: "Demo Test",
                accountNumber: "555666777",
                server: "Exness-MT5Trial7",
                broker: "Exness",
                accountType: "DEMO",
            },
            verifiedAccountType: "DEMO",
            demoAutoApproved: true,
            demoApprovalNote: "Demo approved",
            syncedTradesCount: 0,
            balance: 10000,
            equity: 10000,
            currency: "USD",
            partnerBroker: null,
            proAutoApproved: false,
            proOutcome: "DEMO_AUTO_APPROVED",
        });
    });
});

describe("saveOptionalVipTelegramId", () => {
    const originalVipUrl = process.env.VIP_TELEGRAM_URL;

    beforeEach(() => {
        vi.clearAllMocks();
        process.env.VIP_TELEGRAM_URL = "https://t.me/+vip-invite-test";
    });

    afterEach(() => {
        if (originalVipUrl === undefined) {
            delete process.env.VIP_TELEGRAM_URL;
        } else {
            process.env.VIP_TELEGRAM_URL = originalVipUrl;
        }
    });

    it("rejects unauthenticated users and invalid lengths", async () => {
        vi.mocked(getAuthUser).mockResolvedValue(null);
        expect(await saveOptionalVipTelegramId("@trader")).toEqual({
            error: "Unauthorized",
        });

        vi.mocked(getAuthUser).mockResolvedValue({ id: "u-1" } as never);
        const emptyRes = await saveOptionalVipTelegramId("   ");
        expect(emptyRes.error).toBeDefined();
        const tooLongRes = await saveOptionalVipTelegramId("a".repeat(101));
        expect(tooLongRes.error).toBeDefined();
        expect(prisma.profile.upsert).not.toHaveBeenCalled();
    });

    it("upserts profile telegramId and returns vipLink only when user has active non-PAUSED Pro access", async () => {
        vi.mocked(getAuthUser).mockResolvedValue({ id: "u-1" } as never);
        vi.mocked(prisma.profile.upsert).mockResolvedValue({ id: "prof-1" } as never);

        vi.mocked(getUserProAccess).mockResolvedValueOnce({
            isPro: true,
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
            policyState: "ACTIVE",
            activeAccountCount: 1,
            accounts: [],
        });
        const entitledRes = await saveOptionalVipTelegramId("  @vip_trader  ");
        expect(prisma.profile.upsert).toHaveBeenCalledWith({
            where: { userId: "u-1" },
            create: { userId: "u-1", telegramId: "@vip_trader" },
            update: { telegramId: "@vip_trader" },
        });
        expect(entitledRes).toEqual({
            success: true,
            vipLink: "https://t.me/+vip-invite-test",
        });

        vi.mocked(getUserProAccess).mockResolvedValueOnce({
            isPro: true,
            status: "ACTIVE",
            source: "IB_VERIFIED",
            expiresAt: null,
            policyState: "PAUSED",
            activeAccountCount: 1,
            accounts: [],
        });
        const pausedRes = await saveOptionalVipTelegramId("@paused_trader");
        expect(pausedRes).toEqual({
            success: true,
            vipLink: null,
        });

        vi.mocked(getUserProAccess).mockResolvedValueOnce({
            isPro: false,
            status: "NONE",
            source: null,
            expiresAt: null,
            policyState: "PAUSED",
            activeAccountCount: 0,
            accounts: [],
        });
        const freeRes = await saveOptionalVipTelegramId("@free_trader");
        expect(freeRes).toEqual({
            success: true,
            vipLink: null,
        });
    });
});

describe("saveCloudSyncCredentials validation and Demo update guard", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue({ id: "user-cred-1" } as never);
    });

    it("rejects oversized credential fields via Zod", async () => {
        const res = await saveCloudSyncCredentials(
            "acc-1",
            "p".repeat(201),
            "Exness-MT5Real"
        );
        expect(res.success).toBe(false);
        expect(prisma.tradingAccount.findFirst).not.toHaveBeenCalled();
    });

    it("blocks switching a non-Demo account to a Demo server when 3 Demo accounts already exist", async () => {
        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValueOnce({
            id: "acc-live-1",
            accountNumber: "12345",
            server: "Exness-MT5Real48",
            broker: "Exness",
            accountType: "REAL",
            currency: "USD",
            ibAttribution: "UNVERIFIED",
            totalTrades: 0,
            proEntitlement: null,
            _count: { journalEntries: 0 },
            credential: null,
        } as never);
        vi.mocked(prisma.tradingAccount.count).mockResolvedValueOnce(3);

        const res = await saveCloudSyncCredentials(
            "acc-live-1",
            "InvestorPass1!",
            "Exness-MT5Trial8",
            "Exness"
        );
        expect(res.success).toBe(false);
        expect(res.error).toContain("3 active Demo accounts");
        expect(prisma.tradingAccount.update).not.toHaveBeenCalled();
    });
});

describe("UX-01, UX-06, and UX-09 Cloud Sync behavior", () => {
    const cloudSyncInstance = CloudSyncService.getInstance();

    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getAuthUser).mockResolvedValue({
            id: "user-ux-1",
            email: "trader@example.com",
            name: "Trader UX",
        } as never);
        vi.spyOn(cloudSyncInstance, "hasWarmTradeCache").mockResolvedValue(true);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("UX-06: returns actionable Partner Real guidance when 3 Free accounts already exist", async () => {
        vi.mocked(prisma.tradingAccount.count).mockResolvedValueOnce(3);
        vi.mocked(getUserProAccess).mockResolvedValueOnce({
            isPro: false,
            status: "NONE",
            source: null,
            expiresAt: null,
            policyState: "PAUSED",
            activeAccountCount: 0,
            accounts: [],
        });

        const partnerRes = await addAndVerifyTradingAccount({
            accountNumber: "452022999",
            server: "Exness-MT5Real48",
            broker: "Exness",
            investorPassword: "InvestorPassword123",
        });

        expect(partnerRes.success).toBe(false);
        if (!partnerRes.success) {
            expect(partnerRes.code).toBe("QUOTA_EXCEEDED");
            expect(partnerRes.error).toContain("Remove 1 Demo or unused account first");
        }

        vi.mocked(prisma.tradingAccount.count).mockResolvedValueOnce(3);
        vi.mocked(getUserProAccess).mockResolvedValueOnce({
            isPro: false,
            status: "NONE",
            source: null,
            expiresAt: null,
            policyState: "PAUSED",
            activeAccountCount: 0,
            accounts: [],
        });

        const demoRes = await addAndVerifyTradingAccount({
            accountNumber: "111222333",
            server: "Exness-MT5Trial7",
            broker: "Exness",
            investorPassword: "InvestorPassword123",
        });

        expect(demoRes.success).toBe(false);
        if (!demoRes.success) {
            expect(demoRes.code).toBe("QUOTA_EXCEEDED");
            expect(demoRes.error).toContain("Free tier is limited to 3 connected accounts");
        }
    });

    it("UX-09: marks cancelCloudSyncJob as USER_CANCELLED when userCancelled is true, and JOB_TIMEOUT for timeout reason", async () => {
        vi.mocked(prisma.mt5ImportJob.findMany).mockResolvedValue([
            { id: "job-cancel-1" },
        ] as never);
        vi.mocked(prisma.mt5ImportJob.updateMany).mockResolvedValue({
            count: 1,
        } as never);

        const userCancelRes = await cancelCloudSyncJob(
            "acc-cancel-1",
            "Sync stopped by user.",
            { userCancelled: true }
        );
        expect(userCancelRes.success).toBe(true);
        expect(prisma.mt5ImportJob.updateMany).toHaveBeenLastCalledWith({
            where: { id: { in: ["job-cancel-1"] } },
            data: expect.objectContaining({
                status: "FAILED",
                errorCode: "USER_CANCELLED",
                errorMessage: "Sync stopped by user.",
            }),
        });

        await cancelCloudSyncJob(
            "acc-cancel-1",
            "Cloud sync timed out after 10m in queue."
        );
        expect(prisma.mt5ImportJob.updateMany).toHaveBeenLastCalledWith({
            where: { id: { in: ["job-cancel-1"] } },
            data: expect.objectContaining({
                status: "FAILED",
                errorCode: "JOB_TIMEOUT",
            }),
        });
    });

    it("UX-01: calls tryAutoApproveExnessRealAccount with mt5OwnershipVerified: true after REAL Exness Cloud Sync completes", async () => {
        vi.mocked(prisma.tradingAccount.findFirst).mockResolvedValueOnce({
            id: "acc-exness-verify",
            userId: "user-ux-1",
            accountNumber: "452022888",
            server: "Exness-MT5Real48",
            broker: "Exness",
            currency: "USD",
            platform: "MT5",
            syncOpenTrades: true,
            lastSync: null,
            credential: {
                encryptedPassword: "enc:InvestorPassword123",
                keyVersion: "v1",
            },
        } as never);
        vi.mocked(prisma.mt5ImportJob.findFirst).mockResolvedValueOnce(null);
        vi.mocked(prisma.mt5ImportJob.findUnique).mockResolvedValue({
            status: "PENDING",
        } as never);
        vi.mocked(prisma.mt5ImportJob.create).mockResolvedValueOnce({
            id: "verify_test_exness",
        } as never);
        vi.mocked(prisma.mt5ImportJob.update).mockResolvedValue({
            id: "verify_test_exness",
        } as never);
        vi.mocked(prisma.tradingAccount.update).mockResolvedValue({
            id: "acc-exness-verify",
        } as never);
        vi.mocked(prisma.user.findUnique).mockResolvedValue({
            name: "Trader UX",
            email: "trader@example.com",
        } as never);
        vi.mocked(prisma.vipRequest.findFirst).mockResolvedValue({
            id: "vip-pending-1",
        } as never);
        vi.spyOn(cloudSyncInstance, "step2GetHistoryAndSync").mockResolvedValueOnce({
            success: true,
            syncEnvelope: {
                server: "Exness-MT5Real48",
                broker: "Exness",
                currency: "USD",
                balance: 1000,
                equity: 1000,
                accountTradeMode: 2,
                accountTradeModeSource: "MT5_NATIVE",
                trades: [],
            },
        });
        vi.mocked(tryAutoApproveExnessRealAccount).mockResolvedValueOnce({
            outcome: "APPROVED",
            licenseId: "lic-exn-ux1",
            tradingAccountId: "acc-exness-verify",
            vipRequestId: "vip-pending-1",
            verification: {
                outcome: "FOUND",
                source: "CLIENT_ACCOUNTS_REPORT",
                accountNumber: "452022888",
                partnerCode: "p_ux",
                clientUid: "uid_ux",
                clientAccountType: "Standard",
                volumeLots: 1.5,
                rewardUsd: 5,
            },
        });

        const res = await triggerCloudSync("acc-exness-verify", "7", undefined, {
            jobKind: "verify",
        });
        expect(res.success).toBe(true);

        await vi.waitFor(() => {
            expect(tryAutoApproveExnessRealAccount).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: "user-ux-1",
                    accountNumber: "452022888",
                    broker: "EXNESS",
                    tradingAccountId: "acc-exness-verify",
                    vipRequestId: "vip-pending-1",
                    mt5OwnershipVerified: true,
                })
            );
        });
    });
});
