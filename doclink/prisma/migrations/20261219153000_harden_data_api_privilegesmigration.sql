-- Supabase PostgreSQL 17+, deployed as postgres.
BEGIN;

-- Prisma shadow replay can omit the history table.
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    REVOKE ALL PRIVILEGES ON TABLE public._prisma_migrations
      FROM PUBLIC, anon, authenticated, service_role;
  END IF;
END $$;

-- Leave backend grants and row policies on the nine application tables intact.
REVOKE ALL PRIVILEGES ON TABLE
  public.appointments,
  public.availability_exceptions,
  public.availability_rules,
  public.clinic_memberships,
  public.clinic_staff_invitations,
  public.clinics,
  public.doctor_clinic_assignments,
  public.doctors,
  public.patients
FROM anon, authenticated;

-- The two existing SELECT policies scope these reads to auth.uid().
GRANT SELECT ON TABLE public.patients, public.clinic_memberships
TO authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated;

COMMIT;
