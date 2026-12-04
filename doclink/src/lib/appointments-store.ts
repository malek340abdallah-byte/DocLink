
export type Appointment = {
  id: string;
  patientId: string;
  slotId: string;
  status: "pending" | "confirmed" | "cancelled";
  createdAt: string;
};

const appointments: Appointment[] = [];

export function createAppointment(
  patientId: string,
  slotId: string
): Appointment {
  const appointment: Appointment = {
    id: crypto.randomUUID(),
    patientId,
    slotId,
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  appointments.push(appointment);

  return appointment;
}

export function findAppointment(id: string) {
  return appointments.find((appointment) => appointment.id === id);
}

export function updateAppointmentStatus(
  id: string,
  status: Appointment["status"]
) {
  const appointment = findAppointment(id);

  if (!appointment) {
    return null;
  }

  appointment.status = status;

  return appointment;
}
