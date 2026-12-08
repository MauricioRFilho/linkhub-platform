"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { areCustomDomainsEnabled } from "@/lib/domains/feature-flag";
import {
  Link2,
  User,
  Palette,
  LayoutDashboard,
  LogOut,
  ExternalLink,
  BarChart3,
  Globe,
  Settings,
  MoreHorizontal,
  X,
  HelpCircle,
} from "lucide-react";
import DashboardOnboardingTour, {
  openDashboardTour,
} from "@/components/dashboard/DashboardOnboardingTour";

const ALL_NAV_ITEMS = [
  { href: "/dashboard", label: "Visão Geral", icon: LayoutDashboard },
  { href: "/dashboard/links", label: "Conteúdo", icon: Link2 },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/domain", label: "Domínio", icon: Globe },
  { href: "/dashboard/profile", label: "Perfil", icon: User },
  { href: "/dashboard/account", label: "Conta", icon: Settings },
  { href: "/dashboard/theme", label: "Tema", icon: Palette },
] as const;

const MOBILE_PRIMARY_NAV_ITEMS = [
  { href: "/dashboard", label: "Início", icon: LayoutDashboard },
  { href: "/dashboard/links", label: "Conteúdo", icon: Link2 },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/theme", label: "Tema", icon: Palette },
] as const;

interface DashboardLayoutProps {
  children: React.ReactNode;
  username?: string;
  hasCustomDomain?: boolean;
}

function isNavItemActive(pathname: string, href: string): boolean {
  return href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
}

/**
 * Dashboard layout with sidebar navigation on desktop and a compact
 * top bar + 5-item bottom bar ("Mais" popover for secondary routes) on mobile.
 *
 * Why: grouping secondary routes into a "Mais" menu prevents mobile nav
 * items from overflowing on 320px viewports while keeping profile preview and
 * logout accessible from any dashboard screen.
 */
export default function DashboardLayout({
  children,
  username,
  hasCustomDomain = false,
}: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [moreOpen, setMoreOpen] = useState(false);
  const mobileNavRef = useRef<HTMLElement>(null);

  const showDomainNav = areCustomDomainsEnabled() || hasCustomDomain;
  const navItems = ALL_NAV_ITEMS.filter(
    (item) => showDomainNav || item.href !== "/dashboard/domain"
  );

  const mobileSecondaryItems = [
    { href: "/dashboard/profile", label: "Perfil", icon: User },
    { href: "/dashboard/account", label: "Conta", icon: Settings },
    ...(showDomainNav
      ? [{ href: "/dashboard/domain", label: "Domínio", icon: Globe }]
      : []),
  ];

  const isMoreActive =
    pathname.startsWith("/dashboard/profile") ||
    pathname.startsWith("/dashboard/account") ||
    pathname.startsWith("/dashboard/domain");

  useEffect(() => {
    if (!moreOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (!mobileNavRef.current?.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMoreOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  async function handleLogout() {
    setMoreOpen(false);
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 border-r border-zinc-800/50 flex-col bg-zinc-950">
        {/* Logo */}
        <div className="p-6 border-b border-zinc-800/50">
          <Link href="/dashboard" className="text-xl font-bold text-white tracking-tight inline-block">
            Link<span className="text-emerald-400">Hub</span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive = isNavItemActive(pathname, href);

            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-800/50 space-y-1">
          <button
            type="button"
            onClick={openDashboardTour}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-emerald-300 hover:bg-emerald-500/10 transition-all w-full text-left"
          >
            <HelpCircle className="w-4 h-4" />
            Tutorial guiado
          </button>
          {username && (
            <a
              href={`/@${username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-white hover:bg-zinc-800/50 transition-all"
            >
              <ExternalLink className="w-4 h-4" />
              Ver meu perfil
            </a>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-all w-full"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Compact Header */}
        <header className="md:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 border-b border-zinc-800/50 bg-zinc-950/95 backdrop-blur-xl">
          <Link href="/dashboard" className="text-lg font-bold text-white tracking-tight">
            Link<span className="text-emerald-400">Hub</span>
          </Link>

          <div className="flex items-center gap-2">
            {username && (
              <a
                href={`/@${username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Ver perfil</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800/80 px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto p-6 pb-24 md:p-8 md:pb-8">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        ref={mobileNavRef}
        aria-label="Navegação do painel"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-zinc-950/95 backdrop-blur-xl border-t border-zinc-800/50 z-50"
      >
        {moreOpen && (
          <div
            role="menu"
            className="absolute bottom-full right-3 mb-2 w-56 rounded-2xl border border-zinc-800 bg-zinc-900/95 backdrop-blur-xl p-2 shadow-2xl space-y-1"
          >
            {mobileSecondaryItems.map(({ href, label, icon: Icon }) => {
              const isActive = isNavItemActive(pathname, href);

              return (
                <Link
                  key={href}
                  href={href}
                  role="menuitem"
                  onClick={() => setMoreOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    isActive
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "text-zinc-300 hover:text-white hover:bg-zinc-800/60"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </Link>
              );
            })}

            <div className="my-1 h-px bg-zinc-800" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMoreOpen(false);
                openDashboardTour();
              }}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-300 hover:text-emerald-300 hover:bg-emerald-500/10 transition-all w-full text-left"
            >
              <HelpCircle className="w-4 h-4" />
              Tutorial guiado
            </button>

            {username && (
              <a
                href={`/@${username}`}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-300 hover:text-white hover:bg-zinc-800/60 transition-all"
              >
                <ExternalLink className="w-4 h-4" />
                Ver meu perfil
              </a>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-300 hover:text-red-400 hover:bg-red-500/10 transition-all w-full text-left"
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        )}

        <div className="grid grid-cols-5 items-center py-1.5 px-1">
          {MOBILE_PRIMARY_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive = isNavItemActive(pathname, href);

            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMoreOpen(false)}
                className={`flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-lg text-[11px] font-medium transition-all min-w-0 ${
                  isActive
                    ? "text-emerald-400"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate max-w-full">{label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            onClick={() => setMoreOpen((prev) => !prev)}
            className={`flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-lg text-[11px] font-medium transition-all min-w-0 ${
              isMoreActive || moreOpen
                ? "text-emerald-400"
                : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {moreOpen ? <X className="w-5 h-5 shrink-0" /> : <MoreHorizontal className="w-5 h-5 shrink-0" />}
            <span className="truncate max-w-full">Mais</span>
          </button>
        </div>
      </nav>

      <DashboardOnboardingTour username={username} />
    </div>
  );
}
