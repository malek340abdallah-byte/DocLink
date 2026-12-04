
import "server-only";
import { prisma } from "@/lib/prisma";

export class DoctorClinicNotBookableError extends Error {
  constructor() {
    super("Doctor is not available for bookings at this clinic");
    this.name = "DoctorClinicNotBookableError";
  }
}

export async function assertDoctorCanBeBookedAtClinic(
  doctorId: string,
  clinicId: string
) {
  const assignment =
    await prisma.doctorClinicAssignment.findUnique({
      where: {
        doctorId_clinicId: {
          doctorId,
          clinicId,
        },
      },
      select: {
        id: true,
        status: true,
        acceptedAt: true,
      },
    });

  if (
    !assignment ||
    assignment.status !== "ACTIVE" ||
    assignment.acceptedAt === null
  ) {
    throw new DoctorClinicNotBookableError();
  }

  return {
    assignmentId: assignment.id,
  };
}
