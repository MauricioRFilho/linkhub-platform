/**
 * Feature flag controlling public self-service signups.
 *
 * Why: blocks external user creation via Magic Link until custom SMTP (Resend),
 * Google OAuth, and formal legal controller details are configured in production,
 * allowing launch activation purely via environment variable.
 * @see docs/auth-setup.md
 */
export function areSignupsOpen(): boolean {
  return process.env.NEXT_PUBLIC_SIGNUPS_OPEN === "true";
}
