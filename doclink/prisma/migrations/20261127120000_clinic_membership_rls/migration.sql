
-- Ensure clinic membership RLS is enabled
ALTER TABLE public.clinic_memberships
ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to inspect their
-- own memberships.
GRANT SELECT
ON public.clinic_memberships
TO authenticated;

CREATE POLICY "clinic_memberships_select_own"
ON public.clinic_memberships
FOR SELECT
TO authenticated
USING (
  auth_user_id = (SELECT auth.uid())
);
