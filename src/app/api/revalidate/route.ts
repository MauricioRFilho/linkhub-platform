import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginRequest, readBodyWithinLimit } from "@/lib/http/request-security";
import { normalizeUsername, validateUsername } from "@/lib/utils/username";

/**
 * On-demand cache invalidation for the authenticated creator's public profile.
 * Why: public profiles use ISR (`revalidate = 60`) for fast CDN edge delivery;
 * calling this endpoint after dashboard edits updates the origin cache immediately,
 * and also invalidates a valid `previousUsername` path after username renames.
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

    const body = await readBodyWithinLimit(request, 256);
    if (body === null) {
      return Response.json({ error: "Payload muito grande" }, { status: 413 });
    }

    let previousUsername: string | undefined;
    if (body.trim().length > 0) {
      try {
        const parsed: unknown = JSON.parse(body);
        if (parsed && typeof parsed === "object") {
          const rawPrevious = (parsed as { previousUsername?: unknown }).previousUsername;
          if (typeof rawPrevious === "string") {
            const normalized = normalizeUsername(rawPrevious);
            if (validateUsername(normalized) === null) {
              previousUsername = normalized;
            }
          }
        }
      } catch {
        // Ignore invalid JSON so callers without a payload still revalidate normally.
      }
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .single();

    if (profile?.username) {
      revalidatePath(`/${profile.username}`);
      if (previousUsername && previousUsername !== profile.username) {
        revalidatePath(`/${previousUsername}`);
      }
    }

    return Response.json({ revalidated: Boolean(profile?.username) });
  } catch {
    return Response.json({ revalidated: false }, { status: 500 });
  }
}
