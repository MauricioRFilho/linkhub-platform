import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createPublicClient } from "@/lib/supabase/public";
import type { Profile, Social, Theme, Section, Meta } from "@/types/database";
import ProfilePage from "./ProfilePage";
import { buildTree } from "@/lib/blocks/tree";
import { scheduleStatus } from "@/lib/blocks/schedule";

/**
 * Edge ISR revalidation window (seconds).
 * Why: keeps public profiles cached at the Vercel edge (`gru1`) instead of
 * waiting on cross-region Supabase queries on every visit, while on-demand
 * `revalidatePath` invalidates immediately after dashboard edits.
 */
export const revalidate = 60;

/** Allow any username not pre-built at compile time to be rendered and cached on-demand. */
export const dynamicParams = true;

/**
 * Enables Next.js ISR (`● SSG` with on-demand fallback) for the `[username]`
 * dynamic segment without coupling `next build` to live database availability.
 * Without `generateStaticParams`, Next.js treats `[username]` as `ƒ (Dynamic)`
 * and emits `cache-control: private, no-store`, bypassing Vercel Edge Cache.
 * @see docs/architecture.md
 */
export async function generateStaticParams() {
  return [];
}

interface Props {
  params: Promise<{ username: string }>;
}

interface PublicProfileRpcPayload {
  profile: Profile | null;
  socials: Social[];
  theme: Theme | null;
  sections: Section[];
  meta: Meta | null;
  customDomain: string | null;
}

/**
 * Fetches all public profile data in a single PostgreSQL RPC round-trip.
 * Wrapped in `React.cache` so `generateMetadata` and `UserProfilePage` share
 * the exact same invocation during SSR/ISR rendering.
 */
const getProfileData = cache(async (username: string) => {
  const supabase = createPublicClient();
  const { data: raw, error } = await supabase.rpc("get_public_profile", {
    p_username: username,
  });

  if (error || !raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const payload = raw as unknown as PublicProfileRpcPayload;
  if (!payload.profile) return null;

  // RLS already hides unpublished blocks; filtering again keeps the page
  // correct even if this query ever runs with elevated credentials.
  const published = (payload.sections ?? []).filter((s) => scheduleStatus(s) === "live");

  const defaultTheme: Theme = {
    id: "",
    profile_id: payload.profile.id,
    accent_color: "#10b981",
    style: "dark",
    template: "classic",
    custom_css: null,
  };

  const defaultMeta: Meta = {
    id: "",
    profile_id: payload.profile.id,
    title: null,
    description: null,
    og_image_url: null,
    lang: "pt-BR",
  };

  return {
    profile: payload.profile,
    socials: payload.socials ?? [],
    theme: payload.theme ?? defaultTheme,
    sections: buildTree(published),
    meta: payload.meta ?? defaultMeta,
    customDomain: payload.customDomain ?? null,
  };
});

/** Dynamic SEO metadata per profile */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const data = await getProfileData(username);
  if (!data) return { title: "Perfil não encontrado" };

  const { profile, meta, customDomain } = data;
  const rawAppUrl = process.env.NEXT_PUBLIC_APP_URL || "https://links.cadencecode.com.br";
  const platformOrigin = rawAppUrl.startsWith("http") ? rawAppUrl : `https://${rawAppUrl}`;

  const canonicalUrl = customDomain
    ? `https://${customDomain}`
    : `${platformOrigin}/@${profile.username}`;

  return {
    metadataBase: new URL(customDomain ? `https://${customDomain}` : platformOrigin),
    title: meta.title ?? `${profile.display_name} | Links`,
    description: meta.description ?? `Links de ${profile.display_name}`,
    alternates: { canonical: canonicalUrl },
    authors: [{ name: profile.display_name }],
    openGraph: {
      type: "profile",
      locale: meta.lang?.replace("-", "_") ?? "pt_BR",
      title: meta.title ?? profile.display_name,
      description: meta.description ?? `Links de ${profile.display_name}`,
      siteName: "LinkHub",
      images: meta.og_image_url
        ? [{ url: meta.og_image_url, width: 1200, height: 630 }]
        : profile.avatar_url
        ? [{ url: profile.avatar_url, width: 400, height: 400 }]
        : [],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title ?? profile.display_name,
      description: meta.description ?? `Links de ${profile.display_name}`,
    },
  };
}

/**
 * Public profile page — ISR + SSR for SEO.
 * Middleware rewrites /@username → /username (and custom domain / → /username),
 * so this route serves both canonical and custom domain views from edge cache.
 */
export default async function UserProfilePage({ params }: Props) {
  const { username } = await params;
  const data = await getProfileData(username);

  if (!data) notFound();

  return (
    <ProfilePage
      profile={data.profile}
      socials={data.socials}
      theme={data.theme}
      sections={data.sections}
    />
  );
}
