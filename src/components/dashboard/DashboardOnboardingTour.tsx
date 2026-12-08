"use client";

import { useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Sparkles,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Check,
  ExternalLink,
  Layout,
  Link2,
  Palette,
  BarChart3,
  Plus,
} from "lucide-react";

const TOUR_STORAGE_KEY = "linkhub_dashboard_tour_v1";
const OPEN_PRESETS_EVENT = "linkhub:open-presets";
const OPEN_EDITOR_EVENT = "linkhub:open-editor";

type LinksTourAction = "presets" | "editor";

interface TourState {
  open: boolean;
  step: number;
  minimized: boolean;
}

const SERVER_SNAPSHOT: TourState = {
  open: false,
  step: 0,
  minimized: false,
};

const listeners = new Set<() => void>();
let openOverride: boolean | null = null;
let stepIndex = 0;
let minimizedState = false;
let cachedSnapshot: TourState | null = null;
let pendingLinksAction: LinksTourAction | null = null;

function notify() {
  listeners.forEach((listener) => listener());
}

function isTourOpenInBrowser(): boolean {
  if (openOverride !== null) return openOverride;
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) !== "done";
  } catch {
    return true;
  }
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === TOUR_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getClientSnapshot(): TourState {
  const open = isTourOpenInBrowser();
  if (
    !cachedSnapshot ||
    cachedSnapshot.open !== open ||
    cachedSnapshot.step !== stepIndex ||
    cachedSnapshot.minimized !== minimizedState
  ) {
    cachedSnapshot = { open, step: stepIndex, minimized: minimizedState };
  }
  return cachedSnapshot;
}

function getServerSnapshot(): TourState {
  return SERVER_SNAPSHOT;
}

/**
 * Opens or restarts the guided dashboard onboarding tour from step 1.
 *
 * Why: lets both first-time users and returning creators replay the step-by-step
 * walkthrough on demand from the sidebar or mobile menu.
 */
export function openDashboardTour() {
  openOverride = true;
  stepIndex = 0;
  minimizedState = false;
  notify();
}

function finishDashboardTour() {
  openOverride = false;
  minimizedState = false;
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, "done");
  } catch {
    // Ignore storage access errors in restricted private browsing modes.
  }
  notify();
}

function setTourStep(nextStep: number) {
  stepIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextStep));
  minimizedState = false;
  notify();
}

function toggleMinimized() {
  minimizedState = !minimizedState;
  notify();
}

/**
 * Consumes a queued onboarding action when `/dashboard/links` mounts after navigation.
 *
 * Why: avoids `useSearchParams` Suspense coupling and synchronous `setState` inside `useEffect`.
 */
export function consumePendingLinksTourAction(expected: LinksTourAction): boolean {
  if (pendingLinksAction !== expected) return false;
  pendingLinksAction = null;
  return true;
}

const TOUR_STEPS = [
  {
    id: "overview",
    badge: "Passo 1 · Visão Geral",
    title: "Conheça seu painel e endereço público",
    description:
      "Aqui na Visão Geral você copia o link público da sua página (/@usuario), acompanha visitas e cliques dos últimos 7 dias e segue o checklist inicial.",
  },
  {
    id: "panel",
    badge: "Passo 2 · 1º Painel",
    title: "Crie seu 1º Painel ou use um Modelo Pronto",
    description:
      "Na aba Conteúdo, use Modelos Prontos (1 clique cria painel + blocos de exemplo) ou crie um Painel agrupador (Spotlight, Grade, Carrossel ou Lista) com agendamento.",
  },
  {
    id: "blocks",
    badge: "Passo 3 · Links & Publicação",
    title: "Cadastre seu 1º link/cupom e publique",
    description:
      "Adicione links, produtos De/Por, cupons 1-clique ou contato. Itens gerados por Modelos Prontos nascem como Oculto para você revisar — clique em Publicar Painel e Itens ou mude de Oculto para Ativo.",
  },
  {
    id: "customize",
    badge: "Passo 4 · Visual & Perfil",
    title: "Personalize tema, foto, bio e redes sociais",
    description:
      "Escolha entre 5 temas visuais (Classic, Minimal, Bold, Neon e Editorial), defina sua cor de destaque e adicione sua foto e redes para aumentar a confiança de quem visita.",
  },
  {
    id: "preview",
    badge: "Passo 5 · Visualizar & Medir",
    title: "Abra sua página pública e teste seus cliques",
    description:
      "Visualize seu perfil como um visitante real, clique nos blocos para testar e confira visitas, origens e taxa de cliques (CTR) na aba Analytics.",
  },
] as const;

/**
 * Interactive step-by-step guided onboarding tour for the LinkHub dashboard.
 *
 * Why: automatically guides new and existing creators on their first visit to create
 * a panel/preset, add and publish links, customize appearance, and preview live results.
 */
export default function DashboardOnboardingTour({ username }: { username?: string }) {
  const { open, step, minimized } = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );
  const pathname = usePathname();
  const router = useRouter();

  if (!open) return null;

  const current = TOUR_STEPS[step];
  const progressPercent = Math.round(((step + 1) / TOUR_STEPS.length) * 100);

  function goToRoute(targetPath: string, nextStep?: number) {
    if (pathname !== targetPath) {
      router.push(targetPath);
    }
    if (typeof nextStep === "number") {
      setTourStep(nextStep);
    }
  }

  function triggerLinksAction(action: LinksTourAction, targetStep?: number) {
    if (typeof targetStep === "number") {
      setTourStep(targetStep);
    }

    if (pathname === "/dashboard/links") {
      const eventName = action === "presets" ? OPEN_PRESETS_EVENT : OPEN_EDITOR_EVENT;
      window.dispatchEvent(new CustomEvent(eventName));
      return;
    }

    pendingLinksAction = action;
    router.push("/dashboard/links");
  }

  if (minimized) {
    return (
      <div className="fixed bottom-20 md:bottom-5 right-4 z-40">
        <button
          type="button"
          onClick={toggleMinimized}
          className="flex items-center gap-2 rounded-full border border-emerald-500/40 bg-zinc-900/95 px-4 py-2.5 text-xs font-semibold text-emerald-300 shadow-2xl backdrop-blur-xl hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>Tutorial guiado ({step + 1}/{TOUR_STEPS.length})</span>
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Tutorial guiado do painel"
      className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto md:w-[430px] z-40 rounded-2xl border border-emerald-500/35 bg-zinc-900/95 p-5 shadow-2xl backdrop-blur-xl"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          {current.badge} de {TOUR_STEPS.length}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleMinimized}
            aria-label="Minimizar tutorial"
            title="Minimizar tutorial"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={finishDashboardTour}
            aria-label="Pular tutorial"
            title="Fechar tutorial"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden mb-4">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Content */}
      <h2 className="text-base font-bold text-white mb-1.5">{current.title}</h2>
      <p className="text-xs leading-relaxed text-zinc-300">{current.description}</p>

      {/* Step Contextual Quick Actions */}
      <div className="mt-4 flex flex-wrap gap-2">
        {current.id === "overview" && (
          <button
            type="button"
            onClick={() => goToRoute("/dashboard/links", 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30 transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            Ir para Conteúdo &amp; Painéis
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}

        {current.id === "panel" && (
          <>
            <button
              type="button"
              onClick={() => triggerLinksAction("presets")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Abrir Modelos Prontos
            </button>
            <button
              type="button"
              onClick={() => triggerLinksAction("editor")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Layout className="w-3.5 h-3.5" />
              Criar Painel / Bloco
            </button>
          </>
        )}

        {current.id === "blocks" && (
          <button
            type="button"
            onClick={() => triggerLinksAction("editor")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar 1º Link / Cupom agora
          </button>
        )}

        {current.id === "customize" && (
          <>
            <button
              type="button"
              onClick={() => goToRoute("/dashboard/theme")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30 transition-colors cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
              Escolher Tema
            </button>
            <button
              type="button"
              onClick={() => goToRoute("/dashboard/profile")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Editar Perfil &amp; Bio
            </button>
          </>
        )}

        {current.id === "preview" && (
          <>
            {username && (
              <a
                href={`/@${username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-600/30 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Visualizar minha página
              </a>
            )}
            <button
              type="button"
              onClick={() => goToRoute("/dashboard/analytics")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Abrir Analytics
            </button>
          </>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="mt-5 pt-3 border-t border-zinc-800 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={finishDashboardTour}
          className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
        >
          Pular tutorial
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTourStep(step - 1)}
            disabled={step === 0}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-800 text-xs font-medium text-zinc-300 hover:bg-zinc-800 transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Voltar
          </button>

          {step < TOUR_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setTourStep(step + 1)}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Próximo
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={finishDashboardTour}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Concluir
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
