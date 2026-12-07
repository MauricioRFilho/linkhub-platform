import {
  UUID_REGEX,
  clientKeyFromRequest,
  createMemoryRateLimiter,
  deviceFrom,
  readAnalyticsPayload,
  referrerHost,
} from "@/lib/analytics/event-request";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Privacy-minimized profile view tracking for public pages.
 *
 * Why: records only profile id, truncated referrer hostname, and coarse device
 * class (mobile/tablet/desktop) via a service-role RPC so creators can compute
 * CTR and traffic sources without storing visitor IPs or persistent visitor
 * identifiers in `profile_views`. The forwarded IP is only held transiently in
 * memory for best-effort rate limiting.
 * @see supabase/migrations/20261204200000_profile_views_and_media.sql
 */
const isRateLimited = createMemoryRateLimiter({
  windowMs: 60_000,
  maxPerWindow: 30,
  cleanupIntervalMs: 30_000,
});

export async function POST(request: Request) {
  if (isRateLimited(clientKeyFromRequest(request))) {
    return new Response(null, { status: 429 });
  }

  const bodyResult = await readAnalyticsPayload(request, 1_024);
  if ("status" in bodyResult) {
    return new Response(null, { status: bodyResult.status });
  }
  const body = bodyResult.payload;

  if (typeof body.profileId !== "string" || !UUID_REGEX.test(body.profileId)) {
    return new Response(null, { status: 400 });
  }

  const { error } = await createServiceClient().rpc("track_profile_view", {
    p_profile: body.profileId,
    p_referrer: referrerHost(body.referrer),
    p_device: deviceFrom(request.headers.get("user-agent") ?? ""),
  });

  return new Response(null, { status: error ? 422 : 204 });
}
