
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  assertClinicPermission,
  ClinicPermissionError,
} from "@/lib/clinic/permissions";
import { lockDoctorSchedule } from "@/lib/booking/lock-doctor-schedule";

const uuidSchema = z.string().uuid();

const statusSchema = z.object({
  status: z.enum([
    "CHECKED_IN",
    "COMPLETED",
    "CANCELLED",
    "NO_SHOW",
  ]),
}).strict();

type TargetStatus = z.infer<typeof statusSchema>["status"];

class AppointmentStatusError extends Error {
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
    appointmentId: string;
  }>;
};

function canTransition(
  currentStatus: string,
  nextStatus: TargetStatus
): boolean {
  const allowedTransitions: Record<string, TargetStatus[]> = {
    CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
    CHECKED_IN: ["COMPLETED", "CANCELLED"],
  };

  return (
    allowedTransitions[currentStatus]?.includes(nextStatus) ?? false
  );
}

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  try {
    const { clinicId, appointmentId } = await context.params;

    // 1. Validate route parameters.
    if (
      !uuidSchema.safeParse(clinicId).success ||
      !uuidSchema.safeParse(appointmentId).success
    ) {
      return NextResponse.json(
        { error: "Invalid clinic or appointment ID" },
        { status: 400 }
      );
    }

    // 2. Validate request origin.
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

    // 3. Authenticate the Supabase user.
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

    // 4. Validate the requested status.
    const body: unknown = await request.json().catch(() => null);
    const parsed = statusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid appointment status" },
        { status: 400 }
      );
    }

    const nextStatus = parsed.data.status;

    // 5. Verify clinic appointment-management permission.
    await assertClinicPermission(
      user.id,
      clinicId,
      "MANAGE_APPOINTMENTS"
    );

    // 6. Lock and update the appointment transactionally.
    const updatedAppointment = await prisma.$transaction(
      async (tx) => {
        // Coordinate status updates with booking operations.
        const appointmentInfo = await tx.appointment.findFirst({
          where: {
            id: appointmentId,
            clinicId,
          },
          select: {
            doctorId: true,
          },
        });

        if (!appointmentInfo) {
          throw new AppointmentStatusError(
            404,
            "Appointment not found"
          );
        }

        const doctorExists = await lockDoctorSchedule(
          tx,
          appointmentInfo.doctorId
        );

        if (!doctorExists) {
          throw new AppointmentStatusError(
            404,
            "Doctor not found"
          );
        }

        // Recheck clinic membership inside the transaction.
        const memberships = await tx.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT id
          FROM public.clinic_memberships
          WHERE clinic_id = ${clinicId}::uuid
            AND auth_user_id = ${user.id}::uuid
            AND status = 'ACTIVE'
            AND accepted_at IS NOT NULL
            AND role IN ('OWNER', 'ADMIN', 'RECEPTIONIST')
          FOR SHARE
        `;

        if (memberships.length === 0) {
          throw new AppointmentStatusError(
            403,
            "Insufficient clinic permissions"
          );
        }

        const appointment = await tx.appointment.findFirst({
          where: {
            id: appointmentId,
            clinicId,
          },
          select: {
            id: true,
            status: true,
            startsAt: true,
          },
        });

        if (!appointment) {
          throw new AppointmentStatusError(
            404,
            "Appointment not found"
          );
        }

        // Only allow valid appointment status transitions.
        if (!canTransition(appointment.status, nextStatus)) {
          throw new AppointmentStatusError(
            409,
            `Cannot change appointment from ${appointment.status} to ${nextStatus}`
          );
        }

        // A patient cannot be marked as a no-show before the appointment.
        if (
          nextStatus === "NO_SHOW" &&
          appointment.startsAt.getTime() > Date.now()
        ) {
          throw new AppointmentStatusError(
            409,
            "An upcoming appointment cannot be marked as no-show"
          );
        }

        // Update only if the current status has not changed.
        const result = await tx.appointment.updateMany({
          where: {
            id: appointmentId,
            clinicId,
            status: appointment.status,
          },
          data: {
            status: nextStatus,
          },
        });

        if (result.count !== 1) {
          throw new AppointmentStatusError(
            409,
            "Appointment status changed. Please retry."
          );
        }

        return {
          id: appointment.id,
          status: nextStatus,
        };
      },
      {
        timeout: 10000,
      }
    );

    return NextResponse.json(
      { appointment: updatedAppointment },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    if (error instanceof AppointmentStatusError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    if (error instanceof ClinicPermissionError) {
      return NextResponse.json(
        { error: "Insufficient clinic permissions" },
        { status: 403 }
      );
    }

    console.error("Appointment status update failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
