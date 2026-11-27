import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginRequest, readBodyWithinLimit } from "@/lib/http/request-security";
import { removeDomainFromVercelStrict } from "@/lib/vercel/domains";

const noStore = { "Cache-Control": "no-store" };
const PAGE_SIZE = 100;

async function listAvatarPaths(
  admin: ReturnType<typeof createServiceClient>,
  folder: string
): Promise<string[]> {
  const paths: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await admin.storage.from("avatars").list(folder, {
      limit: PAGE_SIZE,
      offset,
      sortBy: { column: "name", order: "asc" },
    });

    if (error) throw error;
    if (!data || data.length === 0) break;

    for (const entry of data) {
      if (!entry.name || entry.name === "." || entry.name === ".." || entry.name.includes("/")) {
        throw new Error("Invalid avatar storage entry.");
      }

      const path = `${folder}/${entry.name}`;
      if (entry.id) {
        paths.push(path);
      } else {
        paths.push(...await listAvatarPaths(admin, path));
      }
    }

    offset += data.length;
    if (data.length < PAGE_SIZE) break;
  }

  return paths;
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Origem inválida." }, { status: 403, headers: noStore });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: noStore });
  }

  let payload: { confirmation?: unknown };
  try {
    const body = await readBodyWithinLimit(request, 256);
    if (body === null) return NextResponse.json({ error: "Payload muito grande." }, { status: 413, headers: noStore });
    payload = JSON.parse(body) as typeof payload;
  } catch {
    return NextResponse.json({ error: "Confirmação inválida." }, { status: 400, headers: noStore });
  }
  if (payload.confirmation !== "EXCLUIR") {
    return NextResponse.json({ error: "Digite EXCLUIR para confirmar." }, { status: 400, headers: noStore });
  }

  let admin;
  try {
    admin = createServiceClient();
  } catch {
    return NextResponse.json({ error: "Exclusão temporariamente indisponível." }, { status: 503, headers: noStore });
  }

  const { data: customDomain, error: domainError } = await admin
    .from("custom_domains")
    .select("hostname")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (domainError) {
    return NextResponse.json({ error: "Não foi possível concluir a exclusão." }, { status: 500, headers: noStore });
  }

  if (customDomain) {
    try {
      await removeDomainFromVercelStrict(customDomain.hostname);
    } catch {
      return NextResponse.json({ error: "Não foi possível remover o domínio externo. A conta permanece ativa; tente novamente ou contate o suporte." }, { status: 502, headers: noStore });
    }
  }

  try {
    const avatarPaths = await listAvatarPaths(admin, user.id);
    for (let offset = 0; offset < avatarPaths.length; offset += 100) {
      const { error } = await admin.storage.from("avatars").remove(avatarPaths.slice(offset, offset + 100));
      if (error) throw error;
    }
  } catch {
    return NextResponse.json({ error: "Não foi possível remover os arquivos da conta. Tente novamente; a conta ainda não foi excluída." }, { status: 503, headers: noStore });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    return NextResponse.json({ error: "Não foi possível excluir a conta. Tente novamente ou contate o suporte." }, { status: 500, headers: noStore });
  }

  return NextResponse.json({ success: true }, { headers: noStore });
}
