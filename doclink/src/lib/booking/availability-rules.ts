import { DateTime } from "luxon";
import type { AppointmentStatus, Prisma } from "@/generated/prisma/client";

export const maximumConsultationMinutes = 1_439;

export type ScheduleInterval = {
  startsAt: Date;
  endsAt: Date;
};

export type CalendarDates = [DateTime, ...DateTime[]];

type WorkingHoursRule = {
  weekday: number;
  effectiveFrom: Date | null;
  effectiveUntil: Date | null;
  startLocalTime: Date;
  endLocalTime: Date;
};

// Match the doctor_no_overlapping_appointments exclusion constraint.
const blockingStatuses: AppointmentStatus[] = [
  "CONFIRMED",
  "CHECKED_IN",
  "COMPLETED",
  "NO_SHOW",
];

export function getCalendarDates(from: string, to: string): CalendarDates | null {
  // Count calendar labels in UTC so a change of clinic offset does not change the count.
  const first = DateTime.fromISO(from, { zone: "utc" });
  const last = DateTime.fromISO(to, { zone: "utc" });
  const difference = last.diff(first, "days").days;
  if (!Number.isInteger(difference) || difference < 0 || difference >= 14) {
    return null;
  }

  const dates: CalendarDates = [first];
  for (let day = 1; day <= difference; day++) {
    dates.push(first.plus({ days: day }));
  }
  return dates;
}

function timeSeconds(time: Date): number {
  // Prisma represents PostgreSQL TIME fields as UTC clock values in Date objects.
  return time.getUTCHours() * 3600 + time.getUTCMinutes() * 60 + time.getUTCSeconds();
}

export function workingHoursForDate(rule: WorkingHoursRule, date: DateTime) {
  const localDate = date.toISODate();
  if (!localDate || rule.weekday !== date.weekday % 7) return null;

  const effectiveFrom = rule.effectiveFrom?.toISOString().slice(0, 10);
  const effectiveUntil = rule.effectiveUntil?.toISOString().slice(0, 10);
  if ((effectiveFrom && localDate < effectiveFrom) ||
      (effectiveUntil && localDate > effectiveUntil)) {
    return null;
  }

  return {
    startSeconds: timeSeconds(rule.startLocalTime),
    endSeconds: timeSeconds(rule.endLocalTime),
  };
}

export function clockMinutes(time: DateTime): number {
  return time.hour * 60 + time.minute;
}

export function isSafeClinicInterval(start: DateTime, end: DateTime): boolean {
  return start.isValid && end.isValid && end.toMillis() > start.toMillis() &&
    start.toISODate() === end.toISODate() && start.offset === end.offset &&
    start.second === 0 && end.second === 0 &&
    start.millisecond === 0 && end.millisecond === 0 &&
    start.getPossibleOffsets().length === 1 && end.getPossibleOffsets().length === 1;
}

export function clinicSlot(
  date: DateTime,
  timezone: string,
  startMinute: number,
  duration: number
): ScheduleInterval | null {
  const start = DateTime.fromObject(
    {
      year: date.year,
      month: date.month,
      day: date.day,
      hour: Math.floor(startMinute / 60),
      minute: startMinute % 60,
    },
    { zone: timezone }
  );
  // Luxon can normalize a nonexistent clock time into a valid but different one.
  if (start.toISODate() !== date.toISODate() || clockMinutes(start) !== startMinute) {
    return null;
  }

  const end = start.plus({ minutes: duration });
  if (!isSafeClinicInterval(start, end)) return null;

  return { startsAt: start.toJSDate(), endsAt: end.toJSDate() };
}

export function scheduleBlockFilters(
  doctorId: string,
  clinicId: string,
  range: ScheduleInterval,
  excludeAppointmentId?: string
) {
  const overlaps = {
    doctorId,
    startsAt: { lt: range.endsAt },
    endsAt: { gt: range.startsAt },
  };

  return {
    exceptions: {
      ...overlaps,
      OR: [{ clinicId }, { clinicId: null }],
    } satisfies Prisma.AvailabilityExceptionWhereInput,
    appointments: {
      ...overlaps,
      status: { in: blockingStatuses },
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
    } satisfies Prisma.AppointmentWhereInput,
  };
}
