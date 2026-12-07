import { hasValidBearerSecret } from "@/lib/http/cron-auth";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "no-store" };

/**
 * Daily retention cron handler that purges click and profile view analytics
 * events older than 12 months.
 *
 * Why: enforces the 12-month retention target across both anonymous event tables
 * in a single scheduled run.
 * @see docs/contracts.md
 */
export async function GET(request: Request) {
  if (!hasValidBearerSecret(request, process.env.CRON_SECRET)) {
    return Response.json({ error: "Não autorizado" }, { status: 401, headers: noStore });
  }

  try {
    const supabase = createServiceClient();
    const [clicksRes, viewsRes] = await Promise.all([
      supabase.rpc("prune_expired_section_clicks"),
      supabase.rpc("prune_expired_profile_views"),
    ]);

    if (clicksRes.error || viewsRes.error) {
      return Response.json(
        { error: "Não foi possível executar a retenção" },
        { status: 500, headers: noStore }
      );
    }

    const removedClickEvents = Number(clicksRes.data ?? 0);
    const removedViewEvents = Number(viewsRes.data ?? 0);

    return Response.json(
      {
        removedClickEvents,
        removedViewEvents,
        removedEvents: removedClickEvents + removedViewEvents,
      },
      { headers: noStore }
    );
  } catch {
    return Response.json(
      { error: "Serviço de retenção indisponível" },
      { status: 503, headers: noStore }
    );
  }
}
