-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

-- CreateTable
CREATE TABLE "doctors" (
    "id" UUID NOT NULL,
    "auth_user_id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "consultation_minutes" INTEGER NOT NULL DEFAULT 20,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinics" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Beirut',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_clinic_assignments" (
    "id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "clinic_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "accepted_at" TIMESTAMP(3),

    CONSTRAINT "doctor_clinic_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" UUID NOT NULL,
    "auth_user_id" UUID,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability_rules" (
    "id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "start_local_time" TIME(0) NOT NULL,
    "end_local_time" TIME(0) NOT NULL,
    "effective_from" DATE,
    "effective_until" DATE,

    CONSTRAINT "availability_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability_exceptions" (
    "id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "clinic_id" UUID,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "availability_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointments" (
    "id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "clinic_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'CONFIRMED',
    "booking_reference" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "doctors_auth_user_id_key" ON "doctors"("auth_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "doctor_clinic_assignments_doctor_id_clinic_id_key" ON "doctor_clinic_assignments"("doctor_id", "clinic_id");

-- CreateIndex
CREATE UNIQUE INDEX "patients_auth_user_id_key" ON "patients"("auth_user_id");

-- CreateIndex
CREATE INDEX "availability_rules_assignment_id_weekday_idx" ON "availability_rules"("assignment_id", "weekday");

-- CreateIndex
CREATE INDEX "availability_exceptions_doctor_id_starts_at_ends_at_idx" ON "availability_exceptions"("doctor_id", "starts_at", "ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "appointments_booking_reference_key" ON "appointments"("booking_reference");

-- CreateIndex
CREATE INDEX "appointments_doctor_id_starts_at_idx" ON "appointments"("doctor_id", "starts_at");

-- CreateIndex
CREATE INDEX "appointments_clinic_id_starts_at_idx" ON "appointments"("clinic_id", "starts_at");

-- CreateIndex
CREATE INDEX "appointments_patient_id_starts_at_idx" ON "appointments"("patient_id", "starts_at");

-- AddForeignKey
ALTER TABLE "doctor_clinic_assignments" ADD CONSTRAINT "doctor_clinic_assignments_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_clinic_assignments" ADD CONSTRAINT "doctor_clinic_assignments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_rules" ADD CONSTRAINT "availability_rules_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "doctor_clinic_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_exceptions" ADD CONSTRAINT "availability_exceptions_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_exceptions" ADD CONSTRAINT "availability_exceptions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Enable GiST equality support
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Prevent invalid appointment durations
ALTER TABLE public.appointments
ADD CONSTRAINT appointment_valid_interval
CHECK (ends_at > starts_at);

-- Prevent overlapping appointments
-- for the same doctor, across all clinics
ALTER TABLE public.appointments
ADD CONSTRAINT doctor_no_overlapping_appointments
EXCLUDE USING gist (
  doctor_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
)
WHERE (
  status IN (
    'CONFIRMED',
    'CHECKED_IN',
    'COMPLETED',
    'NO_SHOW'
  )
);


-- Doctors must have a positive consultation duration
ALTER TABLE public.doctors
ADD CONSTRAINT doctor_valid_consultation_duration
CHECK (consultation_minutes > 0);

-- Valid weekday: 0 = Sunday, 6 = Saturday
ALTER TABLE public.availability_rules
ADD CONSTRAINT availability_valid_weekday
CHECK (weekday BETWEEN 0 AND 6);

-- Working hours must have a positive duration
ALTER TABLE public.availability_rules
ADD CONSTRAINT availability_valid_hours
CHECK (end_local_time > start_local_time);

-- Schedule effective dates must be valid
ALTER TABLE public.availability_rules
ADD CONSTRAINT availability_valid_dates
CHECK (
  effective_from IS NULL
  OR effective_until IS NULL
  OR effective_until >= effective_from
);

-- Absences and blocks must have a positive duration
ALTER TABLE public.availability_exceptions
ADD CONSTRAINT exception_valid_interval
CHECK (ends_at > starts_at);

-- An appointment's doctor must belong to its clinic
ALTER TABLE public.appointments
ADD CONSTRAINT appointment_valid_doctor_clinic
FOREIGN KEY (doctor_id, clinic_id)
REFERENCES public.doctor_clinic_assignments
  (doctor_id, clinic_id);

-- Clinic-specific exceptions must refer to a
-- valid doctor-clinic association
ALTER TABLE public.availability_exceptions
ADD CONSTRAINT exception_valid_doctor_clinic
FOREIGN KEY (doctor_id, clinic_id)
REFERENCES public.doctor_clinic_assignments
  (doctor_id, clinic_id);
