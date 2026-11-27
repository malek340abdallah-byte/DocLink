
CREATE TABLE public.clinic_staff_invitations (
  id UUID NOT NULL,
  clinic_id UUID NOT NULL,
  invitee_email TEXT NOT NULL,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  invited_by_auth_user_id UUID NOT NULL,
  expires_at TIMESTAMPTZ(3) NOT NULL,
  accepted_at TIMESTAMPTZ(3),
  created_at TIMESTAMPTZ(3) NOT NULL
    DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT clinic_staff_invitations_pkey
    PRIMARY KEY (id),

  CONSTRAINT clinic_staff_invitation_role_check
    CHECK (role IN ('ADMIN', 'RECEPTIONIST')),

  CONSTRAINT clinic_staff_invitation_status_check
    CHECK (
      status IN (
        'PENDING',
        'ACCEPTED',
        'REVOKED',
        'EXPIRED'
      )
    ),

  CONSTRAINT clinic_staff_invitation_email_check
    CHECK (
      invitee_email = lower(btrim(invitee_email))
      AND length(invitee_email) > 3
    ),

  CONSTRAINT clinic_staff_invitation_expiry_check
    CHECK (expires_at > created_at),

  CONSTRAINT clinic_staff_invitation_acceptance_check
    CHECK (
      (status = 'ACCEPTED') =
      (accepted_at IS NOT NULL)
    ),

  CONSTRAINT clinic_staff_invitations_clinic_id_fkey
    FOREIGN KEY (clinic_id)
    REFERENCES public.clinics(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,

  CONSTRAINT clinic_staff_invitations_inviter_fkey
    FOREIGN KEY (invited_by_auth_user_id)
    REFERENCES auth.users(id)
    ON DELETE RESTRICT
);

CREATE INDEX clinic_staff_invitations_clinic_id_status_idx
ON public.clinic_staff_invitations (
  clinic_id,
  status
);

CREATE INDEX clinic_staff_invitations_invitee_email_status_idx
ON public.clinic_staff_invitations (
  invitee_email,
  status
);

-- Prevent two pending invitations for
-- the same email at the same clinic.
CREATE UNIQUE INDEX clinic_staff_one_pending_invite_per_email
ON public.clinic_staff_invitations (
  clinic_id,
  invitee_email
)
WHERE status = 'PENDING';

-- Deny direct client access until explicit
-- RLS policies are introduced.
ALTER TABLE public.clinic_staff_invitations
ENABLE ROW LEVEL SECURITY;
