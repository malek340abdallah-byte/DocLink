
import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { lockDoctorSchedule } from "@/lib/booking/lock-doctor-schedule";

const absenceSchema = z.object({
  startsAt: z.iso.datetime({ offset: true }),
  endsAt: z.iso.datetime({ offset: true }),
  reason: z.string().trim().min(5).max(500),
}).strict();

class AbsenceError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
  }
}

export async function POST(
  request: Request,
  {
    params,
  }: {
    params: Promise<{
      clinicId: string;
      doctorId: string;
    }>;
  }
) {
  try {
    const { clinicId, doctorId } = await params;

    // 1. Validate route parameters
    const uuidSchema = z.string().uuid();

    if (
      !uuidSchema.safeParse(clinicId).success ||
      !uuidSchema.safeParse(doctorId).success
    ) {
      return NextResponse.json(
        { error: "Invalid clinic or doctor ID" },
        { status: 400 }
      );
    }

    // 2. Protect cookie-authenticated POST requests
    const origin = request.headers.get("origin");

    if (
      !origin ||
      origin !== new URL(request.url).origin
    ) {
      return NextResponse.json(
        { error: "Request origin not allowed" },
        { status: 403 }
      );
    }

    // 3. Verify Supabase identity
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

    // 4. Validate absence details
    const body: unknown = await request.json().catch(() => null);
    const parsed = absenceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid absence details" },
        { status: 400 }
      );
    }

    const startsAt = new Date(parsed.data.startsAt);
    const endsAt = new Date(parsed.data.endsAt);

    if (
      !Number.isFinite(startsAt.getTime()) ||
      !Number.isFinite(endsAt.getTime()) ||
      startsAt <= new Date() ||
      endsAt <= startsAt
    ) {
      return NextResponse.json(
        { error: "Invalid absence interval" },
        { status: 400 }
      );
    }

    // 5. Perform authorization and schedule changes
    // inside one transaction.
    const absence = await prisma.$transaction(
      async (tx) => {
        // Serialize operations for this doctor
        const doctorExists =
          await lockDoctorSchedule(tx, doctorId);

        if (!doctorExists) {
          throw new AbsenceError(404, "Doctor not found");
        }

        // Verify current clinic-level permissions.
        // FOR SHARE also protects this membership row
        // from concurrent changes while we proceed.
        const memberships = await tx.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT id
          FROM public.clinic_memberships
          WHERE clinic_id = ${clinicId}::uuid
            AND auth_user_id = ${user.id}::uuid
            AND status = 'ACTIVE'
            AND accepted_at IS NOT NULL
            AND role IN ('OWNER', 'ADMIN')
          FOR SHARE
        `;

        if (memberships.length === 0) {
          throw new AbsenceError(
            403,
            "Insufficient clinic permissions"
          );
        }

        // Verify doctor is active at this clinic
        const assignment =
          await tx.doctorClinicAssignment.findUnique({
            where: {
              doctorId_clinicId: {
                doctorId,
                clinicId,
              },
            },
            select: {
              status: true,
              acceptedAt: true,
            },
          });

        if (
          !assignment ||
          assignment.status !== "ACTIVE" ||
          !assignment.acceptedAt
        ) {
          throw new AbsenceError(
            409,
            "Doctor is not active at this clinic"
          );
        }

        // Never silently disrupt existing appointments.
        const conflicts = await tx.appointment.count({
          where: {
            doctorId,
            clinicId,
            startsAt: { lt: endsAt },
            endsAt: { gt: startsAt },
            status: {
              in: [
                "CONFIRMED",
                "CHECKED_IN",
                "COMPLETED",
                "NO_SHOW",
              ],
            },
          },
        });

        if (conflicts > 0) {
          throw new AbsenceError(
            409,
            `${conflicts} existing appointment(s) conflict with this absence`
          );
        }

        // Avoid duplicate or overlapping absence records
        const existingException =
          await tx.availabilityException.findFirst({
            where: {
              doctorId,
              clinicId,
              startsAt: { lt: endsAt },
              endsAt: { gt: startsAt },
            },
            select: { id: true },
          });

        if (existingException) {
          throw new AbsenceError(
            409,
            "An availability exception already exists"
          );
        }

        // Create the absence
        return tx.availabilityException.create({
          data: {
            doctorId,
            clinicId,
            startsAt,
            endsAt,
            reason: parsed.data.reason,
          },
          select: {
            id: true,
            doctorId: true,
            clinicId: true,
            startsAt: true,
            endsAt: true,
            reason: true,
          },
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
        timeout: 10000,
      }
    );

    return NextResponse.json(
      { absence },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    if (error instanceof AbsenceError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    console.error("Absence creation failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
