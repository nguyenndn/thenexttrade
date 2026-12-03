import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { Logo } from "@/components/ui/Logo";

export default function AuthCodeErrorPage() {
    return (
        <div className="w-full max-w-[480px] mx-auto bg-white dark:bg-[#1E2028] p-5 sm:p-8 rounded-xl border border-gray-200 dark:border-white/10 shadow-sm transition-colors duration-300">
            <div className="flex justify-center mb-6">
                <Logo />
            </div>

            <div className="text-center">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-500/15 border border-red-200 dark:border-red-500/20 rounded-lg flex items-center justify-center mx-auto mb-6">
                    <AlertTriangle className="text-red-500" size={28} />
                </div>

                <h1 className="text-2xl font-black mb-2 text-slate-900 dark:text-white">
                    Authentication Error
                </h1>
                <p className="text-slate-600 dark:text-slate-300 text-sm mb-8 leading-relaxed">
                    The link you used is invalid or has expired.
                    <br />
                    Please try again or request a new link.
                </p>

                <div className="flex flex-col gap-3">
                    <Link
                        href="/auth/forgot-password"
                        className={buttonVariants({
                            variant: "primary",
                            size: "smd",
                            className:
                                "w-full h-auto min-h-9 py-2 bg-gold hover:bg-amber-600 !text-white font-bold rounded-lg text-center shadow-md shadow-amber-500/20",
                        })}
                    >
                        Try Resetting Password Again
                    </Link>
                    <Link
                        href="/auth/login"
                        className={buttonVariants({
                            variant: "outline",
                            size: "smd",
                            className:
                                "w-full h-auto min-h-9 py-2 bg-gray-50/80 dark:bg-[#151925] border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5 text-slate-700 dark:text-white font-bold rounded-lg text-center",
                        })}
                    >
                        Back to Login
                    </Link>
                </div>
            </div>
        </div>
    );
}
