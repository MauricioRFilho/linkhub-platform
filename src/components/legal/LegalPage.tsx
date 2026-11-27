import type { ReactNode } from "react";
import Link from "next/link";

const documents = [
  { href: "/legal/privacidade", label: "Privacidade" },
  { href: "/legal/termos", label: "Termos de uso" },
  { href: "/legal/cookies", label: "Cookies" },
];

interface LegalPageProps {
  title: string;
  activePath: string;
  updatedAt: string;
  children: ReactNode;
}

export default function LegalPage({ title, activePath, updatedAt, children }: LegalPageProps) {
  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-zinc-100 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 border-b border-zinc-800 pb-6">
          <Link href="/" className="text-lg font-bold tracking-tight text-white">
            Link<span className="text-emerald-400">Hub</span>
          </Link>
          <p className="mt-2 text-sm text-zinc-400">Informações legais e privacidade</p>
        </header>

        <nav aria-label="Documentos legais" className="mb-8">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {documents.map((document) => (
              <li key={document.href}>
                <Link
                  href={document.href}
                  aria-current={activePath === document.href ? "page" : undefined}
                  className={activePath === document.href ? "text-emerald-300" : "text-zinc-400 hover:text-white"}
                >
                  {document.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <article className="space-y-8">
          <div className="border-b border-zinc-800 pb-6">
            <h1 className="text-3xl font-bold tracking-tight text-white">{title}</h1>
            <p className="mt-2 text-xs text-zinc-500">Última atualização: {updatedAt}</p>
          </div>
          <div className="space-y-8 text-sm leading-7 text-zinc-300">{children}</div>
        </article>

        <footer className="mt-12 border-t border-zinc-800 pt-6 text-xs text-zinc-500">
          LinkHub · Cadence Code · <a className="hover:text-white" href="mailto:contato@cadencecode.com.br">contato@cadencecode.com.br</a>
        </footer>
      </div>
    </main>
  );
}
