
CREATE TABLE public.clinic_memberships (
  id UUID NOT NULL,
  clinic_id UUID NOT NULL,
  auth_user_id UUID NOT NULL,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'INVITED',
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at TIMESTAMP(3),

  CONSTRAINT clinic_memberships_pkey
    PRIMARY KEY (id),

  CONSTRAINT clinic_memberships_clinic_id_auth_user_id_key
    UNIQUE (clinic_id, auth_user_id),

  CONSTRAINT clinic_memberships_valid_role
    CHECK (role IN ('OWNER', 'ADMIN', 'RECEPTIONIST')),

  CONSTRAINT clinic_memberships_valid_status
    CHECK (status IN ('INVITED', 'ACTIVE', 'SUSPENDED', 'REVOKED')),

  CONSTRAINT clinic_memberships_active_requires_acceptance
    CHECK (status <> 'ACTIVE' OR accepted_at IS NOT NULL),

  CONSTRAINT clinic_memberships_invited_not_accepted
    CHECK (status <> 'INVITED' OR accepted_at IS NULL),

  CONSTRAINT clinic_memberships_clinic_id_fkey
    FOREIGN KEY (clinic_id)
    REFERENCES public.clinics(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,

  CONSTRAINT clinic_memberships_auth_user_id_fkey
    FOREIGN KEY (auth_user_id)
    REFERENCES auth.users(id)
    ON DELETE RESTRICT
);

CREATE INDEX clinic_memberships_auth_user_id_status_idx
ON public.clinic_memberships(auth_user_id, status);

ALTER TABLE public.clinic_memberships
ENABLE ROW LEVEL SECURITY;
