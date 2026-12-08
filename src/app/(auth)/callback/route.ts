import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSafeRedirectPath } from "@/lib/utils/auth-redirect";
import { areSignupsOpen } from "@/lib/account/signups";
import { getRequestOrigin } from "@/lib/http/request-security";
import { isPlatformHost, parsePlatformHosts } from "@/lib/domains/hostname";
import { getPlatformOrigin } from "@/lib/utils/app-url";

/**
 * OAuth callback handler.
 * Exchanges the auth code for a session after Google OAuth.
 * @see https://supabase.com/docs/guides/auth/server-side/nextjs
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const candidateOrigin = getRequestOrigin(request);
  const candidateHostname = new URL(candidateOrigin).hostname.toLowerCase();
  const origin =
    candidateHostname && isPlatformHost(candidateHostname, parsePlatformHosts(process.env.PLATFORM_HOSTS))
      ? candidateOrigin
      : getPlatformOrigin();
  const code = searchParams.get("code");
  const next = getSafeRedirectPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Check if user has a profile (onboarding complete)
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("id")
          .eq("id", user.id)
          .single();

        // Enforce signup gate before sending new OAuth accounts to onboarding
        if (!profile) {
          if (!areSignupsOpen()) {
            await supabase.auth.signOut();
            return NextResponse.redirect(`${origin}/login?error=signups_closed`);
          }
          return NextResponse.redirect(`${origin}/register`);
        }
      }

      return NextResponse.redirect(new URL(next, origin));
    }
  }

  // Auth code exchange failed — redirect to login with error
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
