BEGIN;

-- ============================================================
-- LinkHub — Contact block type
-- Why: creators can display professional contact cards with
-- 1-click email copy, direct mailto and partnerships outreach.
-- @see context.md
-- ============================================================

ALTER TABLE public.sections DROP CONSTRAINT IF EXISTS sections_type_check;

ALTER TABLE public.sections
  ADD CONSTRAINT sections_type_check CHECK (type IN
    ('link', 'header', 'product', 'panel', 'coupon', 'community', 'video', 'text', 'contact'));

COMMIT;
