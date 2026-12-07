import { NextResponse } from "next/server";
import { resolveTxt } from "node:dns/promises";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isSameOriginRequest } from "@/lib/http/request-security";
import { areCustomDomainsEnabled } from "@/lib/domains/feature-flag";
import { addDomainToVercel, checkVercelDomain } from "@/lib/vercel/domains";
import { getDnsRecords } from "../route";

const noStore = { "Cache-Control": "no-store" };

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
      { error: "A verificação de novos domínios está temporariamente pausada." },
      { status: 403, headers: noStore }
    );
  }

  const { data: domain, error: domainError } = await supabase
    .from("custom_domains")
    .select("*")
    .eq("profile_id", authData.user.id)
    .maybeSingle();

  if (domainError) {
    return NextResponse.json({ error: "Erro ao consultar domínio." }, { status: 500, headers: noStore });
  }

  if (!domain) {
    return NextResponse.json({ error: "Nenhum domínio configurado." }, { status: 404, headers: noStore });
  }

  const txtTarget = `_linkhub.${domain.hostname}`;
  let txtFound = false;

  try {
    const records = await resolveTxt(txtTarget);
    // records is an array of string arrays, e.g. [["token1"], ["token2"]]
    const flat = records.flat().map((item) => item.trim());
    txtFound = flat.includes(domain.verification_token);
  } catch {
    txtFound = false;
  }

  if (!txtFound) {
    return NextResponse.json(
      {
        verified: false,
        status: "pending",
        message: `Registro TXT "${txtTarget}" ainda não foi encontrado com o valor esperado. Pode levar alguns minutos para propagar no DNS.`,
        records: getDnsRecords(domain.hostname, domain.verification_token),
      },
      { headers: noStore }
    );
  }

  // TXT ownership is proven! Now configure on Vercel
  try {
    await addDomainToVercel(domain.hostname);
    await addDomainToVercel(`www.${domain.hostname}`, domain.hostname);
  } catch {
    return NextResponse.json(
      {
        error:
          "Propriedade confirmada no DNS, mas houve erro ao registrar o domínio na hospedagem. Tente novamente ou contate o suporte.",
      },
      { status: 502, headers: noStore }
    );
  }

  // Check Vercel status
  const vercelStatus = await checkVercelDomain(domain.hostname);
  const newStatus = vercelStatus.misconfigured ? "misconfigured" : "active";

  // Update status via service client (bypasses RLS since authenticated cannot write status)
  let service;
  try {
    service = createServiceClient();
  } catch {
    return NextResponse.json(
      { error: "Serviço de domínios temporariamente indisponível." },
      { status: 503, headers: noStore }
    );
  }

  const { data: updated, error: updateError } = await service
    .from("custom_domains")
    .update({
      status: newStatus,
      verified_at: new Date().toISOString(),
    })
    .eq("id", domain.id)
    .select()
    .single();

  if (updateError) {
    return NextResponse.json({ error: "Erro ao atualizar status do domínio." }, { status: 500, headers: noStore });
  }

  return NextResponse.json(
    {
      verified: true,
      status: newStatus,
      domain: updated,
      message:
        newStatus === "active"
          ? "Domínio verificado e ativo com sucesso!"
          : "Propriedade confirmada, mas o apontamento DNS (A ou CNAME) ainda não está apontando para a Vercel com DNS Only (nuvem cinza na Cloudflare).",
      records: getDnsRecords(domain.hostname, domain.verification_token),
    },
    { headers: noStore }
  );
}
