"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Mail, Copy, Check, Send, Sparkles } from "lucide-react";
import { trackBlock } from "@/lib/analytics/track";
import type { ContactConfig } from "@/lib/blocks/config";

interface ContactBlockProps {
  id: string;
  title: string;
  subtitle: string | null;
  url: string | null;
  config: ContactConfig;
  index: number;
}

/**
 * Contact & partnerships block.
 * Renders professional email badge with 1-click copy, direct mailto action,
 * and optional quick message compose that pre-fills the email client.
 */
export default function ContactBlock({
  id,
  title,
  subtitle,
  url,
  config,
  index,
}: ContactBlockProps) {
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const [isComposing, setIsComposing] = useState(false);

  const email = config.email?.trim() || "";
  const subject = config.subject?.trim() || "Contato via Perfil LinkHub";
  const buttonText = config.buttonText?.trim() || "Enviar E-mail";
  const description = config.description?.trim() || subtitle;

  async function handleCopyEmail() {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      trackBlock(id, "copy");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  function buildMailtoUrl(): string {
    if (!email) return url || "#";
    const params = new URLSearchParams();
    if (subject) params.set("subject", subject);
    if (message.trim()) {
      params.set("body", `${message.trim()}\n\n---\nEnviado através do perfil`);
    }
    const query = params.toString();
    return `mailto:${email}${query ? `?${query}` : ""}`;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index, 4) * 0.025 }}
      className="block-contact relative w-full overflow-hidden rounded-2xl border border-border bg-bg-card p-4 transition-all duration-200 hover:border-accent/40"
    >
      {/* Top Header */}
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <Mail size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-text truncate">{title}</h3>
          {description && (
            <p className="text-xs text-text-muted mt-0.5 line-clamp-2 leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>

      {/* Email Display Pill with 1-Click Copy */}
      {email && (
        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyEmail}
            aria-label={`Copiar e-mail ${email}`}
            className="group flex flex-1 items-center justify-between rounded-xl bg-bg px-3.5 py-2 font-mono text-xs font-semibold text-text transition-colors hover:bg-bg-hover cursor-pointer border border-border/60"
          >
            <span className="truncate">{email}</span>
            <span className="flex items-center gap-1 font-sans text-[11px] font-medium tracking-normal text-accent shrink-0 ml-2">
              {copied ? (
                <>
                  <Check size={13} className="text-emerald-400" />
                  <span className="text-emerald-400">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy size={13} />
                  Copiar
                </>
              )}
            </span>
          </button>
        </div>
      )}

      {/* Quick message compose accordion */}
      {isComposing && (
        <div className="mt-3 space-y-2 animate-in fade-in duration-200">
          <textarea
            rows={3}
            placeholder="Escreva uma mensagem rápida aqui..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-xl bg-bg border border-border p-2.5 text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-accent resize-none"
          />
        </div>
      )}

      {/* Actions */}
      <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-border/40">
        <button
          type="button"
          onClick={() => setIsComposing((prev) => !prev)}
          className="text-[11px] text-text-muted hover:text-accent transition-colors flex items-center gap-1 cursor-pointer"
        >
          <Sparkles size={12} />
          {isComposing ? "Ocultar mensagem" : "Escrever mensagem"}
        </button>

        <a
          href={buildMailtoUrl()}
          onClick={() => trackBlock(id, "click")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-black transition-all hover:opacity-95 shadow-sm shadow-accent/20 cursor-pointer"
        >
          <Send size={13} />
          {buttonText}
        </a>
      </div>

      <span className="sr-only" aria-live="polite">
        {copied ? "E-mail copiado para a área de transferência" : ""}
      </span>
    </motion.div>
  );
}
