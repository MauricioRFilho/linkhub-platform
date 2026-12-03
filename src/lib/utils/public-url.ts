const PROFILE_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);
const WEB_PROTOCOLS = new Set(["http:", "https:"]);

export function isSafeProfileLink(value: string, allowContact = false): boolean {
  const candidate = value.trim();
  if (!candidate || candidate.startsWith("//") || candidate.includes("\\")) return false;
  if (candidate.startsWith("/")) return true;
  try {
    const url = new URL(candidate);
    return (allowContact ? PROFILE_LINK_PROTOCOLS : WEB_PROTOCOLS).has(url.protocol);
  } catch {
    return false;
  }
}

export function safeImageSource(value: string | null | undefined): string | null {
  const candidate = value?.trim();
  if (!candidate || candidate.startsWith("//") || candidate.includes("\\")) return null;
  if (candidate.startsWith("/")) return candidate;
  try {
    const url = new URL(candidate);
    return WEB_PROTOCOLS.has(url.protocol) ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * Returns true when an image URL matches Next.js `images.remotePatterns` (`*.supabase.co`)
 * or a local `/` path, enabling Vercel Edge Image Optimization (WebP/AVIF).
 * Arbitrary third-party hosts stay `unoptimized` so Next/Image never throws at runtime.
 */
export function isVercelOptimizableImage(value: string | null | undefined): boolean {
  const candidate = safeImageSource(value);
  if (!candidate) return false;
  if (candidate.startsWith("/")) return true;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" && url.hostname.toLowerCase().endsWith(".supabase.co");
  } catch {
    return false;
  }
}
