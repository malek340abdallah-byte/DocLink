
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  assertClinicPermission,
  ClinicPermissionError,
} from "@/lib/clinic/permissions";
import { lockDoctorSchedule } from "@/lib/booking/lock-doctor-schedule";

const uuidSchema = z.string().uuid();

const patchSchema = z.object({
  weekday: z.number().int().min(0).max(6).optional(),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
  effectiveFrom: z.string().nullable().optional(),
  effectiveUntil: z.string().nullable().optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field must be provided"
);

class ScheduleRuleError extends Error {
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
    ruleId: string;
  }>;
};

function timeToDate(value: string): Date {
  const [hours, minutes] = value.split(":").map(Number);

  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}

function dateToDate(value?: string | null): Date | null {
  if (!value) return null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ScheduleRuleError(400, "Invalid effective date");
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new ScheduleRuleError(400, "Invalid effective date");
  }

  return date;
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

// Verify the doctor, clinic membership and schedule permission
// again inside the transaction.
async function authorizeScheduleChange(
  tx: Prisma.TransactionClient,
  userId: string,
  clinicId: string,
  doctorId: string
) {
  const doctorExists = await lockDoctorSchedule(tx, doctorId);

  if (!doctorExists) {
    throw new ScheduleRuleError(404, "Doctor not found");
  }

  const memberships = await tx.$queryRaw<
    Array<{ id: string }>
  >`
    SELECT id
    FROM public.clinic_memberships
    WHERE clinic_id = ${clinicId}::uuid
      AND auth_user_id = ${userId}::uuid
      AND status = 'ACTIVE'
      AND accepted_at IS NOT NULL
      AND role IN ('OWNER', 'ADMIN')
    FOR SHARE
  `;

  if (memberships.length === 0) {
    throw new ScheduleRuleError(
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
    throw new ScheduleRuleError(
      409,
      "Doctor is not active at this clinic"
    );
  }

  return assignment.id;
}

// PATCH: Update an existing working-hours rule.
export async function PATCH(
  request: Request,
  context: RouteContext
) {
  await connection();

  try {
    const { clinicId, doctorId, ruleId } =
      await context.params;

    if (
      !uuidSchema.safeParse(clinicId).success ||
      !uuidSchema.safeParse(doctorId).success ||
      !uuidSchema.safeParse(ruleId).success
    ) {
      return NextResponse.json(
        { error: "Invalid clinic, doctor or rule ID" },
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

    await assertClinicPermission(
      user.id,
      clinicId,
      "MANAGE_SCHEDULE"
    );

    const body: unknown = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid schedule update" },
        { status: 400 }
      );
    }

    const rule = await prisma.$transaction(async (tx) => {
      const assignmentId = await authorizeScheduleChange(
        tx,
        user.id,
        clinicId,
        doctorId
      );

      const existing = await tx.availabilityRule.findFirst({
        where: {
          id: ruleId,
          assignmentId,
        },
      });

      if (!existing) {
        throw new ScheduleRuleError(
          404,
          "Availability rule not found"
        );
      }

      const weekday =
        parsed.data.weekday ?? existing.weekday;

      const startTime =
        parsed.data.startTime !== undefined
          ? timeToDate(parsed.data.startTime)
          : existing.startLocalTime;

      const endTime =
        parsed.data.endTime !== undefined
          ? timeToDate(parsed.data.endTime)
          : existing.endLocalTime;

      const effectiveFrom =
        parsed.data.effectiveFrom !== undefined
          ? dateToDate(parsed.data.effectiveFrom)
          : existing.effectiveFrom;

      const effectiveUntil =
        parsed.data.effectiveUntil !== undefined
          ? dateToDate(parsed.data.effectiveUntil)
          : existing.effectiveUntil;

      if (startTime >= endTime) {
        throw new ScheduleRuleError(
          400,
          "End time must be after start time"
        );
      }

      const fromString = formatDate(effectiveFrom);
      const untilString = formatDate(effectiveUntil);

      if (
        fromString &&
        untilString &&
        untilString < fromString
      ) {
        throw new ScheduleRuleError(
          400,
          "Effective end date must not precede start date"
        );
      }

      const otherRules = await tx.availabilityRule.findMany({
        where: {
          assignmentId,
          weekday,
          id: { not: ruleId },
        },
      });

      const hasConflict = otherRules.some((other) => {
        const timeOverlap =
          startTime < other.endLocalTime &&
          endTime > other.startLocalTime;

        const dateOverlap = rangesOverlap(
          fromString,
          untilString,
          formatDate(other.effectiveFrom),
          formatDate(other.effectiveUntil)
        );

        return timeOverlap && dateOverlap;
      });

      if (hasConflict) {
        throw new ScheduleRuleError(
          409,
          "This rule overlaps an existing working-hours rule"
        );
      }

      return tx.availabilityRule.update({
        where: { id: ruleId },
        data: {
          weekday,
          startLocalTime: startTime,
          endLocalTime: endTime,
          effectiveFrom,
          effectiveUntil,
        },
      });
    });

    return NextResponse.json(
      { rule: rule },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    if (
      error instanceof ScheduleRuleError ||
      error instanceof ClinicPermissionError
    ) {
      return NextResponse.json(
        { error: error.message },
        {
          status:
            error instanceof ScheduleRuleError
              ? error.statusCode
              : 403,
        }
      );
    }

    console.error("Schedule rule update failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE: Remove an existing working-hours rule.
export async function DELETE(
  request: Request,
  context: RouteContext
) {
  await connection();

  try {
    const { clinicId, doctorId, ruleId } =
      await context.params;

    if (
      !uuidSchema.safeParse(clinicId).success ||
      !uuidSchema.safeParse(doctorId).success ||
      !uuidSchema.safeParse(ruleId).success
    ) {
      return NextResponse.json(
        { error: "Invalid clinic, doctor or rule ID" },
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

    await assertClinicPermission(
      user.id,
      clinicId,
      "MANAGE_SCHEDULE"
    );

    await prisma.$transaction(async (tx) => {
      const assignmentId = await authorizeScheduleChange(
        tx,
        user.id,
        clinicId,
        doctorId
      );

      const existing = await tx.availabilityRule.findFirst({
        where: {
          id: ruleId,
          assignmentId,
        },
        select: {
          id: true,
        },
      });

      if (!existing) {
        throw new ScheduleRuleError(
          404,
          "Availability rule not found"
        );
      }

      await tx.availabilityRule.delete({
        where: { id: ruleId },
      });
    });

    return NextResponse.json(
      {
        success: true,
        deletedRuleId: ruleId,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    if (
      error instanceof ScheduleRuleError ||
      error instanceof ClinicPermissionError
    ) {
      return NextResponse.json(
        { error: error.message },
        {
          status:
            error instanceof ScheduleRuleError
              ? error.statusCode
              : 403,
        }
      );
    }

    console.error("Schedule rule deletion failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
