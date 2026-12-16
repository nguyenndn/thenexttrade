import {
    createHash,
    generateKeyPairSync,
    verify as cryptoVerify,
} from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    EXNESS_NOT_FOUND_MARKER,
    SYSTEM_EXNESS_APPROVED_BY,
    checkExnessClientAffiliation,
    findExnessClientAccount,
    hasExnessNotFoundNote,
    isExnessBroker,
    isExnessPartnerApiConfigured,
    resetExnessClockOffsetForTests,
    resetExnessRateLimitForTests,
    verifyExnessIbRealAccount,
} from "./exness-partner-api.server";

function generateTestEd25519Pair() {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const pkcs8Der = privateKey.export({
        type: "pkcs8",
        format: "der",
    }) as Buffer;
    const spkiDer = publicKey.export({
        type: "spki",
        format: "der",
    }) as Buffer;
    const seed = pkcs8Der.subarray(pkcs8Der.length - 32);
    const pub = spkiDer.subarray(spkiDer.length - 32);
    const hex128 = Buffer.concat([seed, pub]).toString("hex");
    const pkcs8Pem = privateKey.export({
        type: "pkcs8",
        format: "pem",
    }) as string;
    return { privateKey, publicKey, hex128, pkcs8Pem };
}

describe("exness-partner-api.server", () => {
    const originalEnv = { ...process.env };
    const mockFetch = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
        resetExnessRateLimitForTests();
        resetExnessClockOffsetForTests();
        process.env = { ...originalEnv };
        process.env.EXN_API_BASE_URL = "https://api.exness.com";
        process.env.EXN_API_FALLBACK_URL = "https://api.exness-api.com";
        process.env.EXN_API_KEY = "exnsk-test-api-key";
        vi.stubGlobal("fetch", mockFetch);
    });

    afterEach(() => {
        process.env = originalEnv;
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    describe("helpers & configuration", () => {
        it("exposes required constants and note/broker helpers", () => {
            expect(EXNESS_NOT_FOUND_MARKER).toBe("Exness API: NOT FOUND");
            expect(SYSTEM_EXNESS_APPROVED_BY).toBe("SYSTEM_EXNESS_API");

            expect(isExnessBroker("Exness")).toBe(true);
            expect(isExnessBroker("EXNESS")).toBe(true);
            expect(isExnessBroker("Exness (SC) Ltd")).toBe(true);
            expect(isExnessBroker("Vantage")).toBe(false);
            expect(isExnessBroker(null)).toBe(false);

            expect(hasExnessNotFoundNote("Exness API: NOT FOUND")).toBe(true);
            expect(
                hasExnessNotFoundNote("Exness API: NOT FOUND | Manual check")
            ).toBe(true);
            expect(hasExnessNotFoundNote("Approved via TheNextTrade")).toBe(
                false
            );
            expect(hasExnessNotFoundNote(undefined)).toBe(false);
        });

        it("reports configured only when both EXN_API_KEY and EXN_PRIVATE_KEY are set", () => {
            delete process.env.EXN_API_KEY;
            delete process.env.EXN_PRIVATE_KEY;
            expect(isExnessPartnerApiConfigured()).toBe(false);

            process.env.EXN_API_KEY = "exnsk-test";
            expect(isExnessPartnerApiConfigured()).toBe(false);

            const { hex128 } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;
            expect(isExnessPartnerApiConfigured()).toBe(true);
        });
    });

    describe("signing & key formats", () => {
        it("signs GET requests with 128-hex Ed25519 key and valid Exness v1.1.0 headers", async () => {
            const { hex128, publicKey } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;

            mockFetch.mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        data: [
                            {
                                client_account: "12345678",
                                client_uid: "uid-999",
                                partner_code: "partner-abc",
                                client_account_type: "standard",
                                volume_lots: 12.5,
                                reward_usd: 45.2,
                            },
                        ],
                    }),
                    { status: 200 }
                )
            );

            const res = await findExnessClientAccount("12345678");
            expect(res).toMatchObject({
                outcome: "FOUND",
                source: "CLIENT_ACCOUNTS_REPORT",
                accountNumber: "12345678",
                partnerCode: "partner-abc",
                clientUid: "uid-999",
                volumeLots: 12.5,
                rewardUsd: 45.2,
            });

            expect(mockFetch).toHaveBeenCalledTimes(1);
            const [url, init] = mockFetch.mock.calls[0];
            expect(url).toBe(
                "https://api.exness.com/v1/partnership/reports/clients/accounts?client_account=12345678&limit=10"
            );
            expect(init.method).toBe("GET");
            expect(init.redirect).toBe("error");

            const headers = init.headers as Record<string, string>;
            expect(headers["User-Agent"]).toBe("TheNextTrade/1.0");
            expect(headers["EXN-API-KEY"]).toBe("exnsk-test-api-key");
            expect(headers["EXN-SIGN-VERSION"]).toBe("1");
            expect(headers["EXN-DATA"]).not.toContain("=");
            expect(headers["EXN-SIGN"]).not.toContain("=");

            const rawPayload = Buffer.from(headers["EXN-DATA"], "base64url");
            const payloadObj = JSON.parse(rawPayload.toString("utf8"));
            expect(payloadObj).toEqual({
                api_key: "exnsk-test-api-key",
                idempotency_key: "",
                timestamp: Number(headers["EXN-TIMESTAMP"]),
                sign_version: 1,
                method: "GET",
                path: "/v1/partnership/reports/clients/accounts?client_account=12345678&limit=10",
                body_hash: createHash("sha256")
                    .update("")
                    .digest("base64url"),
            });

            const sigOk = cryptoVerify(
                null,
                rawPayload,
                publicKey,
                Buffer.from(headers["EXN-SIGN"], "base64url")
            );
            expect(sigOk).toBe(true);
        });

        it("supports PKCS#8 PEM private keys and signs POST affiliation body hash", async () => {
            const { pkcs8Pem, publicKey } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = pkcs8Pem;

            mockFetch.mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        affiliation: true,
                        accounts: ["87654321", "99999999"],
                        client_uid: "uid-aff-1",
                        partner_code: "p-aff",
                    }),
                    { status: 200 }
                )
            );

            const res = await checkExnessClientAffiliation(
                "  Trader@Example.COM ",
                "87654321"
            );
            expect(res).toMatchObject({
                outcome: "FOUND",
                source: "AFFILIATION",
                accountNumber: "87654321",
                partnerCode: "p-aff",
                clientUid: "uid-aff-1",
            });

            const [, init] = mockFetch.mock.calls[0];
            expect(init.method).toBe("POST");
            expect(init.body).toBe(
                JSON.stringify({ email: "trader@example.com" })
            );

            const headers = init.headers as Record<string, string>;
            const rawPayload = Buffer.from(headers["EXN-DATA"], "base64url");
            const payloadObj = JSON.parse(rawPayload.toString("utf8"));
            expect(payloadObj.body_hash).toBe(
                createHash("sha256")
                    .update(init.body, "utf8")
                    .digest("base64url")
            );
            expect(
                cryptoVerify(
                    null,
                    rawPayload,
                    publicKey,
                    Buffer.from(headers["EXN-SIGN"], "base64url")
                )
            ).toBe(true);
        });

        it("rejects 128-hex key whose public suffix does not match the 32-byte seed", async () => {
            const { hex128 } = generateTestEd25519Pair();
            const tampered =
                hex128.slice(0, 64) + "0".repeat(64);
            process.env.EXN_PRIVATE_KEY = tampered;

            const res = await findExnessClientAccount("12345678");
            expect(res.outcome).toBe("ERROR");
            expect(mockFetch).not.toHaveBeenCalled();
        });
    });

    describe("clock-drift retry and failover", () => {
        it("retries ONCE on 401 code 1001 timestamp error using response Date header and caches clock offset", async () => {
            const { hex128 } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;

            const futureServerTime = Date.now() + 180_000;
            const serverDateHeader = new Date(futureServerTime).toUTCString();

            mockFetch
                .mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            code: 1001,
                            description: "Invalid timestamp window",
                        }),
                        {
                            status: 401,
                            headers: { Date: serverDateHeader },
                        }
                    )
                )
                .mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            data: [
                                {
                                    client_account: "12345678",
                                    client_account_type: "pro",
                                },
                            ],
                        }),
                        { status: 200 }
                    )
                );

            const res = await findExnessClientAccount("12345678");
            expect(res.outcome).toBe("FOUND");
            expect(mockFetch).toHaveBeenCalledTimes(2);

            const firstTs = Number(
                mockFetch.mock.calls[0][1].headers["EXN-TIMESTAMP"]
            );
            const secondTs = Number(
                mockFetch.mock.calls[1][1].headers["EXN-TIMESTAMP"]
            );
            expect(secondTs - firstTs).toBeGreaterThan(150_000);
        });

        it("fails over from primary URL to fallback URL on 503 and network errors", async () => {
            const { hex128 } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;

            mockFetch
                .mockResolvedValueOnce(
                    new Response("Service Unavailable", { status: 503 })
                )
                .mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            data: [
                                {
                                    client_account: "55556666",
                                    client_account_type: "raw_spread",
                                },
                            ],
                        }),
                        { status: 200 }
                    )
                );

            const res1 = await findExnessClientAccount("55556666");
            expect(res1.outcome).toBe("FOUND");
            expect(mockFetch.mock.calls[0][0]).toContain(
                "https://api.exness.com/"
            );
            expect(mockFetch.mock.calls[1][0]).toContain(
                "https://api.exness-api.com/"
            );

            mockFetch.mockReset();
            mockFetch
                .mockRejectedValueOnce(new Error("ECONNRESET"))
                .mockResolvedValueOnce(
                    new Response(JSON.stringify({ data: [] }), { status: 200 })
                );

            const res2 = await findExnessClientAccount("55556666");
            expect(res2.outcome).toBe("NOT_FOUND");
            expect(mockFetch).toHaveBeenCalledTimes(2);
        });
    });

    describe("filtering & verifyExnessIbRealAccount orchestration", () => {
        it("ignores demo and trial client_account_type rows and requires exact client_account match", async () => {
            const { hex128 } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;

            mockFetch.mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        data: [
                            {
                                client_account: "12345678",
                                client_account_type: "demo_standard",
                            },
                            {
                                client_account: "12345678",
                                client_account_type: "Trial",
                            },
                            {
                                client_account: "123456789",
                                client_account_type: "standard",
                            },
                        ],
                    }),
                    { status: 200 }
                )
            );

            const res = await findExnessClientAccount("12345678");
            expect(res).toEqual({
                outcome: "NOT_FOUND",
                accountNumber: "12345678",
            });
        });

        it("requires email affiliation only when mt5OwnershipVerified is omitted or false (never falls back to unowned account lookup)", async () => {
            const { hex128 } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;

            const noEmailRes = await verifyExnessIbRealAccount({
                accountNumber: "12345678",
                email: "   ",
                userIdForRateLimit: "user-sec01-noemail",
            });
            expect(noEmailRes).toEqual({
                outcome: "NOT_FOUND",
                accountNumber: "12345678",
            });
            expect(mockFetch).not.toHaveBeenCalled();

            mockFetch.mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        affiliation: false,
                        accounts: [],
                    }),
                    { status: 200 }
                )
            );
            const unownedRes = await verifyExnessIbRealAccount({
                accountNumber: "12345678",
                email: "attacker@example.com",
                mt5OwnershipVerified: false,
                userIdForRateLimit: "user-sec01-unowned",
            });
            expect(unownedRes).toEqual({
                outcome: "NOT_FOUND",
                accountNumber: "12345678",
            });
            expect(mockFetch).toHaveBeenCalledTimes(1);
            expect(mockFetch.mock.calls[0][0]).toBe(
                "https://api.exness.com/v1/partnership/affiliation"
            );

            mockFetch.mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        affiliation: true,
                        accounts: ["12345678"],
                    }),
                    { status: 200 }
                )
            );
            const affiliatedRes = await verifyExnessIbRealAccount({
                accountNumber: "12345678",
                email: "owner@example.com",
                userIdForRateLimit: "user-sec01-owned",
            });
            expect(affiliatedRes).toMatchObject({
                outcome: "FOUND",
                source: "AFFILIATION",
                accountNumber: "12345678",
            });
            expect(mockFetch).toHaveBeenCalledTimes(2);
            expect(mockFetch.mock.calls[1][0]).toBe(
                "https://api.exness.com/v1/partnership/affiliation"
            );
        });

        it("falls back to affiliation only on NOT_FOUND when mt5OwnershipVerified is true and email is non-empty", async () => {
            const { hex128 } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;

            mockFetch
                .mockResolvedValueOnce(
                    new Response(JSON.stringify({ data: [] }), { status: 200 })
                )
                .mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            affiliation: true,
                            accounts: ["12345678"],
                        }),
                        { status: 200 }
                    )
                );

            const res = await verifyExnessIbRealAccount({
                accountNumber: "12345678",
                email: "trader@example.com",
                mt5OwnershipVerified: true,
                userIdForRateLimit: "user-1",
            });
            expect(res).toMatchObject({
                outcome: "FOUND",
                source: "AFFILIATION",
                accountNumber: "12345678",
            });
            expect(mockFetch).toHaveBeenCalledTimes(2);
        });

        it("skips affiliation fallback when client accounts report returns ERROR or no email", async () => {
            const { hex128 } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;

            mockFetch.mockResolvedValueOnce(
                new Response(JSON.stringify({ message: "Forbidden" }), {
                    status: 403,
                })
            );

            const errRes = await verifyExnessIbRealAccount({
                accountNumber: "12345678",
                email: "trader@example.com",
                mt5OwnershipVerified: true,
                userIdForRateLimit: "user-2",
            });
            expect(errRes.outcome).toBe("ERROR");
            expect(mockFetch).toHaveBeenCalledTimes(1);

            mockFetch.mockResolvedValueOnce(
                new Response(JSON.stringify({ data: [] }), { status: 200 })
            );
            const noEmailRes = await verifyExnessIbRealAccount({
                accountNumber: "12345678",
                email: "   ",
                mt5OwnershipVerified: true,
                userIdForRateLimit: "user-2",
            });
            expect(noEmailRes).toEqual({
                outcome: "NOT_FOUND",
                accountNumber: "12345678",
            });
            expect(mockFetch).toHaveBeenCalledTimes(2);
        });

        it("validates numeric account string and enforces 5 calls per 10 min rate limit unless bypassed", async () => {
            const { hex128 } = generateTestEd25519Pair();
            process.env.EXN_PRIVATE_KEY = hex128;

            const bad = await verifyExnessIbRealAccount({
                accountNumber: "12",
                userIdForRateLimit: "user-rl",
            });
            expect(bad.outcome).toBe("ERROR");
            expect(mockFetch).not.toHaveBeenCalled();

            for (let i = 0; i < 5; i++) {
                mockFetch.mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            data: [
                                {
                                    client_account: "12345678",
                                    client_account_type: "standard",
                                },
                            ],
                        }),
                        { status: 200 }
                    )
                );
                const ok = await verifyExnessIbRealAccount({
                    accountNumber: "12345678",
                    mt5OwnershipVerified: true,
                    userIdForRateLimit: "user-rl",
                });
                expect(ok.outcome).toBe("FOUND");
            }

            const limited = await verifyExnessIbRealAccount({
                accountNumber: "12345678",
                mt5OwnershipVerified: true,
                userIdForRateLimit: "user-rl",
            });
            expect(limited.outcome).toBe("RATE_LIMITED");
            expect(mockFetch).toHaveBeenCalledTimes(5);

            mockFetch.mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        data: [
                            {
                                client_account: "12345678",
                                client_account_type: "standard",
                            },
                        ],
                    }),
                    { status: 200 }
                )
            );
            const bypassed = await verifyExnessIbRealAccount({
                accountNumber: "12345678",
                mt5OwnershipVerified: true,
                userIdForRateLimit: "user-rl",
                bypassRateLimit: true,
            });
            expect(bypassed.outcome).toBe("FOUND");
            expect(mockFetch).toHaveBeenCalledTimes(6);
        });
    });
});
