/**
 * Shared request parsing, coarse client metadata extraction, and best-effort
 * in-memory rate limiting for anonymous public analytics routes (`/api/click`
 * and `/api/view`).
 *
 * Why: avoids duplicating bounded JSON reading, User-Agent device mapping,
 * referrer host truncation, and per-instance limiter state across endpoints,
 * while guaranteeing no IP or persistent visitor identifier is ever stored.
 * @see docs/architecture.md
 */
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function readAnalyticsPayload(
  request: Request,
  maxBytes = 1_024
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
      if (size > maxBytes) {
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

interface LimiterOptions {
  windowMs?: number;
  maxPerWindow?: number;
  cleanupIntervalMs?: number;
  maxEntries?: number;
}

/** Creates an isolated, best-effort, in-memory, per-instance rate limiter. */
export function createMemoryRateLimiter(options: LimiterOptions = {}) {
  const windowMs = options.windowMs ?? 60_000;
  const maxPerWindow = options.maxPerWindow ?? 60;
  const cleanupIntervalMs = options.cleanupIntervalMs ?? 30_000;
  const maxEntries = options.maxEntries ?? 5_000;

  const hits = new Map<string, { count: number; reset: number }>();
  let nextCleanup = 0;

  return function isRateLimited(key: string): boolean {
    const now = Date.now();
    if (now >= nextCleanup) {
      for (const [seenKey, entry] of hits) {
        if (entry.reset <= now) hits.delete(seenKey);
      }
      nextCleanup = now + cleanupIntervalMs;
    }

    const entry = hits.get(key);
    if (!entry || entry.reset < now) {
      if (hits.size > maxEntries) hits.clear();
      hits.set(key, { count: 1, reset: now + windowMs });
      return false;
    }

    entry.count += 1;
    return entry.count > maxPerWindow;
  };
}

export function clientKeyFromRequest(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function deviceFrom(userAgent: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet/i.test(userAgent)) return "tablet";
  if (/mobi|android|iphone/i.test(userAgent)) return "mobile";
  return "desktop";
}

export function referrerHost(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    return new URL(value).hostname.slice(0, 253) || null;
  } catch {
    return null;
  }
}
