
-- Connect registered patients to Supabase Auth.
-- Guest patients may have a NULL auth_user_id.

ALTER TABLE public.patients
ADD CONSTRAINT patients_auth_user_id_fkey
FOREIGN KEY (auth_user_id)
REFERENCES auth.users(id)
ON DELETE SET NULL;
