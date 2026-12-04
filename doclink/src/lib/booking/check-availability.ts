
import "server-only";
import { DateTime } from "luxon";
import type { Prisma } from "@/generated/prisma/client";

export class SlotNotAvailableError extends Error {
  constructor(message = "Requested appointment slot is unavailable") {
    super(message);
    this.name = "SlotNotAvailableError";
  }
}

type BookingSlot = {
  doctorId: string;
  clinicId: string;
  startsAt: Date;
  endsAt: Date;
};

function dateOnly(date: Date) {
  return date.toISOString().slice(0, 10);
}

function timeMinutes(date: Date) {
  // Prisma represents PostgreSQL TIME fields as Date objects.
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

export async function assertSlotWithinAvailability(
  tx: Prisma.TransactionClient,
  slot: BookingSlot
) {
  const { doctorId, clinicId, startsAt, endsAt } = slot;

  // 1. Check doctor-clinic membership.
  const assignment =
    await tx.doctorClinicAssignment.findUnique({
      where: {
        doctorId_clinicId: { doctorId, clinicId },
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
    throw new SlotNotAvailableError(
      "Doctor is not bookable at this clinic"
    );
  }

  // 2. Get the clinic's timezone.
  const clinic = await tx.clinic.findUnique({
    where: { id: clinicId },
    select: { timezone: true },
  });

  if (!clinic) {
    throw new SlotNotAvailableError("Clinic not found");
  }

  if (
    !Number.isFinite(startsAt.getTime()) ||
    !Number.isFinite(endsAt.getTime()) ||
    endsAt <= startsAt
  ) {
    throw new SlotNotAvailableError("Invalid appointment interval");
  }

  const start = DateTime.fromJSDate(startsAt, {
    zone: clinic.timezone,
  });

  const end = DateTime.fromJSDate(endsAt, {
    zone: clinic.timezone,
  });

  if (!start.isValid || !end.isValid) {
    throw new SlotNotAvailableError("Invalid clinic timezone");
  }

  // Initial MVP: only same-day, minute-aligned appointments.
  if (
    start.toISODate() !== end.toISODate() ||
    start.second !== 0 ||
    end.second !== 0 ||
    start.millisecond !== 0 ||
    end.millisecond !== 0
  ) {
    throw new SlotNotAvailableError(
      "Appointments must fit within one clinic day"
    );
  }

  // 0 = Sunday, 1 = Monday, ... 6 = Saturday.
  const weekday = start.weekday % 7;
  const localDate = start.toISODate()!;

  const startMinute = start.hour * 60 + start.minute;
  const endMinute = end.hour * 60 + end.minute;

  // 3. Find recurring working-hour rules.
  const rules = await tx.availabilityRule.findMany({
    where: {
      assignmentId: assignment.id,
      weekday,
    },
  });

  const fitsWorkingHours = rules.some((rule) => {
    const effectiveFrom = rule.effectiveFrom
      ? dateOnly(rule.effectiveFrom)
      : null;

    const effectiveUntil = rule.effectiveUntil
      ? dateOnly(rule.effectiveUntil)
      : null;

    const validDate =
      (!effectiveFrom || localDate >= effectiveFrom) &&
      (!effectiveUntil || localDate <= effectiveUntil);

    const validTime =
      startMinute >= timeMinutes(rule.startLocalTime) &&
      endMinute <= timeMinutes(rule.endLocalTime);

    return validDate && validTime;
  });

  if (!fitsWorkingHours) {
    throw new SlotNotAvailableError(
      "Outside doctor's working hours"
    );
  }

  // 4. Check clinic-specific absences and exceptions.
  const exception =
    await tx.availabilityException.findFirst({
      where: {
        doctorId,
        clinicId,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true },
    });

  if (exception) {
    throw new SlotNotAvailableError(
      "Doctor is unavailable during this period"
    );
  }
}
