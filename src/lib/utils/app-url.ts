const DEFAULT_PLATFORM_ORIGIN = "https://links.cadencecode.com.br";

/**
 * Resolves the canonical platform origin URL.
 *
 * Why: unifies `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_BASE_URL` across server
 * metadata, custom-domain proxy redirects, and public profile footer links
 * (which also run on tenant custom domains where relative paths would break).
 * @see docs/architecture.md
 */
export function getPlatformOrigin(): string {
  const raw = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_BASE_URL?.trim() ||
    DEFAULT_PLATFORM_ORIGIN
  ).replace(/\/+$/, "");

  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withProtocol).origin;
  } catch {
    return DEFAULT_PLATFORM_ORIGIN;
  }
}
