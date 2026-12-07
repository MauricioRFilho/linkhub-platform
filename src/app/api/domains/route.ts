import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isSameOriginRequest } from "@/lib/http/request-security";
import { areCustomDomainsEnabled } from "@/lib/domains/feature-flag";
import { normalizeHostname, validateHostname } from "@/lib/domains/hostname";
import { removeDomainFromVercelStrict } from "@/lib/vercel/domains";

const noStore = { "Cache-Control": "no-store" };

export function getDnsRecords(hostname: string, token: string) {
  return [
    {
      type: "TXT",
      name: `_linkhub.${hostname}`,
      recordName: `_linkhub`,
      value: token,
      purpose: "Prova de propriedade (obrigatório para ativação)",
    },
    {
      type: "A",
      name: hostname,
      recordName: "@",
      value: "76.76.21.21",
      purpose: "Apontamento do domínio principal para a Vercel",
      note: "Modo DNS Only (nuvem cinza na Cloudflare)",
    },
    {
      type: "CNAME",
      name: `www.${hostname}`,
      recordName: "www",
      value: "cname.vercel-dns.com",
      purpose: "Apontamento do subdomínio www para a Vercel",
      note: "Modo DNS Only (nuvem cinza na Cloudflare)",
    },
  ];
}

export async function GET() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401, headers: noStore });
  }

  const { data: domain } = await supabase
    .from("custom_domains")
    .select("*")
    .eq("profile_id", authData.user.id)
    .maybeSingle();

  if (!domain) {
    return NextResponse.json({ domain: null, records: [] }, { headers: noStore });
  }

  return NextResponse.json(
    {
      domain,
      records: getDnsRecords(domain.hostname, domain.verification_token),
    },
    { headers: noStore }
  );
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers: noStore });
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401, headers: noStore });
  }

  if (!areCustomDomainsEnabled()) {
    return NextResponse.json(
      { error: "O cadastro de domínios próprios está temporariamente pausado." },
      { status: 403, headers: noStore }
    );
  }

  let body: { hostname?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400, headers: noStore });
  }

  const normalized = normalizeHostname(body.hostname || "");
  const validationError = validateHostname(normalized);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 422, headers: noStore });
  }

  let service;
  try {
    service = createServiceClient();
  } catch {
    return NextResponse.json(
      { error: "Serviço de domínios temporariamente indisponível." },
      { status: 503, headers: noStore }
    );
  }

  const { data: claimedByOther, error: conflictError } = await service
    .from("custom_domains")
    .select("id")
    .eq("hostname", normalized)
    .neq("status", "pending")
    .neq("profile_id", authData.user.id)
    .maybeSingle();

  if (conflictError) {
    return NextResponse.json(
      { error: "Erro ao verificar disponibilidade do domínio." },
      { status: 500, headers: noStore }
    );
  }

  if (claimedByOther) {
    return NextResponse.json(
      { error: "Este domínio já está conectado a outro perfil." },
      { status: 409, headers: noStore }
    );
  }

  // Check if this user already has a domain configured
  const { data: existing, error: existingError } = await supabase
    .from("custom_domains")
    .select("*")
    .eq("profile_id", authData.user.id)
    .maybeSingle();

  if (existingError) {
    return NextResponse.json(
      { error: "Erro ao consultar domínio atual." },
      { status: 500, headers: noStore }
    );
  }

  if (existing) {
    if (existing.hostname === normalized) {
      return NextResponse.json(
        {
          domain: existing,
          records: getDnsRecords(existing.hostname, existing.verification_token),
        },
        { headers: noStore }
      );
    }

    // Changing domain: only remove verified/configured hosts from Vercel
    if (existing.status !== "pending") {
      try {
        await removeDomainFromVercelStrict(existing.hostname);
      } catch {
        return NextResponse.json(
          { error: "Não foi possível remover o domínio anterior da hospedagem. Tente novamente ou contate o suporte." },
          { status: 502, headers: noStore }
        );
      }
    }

    // Delete previous row to insert new pending domain
    const { error: deleteError } = await supabase
      .from("custom_domains")
      .delete()
      .eq("id", existing.id);

    if (deleteError) {
      return NextResponse.json(
        { error: "Erro ao substituir domínio atual." },
        { status: 500, headers: noStore }
      );
    }
  }

  const { data: inserted, error: insertError } = await supabase
    .from("custom_domains")
    .insert({
      profile_id: authData.user.id,
      hostname: normalized,
    })
    .select()
    .single();

  if (insertError) {
    return NextResponse.json(
      { error: "Erro ao cadastrar domínio ou limite atingido." },
      { status: 422, headers: noStore }
    );
  }

  return NextResponse.json(
    {
      domain: inserted,
      records: getDnsRecords(inserted.hostname, inserted.verification_token),
    },
    { headers: noStore }
  );
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers: noStore });
  }

  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError || !authData.user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401, headers: noStore });
  }

  const { data: existing, error: existingError } = await supabase
    .from("custom_domains")
    .select("*")
    .eq("profile_id", authData.user.id)
    .maybeSingle();

  if (existingError) {
    return NextResponse.json(
      { error: "Erro ao consultar domínio atual." },
      { status: 500, headers: noStore }
    );
  }

  if (existing) {
    if (existing.status !== "pending") {
      try {
        await removeDomainFromVercelStrict(existing.hostname);
      } catch {
        return NextResponse.json(
          { error: "Não foi possível remover o domínio da hospedagem. Tente novamente ou contate o suporte." },
          { status: 502, headers: noStore }
        );
      }
    }

    const { error: deleteError } = await supabase
      .from("custom_domains")
      .delete()
      .eq("id", existing.id);

    if (deleteError) {
      return NextResponse.json(
        { error: "Erro ao remover domínio do banco de dados." },
        { status: 500, headers: noStore }
      );
    }
  }

  return NextResponse.json({ success: true }, { headers: noStore });
}
