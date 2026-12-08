"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { areSignupsOpen } from "@/lib/account/signups";
import { ShieldCheck, Loader2, ArrowLeft } from "lucide-react";

/**
 * Login page powered exclusively by Google OAuth.
 *
 * Why: avoids Supabase built-in SMTP rate limits while keeping sign-in transparent
 * (requesting only basic profile name and email) and respecting `areSignupsOpen()`.
 */
export default function LoginForm({ initialError }: { initialError?: string | null }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error"; text: string } | null>(
    initialError ? { type: "error", text: initialError } : null
  );

  const supabase = createClient();
  const signupsOpen = areSignupsOpen();

  function getAuthCallbackUrl() {
    const callback = new URL("/callback", window.location.origin);
    const requestedPath = new URLSearchParams(window.location.search).get("redirect");
    if (requestedPath) callback.searchParams.set("next", requestedPath);
    return callback.toString();
  }

  async function handleGoogleLogin() {
    setLoading(true);
    setMessage(null);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: getAuthCallbackUrl() },
      });
      if (error) throw error;
    } catch {
      setLoading(false);
      setMessage({ type: "error", text: "Erro ao conectar com Google. Tente novamente." });
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar para o início
        </Link>

        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Link<span className="text-emerald-400">Hub</span>
          </h1>
          <p className="mt-2 text-zinc-400 text-sm">
            {signupsOpen
              ? "Entre na sua conta ou crie sua página gratuita em segundos."
              : "Acesso inicial restrito a contas existentes para gerenciar sua página."}
          </p>
        </div>

        {/* Card */}
        <div className="bg-zinc-900/80 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-8 shadow-2xl">
          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-white text-zinc-900 font-medium text-sm hover:bg-zinc-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4" />
                <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853" />
                <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.997 8.997 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
                <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335" />
              </svg>
            )}
            {signupsOpen ? "Continuar com Google" : "Entrar com Google"}
          </button>

          {/* Data transparency notice */}
          <div className="mt-5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-left">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-medium text-emerald-300">
                  Apenas nome e e-mail
                </p>
                <p className="text-xs leading-relaxed text-zinc-400">
                  Usamos o login do Google somente para autenticar sua conta com segurança e preencher seu nome e e-mail. Não temos acesso à sua senha, contatos, arquivos nem fazemos publicações em seu nome.
                </p>
              </div>
            </div>
          </div>

          {/* Errors */}
          {message && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-xl text-sm bg-red-500/10 text-red-400 border border-red-500/20"
            >
              {message.text}
            </div>
          )}
        </div>

        <p className="text-center text-xs text-zinc-500 mt-6 leading-relaxed">
          {signupsOpen ? (
            <>
              Ao continuar, você concorda com os{" "}
              <Link href="/legal/termos" className="text-zinc-300 underline hover:text-white">
                Termos de uso
              </Link>{" "}
              e a{" "}
              <Link href="/legal/privacidade" className="text-zinc-300 underline hover:text-white">
                Política de privacidade
              </Link>
              .
            </>
          ) : (
            <>
              Novos cadastros estão pausados durante o acesso inicial restrito. Use uma conta existente.{" "}
              <Link href="/legal/termos" className="text-zinc-400 underline hover:text-zinc-200">
                Termos de uso
              </Link>{" "}
              ·{" "}
              <Link href="/legal/privacidade" className="text-zinc-400 underline hover:text-zinc-200">
                Privacidade
              </Link>
              .
            </>
          )}
        </p>
      </div>
    </main>
  );
}
