import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginRequest } from "@/lib/http/request-security";

/**
 * On-demand cache invalidation for the authenticated creator's public profile.
 * Why: public profiles use ISR (`revalidate = 60`) for fast CDN edge delivery;
 * calling this endpoint after dashboard edits updates the origin cache immediately.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "Origem inválida" }, { status: 403 });
  }

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return Response.json({ error: "Não autenticado" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .single();

    if (profile?.username) {
      revalidatePath(`/${profile.username}`);
    }

    return Response.json({ revalidated: Boolean(profile?.username) });
  } catch {
    return Response.json({ revalidated: false }, { status: 500 });
  }
}
