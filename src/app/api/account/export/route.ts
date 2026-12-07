import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";

const noStore = { "Cache-Control": "private, no-store" };
const PAGE_SIZE = 500;

interface QueryError {
  code?: string;
  message?: string;
}

function isMissingTableError(error: QueryError): boolean {
  return error.code === "42P01" || error.code === "PGRST205";
}

/**
 * Collects all rows from a range-paginated Supabase query in `PAGE_SIZE` batches.
 *
 * Why: avoids duplicating pagination loops across `section_clicks` and
 * `profile_views`, while allowing legacy environments missing `profile_views`
 * to degrade gracefully without breaking GDPR/LGPD account exports.
 */
async function collectPagedRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: QueryError | null }>,
  options: { ignoreMissingTable?: boolean } = {}
): Promise<{ rows: T[] } | { failed: true }> {
  const rows: T[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await fetchPage(offset, offset + PAGE_SIZE - 1);

    if (error) {
      if (options.ignoreMissingTable && isMissingTableError(error)) {
        return { rows: [] };
      }
      return { failed: true };
    }

    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }

  return { rows };
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: noStore });
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return NextResponse.json({ error: "Não foi possível preparar a exportação." }, { status: 500, headers: noStore });
  }
  if (!profile) {
    return NextResponse.json({ error: "Perfil não encontrado." }, { status: 404, headers: noStore });
  }

  const [socials, themes, sections, meta, customDomains] = await Promise.all([
    supabase.from("socials").select("*").eq("profile_id", user.id).order("sort_order"),
    supabase.from("themes").select("*").eq("profile_id", user.id).maybeSingle(),
    supabase.from("sections").select("*").eq("profile_id", user.id).order("sort_order"),
    supabase.from("meta").select("*").eq("profile_id", user.id).maybeSingle(),
    supabase.from("custom_domains").select("*").eq("profile_id", user.id).maybeSingle(),
  ]);

  if (socials.error || themes.error || sections.error || meta.error || customDomains.error) {
    return NextResponse.json({ error: "Não foi possível preparar a exportação." }, { status: 500, headers: noStore });
  }

  const [clickEvents, viewEvents] = await Promise.all([
    collectPagedRows((from, to) =>
      supabase
        .from("section_clicks")
        .select("id, section_id, kind, referrer_host, device, created_at")
        .eq("profile_id", user.id)
        .order("id", { ascending: true })
        .range(from, to)
    ),
    collectPagedRows(
      (from, to) =>
        supabase
          .from("profile_views")
          .select("id, referrer_host, device, created_at")
          .eq("profile_id", user.id)
          .order("id", { ascending: true })
          .range(from, to),
      { ignoreMissingTable: true }
    ),
  ]);

  if ("failed" in clickEvents || "failed" in viewEvents) {
    return NextResponse.json({ error: "Não foi possível preparar a exportação." }, { status: 500, headers: noStore });
  }

  let adultDeclaration = null;
  try {
    const admin = createServiceClient();
    const { data, error } = await admin
      .from("adult_declarations")
      .select("policy_version, accepted_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    adultDeclaration = data;
  } catch {
    return NextResponse.json({ error: "Não foi possível preparar a exportação." }, { status: 503, headers: noStore });
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email ?? null,
      createdAt: user.created_at,
    },
    adultDeclaration,
    profile,
    socials: socials.data,
    theme: themes.data,
    sections: sections.data,
    meta: meta.data,
    customDomain: customDomains.data,
    analyticsEvents: clickEvents.rows,
    profileViews: viewEvents.rows,
  };

  const filenameDate = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      ...noStore,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="linkhub-dados-${filenameDate}.json"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
