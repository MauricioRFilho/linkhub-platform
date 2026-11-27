"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Download, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AccountPage() {
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleDelete() {
    setDeleting(true);
    setError(null);

    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;

      if (!response.ok) {
        throw new Error(result?.error || "Não foi possível excluir a conta.");
      }

      await supabase.auth.signOut({ scope: "local" });
      router.replace("/login");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível excluir a conta.");
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-white">Conta e dados</h1>
        <p className="mt-2 text-sm text-zinc-400">Exporte uma cópia dos dados da conta ou exclua tudo permanentemente.</p>
      </header>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
        <div className="flex items-start gap-4">
          <Download className="mt-1 h-5 w-5 shrink-0 text-emerald-400" />
          <div>
            <h2 className="font-semibold text-white">Baixar meus dados</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              Baixe um arquivo JSON com os dados da conta, perfil, publicações, domínio, declaração 18+ e eventos de analytics associados ao perfil.
            </p>
            <button
              type="button"
              onClick={() => window.open("/api/account/export", "_self")}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-emerald-500/50 hover:text-white"
            >
              <Download className="h-4 w-4" />
              Baixar arquivo JSON
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-red-900/70 bg-red-950/20 p-6">
        <div className="flex items-start gap-4">
          <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-red-400" />
          <div className="w-full">
            <h2 className="font-semibold text-white">Excluir conta permanentemente</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-300">
              A exclusão remove a conta, o perfil público, os blocos, as métricas, o domínio associado e os arquivos de avatar. A ação é irreversível e esses dados não poderão ser recuperados. Cópias de segurança e registros mantidos pelos provedores podem seguir prazos próprios.
            </p>

            <label htmlFor="deleteConfirmation" className="mt-5 block text-sm font-medium text-zinc-300">
              Para confirmar, digite <span className="font-bold text-white">EXCLUIR</span>.
            </label>
            <input
              id="deleteConfirmation"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="mt-2 w-full rounded-xl border border-red-900/70 bg-zinc-950 px-4 py-3 text-sm text-white outline-none focus:border-red-500"
            />

            {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}

            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting || confirmation !== "EXCLUIR"}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Excluir conta e dados
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
