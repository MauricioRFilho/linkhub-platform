import type { CookieOptions } from "@supabase/ssr";

/**
 * Shared settings for the Supabase Auth session cookies.
 * HttpOnly is intentionally omitted because the browser Supabase client must
 * read and refresh its session. Secure is enabled on HTTPS deployments.
 */
export const SUPABASE_COOKIE_OPTIONS: CookieOptions = {
  path: "/",
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
};
