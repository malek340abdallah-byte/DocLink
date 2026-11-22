import { doctors } from "../data/doctors";
import { isValidAppointmentSelection } from "../lib/appointments";
import { validateBookingFields } from "../lib/bookingValidation";
import { getSpecialtyName } from "../lib/doctors";
import type { AppointmentRequest, MockBookingConfirmation } from "../types/appointment";

const storageKey = "doclink.mockBooking.v1";
const bookingUpdatedEvent = "doclink:mock-booking-updated";

/** Simulates booking creation. Replace this boundary with the booking API when it exists. */
export function createMockBooking(request: AppointmentRequest): MockBookingConfirmation {
  const doctor = doctors.find((item) => item.id === request.doctorId);
  if (!doctor) throw new Error("This doctor could not be found.");
  if (Object.keys(validateBookingFields({
    patientName: request.patientName,
    email: request.email,
    phone: request.phone,
    reason: request.reason ?? "",
  })).length > 0) {
    throw new Error("Please check the patient details and try again.");
  }
  if (!isValidAppointmentSelection(request.doctorId, request.date, request.time)) {
    throw new Error("That appointment time is no longer available. Please choose another time.");
  }

  const confirmation: MockBookingConfirmation = {
    bookingReference: `DL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    doctorId: doctor.id,
    doctorName: doctor.fullName,
    specialty: getSpecialtyName(doctor.specialtyId),
    clinicName: doctor.clinicName,
    clinicAddress: doctor.clinicAddress,
    location: doctor.location,
    appointmentDate: request.date,
    appointmentTime: request.time,
    createdAt: new Date().toISOString(),
    simulated: true,
  };

  // Do not persist patient name, email, phone, or reason in the mock confirmation.
  window.sessionStorage.setItem(storageKey, JSON.stringify(confirmation));
  window.dispatchEvent(new Event(bookingUpdatedEvent));
  return confirmation;
}

export function subscribeToMockBooking(callback: () => void): () => void {
  window.addEventListener(bookingUpdatedEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(bookingUpdatedEvent, callback);
    window.removeEventListener("storage", callback);
  };
}

export function getMockBookingSnapshot(): string | null {
  try {
    return window.sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function parseMockBookingSnapshot(raw: string | null): MockBookingConfirmation | null {
  if (!raw) return null;

  try {
    const value: unknown = JSON.parse(raw);
    if (!isMockBookingConfirmation(value)) return null;
    return value;
  } catch {
    return null;
  }
}

function isMockBookingConfirmation(value: unknown): value is MockBookingConfirmation {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    record.simulated === true &&
    typeof record.bookingReference === "string" &&
    typeof record.doctorId === "string" &&
    typeof record.doctorName === "string" &&
    typeof record.specialty === "string" &&
    typeof record.clinicName === "string" &&
    typeof record.clinicAddress === "string" &&
    typeof record.location === "string" &&
    typeof record.appointmentDate === "string" &&
    typeof record.appointmentTime === "string" &&
    typeof record.createdAt === "string"
  );
}
