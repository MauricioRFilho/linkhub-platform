"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useProfile } from "@/lib/hooks/useProfile";
import { useAnalytics } from "@/lib/hooks/useAnalytics";
import { getPlatformOrigin } from "@/lib/utils/app-url";
import { scheduleStatus } from "@/lib/blocks/schedule";
import {
  Link2,
  Eye,
  MousePointerClick,
  TrendingUp,
  Layers,
  Copy,
  Check,
  Share2,
  ExternalLink,
  CheckCircle2,
  Circle,
  Palette,
  BarChart3,
  User,
  ArrowRight,
  Loader2,
} from "lucide-react";

/**
 * Copies text to the browser clipboard with a fallback for contexts where
 * `navigator.clipboard` is unavailable.
 *
 * Why: ensures the "Copiar link" and share-fallback actions stay reliable on
 * mobile webviews and embedded browsers.
 */
async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy selection-based copy.
    }
  }

  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

export default function DashboardPage() {
  const { data, loading, error } = useProfile();
  const {
    summary: analytics,
    loading: analyticsLoading,
    error: analyticsError,
  } = useAnalytics(7);

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-zinc-400 animate-spin" />
      </div>
    );
  }

  if (!data) {
    return error ? <p role="alert" className="text-sm text-red-400">{error}</p> : null;
  }

  const { profile, socials, sections, theme } = data;
  const publicPath = `/@${profile.username}`;
  const publicUrl = `${getPlatformOrigin()}${publicPath}`;
  const liveCount = sections.filter((section) => scheduleStatus(section) === "live").length;

  async function handleCopy() {
    const ok = await copyToClipboard(publicUrl);
    if (!ok) return;

    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  }

  async function handleShare() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: profile.display_name,
          text: profile.bio || `Confira os links de ${profile.display_name}`,
          url: publicUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }

    await handleCopy();
  }

  const kpis = [
    {
      label: "Visitas (7d)",
      value: analyticsLoading ? "—" : analyticsError ? "—" : analytics.last7dViews,
      icon: Eye,
      colorClass: "bg-emerald-500/10 text-emerald-400",
    },
    {
      label: "Interações (7d)",
      value: analyticsLoading ? "—" : analyticsError ? "—" : analytics.last7dClicks,
      icon: MousePointerClick,
      colorClass: "bg-sky-500/10 text-sky-400",
    },
    {
      label: "Taxa de cliques",
      value: analyticsLoading ? "—" : analyticsError ? "—" : `${analytics.ctr}%`,
      icon: TrendingUp,
      colorClass: "bg-violet-500/10 text-violet-400",
    },
    {
      label: "Blocos no ar",
      value: liveCount,
      total: sections.length,
      icon: Layers,
      colorClass: "bg-amber-500/10 text-amber-400",
    },
  ];

  const checklist = [
    {
      id: "profile",
      label: "Foto e bio preenchidos",
      description: "Adicione sua foto de perfil e uma bio curta para apresentar seu trabalho.",
      done: Boolean(profile.avatar_url && profile.bio),
      href: "/dashboard/profile",
    },
    {
      id: "socials",
      label: "Rede social conectada",
      description: "Conecte pelo menos um canal social para facilitar a descoberta.",
      done: socials.length > 0,
      href: "/dashboard/profile",
    },
    {
      id: "blocks",
      label: "Pelo menos 1 bloco publicado",
      description: "Publique um link, produto, cupom, vídeo ou canal na sua página.",
      done: sections.some((section) => scheduleStatus(section) === "live"),
      href: "/dashboard/links",
    },
    {
      id: "theme",
      label: "Visual personalizado",
      description: "Escolha um template, cor de destaque ou modo visual com a sua identidade.",
      done:
        theme.template !== "classic" ||
        theme.accent_color.toLowerCase() !== "#10b981" ||
        theme.style !== "dark",
      href: "/dashboard/theme",
    },
  ];

  const completedCount = checklist.filter((item) => item.done).length;

  const shortcuts = [
    {
      href: "/dashboard/links",
      label: "Conteúdo & Blocos",
      description: "Gerencie links, produtos, cupons, vídeos e painéis.",
      icon: Link2,
      colorClass: "bg-emerald-500/10 text-emerald-400",
    },
    {
      href: "/dashboard/analytics",
      label: "Analytics",
      description: "Acompanhe visitas, cliques e origens de tráfego.",
      icon: BarChart3,
      colorClass: "bg-sky-500/10 text-sky-400",
    },
    {
      href: "/dashboard/theme",
      label: "Aparência & Tema",
      description: "Ajuste template, cor de destaque e modo claro/escuro.",
      icon: Palette,
      colorClass: "bg-violet-500/10 text-violet-400",
    },
    {
      href: "/dashboard/profile",
      label: "Perfil & Redes",
      description: "Edite nome, @usuario, bio, foto e redes sociais.",
      icon: User,
      colorClass: "bg-amber-500/10 text-amber-400",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">
          Olá, {profile.display_name.split(" ")[0]} 👋
        </h1>
        <p className="text-zinc-400 text-sm">
          Compartilhe sua página, acompanhe resultados e finalize a configuração do seu LinkHub.
        </p>
      </div>

      {/* Card "Seu Link na Bio" */}
      <section
        aria-labelledby="link-na-bio-heading"
        className="rounded-2xl bg-gradient-to-br from-zinc-900/90 via-zinc-900/60 to-emerald-950/20 border border-emerald-500/30 p-5 md:p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <span
              id="link-na-bio-heading"
              className="text-xs font-semibold uppercase tracking-wider text-emerald-400"
            >
              Seu Link na Bio
            </span>
            <p className="mt-1.5 text-base md:text-lg font-mono font-semibold text-white truncate">
              {publicUrl}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copiado!" : "Copiar link"}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Compartilhar
            </button>

            <a
              href={publicPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-700 bg-zinc-950/60 hover:border-zinc-500 text-zinc-200 text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Abrir página
            </a>
          </div>
        </div>
      </section>

      {/* KPIs rápidos (7 dias) */}
      <section aria-labelledby="kpis-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="kpis-heading" className="text-sm font-semibold text-white">
            Resumo dos últimos 7 dias
          </h2>
          {analyticsError && (
            <span className="text-xs text-amber-400">
              Métricas temporariamente indisponíveis
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="bg-zinc-900/50 border border-zinc-800/60 rounded-2xl p-5"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${kpi.colorClass}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs text-zinc-400 font-medium">{kpi.label}</span>
                </div>
                <p className="text-2xl font-bold text-white">
                  {kpi.value}
                  {kpi.total !== undefined && (
                    <span className="text-zinc-500 text-sm font-normal"> / {kpi.total}</span>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Checklist de Ativação + Atalhos rápidos */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <section
          aria-labelledby="checklist-heading"
          className="lg:col-span-3 rounded-2xl bg-zinc-900/50 border border-zinc-800/60 p-5 md:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="checklist-heading" className="text-base font-semibold text-white">
                Checklist de Ativação
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {completedCount === 4
                  ? "Tudo pronto! Seu perfil está completo e pronto para receber visitas."
                  : "Complete os passos abaixo para deixar sua página pronta para divulgar."}
              </p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
              {completedCount}/4
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${(completedCount / 4) * 100}%` }}
            />
          </div>

          <div className="space-y-2">
            {checklist.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-all group ${
                  item.done
                    ? "bg-zinc-950/40 border-zinc-800/50 text-zinc-400 hover:border-zinc-700"
                    : "bg-zinc-950/80 border-zinc-800 hover:border-emerald-500/40"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {item.done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-zinc-600 group-hover:text-emerald-400 shrink-0 mt-0.5 transition-colors" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        item.done ? "text-zinc-400 line-through" : "text-white"
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">{item.description}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-emerald-400 shrink-0 transition-colors" />
              </Link>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="shortcuts-heading"
          className="lg:col-span-2 rounded-2xl bg-zinc-900/50 border border-zinc-800/60 p-5 md:p-6 space-y-4"
        >
          <div>
            <h2 id="shortcuts-heading" className="text-base font-semibold text-white">
              Atalhos rápidos
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Acesse diretamente as áreas principais do painel.
            </p>
          </div>

          <div className="space-y-2.5">
            {shortcuts.map((shortcut) => {
              const Icon = shortcut.icon;
              return (
                <Link
                  key={shortcut.href}
                  href={shortcut.href}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 hover:border-zinc-700 transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${shortcut.colorClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white group-hover:text-emerald-400 transition-colors">
                        {shortcut.label}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">{shortcut.description}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 shrink-0 transition-colors" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
