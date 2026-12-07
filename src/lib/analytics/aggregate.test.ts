import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateAnalytics,
  EMPTY_ANALYTICS_SUMMARY,
  type AnalyticsClickRow,
  type AnalyticsViewRow,
} from "./aggregate.ts";

const NOW = new Date("2026-12-04T15:00:00.000Z");

test("computes totalViews, totalClicks, totalCopies, and CTR (with zero-view guard)", () => {
  const views: AnalyticsViewRow[] = Array.from({ length: 8 }, (_, index) => ({
    referrer_host: "instagram.com",
    device: "mobile",
    created_at: `2026-12-04T1${index % 5}:00:00.000Z`,
  }));

  const clicks: AnalyticsClickRow[] = [
    { section_id: "sec-1", kind: "click", referrer_host: "instagram.com", device: "mobile", created_at: "2026-12-04T12:00:00.000Z" },
    { section_id: "sec-1", kind: "click", referrer_host: "instagram.com", device: "mobile", created_at: "2026-12-04T13:00:00.000Z" },
    { section_id: "sec-2", kind: "copy", referrer_host: "instagram.com", device: "desktop", created_at: "2026-12-04T14:00:00.000Z" },
  ];

  const withViews = aggregateAnalytics(views, clicks, { now: NOW });
  assert.equal(withViews.totalViews, 8);
  assert.equal(withViews.totalClicks, 2);
  assert.equal(withViews.totalCopies, 1);
  assert.equal(withViews.totalInteractions, 3);
  assert.equal(withViews.ctr, 37.5);

  const withoutViews = aggregateAnalytics([], clicks, { now: NOW });
  assert.equal(withoutViews.totalViews, 0);
  assert.equal(withoutViews.totalClicks, 2);
  assert.equal(withoutViews.totalCopies, 1);
  assert.equal(withoutViews.ctr, 0);
  assert.equal(EMPTY_ANALYTICS_SUMMARY.ctr, 0);
});

test("fills dailySeries buckets for rangeDays 7 and 30 and excludes out-of-range events", () => {
  const views: AnalyticsViewRow[] = [
    { referrer_host: null, device: "desktop", created_at: "2026-11-20T10:00:00.000Z" },
    { referrer_host: null, device: "desktop", created_at: "2026-12-01T10:00:00.000Z" },
    { referrer_host: null, device: "mobile", created_at: "2026-12-04T10:00:00.000Z" },
  ];
  const clicks: AnalyticsClickRow[] = [
    { section_id: "sec-1", kind: "click", referrer_host: null, device: "desktop", created_at: "2026-11-20T11:00:00.000Z" },
    { section_id: "sec-1", kind: "copy", referrer_host: null, device: "mobile", created_at: "2026-12-04T11:00:00.000Z" },
  ];

  const range7 = aggregateAnalytics(views, clicks, { rangeDays: 7, now: NOW });
  assert.equal(range7.dailySeries.length, 7);
  assert.equal(range7.dailySeries[0]?.date, "2026-11-28");
  assert.equal(range7.dailySeries[0]?.label, "28/11");
  assert.equal(range7.dailySeries[6]?.date, "2026-12-04");
  assert.equal(range7.dailySeries[6]?.label, "04/12");
  assert.equal(range7.totalViews, 2);
  assert.equal(range7.totalCopies, 1);
  assert.equal(range7.totalClicks, 0);
  assert.deepEqual(range7.dailySeries.find((p) => p.date === "2026-12-02"), {
    date: "2026-12-02",
    label: "02/12",
    views: 0,
    clicks: 0,
    copies: 0,
  });
  assert.deepEqual(range7.dailySeries.find((p) => p.date === "2026-12-04"), {
    date: "2026-12-04",
    label: "04/12",
    views: 1,
    clicks: 0,
    copies: 1,
  });

  const range30 = aggregateAnalytics(views, clicks, { rangeDays: 30, now: NOW });
  assert.equal(range30.dailySeries.length, 30);
  assert.equal(range30.dailySeries[0]?.date, "2026-11-05");
  assert.equal(range30.dailySeries[29]?.date, "2026-12-04");
  assert.equal(range30.totalViews, 3);
  assert.equal(range30.totalClicks, 1);
  assert.equal(range30.dailySeries.find((p) => p.date === "2026-11-20")?.views, 1);
  assert.equal(range30.dailySeries.find((p) => p.date === "2026-11-20")?.clicks, 1);
});

test("normalizes null referrer_host to 'Acesso direto', sorts sources, and falls back to clicks when views is empty", () => {
  const views: AnalyticsViewRow[] = [
    { referrer_host: null, device: "mobile", created_at: "2026-12-04T10:00:00.000Z" },
    { referrer_host: "  ", device: "mobile", created_at: "2026-12-04T10:05:00.000Z" },
    { referrer_host: "instagram.com", device: "mobile", created_at: "2026-12-04T10:10:00.000Z" },
    { referrer_host: "instagram.com", device: "desktop", created_at: "2026-12-04T10:15:00.000Z" },
    { referrer_host: "instagram.com", device: "tablet", created_at: "2026-12-04T10:20:00.000Z" },
    { referrer_host: "tiktok.com", device: "mobile", created_at: "2026-12-04T10:25:00.000Z" },
  ];

  const summary = aggregateAnalytics(views, [], { now: NOW });
  assert.deepEqual(summary.topReferrers, [
    { label: "instagram.com", count: 3, percent: 50 },
    { label: "Acesso direto", count: 2, percent: 33 },
    { label: "tiktok.com", count: 1, percent: 17 },
  ]);

  const clicksOnly: AnalyticsClickRow[] = [
    { section_id: "sec-1", kind: "click", referrer_host: null, device: "desktop", created_at: "2026-12-04T12:00:00.000Z" },
    { section_id: "sec-1", kind: "click", referrer_host: "youtube.com", device: "mobile", created_at: "2026-12-04T12:10:00.000Z" },
    { section_id: "sec-1", kind: "copy", referrer_host: "youtube.com", device: "mobile", created_at: "2026-12-04T12:20:00.000Z" },
  ];

  const fallback = aggregateAnalytics([], clicksOnly, { now: NOW });
  assert.deepEqual(fallback.topReferrers, [
    { label: "youtube.com", count: 2, percent: 67 },
    { label: "Acesso direto", count: 1, percent: 33 },
  ]);
  assert.deepEqual(fallback.deviceBreakdown, [
    { label: "Mobile", count: 2, percent: 67 },
    { label: "Desktop", count: 1, percent: 33 },
  ]);
});

test("aggregates deviceBreakdown and topSections with share and last7d counts", () => {
  const views: AnalyticsViewRow[] = [
    { referrer_host: "instagram.com", device: "mobile", created_at: "2026-12-04T09:00:00.000Z" },
    { referrer_host: "instagram.com", device: "mobile", created_at: "2026-12-04T09:05:00.000Z" },
    { referrer_host: "google.com", device: "desktop", created_at: "2026-12-04T09:10:00.000Z" },
    { referrer_host: "google.com", device: "tablet", created_at: "2026-12-04T09:15:00.000Z" },
    { referrer_host: null, device: null, created_at: "2026-12-04T09:20:00.000Z" },
  ];

  const clicks: AnalyticsClickRow[] = [
    { section_id: "sec-a", kind: "click", referrer_host: null, device: "mobile", created_at: "2026-12-04T10:00:00.000Z" },
    { section_id: "sec-a", kind: "copy", referrer_host: null, device: "mobile", created_at: "2026-12-03T10:00:00.000Z" },
    { section_id: "sec-a", kind: "click", referrer_host: null, device: "mobile", created_at: "2026-11-10T10:00:00.000Z" },
    { section_id: "sec-b", kind: "click", referrer_host: null, device: "desktop", created_at: "2026-12-04T11:00:00.000Z" },
  ];

  const summary = aggregateAnalytics(views, clicks, { rangeDays: null, now: NOW });

  assert.deepEqual(summary.deviceBreakdown, [
    { label: "Mobile", count: 2, percent: 50 },
    { label: "Desktop", count: 1, percent: 25 },
    { label: "Tablet", count: 1, percent: 25 },
  ]);

  assert.equal(summary.last7dViews, 5);
  assert.equal(summary.last7dClicks, 3);
  assert.deepEqual(summary.topSections, [
    {
      sectionId: "sec-a",
      total: 3,
      clicks: 2,
      copies: 1,
      last7d: 2,
      share: 75,
    },
    {
      sectionId: "sec-b",
      total: 1,
      clicks: 1,
      copies: 0,
      last7d: 1,
      share: 25,
    },
  ]);
  assert.deepEqual(summary.statsBySection["sec-a"], {
    totalClicks: 2,
    totalCopies: 1,
    last7d: 2,
  });
});
