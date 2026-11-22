export type AppointmentSlot = {
  time: string;
  available: boolean;
};

export type AppointmentRequest = {
  doctorId: string;
  date: string;
  time: string;
  patientName: string;
  email: string;
  phone: string;
  reason?: string;
};

/** Contains confirmation details only; patient contact information is deliberately excluded. */
export type MockBookingConfirmation = {
  bookingReference: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  clinicName: string;
  clinicAddress: string;
  location: string;
  appointmentDate: string;
  appointmentTime: string;
  createdAt: string;
  simulated: true;
};
