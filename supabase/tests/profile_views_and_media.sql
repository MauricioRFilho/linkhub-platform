BEGIN;
CREATE FUNCTION pg_temp.assert_true(ok BOOLEAN, label TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
 IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL: %', label; END IF;
END; $$;
CREATE FUNCTION pg_temp.expect_error(statement TEXT, code TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
 BEGIN EXECUTE statement;
 EXCEPTION WHEN OTHERS THEN
  IF SQLSTATE = code THEN RETURN; END IF;
  RAISE;
 END;
 RAISE EXCEPTION 'Expected SQLSTATE % for %', code, statement;
END; $$;

INSERT INTO auth.users VALUES
 ('55555555-5555-5555-5555-555555555555'),
 ('66666666-6666-6666-6666-666666666666');
SET ROLE service_role;
INSERT INTO public.adult_declarations(user_id, policy_version) VALUES
 ('55555555-5555-5555-5555-555555555555','2026-11-24'),
 ('66666666-6666-6666-6666-666666666666','2026-11-24');
RESET ROLE;

SET ROLE authenticated;
SET request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
INSERT INTO public.profiles(id,username,display_name) VALUES(auth.uid(),'views-owner','Views Owner');
SET request.jwt.claim.sub = '66666666-6666-6666-6666-666666666666';
INSERT INTO public.profiles(id,username,display_name) VALUES(auth.uid(),'views-other','Views Other');

-- Anon and authenticated cannot write profile_views or invoke RPCs directly
SET ROLE anon;
SELECT pg_temp.expect_error($$SELECT public.track_profile_view('55555555-5555-5555-5555-555555555555','instagram.com','mobile')$$,'42501');
SELECT pg_temp.expect_error($$SELECT public.prune_expired_profile_views()$$,'42501');
SELECT pg_temp.expect_error($$INSERT INTO public.profile_views(profile_id) VALUES('55555555-5555-5555-5555-555555555555')$$,'42501');
RESET ROLE;

SET ROLE authenticated;
SET request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
SELECT pg_temp.expect_error($$SELECT public.track_profile_view('55555555-5555-5555-5555-555555555555','instagram.com','mobile')$$,'42501');
SELECT pg_temp.expect_error($$SELECT public.prune_expired_profile_views()$$,'42501');
SELECT pg_temp.expect_error($$INSERT INTO public.profile_views(profile_id) VALUES('55555555-5555-5555-5555-555555555555')$$,'42501');

-- block-media bucket permissions (own folder vs foreign folder)
INSERT INTO storage.objects(bucket_id,name) VALUES('block-media',auth.uid()::text || '/thumb.webp');
SELECT pg_temp.expect_error($$INSERT INTO storage.objects(bucket_id,name) VALUES('block-media','66666666-6666-6666-6666-666666666666/thumb.webp')$$,'42501');
RESET ROLE;

-- service_role tracks views and rejects unknown profiles
SET ROLE service_role;
SELECT public.track_profile_view('55555555-5555-5555-5555-555555555555','l.instagram.com','mobile');
SELECT public.track_profile_view('55555555-5555-5555-5555-555555555555',NULL,'desktop');
SELECT pg_temp.expect_error($$SELECT public.track_profile_view('99999999-9999-9999-9999-999999999999',NULL,NULL)$$,'22023');
RESET ROLE;

-- Owner reads own views; other tenant sees none
SET ROLE authenticated;
SET request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
SELECT pg_temp.assert_true((SELECT count(*)=2 FROM public.profile_views),'owner reads own views');
SET request.jwt.claim.sub = '66666666-6666-6666-6666-666666666666';
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.profile_views),'cross tenant views hidden');
RESET ROLE;

-- Retention pruning deletes > 1 year old events and keeps recent
UPDATE public.profile_views
SET created_at = now() - interval '1 year' - interval '1 day'
WHERE profile_id = '55555555-5555-5555-5555-555555555555' AND device = 'desktop';

SET ROLE service_role;
SELECT pg_temp.assert_true((SELECT public.prune_expired_profile_views()=1),'prunes views older than one year');
SELECT pg_temp.assert_true((SELECT count(*)=1 FROM public.profile_views WHERE device='mobile'),'keeps recent views');
RESET ROLE;

-- Bucket config & all public tables RLS check
SELECT pg_temp.assert_true((SELECT public AND file_size_limit=2097152 FROM storage.buckets WHERE id='block-media'),'block-media bucket');
SELECT pg_temp.assert_true(NOT EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public' AND NOT rowsecurity),'all public tables have RLS');

-- Cascade delete on auth.users removes profile_views
DELETE FROM auth.users WHERE id='55555555-5555-5555-5555-555555555555';
SELECT pg_temp.assert_true(NOT EXISTS(SELECT FROM public.profile_views WHERE profile_id='55555555-5555-5555-5555-555555555555'),'profile_views cascade');

ROLLBACK;
