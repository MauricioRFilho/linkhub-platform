/**
 * Feature flag controlling public self-service signups.
 *
 * Why: defaults to open now that authentication uses Google OAuth exclusively
 * (avoiding Supabase built-in email rate limits), while remaining easy to pause via env var.
 * @see docs/auth-setup.md
 */
export function areSignupsOpen(): boolean {
  return process.env.NEXT_PUBLIC_SIGNUPS_OPEN !== "false";
}
