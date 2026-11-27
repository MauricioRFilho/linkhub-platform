import { createServiceClient } from "@/lib/supabase/service";

/**
 * Reduced click/copy tracking for public blocks.
 *
 * Event data is limited to section id, kind, referrer host and coarse device
 * class. The forwarded IP is used as a best-effort in-memory rate-limit key;
 * it is not included in the analytics table. The public Supabase key cannot
 * invoke the RPC directly.
 * @see supabase/migrations/20261007120000_dynamic_blocks.sql
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;
const MAX_BODY_BYTES = 1_024;
const CLEANUP_INTERVAL_MS = 30_000;
const hits = new Map<string, { count: number; reset: number }>();
let nextCleanup = 0;

async function readPayload(
  request: Request,
): Promise<{ payload: Record<string, unknown> } | { status: 400 | 413 }> {
  const reader = request.body?.getReader();
  if (!reader) return { status: 400 };

  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return { status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { status: 400 };
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return { status: 400 };
    }
    return { payload: payload as Record<string, unknown> };
  } catch {
    return { status: 400 };
  }
}

/** Best-effort, in-memory, per-instance limiter (never persisted). */
function rateLimited(key: string): boolean {
  const now = Date.now();
  if (now >= nextCleanup) {
    for (const [seenKey, entry] of hits) {
      if (entry.reset <= now) hits.delete(seenKey);
    }
    nextCleanup = now + CLEANUP_INTERVAL_MS;
  }

  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    if (hits.size > 5_000) hits.clear();
    hits.set(key, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

function deviceFrom(userAgent: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet/i.test(userAgent)) return "tablet";
  if (/mobi|android|iphone/i.test(userAgent)) return "mobile";
  return "desktop";
}

function referrerHost(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  try { return new URL(value).hostname.slice(0, 253) || null; } catch { return null; }
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(forwarded)) return new Response(null, { status: 429 });

  const bodyResult = await readPayload(request);
  if ("status" in bodyResult) return new Response(null, { status: bodyResult.status });
  const body = bodyResult.payload;

  const sectionId = body.sectionId;
  const kind = body.kind === undefined ? "click" : body.kind;
  if (typeof sectionId !== "string" || !UUID.test(sectionId)) return new Response(null, { status: 400 });
  if (kind !== "click" && kind !== "copy") return new Response(null, { status: 400 });

  const supabase = createServiceClient();
  const { error } = await supabase.rpc("track_click", {
    p_section: sectionId,
    p_kind: kind,
    p_referrer: referrerHost(body.referrer),
    p_device: deviceFrom(request.headers.get("user-agent") ?? ""),
  });

  return new Response(null, { status: error ? 422 : 204 });
}
