import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { buildInitialEmailPreferences } from "@/lib/email/preferences";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { notifyAdminsOfNewUser } from "@/lib/admin/admin-notification.server";
import { notifyUserOfProTrialStarted } from "@/lib/pro-trial-notifications.server";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get("code");

    // if "next" is in param, use it as the redirect URL
    const rawNext = searchParams.get("next") ?? "/dashboard";

    // Strict open redirect protection via shared helper + embedded scheme check:
    const hasEmbeddedScheme =
        rawNext.startsWith("/") &&
        /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawNext.slice(1));
    const next = hasEmbeddedScheme
        ? "/dashboard"
        : sanitizeNextPath(rawNext, "/dashboard", {
              allowAuthPaths: ["/auth/update-password"],
          });

    if (code) {
        const supabase = await createClient();
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);

        if (!error) {
            if (data?.user) {
                const authUser = data.user;
                const metaName = (
                    authUser.user_metadata?.full_name ||
                    authUser.user_metadata?.name ||
                    ""
                ).trim();
                const confirmedAt = authUser.email_confirmed_at
                    ? new Date(authUser.email_confirmed_at)
                    : new Date();

                try {
                    const existingUser = await prisma.user.findUnique({
                        where: { id: authUser.id },
                        select: { id: true, name: true },
                    });
                    const conflictingEmailUser = authUser.email
                        ? await prisma.user.findUnique({
                              where: { email: authUser.email },
                              select: { id: true },
                          })
                        : null;
                    const canSetEmail =
                        Boolean(authUser.email) &&
                        (!conflictingEmailUser ||
                            conflictingEmailUser.id === authUser.id);

                    const marketingOptIn =
                        typeof authUser.user_metadata?.marketing_opt_in ===
                        "boolean"
                            ? authUser.user_metadata.marketing_opt_in
                            : undefined;

                    const isBrandNewUser = !existingUser;
                    await prisma.user.upsert({
                        where: { id: authUser.id },
                        update: {
                            ...(canSetEmail ? { email: authUser.email } : {}),
                            ...(!existingUser?.name && metaName
                                ? { name: metaName }
                                : {}),
                            emailVerified: confirmedAt,
                        },
                        create: {
                            id: authUser.id,
                            email: canSetEmail ? authUser.email : null,
                            name: metaName,
                            emailVerified: confirmedAt,
                            image: authUser.user_metadata?.avatar_url || null,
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
                    if (isBrandNewUser) {
                        await notifyAdminsOfNewUser({
                            userId: authUser.id,
                            email: canSetEmail ? authUser.email : null,
                            name: metaName || null,
                            source: "Magic Link",
                        });
                        await notifyUserOfProTrialStarted(authUser.id);
                    }
                } catch (upsertErr) {
                    console.error(
                        "Auth Callback User Upsert Error:",
                        upsertErr
                    );
                }
            }

            // Check if this was a password recovery request
            const isRecovery = next.includes("update-password");

            const isLocalEnv = process.env.NODE_ENV === "development";

            if (isLocalEnv) {
                return NextResponse.redirect(`${origin}${next}`);
            } else {
                // In production, use the trusted NEXT_PUBLIC_APP_URL to construct the redirect destination
                const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;
                return NextResponse.redirect(`${appUrl}${next}`);
            }
        } else {
            console.error("Auth Callback Error:", error.message);
        }
    }

    // return the user to an error page with instructions
    return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
