import { connection } from "next/server";
import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  assertClinicPermission,
  ClinicPermissionError,
} from "@/lib/clinic/permissions";

export async function GET() {
     await connection();
  try {
    // 1. Verify the authenticated Supabase user.
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // 2. Find the user's active clinic memberships.
    const memberships = await prisma.clinicMembership.findMany({
      where: {
        authUserId: user.id,
        status: "ACTIVE",
        acceptedAt: { not: null },
      },
      select: {
        clinicId: true,
      },
    });

    // 3. Verify appointment-management permission.
    const authorizedClinicIds: string[] = [];

    for (const membership of memberships) {
      try {
        await assertClinicPermission(
          user.id,
          membership.clinicId,
          "MANAGE_APPOINTMENTS"
        );

        authorizedClinicIds.push(membership.clinicId);
      } catch (error) {
        if (!(error instanceof ClinicPermissionError)) {
          throw error;
        }
      }
    }

    if (authorizedClinicIds.length === 0) {
      return NextResponse.json(
        { error: "No clinic appointment access found" },
        { status: 403 }
      );
    }

    // 4. Retrieve appointments belonging to authorized clinics.
    const appointments = await prisma.appointment.findMany({
      where: {
        clinicId: {
          in: authorizedClinicIds,
        },
      },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        status: true,
        patient: {
          select: {
            fullName: true,
          },
        },
        doctor: {
          select: {
            fullName: true,
          },
        },
        clinic: {
          select: {
            id: true,
            name: true,
            timezone: true,
          },
        },
      },
      orderBy: {
        startsAt: "asc",
      },
    });

    // 5. Format the information for the existing dashboard.
    const formattedAppointments = appointments.map((appointment) => {
      const timezone = appointment.clinic.timezone || "Asia/Beirut";

      const start = DateTime.fromJSDate(
        appointment.startsAt,
        { zone: timezone }
      );

      const end = DateTime.fromJSDate(
        appointment.endsAt,
        { zone: timezone }
      );

      return {
        id: appointment.id,
        startsAt: appointment.startsAt.toISOString(),
        endsAt: appointment.endsAt.toISOString(),
        patientName: appointment.patient.fullName,
        doctorName: appointment.doctor.fullName,
        date: start.toFormat("yyyy-MM-dd"),
        startTime: start.toFormat("HH:mm"),
        endTime: end.toFormat("HH:mm"),
        status: appointment.status,
        clinicId: appointment.clinic.id,
        clinicName: appointment.clinic.name,
      };
    });

    return NextResponse.json(
      { appointments: formattedAppointments },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Clinic appointments retrieval failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
