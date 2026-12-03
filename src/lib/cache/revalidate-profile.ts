/**
 * Triggers non-blocking on-demand ISR revalidation for the signed-in creator's
 * public profile after dashboard updates. Failures are swallowed so saving never breaks.
 */
export function triggerProfileRevalidation(): void {
  if (typeof window === "undefined") return;
  void fetch("/api/revalidate", { method: "POST" }).catch(() => {
    // ISR TTL (60s) still guarantees eventual consistency if network fails.
  });
}
