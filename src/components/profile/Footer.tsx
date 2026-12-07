"use client";

import { motion } from "framer-motion";
import { getPlatformOrigin } from "@/lib/utils/app-url";

interface FooterProps {
  name: string;
}

/**
 * Minimal branded footer for public profiles.
 *
 * Why: uses `getPlatformOrigin()` for absolute URLs because public profile pages
 * can also be served from tenant custom domains where relative paths would fail.
 */
export default function Footer({ name }: FooterProps) {
  const platformOrigin = getPlatformOrigin();

  return (
    <motion.footer
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.12, duration: 0.25 }}
      className="mt-auto pt-16 pb-8 text-center"
    >
      <div className="mb-3">
        <a
          href={`${platformOrigin}/?ref=profile`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center rounded-full border border-border/50 bg-bg-card/60 px-3 py-1 text-[11px] text-text-muted/80 transition-colors hover:border-accent/40 hover:text-text"
        >
          Criado com LinkHub · Crie o seu grátis
        </a>
      </div>
      <p className="text-[11px] text-text-muted/40">
        © {new Date().getFullYear()} {name}
      </p>
      <nav aria-label="Documentos legais do LinkHub" className="mt-3 flex justify-center gap-4 text-[11px] text-text-muted/60">
        <a className="hover:text-text-muted" href={`${platformOrigin}/legal/privacidade`}>Privacidade</a>
        <a className="hover:text-text-muted" href={`${platformOrigin}/legal/termos`}>Termos de uso</a>
        <a className="hover:text-text-muted" href={`${platformOrigin}/legal/cookies`}>Cookies</a>
      </nav>
    </motion.footer>
  );
}
