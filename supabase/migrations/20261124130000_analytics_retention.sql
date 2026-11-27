BEGIN;

-- Supports the global age-based cleanup without scanning the profile index.
CREATE INDEX IF NOT EXISTS idx_section_clicks_created_at
  ON public.section_clicks(created_at);

CREATE OR REPLACE FUNCTION public.prune_expired_section_clicks()
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  removed_count BIGINT;
BEGIN
  DELETE FROM public.section_clicks
  WHERE created_at < now() - interval '1 year';

  GET DIAGNOSTICS removed_count = ROW_COUNT;
  RETURN removed_count;
END;
$$;

REVOKE ALL ON FUNCTION public.prune_expired_section_clicks()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_expired_section_clicks()
  TO service_role;

COMMIT;
