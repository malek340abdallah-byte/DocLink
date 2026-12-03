
-- Ensure RLS is enabled for patients
ALTER TABLE public.patients
ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read patient records.
-- Actual row visibility is controlled by the policy below.
GRANT SELECT ON public.patients TO authenticated;

-- A patient may read only their own record.
CREATE POLICY "patients_select_own"
ON public.patients
FOR SELECT
TO authenticated
USING (
  auth_user_id = (SELECT auth.uid())
);
