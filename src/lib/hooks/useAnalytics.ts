"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  aggregateAnalytics,
  EMPTY_ANALYTICS_SUMMARY,
  type AnalyticsClickRow,
  type AnalyticsRange,
  type AnalyticsSummary,
  type AnalyticsViewRow,
} from "@/lib/analytics/aggregate";

const DAY_MS = 86_400_000;
const ANALYTICS_ROW_LIMIT = 10_000;

function isMissingProfileViewsTable(error: { code?: string; message?: string }): boolean {
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const message = (error.message ?? "").toLowerCase();
  return (
    message.includes("schema cache") ||
    (message.includes("profile_views") &&
      (message.includes("does not exist") || message.includes("could not find") || message.includes("not found")))
  );
}

/**
 * Fetches anonymous profile view and block click/copy events for the
 * authenticated creator and aggregates them client-side by date range.
 *
 * Why: keeps dashboard queries scoped by `range` while gracefully degrading to
 * click-only metrics if `profile_views` has not been migrated yet.
 * @see src/lib/analytics/aggregate.ts
 */
export function useAnalytics(range: AnalyticsRange = null) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<AnalyticsSummary>(EMPTY_ANALYTICS_SUMMARY);

  const supabase = useMemo(() => createClient(), []);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Não autenticado");

      const now = new Date();
      const sinceIso = range !== null ? new Date(now.getTime() - range * DAY_MS).toISOString() : null;

      let clicksQuery = supabase
        .from("section_clicks")
        .select("section_id, kind, referrer_host, device, created_at")
        .eq("profile_id", user.id)
        .order("created_at", { ascending: false })
        .limit(ANALYTICS_ROW_LIMIT);

      let viewsQuery = supabase
        .from("profile_views")
        .select("referrer_host, device, created_at")
        .eq("profile_id", user.id)
        .order("created_at", { ascending: false })
        .limit(ANALYTICS_ROW_LIMIT);

      if (sinceIso) {
        clicksQuery = clicksQuery.gte("created_at", sinceIso);
        viewsQuery = viewsQuery.gte("created_at", sinceIso);
      }

      const [clicksRes, viewsRes] = await Promise.all([clicksQuery, viewsQuery]);

      if (clicksRes.error) throw clicksRes.error;

      let views: AnalyticsViewRow[] = [];
      if (viewsRes.error) {
        if (!isMissingProfileViewsTable(viewsRes.error)) {
          throw viewsRes.error;
        }
      } else {
        views = (viewsRes.data as AnalyticsViewRow[]) ?? [];
      }

      const clicks = (clicksRes.data as AnalyticsClickRow[]) ?? [];
      setSummary(aggregateAnalytics(views, clicks, { rangeDays: range, now }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar estatísticas");
    } finally {
      setLoading(false);
    }
  }, [range, supabase]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchStats(); }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchStats]);

  return { loading, error, summary, refetch: fetchStats };
}
