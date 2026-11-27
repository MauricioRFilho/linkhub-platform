import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginRequest, readBodyWithinLimit } from "@/lib/http/request-security";
import { ADULT_DECLARATION_VERSION } from "@/lib/account/policy";

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers: noStore });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: noStore });
  }

  let payload: { accepted?: unknown; policyVersion?: unknown };
  try {
    const body = await readBodyWithinLimit(request, 1024);
    if (body === null) return NextResponse.json({ error: "Payload muito grande." }, { status: 413, headers: noStore });
    payload = JSON.parse(body) as typeof payload;
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400, headers: noStore });
  }

  if (payload.accepted !== true || payload.policyVersion !== ADULT_DECLARATION_VERSION) {
    return NextResponse.json({ error: "Confirme a declaração para continuar." }, { status: 400, headers: noStore });
  }

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return NextResponse.json({ error: "Cadastro temporariamente indisponível." }, { status: 503, headers: noStore });
  }

  const { error } = await admin.from("adult_declarations").upsert({
    user_id: user.id,
    policy_version: ADULT_DECLARATION_VERSION,
    accepted_at: new Date().toISOString(),
  });

  if (error) {
    return NextResponse.json({ error: "Não foi possível registrar a declaração." }, { status: 500, headers: noStore });
  }

  return NextResponse.json({ success: true }, { headers: noStore });
}
