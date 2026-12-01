import type { AppointmentSlot } from "../types/appointment";

const slotTimes = ["09:00", "09:30", "10:30", "11:30", "13:00", "14:30", "15:00", "16:30"];

export type AppointmentDateOption = {
  value: string;
  weekday: string;
  day: string;
  month: string;
};

function toDateValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getUpcomingAppointmentDates(count = 7): AppointmentDateOption[] {
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    return {
      value: toDateValue(date),
      weekday: new Intl.DateTimeFormat("en", { weekday: "short" }).format(date),
      day: new Intl.DateTimeFormat("en", { day: "numeric" }).format(date),
      month: new Intl.DateTimeFormat("en", { month: "short" }).format(date),
    };
  });
}

export function formatAppointmentDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", options ?? { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date);
}

export function formatAppointmentTime(value: string): string {
  const [hourText, minute] = value.split(":");
  const hour = Number(hourText);
  if (!Number.isInteger(hour) || !/^\d{2}$/.test(minute ?? "")) return value;
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minute} ${suffix}`;
}

/** Converts the clinic's local wall time to an ISO instant without relying on the patient's device timezone. */
export function clinicLocalTimeToIso(dateValue: string, timeValue: string, timeZone = "Asia/Beirut"): string | null {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);
  const timeParts = /^(\d{2}):(\d{2})$/.exec(timeValue);
  if (!dateParts || !timeParts) return null;
  const [, year, month, day] = dateParts;
  const [, hour, minute] = timeParts;
  const target = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  if (!Number.isFinite(target)) return null;

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  let candidate = target;
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map((part) => [part.type, part.value]));
      const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
      candidate += target - represented;
    }
    const check = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map((part) => [part.type, part.value]));
    if (Number(check.year) !== Number(year) || Number(check.month) !== Number(month) || Number(check.day) !== Number(day) || Number(check.hour) !== Number(hour) || Number(check.minute) !== Number(minute)) return null;
    return new Date(candidate).toISOString();
  } catch {
    return null;
  }
}

function getDoctorOffset(doctorId: string): number {
  return Array.from(doctorId).reduce((total, character) => total + character.charCodeAt(0), 0) % slotTimes.length;
}

export function getAppointmentSlots(doctorId: string, dateValue: string): AppointmentSlot[] {
  const date = new Date(`${dateValue}T12:00:00`);
  const daySeed = Number.isNaN(date.getTime()) ? 0 : date.getDay();
  const offset = getDoctorOffset(doctorId);

  return slotTimes.map((time, index) => ({
    time,
    // Deterministic mock availability keeps the demo repeatable and includes unavailable choices.
    available: (index + daySeed + offset) % 4 !== 0,
  }));
}

export function isValidAppointmentSelection(doctorId: string, date: string, time: string): boolean {
  const dateIsInRange = getUpcomingAppointmentDates(7).some((option) => option.value === date);
  if (!dateIsInRange) return false;
  return getAppointmentSlots(doctorId, date).some((slot) => slot.time === time && slot.available);
}
