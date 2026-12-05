
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  assertSlotWithinAvailability,
  SlotNotAvailableError,
} from "@/lib/booking/check-availability";
import { lockDoctorSchedule } from "@/lib/booking/lock-doctor-schedule";

const bookingSchema = z.object({
  doctorId: z.string().uuid(),
  clinicId: z.string().uuid(),
  startsAt: z.iso.datetime({ offset: true }),
}).strict();

class BookingRequestError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code?: "CLINIC_NOT_PUBLISHED"
  ) {
    super(message);
  }
}

function databaseErrorDetails(error: unknown): string {
  const e = error as {
    code?: string;
    message?: string;
    meta?: { database_error?: string };
    cause?: {
      code?: string;
      sqlState?: string;
      message?: string;
    };
  } | null;

  return [
    e?.code,
    e?.message,
    e?.meta?.database_error,
    e?.cause?.code,
    e?.cause?.sqlState,
    e?.cause?.message,
  ].filter(Boolean).join(" ");
}

const appointmentSelect = {
  id: true,
  bookingReference: true,
  doctorId: true,
  clinicId: true,
  startsAt: true,
  endsAt: true,
  status: true,
} as const;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = bookingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid booking request" },
        { status: 400 }
      );
    }

    const key = z.string().uuid().safeParse(
      request.headers.get("Idempotency-Key")
    );

    if (!key.success) {
      return NextResponse.json(
        { error: "Valid Idempotency-Key header required" },
        { status: 400 }
      );
    }

    const { doctorId, clinicId } = parsed.data;
    const startsAt = new Date(parsed.data.startsAt);
    const idempotencyKey = key.data;

    const patient = await prisma.patient.findUnique({
      where: { authUserId: user.id },
      select: { id: true },
    });

    if (!patient) {
      return NextResponse.json(
        { error: "Patient profile not found" },
        { status: 404 }
      );
    }

    const patientId = patient.id;

    async function findExisting() {
      return prisma.appointment.findUnique({
        where: {
          patientId_idempotencyKey: {
            patientId,
            idempotencyKey,
          },
        },
        select: appointmentSelect,
      });
    }

    async function checkReplay() {
      const existing = await findExisting();

      if (!existing) return null;

      if (
        existing.doctorId !== doctorId ||
        existing.clinicId !== clinicId ||
        existing.startsAt.getTime() !== startsAt.getTime()
      ) {
        return NextResponse.json(
          {
            error: "Idempotency key already used for another booking",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { appointment: existing },
        {
          status: 200,
          headers: {
            "Cache-Control": "no-store",
            "Idempotency-Replayed": "true",
          },
        }
      );
    }

    const previous = await checkReplay();

    if (previous) return previous;

    if (
      !Number.isFinite(startsAt.getTime()) ||
      startsAt.getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { error: "Appointment must be in the future" },
        { status: 400 }
      );
    }

    let appointment;

    try {
      appointment = await prisma.$transaction(
        async (tx) => {
          const locked = await lockDoctorSchedule(tx, doctorId);

          if (!locked) {
            throw new BookingRequestError(
              404,
              "Doctor not found"
            );
          }

          // Keep publication stable until the booking transaction finishes.
          const [clinic] = await tx.$queryRaw<
            Array<{ isPublished: boolean }>
          >`
            SELECT is_published AS "isPublished"
            FROM public.clinics
            WHERE id = ${clinicId}::uuid
            FOR SHARE
          `;

          if (!clinic) {
            throw new SlotNotAvailableError(
              "Doctor is not bookable at this clinic"
            );
          }

          if (!clinic.isPublished) {
            throw new BookingRequestError(
              409,
              "Clinic is not published",
              "CLINIC_NOT_PUBLISHED"
            );
          }

          const doctor = await tx.doctor.findUnique({
            where: { id: doctorId },
            select: { consultationMinutes: true },
          });

          if (!doctor) {
            throw new BookingRequestError(
              404,
              "Doctor not found"
            );
          }

          if (doctor.consultationMinutes <= 0) {
            throw new BookingRequestError(
              409,
              "Invalid consultation duration"
            );
          }

          const endsAt = new Date(
            startsAt.getTime() +
            doctor.consultationMinutes * 60_000
          );

          if (!Number.isFinite(endsAt.getTime())) {
            throw new BookingRequestError(
              400,
              "Invalid appointment interval"
            );
          }

          await assertSlotWithinAvailability(tx, {
            doctorId,
            clinicId,
            startsAt,
            endsAt,
          });

          return tx.appointment.create({
            data: {
              id: randomUUID(),
              doctorId,
              clinicId,
              patientId,
              startsAt,
              endsAt,
              status: "CONFIRMED",
              bookingReference: `DL-${randomUUID()}`,
              idempotencyKey,
            },
            select: appointmentSelect,
          });
        },
        {
          isolationLevel:
            Prisma.TransactionIsolationLevel.ReadCommitted,
          timeout: 10000,
        }
      );
    } catch (creationError) {
      const replay = await checkReplay().catch(() => null);

      if (replay) return replay;

      throw creationError;
    }

    return NextResponse.json(
      { appointment },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    if (error instanceof BookingRequestError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }

    if (error instanceof SlotNotAvailableError) {
      return NextResponse.json(
        { error: error.message },
        { status: 409 }
      );
    }

    const details = databaseErrorDetails(error);

    if (
      /23P01|doctor_no_overlapping_appointments/i.test(details)
    ) {
      return NextResponse.json(
        { error: "Appointment slot already booked" },
        { status: 409 }
      );
    }

    if (/P2034|40001/.test(details)) {
      return NextResponse.json(
        { error: "Schedule changed. Please retry." },
        { status: 409 }
      );
    }

    if (/P2002|23505/.test(details)) {
      return NextResponse.json(
        { error: "Conflicting booking request" },
        { status: 409 }
      );
    }

    console.error("Booking creation failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const patient = await prisma.patient.findUnique({
      where: {
        authUserId: user.id,
      },
      select: {
        id: true,
      },
    });

    if (!patient) {
      return NextResponse.json(
        { error: "Patient profile not found" },
        { status: 404 }
      );
    }

    const appointments = await prisma.appointment.findMany({
      where: {
        patientId: patient.id,
      },
      select: {
        ...appointmentSelect,
        doctor: {
          select: {
            fullName: true,
            specialty: true,
          },
        },
        clinic: {
          select: {
            name: true,
            address: true,
            timezone: true,
          },
        },
      },
      orderBy: {
        startsAt: "desc",
      },
    });

    return NextResponse.json(
      { appointments },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Appointment retrieval failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
