import { hasValidBearerSecret } from "@/lib/http/cron-auth";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

/**
 * Daily retention cron handler that purges analytics events older than 12 months.
 * @see docs/contracts.md
 */
export async function GET(request: Request) {
  if (!hasValidBearerSecret(request, process.env.CRON_SECRET)) {
    return Response.json({ error: "Não autorizado" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const { data, error } = await createServiceClient().rpc("prune_expired_section_clicks");
    if (error) {
      return Response.json({ error: "Não foi possível executar a retenção" }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }

    return Response.json({ removedEvents: data ?? 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Serviço de retenção indisponível" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
