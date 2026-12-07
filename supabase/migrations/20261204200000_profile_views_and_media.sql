BEGIN;

-- ============================================================
-- LinkHub — Profile page views analytics + block media storage
-- Why: creators need visits, CTR, traffic sources, and devices
-- alongside click/copy stats (still without storing visitor IPs
-- or persistent identifiers), plus direct image upload for blocks.
-- @see docs/architecture.md
-- ============================================================

-- 1. Profile views (anonymous event log aligned with section_clicks)
CREATE TABLE public.profile_views (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referrer_host TEXT CHECK (char_length(referrer_host) <= 253),
  device TEXT CHECK (device IN ('mobile', 'desktop', 'tablet')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profile_views_profile_time
  ON public.profile_views(profile_id, created_at DESC);

CREATE INDEX idx_profile_views_created_at
  ON public.profile_views(created_at);

ALTER TABLE public.profile_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read own views"
  ON public.profile_views FOR SELECT TO authenticated
  USING (profile_id = (SELECT auth.uid()));

REVOKE ALL ON TABLE public.profile_views FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.profile_views TO authenticated;
GRANT ALL ON TABLE public.profile_views TO service_role;

-- 2. Server-only tracking RPC (prevents forging via public browser key)
CREATE FUNCTION public.track_profile_view(
  p_profile UUID,
  p_referrer TEXT DEFAULT NULL,
  p_device TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_profile) THEN
    RAISE EXCEPTION 'Profile not found' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.profile_views(profile_id, referrer_host, device)
  VALUES (
    p_profile,
    left(p_referrer, 253),
    CASE WHEN p_device IN ('mobile', 'desktop', 'tablet') THEN p_device END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.track_profile_view(UUID, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_profile_view(UUID, TEXT, TEXT)
  TO service_role;

-- 3. 12-month retention pruning RPC
CREATE FUNCTION public.prune_expired_profile_views()
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  removed_count BIGINT;
BEGIN
  DELETE FROM public.profile_views
  WHERE created_at < now() - interval '1 year';

  GET DIAGNOSTICS removed_count = ROW_COUNT;
  RETURN removed_count;
END;
$$;

REVOKE ALL ON FUNCTION public.prune_expired_profile_views()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_expired_profile_views()
  TO service_role;

-- 4. Storage bucket for block thumbnails and video covers
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'block-media',
  'block-media',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can view block media"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'block-media');

CREATE POLICY "Users can upload own block media"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'block-media'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "Users can update own block media"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'block-media'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'block-media'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "Users can delete own block media"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'block-media'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

COMMIT;
