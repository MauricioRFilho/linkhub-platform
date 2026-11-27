BEGIN;

-- Keep event writes behind the server endpoint so callers cannot bypass its
-- input checks and rate limiter with the public Supabase key.
REVOKE ALL ON FUNCTION public.track_click(UUID, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_click(UUID, TEXT, TEXT, TEXT)
  TO service_role;

COMMIT;
