import { timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

function hasValidSecret(request: Request, secret: string): boolean {
  const authorization = request.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!authorization.startsWith(prefix)) return false;

  const received = Buffer.from(authorization.slice(prefix.length));
  const expected = Buffer.from(secret);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !hasValidSecret(request, secret)) {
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
