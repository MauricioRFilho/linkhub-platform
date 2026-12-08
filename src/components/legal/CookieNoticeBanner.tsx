"use client";

import { useSyncExternalStore } from "react";
import { Cookie } from "lucide-react";
import { getPlatformOrigin } from "@/lib/utils/app-url";

const COOKIE_NOTICE_STORAGE_KEY = "linkhub_cookie_notice_v1";

const listeners = new Set<() => void>();
let localDismissed = false;

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === COOKIE_NOTICE_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getClientSnapshot(): boolean {
  if (localDismissed) return false;
  try {
    return window.localStorage.getItem(COOKIE_NOTICE_STORAGE_KEY) !== "ack";
  } catch {
    return true;
  }
}

function getServerSnapshot(): boolean {
  return false;
}

function acknowledgeNotice() {
  localDismissed = true;
  try {
    window.localStorage.setItem(COOKIE_NOTICE_STORAGE_KEY, "ack");
  } catch {
    // Keep dismissal active for the current page session when storage is blocked.
  }
  listeners.forEach((listener) => listener());
}

/**
 * Floating notice informing visitors and creators about strictly essential session cookies.
 *
 * Why: clarifies that the platform uses only essential session cookies and avoids tracking/ads,
 * persisting dismissal strictly in `localStorage` without adding optional tracking cookies.
 * Uses `getPlatformOrigin()` for legal links because the root layout also renders under
 * creator custom domains where relative `/legal/*` paths would prefetch and 404.
 * @see docs/legal/inventario-lgpd-cookies.md
 */
export default function CookieNoticeBanner() {
  const shouldShow = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  if (!shouldShow) return null;

  const platformOrigin = getPlatformOrigin();

  return (
    <div
      role="region"
      aria-label="Aviso de cookies essenciais"
      className="fixed bottom-4 inset-x-4 z-50 mx-auto max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900/95 p-4 sm:p-5 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
            <Cookie className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="space-y-1 text-xs leading-relaxed text-zinc-300">
            <p>
              Usamos apenas cookies essenciais de sessão para manter seu login seguro (via Google) e armazenamento local para lembrar este aviso. Não utilizamos cookies de publicidade ou rastreamento nas páginas públicas.
            </p>
            <p className="text-zinc-400">
              Saiba mais em{" "}
              <a
                href={`${platformOrigin}/legal/cookies`}
                className="text-emerald-300 underline hover:text-emerald-200"
              >
                Política de cookies
              </a>{" "}
              e{" "}
              <a
                href={`${platformOrigin}/legal/privacidade`}
                className="text-emerald-300 underline hover:text-emerald-200"
              >
                Privacidade
              </a>
              .
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={acknowledgeNotice}
          className="shrink-0 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500 transition-colors cursor-pointer"
        >
          Entendi e aceitar essenciais
        </button>
      </div>
    </div>
  );
}
