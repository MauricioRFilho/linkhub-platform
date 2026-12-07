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
 * Reduced click/copy tracking for public blocks.
 *
 * Why: keeps public tracking behind a server endpoint that validates input,
 * truncates referrers, and enforces best-effort rate limiting without storing
 * visitor IPs or invoking privileged RPCs with the public browser key.
 * @see supabase/migrations/20261007120000_dynamic_blocks.sql
 * @see supabase/migrations/20261124120000_secure_analytics_rpc.sql
 */
const isRateLimited = createMemoryRateLimiter({
  windowMs: 60_000,
  maxPerWindow: 60,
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

  const sectionId = body.sectionId;
  const kind = body.kind === undefined ? "click" : body.kind;
  if (typeof sectionId !== "string" || !UUID_REGEX.test(sectionId)) {
    return new Response(null, { status: 400 });
  }
  if (kind !== "click" && kind !== "copy") {
    return new Response(null, { status: 400 });
  }

  const supabase = createServiceClient();
  const { error } = await supabase.rpc("track_click", {
    p_section: sectionId,
    p_kind: kind,
    p_referrer: referrerHost(body.referrer),
    p_device: deviceFrom(request.headers.get("user-agent") ?? ""),
  });

  return new Response(null, { status: error ? 422 : 204 });
}
