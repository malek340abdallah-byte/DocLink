
import { connection, NextResponse } from "next/server";
import { DateTime } from "luxon";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  assertClinicPermission,
  ClinicPermissionError,
} from "@/lib/clinic/permissions";

type RouteContext = {
  params: Promise<{
    clinicId: string;
    doctorId: string;
  }>;
};

function formatTime(value: DateTime) {
  return value.toFormat("HH:mm");
}

function timeToMinutes(value: Date) {
  return value.getUTCHours() * 60 + value.getUTCMinutes();
}

export async function GET(
  request: Request,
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

    const date = new URL(request.url).searchParams.get("date");

    if (
      !date ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !DateTime.fromISO(date, { zone: "UTC" }).isValid ||
      DateTime.fromISO(date, { zone: "UTC" }).toISODate() !== date
    ) {
      return NextResponse.json(
        { error: "A valid date is required (YYYY-MM-DD)" },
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

    const [clinic, doctor] = await Promise.all([
      prisma.clinic.findUnique({
        where: { id: clinicId },
        select: { timezone: true },
      }),
      prisma.doctor.findUnique({
        where: { id: doctorId },
        select: { consultationMinutes: true },
      }),
    ]);

    if (!clinic || !doctor) {
      return NextResponse.json(
        { error: "Clinic or doctor not found" },
        { status: 404 }
      );
    }

    if (
      !Number.isInteger(doctor.consultationMinutes) ||
      doctor.consultationMinutes <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid consultation duration" },
        { status: 409 }
      );
    }

    const dayStart = DateTime.fromISO(date, {
      zone: clinic.timezone,
    }).startOf("day");

    const dayEnd = dayStart.plus({ days: 1 });

    if (!dayStart.isValid || !dayEnd.isValid) {
      return NextResponse.json(
        { error: "Invalid clinic timezone" },
        { status: 400 }
      );
    }

    const weekday = dayStart.weekday % 7;

    const [rules, exceptions, appointments] = await Promise.all([
      prisma.availabilityRule.findMany({
        where: {
          assignmentId: assignment.id,
          weekday,
        },
        orderBy: { startLocalTime: "asc" },
      }),

      prisma.availabilityException.findMany({
        where: {
          doctorId,
          clinicId,
          startsAt: { lt: dayEnd.toJSDate() },
          endsAt: { gt: dayStart.toJSDate() },
        },
        select: {
          startsAt: true,
          endsAt: true,
        },
      }),

      prisma.appointment.findMany({
        where: {
          doctorId,
          clinicId,
          status: { not: "CANCELLED" },
          startsAt: { lt: dayEnd.toJSDate() },
          endsAt: { gt: dayStart.toJSDate() },
        },
        select: {
          startsAt: true,
          endsAt: true,
        },
      }),
    ]);

    const slots: Array<{
      startTime: string;
      endTime: string;
      startsAt: string;
      endsAt: string;
      status: "AVAILABLE" | "BOOKED" | "UNAVAILABLE";
    }> = [];

    for (const rule of rules) {
      const effectiveFrom = rule.effectiveFrom
        ? rule.effectiveFrom.toISOString().slice(0, 10)
        : null;

      const effectiveUntil = rule.effectiveUntil
        ? rule.effectiveUntil.toISOString().slice(0, 10)
        : null;

      if (
        (effectiveFrom && date < effectiveFrom) ||
        (effectiveUntil && date > effectiveUntil)
      ) {
        continue;
      }

      const startMinute = timeToMinutes(rule.startLocalTime);
      const endMinute = timeToMinutes(rule.endLocalTime);

      for (
        let minute = startMinute;
        minute + doctor.consultationMinutes <= endMinute;
        minute += doctor.consultationMinutes
      ) {
        const start = dayStart.plus({ minutes: minute });
        const end = start.plus({
          minutes: doctor.consultationMinutes,
        });

        if (
          !start.isValid ||
          !end.isValid ||
          start.toISODate() !== date ||
          end.toISODate() !== date
        ) {
          continue;
        }

        const startsAt = start.toUTC().toJSDate();
        const endsAt = end.toUTC().toJSDate();

        const hasException = exceptions.some(
  (exception) =>
    exception.startsAt < endsAt &&
    exception.endsAt > startsAt
);

const hasAppointment = appointments.some(
  (appointment) =>
    appointment.startsAt < endsAt &&
    appointment.endsAt > startsAt
);

const hasPassed = startsAt.getTime() <= Date.now();

slots.push({
  startTime: formatTime(start),
  endTime: formatTime(end),
  startsAt: startsAt.toISOString(),
  endsAt: endsAt.toISOString(),
  status: hasException
    ? "UNAVAILABLE"
    : hasAppointment
      ? "BOOKED"
      : hasPassed
        ? "UNAVAILABLE"
        : "AVAILABLE",
});
      }
    }

    return NextResponse.json(
      {
        date,
        timezone: clinic.timezone,
        consultationMinutes: doctor.consultationMinutes,
        slots,
      },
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

    console.error("Available slots retrieval failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
