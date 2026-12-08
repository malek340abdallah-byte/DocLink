
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  assertClinicPermission,
  ClinicPermissionError,
} from "@/lib/clinic/permissions";
import { lockDoctorSchedule } from "@/lib/booking/lock-doctor-schedule";

const availabilitySchema = z.object({
  weekday: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  effectiveFrom: z.string().nullable().optional(),
  effectiveUntil: z.string().nullable().optional(),
}).strict();

class AvailabilityError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
  }
}

type RouteContext = {
  params: Promise<{
    clinicId: string;
    doctorId: string;
  }>;
};

function timeToDate(value: string): Date {
  const [hours, minutes] = value.split(":").map(Number);

  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}

function dateToDate(value?: string | null): Date | null {
  if (!value) return null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AvailabilityError(400, "Invalid effective date");
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new AvailabilityError(400, "Invalid effective date");
  }

  return date;
}

function formatTime(value: Date): string {
  const hours = String(value.getUTCHours()).padStart(2, "0");
  const minutes = String(value.getUTCMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}

function formatDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function rangesOverlap(
  startA: string | null,
  endA: string | null,
  startB: string | null,
  endB: string | null
): boolean {
  const aStart = startA ?? "0000-01-01";
  const aEnd = endA ?? "9999-12-31";
  const bStart = startB ?? "0000-01-01";
  const bEnd = endB ?? "9999-12-31";

  return aStart <= bEnd && bStart <= aEnd;
}

function formatRule(rule: {
  id: string;
  weekday: number;
  startLocalTime: Date;
  endLocalTime: Date;
  effectiveFrom: Date | null;
  effectiveUntil: Date | null;
}) {
  return {
    id: rule.id,
    weekday: rule.weekday,
    startTime: formatTime(rule.startLocalTime),
    endTime: formatTime(rule.endLocalTime),
    effectiveFrom: formatDate(rule.effectiveFrom),
    effectiveUntil: formatDate(rule.effectiveUntil),
  };
}

// GET: Retrieve weekly working hours.
export async function GET(
  _request: Request,
  context: RouteContext
) {
  await connection();

  try {
    const { clinicId, doctorId } = await context.params;

    if (
      !z.string().uuid().safeParse(clinicId).success ||
      !z.string().uuid().safeParse(doctorId).success
    ) {
      return NextResponse.json(
        { error: "Invalid clinic or doctor ID" },
        { status: 400 }
      );
    }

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

    await assertClinicPermission(
      user.id,
      clinicId,
      "MANAGE_SCHEDULE"
    );

    const assignment =
      await prisma.doctorClinicAssignment.findUnique({
        where: {
          doctorId_clinicId: {
            doctorId,
            clinicId,
          },
        },
        select: {
          id: true,
          status: true,
          acceptedAt: true,
        },
      });

    if (
      !assignment ||
      assignment.status !== "ACTIVE" ||
      !assignment.acceptedAt
    ) {
      return NextResponse.json(
        { error: "Doctor is not active at this clinic" },
        { status: 409 }
      );
    }

    const rules = await prisma.availabilityRule.findMany({
      where: {
        assignmentId: assignment.id,
      },
      orderBy: [
        { weekday: "asc" },
        { startLocalTime: "asc" },
      ],
    });

    return NextResponse.json(
      { rules: rules.map(formatRule) },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    if (error instanceof ClinicPermissionError) {
      return NextResponse.json(
        { error: error.message },
        { status: 403 }
      );
    }

    console.error("Availability retrieval failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST: Create a recurring weekly working-hours rule.
export async function POST(
  request: Request,
  context: RouteContext
) {
  try {
    const { clinicId, doctorId } = await context.params;

    if (
      !z.string().uuid().safeParse(clinicId).success ||
      !z.string().uuid().safeParse(doctorId).success
    ) {
      return NextResponse.json(
        { error: "Invalid clinic or doctor ID" },
        { status: 400 }
      );
    }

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
    const parsed = availabilitySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid availability rule" },
        { status: 400 }
      );
    }

    const {
      weekday,
      startTime,
      endTime,
      effectiveFrom,
      effectiveUntil,
    } = parsed.data;

    if (startTime >= endTime) {
      return NextResponse.json(
        { error: "End time must be after start time" },
        { status: 400 }
      );
    }

    const effectiveFromDate = dateToDate(effectiveFrom);
    const effectiveUntilDate = dateToDate(effectiveUntil);

    if (
      effectiveFrom &&
      effectiveUntil &&
      effectiveUntil < effectiveFrom
    ) {
      return NextResponse.json(
        { error: "Effective end date must not precede start date" },
        { status: 400 }
      );
    }

    await assertClinicPermission(
      user.id,
      clinicId,
      "MANAGE_SCHEDULE"
    );

    const rule = await prisma.$transaction(async (tx) => {
      // Lock the doctor schedule to coordinate with bookings.
      const doctorExists = await lockDoctorSchedule(tx, doctorId);

      if (!doctorExists) {
        throw new AvailabilityError(404, "Doctor not found");
      }

      // Recheck and lock the owner's/admin's membership.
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
        throw new AvailabilityError(
          403,
          "Insufficient clinic permissions"
        );
      }

      const assignment =
        await tx.doctorClinicAssignment.findUnique({
          where: {
            doctorId_clinicId: {
              doctorId,
              clinicId,
            },
          },
          select: {
            id: true,
            status: true,
            acceptedAt: true,
          },
        });

      if (
        !assignment ||
        assignment.status !== "ACTIVE" ||
        !assignment.acceptedAt
      ) {
        throw new AvailabilityError(
          409,
          "Doctor is not active at this clinic"
        );
      }

      const newStart = timeToDate(startTime);
      const newEnd = timeToDate(endTime);

      const existingRules =
        await tx.availabilityRule.findMany({
          where: {
            assignmentId: assignment.id,
            weekday,
          },
        });

      const hasConflict = existingRules.some((existing) => {
        const timeOverlap =
          newStart < existing.endLocalTime &&
          newEnd > existing.startLocalTime;

        const dateOverlap = rangesOverlap(
          effectiveFrom ?? null,
          effectiveUntil ?? null,
          formatDate(existing.effectiveFrom),
          formatDate(existing.effectiveUntil)
        );

        return timeOverlap && dateOverlap;
      });

      if (hasConflict) {
        throw new AvailabilityError(
          409,
          "This rule overlaps an existing working-hours rule"
        );
      }

      return tx.availabilityRule.create({
        data: {
          assignmentId: assignment.id,
          weekday,
          startLocalTime: newStart,
          endLocalTime: newEnd,
          effectiveFrom: effectiveFromDate,
          effectiveUntil: effectiveUntilDate,
        },
      });
    });

    return NextResponse.json(
      { rule: formatRule(rule) },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    if (error instanceof AvailabilityError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (error instanceof ClinicPermissionError) {
      return NextResponse.json(
        { error: error.message },
        { status: 403 }
      );
    }

    console.error("Availability creation failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
