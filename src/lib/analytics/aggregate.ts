/**
 * Pure analytics aggregation for creator dashboards (views, clicks, copies,
 * CTR, daily series, traffic sources, and coarse device breakdown).
 *
 * Why: keeps aggregation deterministic and directly unit-testable under Node
 * without database or browser dependencies.
 */
export type AnalyticsRange = 7 | 30 | 90 | null;

export interface AnalyticsViewRow {
  referrer_host: string | null;
  device: "mobile" | "desktop" | "tablet" | null;
  created_at: string;
}

export interface AnalyticsClickRow {
  section_id: string;
  kind: "click" | "copy";
  referrer_host: string | null;
  device: "mobile" | "desktop" | "tablet" | null;
  created_at: string;
}

export interface DailyAnalyticsPoint {
  date: string;
  label: string;
  views: number;
  clicks: number;
  copies: number;
}

export interface BreakdownItem {
  label: string;
  count: number;
  percent: number;
}

export interface AnalyticsSummary {
  totalViews: number;
  totalClicks: number;
  totalCopies: number;
  totalInteractions: number;
  ctr: number;
  last7dViews: number;
  last7dClicks: number;
  dailySeries: DailyAnalyticsPoint[];
  topReferrers: BreakdownItem[];
  deviceBreakdown: BreakdownItem[];
  statsBySection: Record<string, { totalClicks: number; totalCopies: number; last7d: number }>;
  topSections: {
    sectionId: string;
    total: number;
    clicks: number;
    copies: number;
    last7d: number;
    share: number;
  }[];
}

export const EMPTY_ANALYTICS_SUMMARY: AnalyticsSummary = {
  totalViews: 0,
  totalClicks: 0,
  totalCopies: 0,
  totalInteractions: 0,
  ctr: 0,
  last7dViews: 0,
  last7dClicks: 0,
  dailySeries: [],
  topReferrers: [],
  deviceBreakdown: [],
  statsBySection: {},
  topSections: [],
};

const DAY_MS = 86_400_000;
const DEVICE_LABELS: Record<"mobile" | "desktop" | "tablet", string> = {
  mobile: "Mobile",
  desktop: "Desktop",
  tablet: "Tablet",
};

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatDayLabel(dayKey: string): string {
  return `${dayKey.slice(8, 10)}/${dayKey.slice(5, 7)}`;
}

function buildBreakdown(counts: Map<string, number>, limit?: number): BreakdownItem[] {
  let total = 0;
  for (const value of counts.values()) total += value;
  if (total === 0) return [];

  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit ?? counts.size);

  return sorted.map(([label, count]) => ({
    label,
    count,
    percent: Math.round((count / total) * 100),
  }));
}

export function aggregateAnalytics(
  views: AnalyticsViewRow[],
  clicks: AnalyticsClickRow[],
  options: { rangeDays?: AnalyticsRange; now?: Date } = {}
): AnalyticsSummary {
  const now = options.now ?? new Date();
  const rangeDays = options.rangeDays ?? null;
  const cutoffMs = rangeDays !== null ? now.getTime() - rangeDays * DAY_MS : null;
  const last7dCutoffMs = now.getTime() - 7 * DAY_MS;

  const filteredViews = views.filter((row) => {
    const ts = Date.parse(row.created_at);
    return !Number.isNaN(ts) && (cutoffMs === null || ts >= cutoffMs);
  });

  const filteredClicks = clicks.filter((row) => {
    const ts = Date.parse(row.created_at);
    return !Number.isNaN(ts) && (cutoffMs === null || ts >= cutoffMs);
  });

  const seriesDays = rangeDays === 7 ? 7 : 30;
  const seriesMap = new Map<string, DailyAnalyticsPoint>();
  const endUtcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let offset = seriesDays - 1; offset >= 0; offset -= 1) {
    const dayKey = toDayKey(new Date(endUtcMidnight - offset * DAY_MS));
    seriesMap.set(dayKey, {
      date: dayKey,
      label: formatDayLabel(dayKey),
      views: 0,
      clicks: 0,
      copies: 0,
    });
  }

  let totalViews = 0;
  let last7dViews = 0;
  for (const row of filteredViews) {
    totalViews += 1;
    const ts = Date.parse(row.created_at);
    if (ts >= last7dCutoffMs) last7dViews += 1;
    const point = seriesMap.get(toDayKey(new Date(ts)));
    if (point) point.views += 1;
  }

  const statsBySection: AnalyticsSummary["statsBySection"] = {};
  let totalClicks = 0;
  let totalCopies = 0;
  let last7dClicks = 0;

  for (const row of filteredClicks) {
    if (!statsBySection[row.section_id]) {
      statsBySection[row.section_id] = { totalClicks: 0, totalCopies: 0, last7d: 0 };
    }
    if (row.kind === "click") {
      statsBySection[row.section_id].totalClicks += 1;
      totalClicks += 1;
    } else if (row.kind === "copy") {
      statsBySection[row.section_id].totalCopies += 1;
      totalCopies += 1;
    }

    const ts = Date.parse(row.created_at);
    if (ts >= last7dCutoffMs) {
      statsBySection[row.section_id].last7d += 1;
      last7dClicks += 1;
    }

    const point = seriesMap.get(toDayKey(new Date(ts)));
    if (point) {
      if (row.kind === "copy") point.copies += 1;
      else point.clicks += 1;
    }
  }

  const totalInteractions = totalClicks + totalCopies;
  const ctr = totalViews > 0 ? Math.round((totalInteractions / totalViews) * 1000) / 10 : 0;

  const sourceEvents: { referrer_host: string | null; device: "mobile" | "desktop" | "tablet" | null }[] =
    filteredViews.length > 0 ? filteredViews : filteredClicks;

  const referrerCounts = new Map<string, number>();
  const deviceCounts = new Map<string, number>();
  for (const ev of sourceEvents) {
    const host = ev.referrer_host?.trim() || "Acesso direto";
    referrerCounts.set(host, (referrerCounts.get(host) ?? 0) + 1);

    if (ev.device && DEVICE_LABELS[ev.device]) {
      const label = DEVICE_LABELS[ev.device];
      deviceCounts.set(label, (deviceCounts.get(label) ?? 0) + 1);
    }
  }

  const topSections = Object.entries(statsBySection)
    .map(([sectionId, stat]) => {
      const total = stat.totalClicks + stat.totalCopies;
      return {
        sectionId,
        total,
        clicks: stat.totalClicks,
        copies: stat.totalCopies,
        last7d: stat.last7d,
        share: totalInteractions > 0 ? Math.round((total / totalInteractions) * 100) : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  return {
    totalViews,
    totalClicks,
    totalCopies,
    totalInteractions,
    ctr,
    last7dViews,
    last7dClicks,
    dailySeries: Array.from(seriesMap.values()),
    topReferrers: buildBreakdown(referrerCounts, 6),
    deviceBreakdown: buildBreakdown(deviceCounts),
    statsBySection,
    topSections,
  };
}
