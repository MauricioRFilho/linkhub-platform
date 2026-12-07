/**
 * Fire-and-forget client analytics helpers (`sendBeacon` with `fetch` fallback).
 *
 * Why: preserves outbound navigation without blocking the visitor while
 * stripping referrer paths and query parameters down to the origin before leaving
 * the browser, minimizing data sent to `/api/click` and `/api/view`.
 * @see src/app/api/click/route.ts
 * @see src/app/api/view/route.ts
 */

function getReferrerOrigin(): string | null {
  if (typeof document === "undefined" || !document.referrer) return null;
  try {
    const url = new URL(document.referrer);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.origin;
    }
  } catch {
    /* omit invalid referrers */
  }
  return null;
}

function sendBeaconOrFetch(endpoint: string, body: Record<string, unknown>): void {
  if (typeof window === "undefined") return;

  const payload = JSON.stringify(body);
  try {
    const blob = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon?.(endpoint, blob)) return;
  } catch {
    /* fall through to fetch */
  }

  void fetch(endpoint, {
    method: "POST",
    body: payload,
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  }).catch(() => undefined);
}

/**
 * Tracks a public block click or coupon/contact copy event asynchronously.
 *
 * Why: uses `sendBeacon` / `keepalive` so external link clicks are never delayed.
 */
export function trackBlock(sectionId: string, kind: "click" | "copy" = "click"): void {
  if (typeof window === "undefined") return;
  sendBeaconOrFetch("/api/click", {
    sectionId,
    kind,
    referrer: getReferrerOrigin(),
  });
}

/**
 * Tracks a public profile page view asynchronously.
 *
 * Why: pairs profile visits with block interactions for CTR metrics without
 * storing visitor IPs or persistent client identifiers.
 */
export function trackProfileView(profileId: string): void {
  if (typeof window === "undefined") return;
  sendBeaconOrFetch("/api/view", {
    profileId,
    referrer: getReferrerOrigin(),
  });
}
