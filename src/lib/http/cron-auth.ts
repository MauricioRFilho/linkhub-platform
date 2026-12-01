import { timingSafeEqual } from "node:crypto";

/**
 * Validates a Bearer token against a server secret using constant-time comparison.
 * Why: cron endpoints bypass user sessions and rely solely on `CRON_SECRET`
 * injected by the scheduler, so timing leaks and empty secrets must be rejected.
 * @see docs/contracts.md
 */
export function hasValidBearerSecret(request: Request, secret: string | undefined): boolean {
  if (!secret) return false;

  const authorization = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!authorization.startsWith(prefix)) return false;

  const received = Buffer.from(authorization.slice(prefix.length));
  const expected = Buffer.from(secret);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
