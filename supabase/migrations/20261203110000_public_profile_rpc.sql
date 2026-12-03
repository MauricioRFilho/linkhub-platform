BEGIN;

-- ============================================================
-- LinkHub — Single-RPC public profile loader
-- Why: public profile SSR previously performed 1 sequential profile query
-- plus 5 parallel queries (x2 across generateMetadata + Page = 12 round-trips).
-- Consolidating into a single SECURITY INVOKER RPC preserves all RLS policies
-- while cutting cross-region network overhead down to 1 round-trip.
-- @see docs/architecture.md
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_public_profile(p_username TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'profile', to_jsonb(p.*),
    'socials', COALESCE((
      SELECT jsonb_agg(to_jsonb(s.*) ORDER BY s.sort_order)
      FROM public.socials s
      WHERE s.profile_id = p.id
    ), '[]'::jsonb),
    'theme', (
      SELECT to_jsonb(t.*)
      FROM public.themes t
      WHERE t.profile_id = p.id
    ),
    'sections', COALESCE((
      SELECT jsonb_agg(to_jsonb(sec.*) ORDER BY sec.sort_order)
      FROM public.sections sec
      WHERE sec.profile_id = p.id
        AND sec.active
        AND (sec.starts_at IS NULL OR sec.starts_at <= now())
        AND (sec.ends_at IS NULL OR sec.ends_at > now())
    ), '[]'::jsonb),
    'meta', (
      SELECT to_jsonb(m.*)
      FROM public.meta m
      WHERE m.profile_id = p.id
    ),
    'customDomain', public.profile_custom_domain(p.id)
  )
  FROM public.profiles p
  WHERE p.username = lower(trim(p_username))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_profile(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(TEXT) TO anon, authenticated, service_role;

COMMIT;
