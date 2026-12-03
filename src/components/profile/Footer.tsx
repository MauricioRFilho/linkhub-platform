"use client";

import { motion } from "framer-motion";

interface FooterProps {
  name: string;
}

/** Minimal branded footer */
export default function Footer({ name }: FooterProps) {
  return (
    <motion.footer
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.12, duration: 0.25 }}
      className="mt-auto pt-16 pb-8 text-center"
    >
      <p className="text-[11px] text-text-muted/40">
        © {new Date().getFullYear()} {name}
      </p>
      <nav aria-label="Documentos legais do LinkHub" className="mt-3 flex justify-center gap-4 text-[11px] text-text-muted/60">
        <a className="hover:text-text-muted" href="https://links.cadencecode.com.br/legal/privacidade">Privacidade</a>
        <a className="hover:text-text-muted" href="https://links.cadencecode.com.br/legal/termos">Termos de uso</a>
        <a className="hover:text-text-muted" href="https://links.cadencecode.com.br/legal/cookies">Cookies</a>
      </nav>
    </motion.footer>
  );
}
