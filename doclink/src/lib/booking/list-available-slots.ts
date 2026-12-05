import "server-only";

import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { acceptedAssignmentWhere, publicClinicWhere } from "@/lib/discovery/query";
import {
  clinicSlot,
  maximumConsultationMinutes,
  scheduleBlockFilters,
  workingHoursForDate,
  type CalendarDates,
  type ScheduleInterval,
} from "./availability-rules";

export async function listAvailableSlots(
  doctorId: string,
  clinicId: string,
  dates: CalendarDates
) {
  const first = dates[0];
  const last = dates[dates.length - 1];
  const schedule = await prisma.$transaction(async (tx) => {
    const assignment = await tx.doctorClinicAssignment.findUnique({
      where: {
        doctorId_clinicId: { doctorId, clinicId },
        ...acceptedAssignmentWhere,
        clinic: publicClinicWhere,
      },
      select: {
        clinic: { select: { timezone: true } },
        doctor: { select: { consultationMinutes: true } },
        availabilityRules: {
          where: {
            weekday: { in: [...new Set(dates.map((date) => date.weekday % 7))] },
            AND: [
              { OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: last.toJSDate() } }] },
              { OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: first.toJSDate() } }] },
            ],
          },
          select: {
            weekday: true,
            effectiveFrom: true,
            effectiveUntil: true,
            startLocalTime: true,
            endLocalTime: true,
          },
        },
      },
    });

    if (!assignment) return null;

    if (assignment.availabilityRules.length === 0) {
      return { assignment, busyIntervals: [] };
    }

    // Pad the UTC date range for any clinic offset, including dates with a midnight transition.
    const filters = scheduleBlockFilters(doctorId, clinicId, {
      startsAt: first.minus({ days: 1 }).toJSDate(),
      endsAt: last.plus({ days: 2 }).toJSDate(),
    });
    const select = { startsAt: true, endsAt: true } as const;
    const exceptions = await tx.availabilityException.findMany({ where: filters.exceptions, select });
    const appointments = await tx.appointment.findMany({ where: filters.appointments, select });
    return { assignment, busyIntervals: [...exceptions, ...appointments] };
  }, { isolationLevel: "RepeatableRead" });

  if (!schedule) return null;

  const { assignment, busyIntervals } = schedule;
  const { timezone } = assignment.clinic;
  const duration = assignment.doctor.consultationMinutes;
  if (!DateTime.now().setZone(timezone).isValid) {
    throw new Error("Invalid clinic timezone");
  }

  const result = { doctorId, clinicId, timezone };
  if (duration < 1 || duration > maximumConsultationMinutes) {
    return { ...result, slots: [] };
  }

  const now = Date.now();
  const candidates = new Map<number, ScheduleInterval>();
  for (const date of dates) {
    for (const rule of assignment.availabilityRules) {
      const hours = workingHoursForDate(rule, date);
      if (!hours) continue;

      // A legacy working-hours rule can contain seconds, but bookings start on whole minutes.
      const firstMinute = Math.ceil(hours.startSeconds / 60);
      for (let minute = firstMinute; (minute + duration) * 60 <= hours.endSeconds; minute += duration) {
        const slot = clinicSlot(date, timezone, minute, duration);
        if (slot && slot.startsAt.getTime() > now) {
          candidates.set(slot.startsAt.getTime(), slot);
        }
      }
    }
  }

  const ordered = [...candidates.values()].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  busyIntervals.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  let firstBlock = 0;
  const slots = ordered.filter((slot) => {
    while (firstBlock < busyIntervals.length && busyIntervals[firstBlock].endsAt <= slot.startsAt) {
      firstBlock++;
    }
    const block = busyIntervals[firstBlock];
    return !block || block.startsAt >= slot.endsAt;
  });

  return { ...result, slots };
}
