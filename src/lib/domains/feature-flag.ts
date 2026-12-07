/**
 * Feature flag controlling self-service custom domain onboarding.
 *
 * Why: keeps new tenant custom-domain registration and verification on hold
 * while product focus stays on link-in-bio pages under the platform host and
 * hosting migration away from Vercel is planned. Existing active custom domains
 * continue resolving normally via `custom-domain-proxy.ts`.
 * @see docs/custom-domains.md
 */
export function areCustomDomainsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CUSTOM_DOMAINS_ENABLED === "true";
}
