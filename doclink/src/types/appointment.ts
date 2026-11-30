export type AppointmentSlot = {
  time: string;
  available: boolean;
};

export type BookingContext = {
  doctorId: string;
  clinicId: string;
  consultationMinutes: number;
  /** Exact ISO start times returned by a real availability source. */
  availableStartsAt?: string[];
};

export type BookingAppointment = {
  id: string;
  bookingReference: string;
  doctorId: string;
  clinicId: string;
  startsAt: string;
  endsAt: string;
  status: "CONFIRMED";
};

export type AppointmentStatus = "CONFIRMED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export type AppointmentToCancel = {
  id: string;
  startsAt: string;
  status: AppointmentStatus;
};

export type AppointmentRequest = {
  doctorId: string;
  clinicId: string;
  startsAt: string;
};
