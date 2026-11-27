
ALTER TABLE public.appointments
ADD COLUMN idempotency_key UUID;

CREATE UNIQUE INDEX
  appointment_patient_idempotency_key_unique
ON public.appointments (
  patient_id,
  idempotency_key
);
