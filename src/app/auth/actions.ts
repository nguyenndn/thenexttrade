"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { recordSession } from "@/lib/session";
import { verifyTurnstile } from "@/lib/turnstile";
import { logSecurityEvent, SECURITY_EVENT_TYPES } from "@/lib/security-logger";
import {
    sendEmailWithDetails,
    buildSignupOtpEmailHtml,
} from "@/lib/services/email.service";

import {
    authSchema,
    signupSchema,
    passwordSchema,
} from "@/lib/validations/auth";
import { isDisposableEmail } from "@/lib/validations/disposable-email";
import { cookies, headers } from "next/headers";
import { checkAuthRateLimit } from "@/lib/security/auth-rate-limit";
import { AUTH_ERRORS } from "@/lib/security/auth-errors";
import { getClientIpFromHeaders } from "@/lib/security/client-ip";
import { normalizeCountryCode } from "@/lib/country-utils";
import { isOnboardingDone } from "@/lib/onboarding/onboarding.server";
import { buildInitialEmailPreferences } from "@/lib/email/preferences";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { verifyMfaSatisfied } from "@/lib/api-auth";
import { notifyAdminsOfNewUser } from "@/lib/admin/admin-notification.server";
import { notifyUserOfProTrialStarted } from "@/lib/pro-trial-notifications.server";

function getAppBaseUrl(): string {
    return (
        process.env.NEXT_PUBLIC_APP_URL || "https://thenexttrade.app"
    ).replace(/\/+$/, "");
}

function isCustomSmtpConfigured(): boolean {
    return Boolean(
        process.env.SUPABASE_SERVICE_ROLE_KEY &&
            (process.env.SMTP_HOST || process.env.EMAIL_SERVER_HOST)
    );
}

async function getClientIP(): Promise<string> {
    return getClientIpFromHeaders(await headers());
}

export async function login(formData: FormData) {
    const supabase = await createClient();
    const ip = await getClientIP();
    const email = formData.get("email") as string;
    let redirectTo = sanitizeNextPath(formData.get("next") as string | null);

    // 0. Verify Turnstile before incrementing per-email rate-limit counters
    const turnstileToken = formData.get("cf-turnstile-response") as string;
    const turnstileResult = await verifyTurnstile(turnstileToken, ip);
    if (!turnstileResult.success) {
        logSecurityEvent({
            type: SECURITY_EVENT_TYPES.TURNSTILE_FAILED,
            ip,
            path: "/auth/login",
            detail: `Email: ${email}`,
        }).catch(() => {});
        return { error: turnstileResult.error || "Verification failed" };
    }

    // Apply Rate Limit
    if (await checkAuthRateLimit("login", ip, email)) {
        return { error: AUTH_ERRORS.RATE_LIMIT_GENERIC };
    }

    // 1. Validate Input
    const data = {
        email,
        password: formData.get("password") as string,
    };

    const validated = authSchema.safeParse(data);
    if (!validated.success) {
        return { error: "Invalid inputs" };
    }

    // 2. Auth with Supabase
    const { error } = await supabase.auth.signInWithPassword(data);

    if (error) {
        logSecurityEvent({
            type: SECURITY_EVENT_TYPES.LOGIN_FAILED,
            ip,
            path: "/auth/login",
            detail: `Email: ${data.email}. Error: ${error.message}`,
        }).catch(() => {});
        return { error: AUTH_ERRORS.LOGIN_GENERIC };
    }

    // 3. Revalidate and Redirect
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (user) {
        const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
        if (!dbUser) {
            const existingUserByEmail = await prisma.user.findUnique({
                where: { email: user.email! },
            });

            if (existingUserByEmail) {
                // Identity Takeover Protection: Do not mutate User.id automatically.
                logSecurityEvent({
                    type: SECURITY_EVENT_TYPES.AUTH_FAILED,
                    ip,
                    path: "/auth/login",
                    detail: `Identity conflict for email: ${user.email}`,
                }).catch(() => {});
                return {
                    error: "Account setup issue. Please contact support.",
                };
            } else {
                // Self-heal: Create missing user record
                const marketingOptIn =
                    typeof user.user_metadata?.marketing_opt_in === "boolean"
                        ? user.user_metadata.marketing_opt_in
                        : undefined;
                await prisma.user.create({
                    data: {
                        id: user.id,
                        email: user.email,
                        name: user.user_metadata?.full_name || "",
                        image: user.user_metadata?.avatar_url || "",
                        ...(marketingOptIn !== undefined
                            ? {
                                  settings: {
                                      emailPreferences: {
                                          ...buildInitialEmailPreferences(
                                              marketingOptIn
                                          ),
                                      },
                                  },
                              }
                            : {}),
                    },
                });
            }
        }
        await recordSession(user.id);
        if (!redirectTo.startsWith("/admin")) {
            const onboardingDone = await isOnboardingDone(user.id);
            if (!onboardingDone) {
                redirectTo =
                    redirectTo && redirectTo !== "/dashboard"
                        ? `/onboarding?next=${encodeURIComponent(redirectTo)}`
                        : "/onboarding";
            }
        }

        // Check for 2FA
        const {
            data: { user: freshUser },
        } = await supabase.auth.getUser();
        const factors = freshUser?.factors || [];
        const totpFactor = factors.find(
            (f) => f.factor_type === "totp" && f.status === "verified"
        );

        if (totpFactor) {
            return { requires2FA: true };
        }
    }

    revalidatePath("/", "layout");

    // Get user display name to return to client
    const {
        data: { user: authedUser },
    } = await supabase.auth.getUser();
    let displayName = "Trader";
    if (authedUser) {
        const dbUser = await prisma.user.findUnique({
            where: { id: authedUser.id },
        });
        displayName =
            dbUser?.name || authedUser.user_metadata?.full_name || "Trader";
    }

    return { success: true, name: displayName, redirectTo };
}

export async function verifyLogin2FA(code: string, next?: string) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    const ip = await getClientIP();

    if (!user) return { error: "Unauthorized" };

    if (await checkAuthRateLimit("verify_2fa", ip, user.email)) {
        return { error: AUTH_ERRORS.RATE_LIMIT_GENERIC };
    }

    const factors = user.factors || [];
    const totpFactor = factors.find(
        (f) => f.factor_type === "totp" && f.status === "verified"
    );

    if (!totpFactor) {
        return { error: "No 2FA factor found" };
    }

    const { data: challenge, error: challengeErr } =
        await supabase.auth.mfa.challenge({ factorId: totpFactor.id });
    if (challengeErr) return { error: challengeErr.message };

    const { error } = await supabase.auth.mfa.verify({
        factorId: totpFactor.id,
        challengeId: challenge.id,
        code,
    });

    if (error) return { error: AUTH_ERRORS.OTP_VERIFY_GENERIC };

    let destination = sanitizeNextPath(next);
    if (!destination.startsWith("/admin")) {
        const onboardingDone = await isOnboardingDone(user.id);
        if (!onboardingDone) {
            destination =
                destination && destination !== "/dashboard"
                    ? `/onboarding?next=${encodeURIComponent(destination)}`
                    : "/onboarding";
        }
    }

    revalidatePath("/", "layout");
    redirect(destination);
}

export async function signInWithMagicLink(formData: FormData) {
    const supabase = await createClient();
    const rawEmail = formData.get("email") as string;
    const email = rawEmail?.trim().toLowerCase();
    const appUrl = getAppBaseUrl();
    const safeNext = sanitizeNextPath(formData.get("next") as string | null);
    const ip = await getClientIP();

    // Verify Turnstile before incrementing per-email rate-limit counters
    const turnstileToken = formData.get("cf-turnstile-response") as string;
    const turnstileResult = await verifyTurnstile(turnstileToken, ip);
    if (!turnstileResult.success) {
        return { error: turnstileResult.error || "Verification failed" };
    }

    if (await checkAuthRateLimit("magic_link", ip, email)) {
        return { success: true, message: AUTH_ERRORS.RATE_LIMIT_GENERIC };
    }

    if (!email) {
        return { error: "Email is required" };
    }

    if (isDisposableEmail(email)) {
        return {
            error: "Disposable or temporary email addresses are not allowed.",
        };
    }

    await supabase.auth.signInWithOtp({
        email,
        options: {
            shouldCreateUser: false,
            emailRedirectTo: `${appUrl}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
    });

    // Return generic success to prevent email enumeration
    return { success: true, message: AUTH_ERRORS.MAGIC_LINK_GENERIC };
}

export async function signup(formData: FormData) {
    const supabase = await createClient();
    const ip = await getClientIP();
    const email = formData.get("email") as string;
    const safeNext = sanitizeNextPath(formData.get("next") as string | null, "");

    // Verify Turnstile before incrementing per-email rate-limit counters
    const turnstileToken = formData.get("cf-turnstile-response") as string;
    const turnstileResult = await verifyTurnstile(turnstileToken, ip);
    if (!turnstileResult.success) {
        return { error: turnstileResult.error || "Verification failed" };
    }

    if (await checkAuthRateLimit("signup", ip, email)) {
        return { error: AUTH_ERRORS.RATE_LIMIT_GENERIC };
    }

    const dataObj = {
        email,
        password: formData.get("password") as string,
        confirm: formData.get("confirm") as string,
        fullName: formData.get("fullName") as string,
        country: formData.get("country") as string,
        termsAccepted: formData.get("termsAccepted") as string,
    };

    const validated = signupSchema.safeParse(dataObj);
    if (!validated.success) {
        return {
            error: validated.error.issues[0]?.message || "Invalid inputs",
        };
    }

    const { fullName, country, password } = validated.data;
    const normalizedCountry = normalizeCountryCode(country);
    const marketingOptIn = formData.get("notify") === "on";

    // Attempt to split name for metadata if needed, otherwise just use full name
    const nameParts = fullName.trim().split(" ");
    const firstName = nameParts[0] || "";
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : "";

    const userMetadata = {
        full_name: fullName.trim(),
        country: normalizedCountry,
        first_name: firstName,
        last_name: lastName,
        marketing_opt_in: marketingOptIn,
    };

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const smtpHost = process.env.SMTP_HOST || process.env.EMAIL_SERVER_HOST;

    if (serviceRoleKey && smtpHost) {
        const supabaseAdmin = createSupabaseAdminClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            serviceRoleKey,
            { auth: { autoRefreshToken: false, persistSession: false } }
        );

        const { data: linkData, error: linkErr } =
            await supabaseAdmin.auth.admin.generateLink({
                type: "signup",
                email: validated.data.email,
                password,
                options: {
                    data: userMetadata,
                },
            });

        if (linkErr) {
            const errMsg = (linkErr.message || "").toLowerCase();
            const errCode = (linkErr as { code?: string }).code;
            const isExistingEmail =
                errCode === "email_exists" ||
                errMsg.includes("already registered") ||
                errMsg.includes("already been registered") ||
                errMsg.includes("already exists");

            logSecurityEvent({
                type: SECURITY_EVENT_TYPES.AUTH_FAILED,
                ip,
                path: "/auth/signup",
                detail: `Email: ${email}. Error: ${linkErr.message}`,
            }).catch(() => {});

            if (isExistingEmail) {
                return {
                    success: true,
                    requiresVerification: true,
                    email: validated.data.email,
                    message: "OTP sent to your email.",
                };
            }
            return { error: AUTH_ERRORS.SIGNUP_GENERIC };
        }

        if (!linkData?.properties?.email_otp) {
            logSecurityEvent({
                type: SECURITY_EVENT_TYPES.AUTH_FAILED,
                ip,
                path: "/auth/signup",
                detail: `Email: ${email}. Error: Missing OTP`,
            }).catch(() => {});
            return { error: AUTH_ERRORS.SIGNUP_GENERIC };
        }

        const otpCode = linkData.properties.email_otp;
        const appUrl = getAppBaseUrl();
        const verifyParams = new URLSearchParams({
            email: validated.data.email,
        });
        if (safeNext) verifyParams.set("next", safeNext);
        const confirmUrl = `${appUrl}/auth/verify-email?${verifyParams.toString()}`;

        const emailResult = await sendEmailWithDetails({
            to: validated.data.email,
            subject: `Verify your email for TheNextTrade (${otpCode})`,
            html: buildSignupOtpEmailHtml({
                userName: fullName.trim(),
                otpCode,
                confirmUrl,
            }),
            text: `Your TheNextTrade verification code is: ${otpCode}`,
        });

        if (!emailResult.success) {
            logSecurityEvent({
                type: SECURITY_EVENT_TYPES.AUTH_FAILED,
                ip,
                path: "/auth/signup",
                detail: `Email delivery failed for ${email}: ${emailResult.error}`,
            }).catch(() => {});
            return { error: AUTH_ERRORS.SIGNUP_GENERIC };
        }

        return {
            success: true,
            requiresVerification: true,
            email: validated.data.email,
            message: "OTP sent to your email.",
        };
    }

    // 2. Sign Up (Fallback when custom SMTP / service role is not configured)
    const { data, error } = await supabase.auth.signUp({
        email: validated.data.email, // use normalized email
        password,
        options: {
            data: userMetadata,
        },
    });

    if (error) {
        logSecurityEvent({
            type: SECURITY_EVENT_TYPES.AUTH_FAILED,
            ip,
            path: "/auth/signup",
            detail: `Email: ${email}. Error: ${error.message}`,
        }).catch(() => {});
        return { error: AUTH_ERRORS.SIGNUP_GENERIC };
    }

    // Check if session is automatically established (Email Verification disabled)
    if (data?.user && data.session) {
        // Fallback: If verification is disabled, insert immediately
        try {
            const existingUser = await prisma.user.findUnique({
                where: { id: data.user.id },
                select: { id: true, settings: true },
            });
            const isBrandNewUser = !existingUser;
            const existingSettings =
                (existingUser?.settings as Record<string, unknown> | null) || {};
            const shouldWriteMarketingPref =
                existingSettings.emailPreferences === undefined;

            await prisma.$transaction([
                prisma.user.upsert({
                    where: { id: data.user.id },
                    update: {
                        email: validated.data.email,
                        name: fullName.trim(),
                        ...(shouldWriteMarketingPref
                            ? {
                                  settings: {
                                      ...existingSettings,
                                      emailPreferences: {
                                          ...buildInitialEmailPreferences(
                                              marketingOptIn
                                          ),
                                      },
                                  },
                              }
                            : {}),
                    },
                    create: {
                        id: data.user.id,
                        email: validated.data.email,
                        name: fullName.trim(),
                        settings: {
                            emailPreferences: {
                                ...buildInitialEmailPreferences(marketingOptIn),
                            },
                        },
                    },
                }),
                prisma.profile.upsert({
                    where: { userId: data.user.id },
                    update: normalizedCountry
                        ? { country: normalizedCountry }
                        : {},
                    create: {
                        userId: data.user.id,
                        country: normalizedCountry,
                    },
                }),
            ]);
            if (isBrandNewUser) {
                await notifyAdminsOfNewUser({
                    userId: data.user.id,
                    email: validated.data.email,
                    name: fullName.trim(),
                    country: normalizedCountry,
                    source: "Email Signup",
                });
                await notifyUserOfProTrialStarted(data.user.id);
            }
        } catch {
            // Silently handle insert error
        }

        revalidatePath("/", "layout");
        redirect(
            safeNext
                ? `/onboarding?next=${encodeURIComponent(safeNext)}`
                : "/onboarding"
        );
    }

    // Email verification is ON -> session is null -> Requires Verification Flow
    // DO NOT insert into Prisma yet. Keep DB clean.
    return {
        success: true,
        requiresVerification: true,
        email: validated.data.email,
        message: "OTP sent to your email.",
    };
}

export async function signout() {
    try {
        (await cookies()).delete("impersonate_user_id");
    } catch {
        // Ignore cookie clear failures
    }
    const supabase = await createClient();
    await supabase.auth.signOut();
    revalidatePath("/", "layout");
    redirect("/auth/login");
}

export async function forgotPassword(formData: FormData) {
    const supabase = await createClient();
    const email = (formData.get("email") as string)?.trim().toLowerCase();
    const appUrl = getAppBaseUrl();
    const ip = await getClientIP();

    const turnstileToken = formData.get("cf-turnstile-response") as string;
    const turnstileResult = await verifyTurnstile(turnstileToken, ip);
    if (!turnstileResult.success) {
        return { error: turnstileResult.error || "Verification failed" };
    }

    if (await checkAuthRateLimit("forgot_password", ip, email)) {
        return { error: AUTH_ERRORS.RATE_LIMIT_GENERIC };
    }

    if (!email) {
        return { error: "Email is required" };
    }

    await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${appUrl}/auth/callback?next=/auth/update-password`,
    });

    // Return generic success regardless of error to prevent email enumeration
    return { success: true, message: AUTH_ERRORS.FORGOT_PASSWORD_GENERIC };
}

export async function updatePassword(formData: FormData) {
    const supabase = await createClient();
    const ip = await getClientIP();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return { error: "Unauthorized" };
    }

    if (!(await verifyMfaSatisfied(supabase))) {
        return {
            error: "Two-factor authentication is required before updating your password.",
        };
    }

    if (
        await checkAuthRateLimit(
            "update_password",
            ip,
            user.email ?? undefined
        )
    ) {
        return { error: AUTH_ERRORS.RATE_LIMIT_GENERIC };
    }

    const password = formData.get("password") as string;
    const confirmPassword = formData.get("confirmPassword") as string;

    if (!password || !confirmPassword) {
        return { error: "Password and Confirm Password are required" };
    }

    if (password !== confirmPassword) {
        return { error: "Passwords do not match" };
    }

    const validated = passwordSchema.safeParse(password);
    if (!validated.success) {
        return { error: validated.error.issues[0].message };
    }

    const { error } = await supabase.auth.updateUser({
        password: password,
    });

    if (error) {
        return { error: error.message };
    }

    redirect("/dashboard");
}

// ----------------------------------------------------------------------------
// EMAIL VERIFICATION (OTP) ACTIONS
// ----------------------------------------------------------------------------

export async function verifyOtpAction(formData: FormData) {
    const supabase = await createClient();
    const email = (formData.get("email") as string)?.trim().toLowerCase();
    const otp = (formData.get("otp") as string)?.trim();
    const safeNext = sanitizeNextPath(formData.get("next") as string | null, "");
    const ip = await getClientIP();

    if (await checkAuthRateLimit("verify_otp", ip, email)) {
        return { error: AUTH_ERRORS.RATE_LIMIT_GENERIC };
    }

    if (!email || !otp || otp.length !== 8) {
        return { error: "Email and an 8-digit OTP code are required." };
    }

    let verifyResult = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: "signup",
    });

    if (verifyResult.error) {
        const magicFallback = await supabase.auth.verifyOtp({
            email,
            token: otp,
            type: "magiclink",
        });
        if (!magicFallback.error) {
            verifyResult = magicFallback;
        } else {
            const emailFallback = await supabase.auth.verifyOtp({
                email,
                token: otp,
                type: "email",
            });
            if (!emailFallback.error) {
                verifyResult = emailFallback;
            }
        }
    }

    const { data, error } = verifyResult;

    if (error) {
        return { error: AUTH_ERRORS.OTP_VERIFY_GENERIC };
    }

    // On OTP Success: Insert user into Database (Prisma)
    if (data.user) {
        const metadata = data.user.user_metadata;
        const fullName =
            metadata?.full_name ||
            (metadata?.first_name
                ? metadata.first_name + " " + metadata.last_name
                : "Trader");
        const normalizedCountry = normalizeCountryCode(
            typeof metadata?.country === "string" ? metadata.country : null
        );
        const marketingOptIn =
            typeof metadata?.marketing_opt_in === "boolean"
                ? metadata.marketing_opt_in
                : undefined;

        try {
            const existingUser = await prisma.user.findUnique({
                where: { id: data.user.id },
                select: { id: true, settings: true },
            });
            const isBrandNewUser = !existingUser;
            const existingSettings =
                (existingUser?.settings as Record<string, unknown> | null) || {};
            const shouldWriteMarketingPref =
                marketingOptIn !== undefined &&
                existingSettings.emailPreferences === undefined;

            await prisma.$transaction([
                prisma.user.upsert({
                    where: { id: data.user.id },
                    update: {
                        email: data.user.email!,
                        name: fullName.trim(),
                        ...(shouldWriteMarketingPref
                            ? {
                                  settings: {
                                      ...existingSettings,
                                      emailPreferences: {
                                          ...buildInitialEmailPreferences(
                                              marketingOptIn
                                          ),
                                      },
                                  },
                              }
                            : {}),
                    },
                    create: {
                        id: data.user.id,
                        email: data.user.email!,
                        name: fullName.trim(),
                        ...(marketingOptIn !== undefined
                            ? {
                                  settings: {
                                      emailPreferences: {
                                          ...buildInitialEmailPreferences(
                                              marketingOptIn
                                          ),
                                      },
                                  },
                              }
                            : {}),
                    },
                }),
                prisma.profile.upsert({
                    where: { userId: data.user.id },
                    update: normalizedCountry
                        ? { country: normalizedCountry }
                        : {},
                    create: {
                        userId: data.user.id,
                        country: normalizedCountry,
                    },
                }),
            ]);
            if (isBrandNewUser) {
                await notifyAdminsOfNewUser({
                    userId: data.user.id,
                    email: data.user.email,
                    name: fullName.trim(),
                    country: normalizedCountry,
                    source: "Email OTP",
                });
                await notifyUserOfProTrialStarted(data.user.id);
            }
        } catch {
            // Silently handle insert error
        }
    }

    revalidatePath("/", "layout");
    redirect(
        safeNext
            ? `/onboarding?next=${encodeURIComponent(safeNext)}`
            : "/onboarding"
    );
}

export async function resendOtpAction(formData: FormData) {
    const supabase = await createClient();
    const email = (formData.get("email") as string)?.trim().toLowerCase();
    const safeNext = sanitizeNextPath(formData.get("next") as string | null, "");
    const ip = await getClientIP();

    if (await checkAuthRateLimit("resend_otp", ip, email)) {
        return { error: AUTH_ERRORS.RATE_LIMIT_GENERIC };
    }

    if (!email) {
        return { error: "Email is required." };
    }

    const emailCheck = authSchema.shape.email.safeParse(email);
    if (!emailCheck.success) {
        return { error: "Invalid email address." };
    }

    const existingPrismaUser = await prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
    });
    if (existingPrismaUser) {
        return {
            success: true,
            message: "A new 8-digit code has been sent to your email.",
        };
    }

    try {
        const authRows = await prisma.$queryRaw<
            Array<{ id: string; email_confirmed_at: Date | null }>
        >`
            SELECT id::text AS id, email_confirmed_at
            FROM auth.users
            WHERE lower(email) = ${email}
            LIMIT 1
        `;
        if (authRows.length === 0 || authRows[0].email_confirmed_at !== null) {
            return {
                success: true,
                message: "A new 8-digit code has been sent to your email.",
            };
        }
    } catch {
        // Fallback if auth schema is not queryable in test/restricted environments
    }

    const customSmtpActive = isCustomSmtpConfigured();

    if (customSmtpActive) {
        const supabaseAdmin = createSupabaseAdminClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            { auth: { autoRefreshToken: false, persistSession: false } }
        );

        const { data: linkData, error: linkErr } =
            await supabaseAdmin.auth.admin.generateLink({
                type: "magiclink",
                email,
            });

        if (linkData?.user?.email_confirmed_at) {
            return {
                success: true,
                message: "A new 8-digit code has been sent to your email.",
            };
        }

        if (!linkErr && linkData?.properties?.email_otp) {
            const otpCode = linkData.properties.email_otp;
            const appUrl = getAppBaseUrl();
            const verifyParams = new URLSearchParams({ email });
            if (safeNext) verifyParams.set("next", safeNext);
            const confirmUrl = `${appUrl}/auth/verify-email?${verifyParams.toString()}`;
            const userName =
                linkData.user?.user_metadata?.full_name || "Trader";

            const emailResult = await sendEmailWithDetails({
                to: email,
                subject: `Verify your email for TheNextTrade (${otpCode})`,
                html: buildSignupOtpEmailHtml({
                    userName,
                    otpCode,
                    confirmUrl,
                }),
                text: `Your TheNextTrade verification code is: ${otpCode}`,
            });

            if (emailResult.success) {
                return {
                    success: true,
                    message: "A new 8-digit code has been sent to your email.",
                };
            }

            logSecurityEvent({
                type: SECURITY_EVENT_TYPES.AUTH_FAILED,
                ip,
                path: "/auth/actions/resend",
                detail: `Custom SMTP resend failed: ${emailResult.error}`,
            }).catch(() => {});
            return { error: AUTH_ERRORS.OTP_RESEND_GENERIC };
        }
    }

    const { error } = await supabase.auth.resend({
        type: "signup",
        email,
    });

    if (error) {
        logSecurityEvent({
            type: SECURITY_EVENT_TYPES.AUTH_FAILED,
            ip,
            path: "/auth/actions/resend",
            detail: `Resend failed: ${error.message}`,
        }).catch(() => {});
        return { error: AUTH_ERRORS.OTP_RESEND_GENERIC };
    }

    return {
        success: true,
        message: "A new 8-digit code has been sent to your email.",
    };
}
