/**
 * Triggers non-blocking on-demand ISR revalidation for the signed-in creator's
 * public profile after dashboard updates.
 *
 * Why: passing `previousUsername` when a creator renames their handle clears
 * the cached route for the old username alongside the new one. Failures are
 * swallowed so saving never breaks.
 */
export function triggerProfileRevalidation(previousUsername?: string): void {
  if (typeof window === "undefined") return;
  const init: RequestInit = previousUsername
    ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ previousUsername }),
      }
    : { method: "POST" };

  void fetch("/api/revalidate", init).catch(() => {
    // ISR TTL (60s) still guarantees eventual consistency if network fails.
  });
}
