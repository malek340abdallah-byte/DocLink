import type { AppointmentRequest, BookingAppointment } from "../types/appointment";

export class AppointmentsApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "AppointmentsApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isBookingAppointment(value: unknown, request: AppointmentRequest): value is BookingAppointment {
  if (!isRecord(value)) return false;
  if (!["id", "bookingReference", "doctorId", "clinicId", "startsAt", "endsAt"].every(
    (key) => typeof value[key] === "string" && value[key].length > 0,
  ) || value.status !== "CONFIRMED") return false;
  const startsAt = Date.parse(value.startsAt as string);
  const endsAt = Date.parse(value.endsAt as string);
  return isUuid(value.id as string)
    && isUuid(value.doctorId as string)
    && isUuid(value.clinicId as string)
    && value.doctorId === request.doctorId
    && value.clinicId === request.clinicId
    && startsAt === Date.parse(request.startsAt)
    && Number.isFinite(endsAt)
    && endsAt > startsAt;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function createIdempotencyKey(): string {
  if (!globalThis.crypto?.randomUUID) throw new Error("This browser cannot safely start a booking. Please use an up-to-date browser.");
  return globalThis.crypto.randomUUID();
}

export async function createAppointment(request: AppointmentRequest, idempotencyKey: string): Promise<BookingAppointment> {
  if (!isUuid(request.doctorId) || !isUuid(request.clinicId) || !isUuid(idempotencyKey)
    || !Number.isFinite(Date.parse(request.startsAt)) || Date.parse(request.startsAt) <= Date.now()) {
    throw new AppointmentsApiError("A valid doctor, clinic, and booking request are required.", 400);
  }

  let response: Response;
  try {
    response = await fetch("/api/appointments", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(request),
    });
  } catch {
    throw new AppointmentsApiError("We could not reach the booking service. Check your connection and retry this same booking; the request key will be reused safely.", 0);
  }

  if (response.status !== 200 && response.status !== 201) {
    const fallback = response.status === 401
      ? "Please sign in again to book this appointment."
      : response.status === 400 || response.status === 422
        ? "Some appointment details are invalid. Review the selected time and try again."
        : response.status === 404
          ? "This doctor or your patient profile could not be found."
          : response.status === 409
            ? "That time is no longer available, or this request conflicts with an earlier booking. Choose another time."
            : response.status === 503
              ? "Booking is temporarily unavailable while the service is being configured. Please try again later."
              : "We could not confirm this appointment. Please try again.";
    throw new AppointmentsApiError(fallback, response.status);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AppointmentsApiError("The server did not return a booking confirmation. Please check your appointments before retrying.", response.status);
  }
  if (!isRecord(body) || !isBookingAppointment(body.appointment, request)) {
    throw new AppointmentsApiError("The server response did not include a valid appointment confirmation.", response.status);
  }
  return body.appointment;
}

export async function cancelAppointment(id: string): Promise<{ id: string; status: "CANCELLED" }> {
  let response: Response;
  try {
    response = await fetch(`/api/appointments/${encodeURIComponent(id)}/cancel`, {
      method: "PATCH",
      credentials: "same-origin",
    });
  } catch {
    throw new AppointmentsApiError("We could not reach the cancellation service. Check your connection and refresh the appointment before trying again.", 0);
  }

  if (!response.ok) {
    const fallback = response.status === 401
      ? "Please sign in again to cancel this appointment."
      : response.status === 404
        ? "This appointment could not be found for your account. Refresh the page and check its status."
        : response.status === 409
          ? "This appointment can no longer be cancelled. Refresh the page to see its current status."
          : response.status === 503
            ? "Cancellation is temporarily unavailable. Your appointment has not been changed."
            : "We could not confirm the cancellation. Your appointment has not been marked as cancelled.";
    throw new AppointmentsApiError(fallback, response.status);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AppointmentsApiError("The server did not confirm the cancellation. Refresh the appointment before retrying.", response.status);
  }
  if (!isRecord(body) || !isRecord(body.appointment) || body.appointment.id !== id || body.appointment.status !== "CANCELLED") {
    throw new AppointmentsApiError("The server response did not confirm the cancellation.", response.status);
  }
  return { id: body.appointment.id, status: "CANCELLED" };
}
