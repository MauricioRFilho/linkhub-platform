/**
 * Liveness probe endpoint for the Docker container and VPS reverse proxy.
 * Why: Docker's HEALTHCHECK and Nginx/Caddy upstream probes require a fast,
 * uncached HTTP 200 response that verifies the Next.js server process is
 * responsive without querying Supabase or triggering auth round-trips.
 * @see docs/vps-deploy.md
 */
export async function GET() {
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
