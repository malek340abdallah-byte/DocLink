
-- New invitations must start as PENDING.
ALTER TABLE public.doctor_clinic_assignments
ALTER COLUMN status SET DEFAULT 'PENDING';

-- An assignment cannot be ACTIVE
-- unless its invitation has been accepted.
ALTER TABLE public.doctor_clinic_assignments
ADD CONSTRAINT doctor_clinic_active_requires_acceptance
CHECK (
  status <> 'ACTIVE'
  OR accepted_at IS NOT NULL
);
