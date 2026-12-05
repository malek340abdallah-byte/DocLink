
import "server-only";
import { DateTime } from "luxon";
import type { Prisma } from "@/generated/prisma/client";
import { acceptedAssignmentWhere } from "@/lib/discovery/query";
import {
  clockMinutes,
  isSafeClinicInterval,
  scheduleBlockFilters,
  workingHoursForDate,
  type ScheduleInterval,
} from "./availability-rules";

export class SlotNotAvailableError extends Error {
  constructor(message = "Requested appointment slot is unavailable") {
    super(message);
    this.name = "SlotNotAvailableError";
  }
}

type BookingSlot = ScheduleInterval & {
  doctorId: string;
  clinicId: string;
  excludeAppointmentId?: string;
};

export async function assertSlotWithinAvailability(
  tx: Prisma.TransactionClient,
  slot: BookingSlot
) {
  const { doctorId, clinicId, startsAt, endsAt, excludeAppointmentId } = slot;

  if (
    !Number.isFinite(startsAt.getTime()) ||
    !Number.isFinite(endsAt.getTime()) ||
    endsAt <= startsAt
  ) {
    throw new SlotNotAvailableError("Invalid appointment interval");
  }

  const assignment = await tx.doctorClinicAssignment.findUnique({
    where: {
      doctorId_clinicId: { doctorId, clinicId },
      ...acceptedAssignmentWhere,
    },
    select: { id: true, clinic: { select: { timezone: true } } },
  });

  if (!assignment) {
    throw new SlotNotAvailableError("Doctor is not bookable at this clinic");
  }

  const zone = assignment.clinic.timezone;
  const start = DateTime.fromJSDate(startsAt, { zone });
  const end = DateTime.fromJSDate(endsAt, { zone });
  if (!start.isValid || !end.isValid) {
    throw new SlotNotAvailableError("Invalid clinic timezone");
  }

  if (!isSafeClinicInterval(start, end)) {
    throw new SlotNotAvailableError(
      "Appointments must fit within one clinic day at unambiguous local times"
    );
  }

  const rules = await tx.availabilityRule.findMany({
    where: { assignmentId: assignment.id, weekday: start.weekday % 7 },
  });

  const startSeconds = clockMinutes(start) * 60;
  const endSeconds = clockMinutes(end) * 60;
  const fitsWorkingHours = rules.some((rule) => {
    const hours = workingHoursForDate(rule, start);
    return hours && startSeconds >= hours.startSeconds && endSeconds <= hours.endSeconds;
  });

  if (!fitsWorkingHours) {
    throw new SlotNotAvailableError("Outside doctor's working hours");
  }

  const blocks = scheduleBlockFilters(doctorId, clinicId, slot, excludeAppointmentId);
  const exception = await tx.availabilityException.findFirst({
    where: blocks.exceptions,
    select: { id: true },
  });

  if (exception) {
    throw new SlotNotAvailableError("Doctor is unavailable during this period");
  }

  const conflict = await tx.appointment.findFirst({
    where: blocks.appointments,
    select: { id: true },
  });
  if (conflict) {
    throw new SlotNotAvailableError("Appointment slot already booked");
  }
}
