
import { NextResponse } from "next/server";
import {
  findAppointment,
  updateAppointmentStatus,
} from "@/lib/appointments-store";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const appointment = findAppointment(id);

  if (!appointment) {
    return NextResponse.json(
      {
        success: false,
        message: "Appointment not found",
      },
      { status: 404 }
    );
  }

  if (appointment.status !== "pending") {
    return NextResponse.json(
      {
        success: false,
        message: "Only pending appointments can be confirmed",
      },
      { status: 409 }
    );
  }

  const updatedAppointment = updateAppointmentStatus(
    id,
    "confirmed"
  );

  return NextResponse.json({
    success: true,
    message: "Appointment confirmed successfully",
    appointment: updatedAppointment,
  });
}
