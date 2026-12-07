import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  Link2,
  Tag,
  TicketPercent,
  Layout,
  Users,
  BarChart3,
  ExternalLink,
} from "lucide-react";
import { areSignupsOpen } from "@/lib/account/signups";

const FEATURES = [
  {
    icon: Link2,
    iconBg: "bg-emerald-500/10 text-emerald-400",
    title: "Links e Portfólio",
    description:
      "Organize seus links principais, textos formatados, vídeos e cabeçalhos divisores em blocos na ordem que preferir.",
  },
  {
    icon: Tag,
    iconBg: "bg-sky-500/10 text-sky-400",
    title: "Produtos & Afiliados",
    description:
      "Mostre recomendações com preço De/Por, selo de oferta, loja de origem e miniatura para aumentar a conversão.",
  },
  {
    icon: TicketPercent,
    iconBg: "bg-amber-500/10 text-amber-400",
    title: "Cupons em 1 clique",
    description:
      "Compartilhe códigos promocionais copiáveis com 1 clique, data de validade e contagem de cópias por cupom.",
  },
  {
    icon: Layout,
    iconBg: "bg-purple-500/10 text-purple-400",
    title: "Painéis & Agendamento automático",
    description:
      "Agrupe ofertas em Spotlight, Grade, Carrossel ou Lista com início, expiração programada e contagem regressiva.",
  },
  {
    icon: Users,
    iconBg: "bg-teal-500/10 text-teal-400",
    title: "Comunidades & Bloco de Contato",
    description:
      "Direcione para WhatsApp, Discord ou Telegram e receba propostas comerciais via e-mail rápido ou link alternativo.",
  },
  {
    icon: BarChart3,
    iconBg: "bg-rose-500/10 text-rose-400",
    title: "Analytics & 5 Temas visuais",
    description:
      "Acompanhe cliques e cópias por bloco e personalize entre cinco temas em modo claro ou escuro com sua cor de destaque.",
  },
] as const;

/**
 * Public platform landing page.
 *
 * Why: adapts hero badge and primary acquisition CTAs to `areSignupsOpen()`
 * while presenting only capabilities actually implemented in the codebase.
 */
export default function LandingPage() {
  const signupsOpen = areSignupsOpen();

  return (
    <main className="min-h-screen bg-zinc-950 flex flex-col selection:bg-emerald-500/20 selection:text-emerald-300">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-zinc-800/50 backdrop-blur-md sticky top-0 z-50 bg-zinc-950/80">
        <Link href="/" className="text-xl font-bold text-white tracking-tight">
          Link<span className="text-emerald-400">Hub</span>
        </Link>
        <div className="flex items-center gap-4">
          <a
            href="#recursos"
            className="hidden sm:inline text-sm text-zinc-400 hover:text-white transition-colors"
          >
            Recursos
          </a>
          <Link
            href="/login"
            className="text-sm text-zinc-400 hover:text-white transition-colors"
          >
            Entrar
          </Link>
          {signupsOpen ? (
            <Link
              href="/login"
              className="text-sm font-medium px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 transition-colors"
            >
              Criar página grátis
            </Link>
          ) : (
            <span className="text-xs sm:text-sm px-3 sm:px-4 py-2 rounded-xl border border-zinc-800 text-zinc-400">
              Acesso inicial restrito
            </span>
          )}
        </div>
      </nav>

      {/* Hero */}
      <section className="flex-1 flex flex-col items-center justify-center px-4 py-20 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-950/20 via-zinc-950/0 to-transparent -z-10 pointer-events-none" />

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium mb-6">
          <Sparkles className="w-3.5 h-3.5" />
          {signupsOpen
            ? "Grátis para criadores, afiliados e profissionais"
            : "Beta privado · acesso inicial restrito"}
        </div>

        <h2 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight max-w-3xl leading-tight">
          Links, ofertas e portfólio em um{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400">
            único lugar
          </span>
        </h2>

        <p className="mt-5 text-lg text-zinc-400 max-w-2xl leading-relaxed">
          Reúna seus links, produtos de afiliados, cupons copiáveis, comunidades e contato em uma página dinâmica. Agende ofertas da semana e acompanhe cliques sem programar.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center gap-3">
          <Link
            href="/login"
            className="flex items-center gap-2 px-8 py-3.5 rounded-xl bg-emerald-600 text-white font-medium text-sm hover:bg-emerald-500 transition-all shadow-lg shadow-emerald-500/15"
          >
            {signupsOpen ? "Criar minha página grátis" : "Entrar na minha conta"}
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/@mauriciootk"
            className="flex items-center gap-2 px-6 py-3.5 rounded-xl border border-zinc-800 text-zinc-300 font-medium text-sm hover:bg-zinc-900 transition-colors"
          >
            Ver página de exemplo
            <ExternalLink className="w-4 h-4 text-zinc-400" />
          </Link>
        </div>

        <a
          href="#recursos"
          className="mt-5 text-xs font-medium text-zinc-400 hover:text-emerald-400 transition-colors"
        >
          Explorar os 6 recursos da plataforma ↓
        </a>

        {/* Feature Grid */}
        <div
          id="recursos"
          className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-5xl w-full text-left scroll-mt-24"
        >
          {FEATURES.map(({ icon: Icon, iconBg, title, description }) => (
            <div
              key={title}
              className="p-6 rounded-2xl bg-zinc-900/40 border border-zinc-800/60 backdrop-blur-sm"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${iconBg}`}>
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-white mb-1.5">{title}</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-6 text-center text-xs text-zinc-600">
        <p>© {new Date().getFullYear()} Cadence Code. Todos os direitos reservados.</p>
        <nav aria-label="Documentos legais" className="mt-3 flex justify-center gap-4">
          <Link className="hover:text-zinc-300" href="/legal/privacidade">Privacidade</Link>
          <Link className="hover:text-zinc-300" href="/legal/termos">Termos de uso</Link>
          <Link className="hover:text-zinc-300" href="/legal/cookies">Cookies</Link>
        </nav>
      </footer>
    </main>
  );
}
