BEGIN;

-- Store a minimal 18+ self-declaration without collecting birth dates or IDs.
CREATE TABLE public.adult_declarations (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  policy_version TEXT NOT NULL CHECK (char_length(policy_version) <= 32),
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.adult_declarations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.adult_declarations FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.adult_declarations TO service_role;

-- The browser cannot write the declaration directly. This narrowly scoped
-- function lets the profile insert policy check only the signed-in user's row.
CREATE FUNCTION public.current_user_has_adult_declaration()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.adult_declarations d
    WHERE d.user_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.current_user_has_adult_declaration() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_has_adult_declaration() TO authenticated;

DROP POLICY "Users can insert own profile" ON public.profiles;
CREATE POLICY "Adults can insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND public.current_user_has_adult_declaration()
  );

COMMIT;
