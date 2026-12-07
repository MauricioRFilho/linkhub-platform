"use client";

import { useState, type ReactNode } from "react";
import { useAnalytics } from "@/lib/hooks/useAnalytics";
import { useProfile } from "@/lib/hooks/useProfile";
import type {
  AnalyticsRange,
  BreakdownItem,
  DailyAnalyticsPoint,
} from "@/lib/analytics/aggregate";
import {
  BarChart3,
  Eye,
  MousePointerClick,
  TicketPercent,
  Percent,
  Calendar,
  Loader2,
  AlertCircle,
  Globe,
  Smartphone,
  Monitor,
  Tablet,
} from "lucide-react";

const RANGE_OPTIONS: { value: AnalyticsRange; label: string }[] = [
  { value: 7, label: "7d" },
  { value: 30, label: "30d" },
  { value: 90, label: "90d" },
  { value: null, label: "Tudo" },
];

const DEVICE_ICONS: Record<string, ReactNode> = {
  Mobile: <Smartphone className="w-3.5 h-3.5 text-sky-400 shrink-0" />,
  Desktop: <Monitor className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
  Tablet: <Tablet className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
};

function DailyAnalyticsChart({
  series,
  range,
}: {
  series: DailyAnalyticsPoint[];
  range: AnalyticsRange;
}) {
  const vbWidth = 720;
  const vbHeight = 220;
  const padLeft = 36;
  const padRight = 12;
  const padTop = 16;
  const padBottom = 28;
  const plotW = vbWidth - padLeft - padRight;
  const plotH = vbHeight - padTop - padBottom;
  const baseY = padTop + plotH;

  const rawMax = series.reduce(
    (max, point) => Math.max(max, point.views, point.clicks + point.copies),
    0
  );
  const yMax = Math.max(1, rawMax);
  const ticks = Array.from(new Set([0, Math.ceil(yMax / 2), yMax])).sort((a, b) => a - b);

  const count = Math.max(series.length, 1);
  const slotW = plotW / count;
  const groupW = Math.min(slotW * 0.72, 34);
  const barGap = count <= 7 ? 4 : 2;
  const barW = Math.max(2, (groupW - barGap) / 2);

  const hasAnyActivity = rawMax > 0;

  return (
    <div className="rounded-2xl bg-zinc-900/50 border border-zinc-800/80 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-white">Evolução Diária</h2>
          <p className="text-xs text-zinc-500">
            {range === 7 ? "Últimos 7 dias" : "Últimos 30 dias"} (UTC)
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-zinc-300">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-400 inline-block" />
            Visitas
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" />
            Interações (cliques + cópias)
          </span>
        </div>
      </div>

      <svg
        role="img"
        aria-label="Gráfico diário de visitas e interações"
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
        className="w-full h-52 overflow-visible"
      >
        {ticks.map((tick) => {
          const y = baseY - (tick / yMax) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={vbWidth - padRight}
                y2={y}
                stroke="rgba(63, 63, 70, 0.5)"
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-zinc-500 text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {series.map((point, index) => {
          const interactions = point.clicks + point.copies;
          const slotCenterX = padLeft + index * slotW + slotW / 2;
          const viewsX = slotCenterX - barGap / 2 - barW;
          const interX = slotCenterX + barGap / 2;

          const viewsH = point.views > 0 ? Math.max(3, (point.views / yMax) * plotH) : 2;
          const interH = interactions > 0 ? Math.max(3, (interactions / yMax) * plotH) : 2;

          const showLabel =
            series.length <= 7 ||
            index === 0 ||
            index === series.length - 1 ||
            (index % 5 === 0 && series.length - 1 - index >= 3);

          return (
            <g key={point.date}>
              <rect
                x={viewsX}
                y={baseY - viewsH}
                width={barW}
                height={viewsH}
                rx={2}
                fill={point.views > 0 ? "#38bdf8" : "rgba(63, 63, 70, 0.35)"}
              >
                <title>
                  {`${point.label} (${point.date}): ${point.views} ${
                    point.views === 1 ? "visita" : "visitas"
                  }`}
                </title>
              </rect>

              <rect
                x={interX}
                y={baseY - interH}
                width={barW}
                height={interH}
                rx={2}
                fill={interactions > 0 ? "#34d399" : "rgba(63, 63, 70, 0.35)"}
              >
                <title>
                  {`${point.label} (${point.date}): ${interactions} ${
                    interactions === 1 ? "interação" : "interações"
                  } (${point.clicks} cliques, ${point.copies} cópias)`}
                </title>
              </rect>

              {showLabel && (
                <text
                  x={slotCenterX}
                  y={vbHeight - 6}
                  textAnchor="middle"
                  className="fill-zinc-500 text-[10px]"
                >
                  {point.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {!hasAnyActivity && (
        <p className="text-center text-xs text-zinc-500 mt-2">
          Nenhuma visita ou interação registrada nos dias exibidos.
        </p>
      )}
    </div>
  );
}

function BreakdownCard({
  title,
  headerIcon,
  items,
  emptyMessage,
  barColorClass,
  renderItemIcon,
}: {
  title: string;
  headerIcon: ReactNode;
  items: BreakdownItem[];
  emptyMessage: string;
  barColorClass: string;
  renderItemIcon: (label: string) => ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-zinc-900/50 border border-zinc-800/80 p-6">
      <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
        {headerIcon}
        {title}
      </h2>

      {items.length === 0 ? (
        <p className="text-sm text-zinc-500 py-8 text-center">{emptyMessage}</p>
      ) : (
        <div className="space-y-3.5">
          {items.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-zinc-200 truncate min-w-0">
                  {renderItemIcon(item.label)}
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="text-xs text-zinc-400 shrink-0 tabular-nums">
                  <strong className="text-white font-semibold">
                    {item.count.toLocaleString("pt-BR")}
                  </strong>{" "}
                  ({item.percent}%)
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${barColorClass}`}
                  style={{ width: `${Math.max(item.percent, item.count > 0 ? 3 : 0)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AnalyticsDashboardPage() {
  const [range, setRange] = useState<AnalyticsRange>(30);
  const { summary, loading: statsLoading, error: statsError } = useAnalytics(range);
  const { data: profileData, loading: profileLoading } = useProfile();

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-zinc-400 animate-spin" />
      </div>
    );
  }

  const sectionsMap = new Map((profileData?.sections ?? []).map((s) => [s.id, s]));
  const ctrDisplay =
    summary.totalViews === 0
      ? "—"
      : `${summary.ctr.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

  return (
    <div className="max-w-4xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-400" />
            Analytics & Conversão
          </h1>
          <p className="text-zinc-400 text-sm max-w-2xl">
            Acompanhe visitas, cliques e cupons copiados. Visitas, cliques e cópias são registrados sem IP nem identificador persistente do visitante, com meta de retenção de 12 meses.
          </p>
        </div>

        <div
          role="group"
          aria-label="Período das métricas"
          className="inline-flex items-center gap-1 rounded-xl bg-zinc-900/80 border border-zinc-800 p-1"
        >
          {RANGE_OPTIONS.map((option) => {
            const active = range === option.value;
            return (
              <button
                key={option.label}
                type="button"
                aria-pressed={active}
                onClick={() => setRange(option.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    : "text-zinc-400 hover:text-white border border-transparent"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {statsError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {statsError}
        </div>
      )}

      {statsLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 text-zinc-400 animate-spin" />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800/80">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">Visitas</span>
                <Eye className="w-4 h-4 text-sky-400" />
              </div>
              <p className="text-3xl font-extrabold text-white">
                {summary.totalViews.toLocaleString("pt-BR")}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                {range === 7
                  ? "Visualizações da página nos últimos 7 dias"
                  : `${summary.last7dViews.toLocaleString("pt-BR")} nos últimos 7 dias`}
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800/80">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">Cliques</span>
                <MousePointerClick className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-3xl font-extrabold text-white">
                {summary.totalClicks.toLocaleString("pt-BR")}
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                {summary.last7dClicks.toLocaleString("pt-BR")} interações nos últimos 7 dias
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800/80">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">Cupons Copiados</span>
                <TicketPercent className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-3xl font-extrabold text-white">
                {summary.totalCopies.toLocaleString("pt-BR")}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Cópias diretas de cupons e contatos</p>
            </div>

            <div className="p-5 rounded-2xl bg-zinc-900/60 border border-zinc-800/80">
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-xs font-medium uppercase tracking-wider">CTR (%)</span>
                <Percent className="w-4 h-4 text-violet-400" />
              </div>
              <p className="text-3xl font-extrabold text-white">{ctrDisplay}</p>
              <p className="text-xs text-zinc-500 mt-1">
                {summary.totalViews === 0
                  ? "Sem visitas no período para calcular"
                  : `${summary.totalInteractions.toLocaleString("pt-BR")} interações / ${summary.totalViews.toLocaleString("pt-BR")} visitas`}
              </p>
            </div>
          </div>

          {/* Daily SVG Chart */}
          <DailyAnalyticsChart series={summary.dailySeries} range={range} />

          {/* Traffic Sources & Devices */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <BreakdownCard
              title="Principais Origens de Tráfego"
              headerIcon={<Globe className="w-4 h-4 text-sky-400" />}
              items={summary.topReferrers}
              emptyMessage="Nenhuma origem registrada neste período."
              barColorClass="bg-sky-400"
              renderItemIcon={() => <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
            />

            <BreakdownCard
              title="Dispositivos"
              headerIcon={<Smartphone className="w-4 h-4 text-emerald-400" />}
              items={summary.deviceBreakdown}
              emptyMessage="Nenhum dado de dispositivo neste período."
              barColorClass="bg-emerald-400"
              renderItemIcon={(label) =>
                DEVICE_ICONS[label] ?? <Monitor className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              }
            />
          </div>

          {/* Top Blocks Breakdown */}
          <div className="rounded-2xl bg-zinc-900/50 border border-zinc-800/80 p-6">
            <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-zinc-400" />
              Desempenho por Bloco
            </h2>

            {summary.topSections.length === 0 ? (
              <div className="text-center py-12 text-zinc-500 text-sm">
                Nenhum clique ou cópia registrado neste período. Compartilhe o link do seu perfil para começar a medir!
              </div>
            ) : (
              <div className="divide-y divide-zinc-800/60">
                {summary.topSections.map((item) => {
                  const sec = sectionsMap.get(item.sectionId);
                  const title = sec?.title ?? "Bloco removido ou arquivado";
                  const type = sec?.type ?? "item";

                  return (
                    <div key={item.sectionId} className="py-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-white truncate">{title}</p>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 capitalize shrink-0">
                              {type}
                            </span>
                          </div>
                          {sec?.subtitle && (
                            <p className="text-xs text-zinc-500 truncate mt-0.5">{sec.subtitle}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-5 shrink-0 text-right tabular-nums">
                          <div>
                            <span className="text-xs text-sky-400 font-semibold">{item.share}%</span>
                            <span className="text-[11px] text-zinc-500 block">participação</span>
                          </div>
                          <div>
                            <span className="text-xs text-amber-400 font-semibold">{item.copies}</span>
                            <span className="text-[11px] text-zinc-500 block">cópias</span>
                          </div>
                          <div>
                            <span className="text-xs text-zinc-300 font-semibold">{item.clicks}</span>
                            <span className="text-[11px] text-zinc-500 block">cliques</span>
                          </div>
                          <div className="min-w-[48px]">
                            <span className="text-sm text-emerald-400 font-bold">{item.total}</span>
                            <span className="text-[11px] text-zinc-500 block">total</span>
                          </div>
                        </div>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-zinc-800/80 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400/80 transition-all"
                          style={{ width: `${Math.max(item.share, item.total > 0 ? 3 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
