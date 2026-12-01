import { hasValidBearerSecret } from "@/lib/http/cron-auth";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

/**
 * Daily keep-alive cron handler for Supabase.
 * Why: Supabase Free Tier pauses inactive projects after 7 days without API/DB traffic.
 * Running a lightweight read query on `profiles` once per day keeps the project active.
 * @see docs/contracts.md
 */
export async function GET(request: Request) {
  if (!hasValidBearerSecret(request, process.env.CRON_SECRET)) {
    return Response.json({ error: "Não autorizado" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const { data, error } = await createServiceClient()
      .from("profiles")
      .select("id")
      .limit(1);

    if (error) {
      return Response.json(
        { ok: false, error: "Não foi possível consultar o Supabase" },
        { status: 500, headers: { "Cache-Control": "no-store" } },
      );
    }

    return Response.json(
      {
        ok: true,
        checkedAt: new Date().toISOString(),
        sampleCount: data?.length ?? 0,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { ok: false, error: "Serviço Supabase indisponível" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
