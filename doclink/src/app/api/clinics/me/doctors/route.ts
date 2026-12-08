
import { connection, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import {
  assertClinicPermission,
  ClinicPermissionError,
} from "@/lib/clinic/permissions";

export async function GET() {
  await connection();

  try {
    // 1. Verify the authenticated user.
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

    // 2. Find the user's active, accepted clinic memberships.
    const memberships = await prisma.clinicMembership.findMany({
      where: {
        authUserId: user.id,
        status: "ACTIVE",
        acceptedAt: { not: null },
      },
      select: {
        clinicId: true,
        clinic: {
          select: {
            id: true,
            name: true,
            timezone: true,
            doctors: {
              where: {
                status: "ACTIVE",
                acceptedAt: { not: null },
              },
              select: {
                id: true,
                doctor: {
                  select: {
                    id: true,
                    fullName: true,
                    specialty: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    // 3. Keep only clinics where the user can manage schedules.
    const clinics = [];

    for (const membership of memberships) {
      try {
        await assertClinicPermission(
          user.id,
          membership.clinicId,
          "MANAGE_SCHEDULE"
        );

        clinics.push({
          clinicId: membership.clinic.id,
          clinicName: membership.clinic.name,
          timezone: membership.clinic.timezone,

          doctors: membership.clinic.doctors.map((assignment) => ({
            assignmentId: assignment.id,
            doctorId: assignment.doctor.id,
            fullName: assignment.doctor.fullName,
            specialty: assignment.doctor.specialty,
          })),
        });
      } catch (error) {
        if (!(error instanceof ClinicPermissionError)) {
          throw error;
        }
      }
    }

    return NextResponse.json(
      { clinics },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Clinic doctors retrieval failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
