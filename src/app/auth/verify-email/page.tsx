"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { Mail, ArrowRight, RefreshCcw, ShieldCheck } from "lucide-react";
import { verifyOtpAction, resendOtpAction } from "@/app/auth/actions";
import Link from "next/link";
import { sanitizeNextPath } from "@/lib/security/redirect";

function VerifyEmailForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const email = searchParams.get("email") || "";
    const rawNext =
        searchParams.get("next") ||
        searchParams.get("returnUrl") ||
        searchParams.get("redirect");
    const nextPath = sanitizeNextPath(rawNext, "") || null;

    const [otp, setOtp] = useState("");
    const [loading, setLoading] = useState(false);
    const [resendLoading, setResendLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [timer, setTimer] = useState(60);

    // Redirect to login if accessed directly without email
    useEffect(() => {
        if (!email) {
            router.push("/auth/login");
        }
    }, [email, router]);

    // Resend Timer Logic
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (timer > 0) {
            interval = setInterval(() => {
                setTimer((prev) => prev - 1);
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [timer]);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError(null);
        setSuccessMessage(null);

        if (otp.length !== 8) {
            setError("Please enter a valid 8-digit code.");
            return;
        }

        setLoading(true);

        const formData = new FormData();
        formData.append("email", email);
        formData.append("otp", otp);
        if (nextPath) formData.append("next", nextPath);

        const result = await verifyOtpAction(formData);

        if (result?.error) {
            setError(result.error);
            setLoading(false);
        }
        // If successful, verifyOtpAction redirects to /onboarding
    };

    const handleResend = async () => {
        if (timer > 0) return;

        setResendLoading(true);
        setError(null);
        setSuccessMessage(null);

        const formData = new FormData();
        formData.append("email", email);
        if (nextPath) formData.append("next", nextPath);

        const result = await resendOtpAction(formData);

        if (result?.error) {
            setError(result.error);
        } else if (result?.success) {
            setSuccessMessage(result.message || "Code resent successfully.");
            setTimer(60); // Reset timer
        }

        setResendLoading(false);
    };

    if (!email) return null; // Prevent rendering if redirecting

    const signupBackParams = new URLSearchParams();
    if (email) signupBackParams.set("email", email);
    if (nextPath) signupBackParams.set("next", nextPath);
    const signupBackHref = `/auth/signup?${signupBackParams.toString()}`;

    return (
        <div className="w-full max-w-[480px] mx-auto bg-white dark:bg-[#1E2028] p-5 sm:p-8 rounded-xl border border-gray-200 dark:border-white/10 shadow-sm transition-colors duration-300">
            <div className="flex justify-center mb-6">
                <Logo />
            </div>

            <div className="text-center mb-6 sm:mb-8">
                <div className="w-14 h-14 sm:w-16 sm:h-16 bg-gold/10 rounded-lg flex items-center justify-center mx-auto mb-4 border border-gold/20">
                    <Mail className="text-amber-600 dark:text-gold" size={28} />
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white mb-2 tracking-tight">
                    Check your email
                </h1>
                <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed tabular-nums">
                    We&apos;ve sent an 8-digit verification code to <br />
                    <span className="font-bold text-slate-900 dark:text-white break-all">
                        {email}
                    </span>
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                    <div className="p-4 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-sm text-center font-medium">
                        {error}
                    </div>
                )}
                {successMessage && (
                    <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-sm text-center font-medium">
                        {successMessage}
                    </div>
                )}

                <div>
                    <label
                        htmlFor="otp-code"
                        className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center mb-2 tabular-nums"
                    >
                        8-Digit Verification Code
                    </label>
                    <input
                        id="otp-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={8}
                        value={otp}
                        onChange={(e) =>
                            setOtp(e.target.value.replace(/[^0-9]/g, ""))
                        }
                        className="w-full px-2 text-center tracking-[0.28em] sm:tracking-[0.6em] font-mono tabular-nums text-xl sm:text-3xl h-14 sm:h-16 bg-gray-50/80 dark:bg-[#0B0E14] border border-gray-200 dark:border-white/10 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-[#0B0E14] focus:border-gold focus:ring-1 focus:ring-gold/30 rounded-lg transition-all outline-none"
                        required
                        autoComplete="one-time-code"
                    />
                </div>

                <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="w-full !text-white active:scale-[0.99]"
                    isLoading={loading}
                    disabled={otp.length !== 8 || loading}
                >
                    Verify Account <ShieldCheck size={16} />
                </Button>
            </form>

            <div className="mt-8 text-center space-y-4">
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm">
                    <span className="text-slate-600 dark:text-slate-300 mr-2">
                        Didn&apos;t receive the code?
                    </span>
                    <Button
                        type="button"
                        variant="link"
                        onClick={handleResend}
                        disabled={timer > 0 || resendLoading}
                        className={`font-bold tabular-nums flex items-center gap-1 transition-colors p-0 h-auto ${
                            timer > 0
                                ? "text-slate-400 cursor-not-allowed hover:no-underline"
                                : "text-amber-600 dark:text-gold hover:text-amber-500 hover:no-underline"
                        }`}
                    >
                        {resendLoading ? (
                            <RefreshCcw size={14} className="animate-spin" />
                        ) : null}
                        {timer > 0 ? `Resend in ${timer}s` : "Resend Code"}
                    </Button>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Can&apos;t find the email? Check your Spam or Promotions folder, or contact{" "}
                    <a
                        href="mailto:support@thenexttrade.app"
                        className="font-semibold text-amber-600 dark:text-gold hover:underline"
                    >
                        support@thenexttrade.app
                    </a>
                    .
                </p>

                <div className="pt-4 border-t border-gray-200 dark:border-white/10">
                    <Link
                        href={signupBackHref}
                        className="text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center gap-1 transition-colors"
                    >
                        Use a different email <ArrowRight size={14} />
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default function VerifyEmailPage() {
    return (
        <Suspense
            fallback={
                <div className="flex h-screen items-center justify-center">
                    <div className="w-8 h-8 border-4 border-gold border-t-transparent rounded-full animate-spin"></div>
                </div>
            }
        >
            <VerifyEmailForm />
        </Suspense>
    );
}
