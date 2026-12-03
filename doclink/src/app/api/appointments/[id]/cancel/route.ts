
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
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

    const { id } = await context.params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "Invalid appointment ID" },
        { status: 400 }
      );
    }

    const patient = await prisma.patient.findUnique({
      where: { authUserId: user.id },
      select: { id: true },
    });

    if (!patient) {
      return NextResponse.json(
        { error: "Patient profile not found" },
        { status: 404 }
      );
    }

    const appointment = await prisma.appointment.findFirst({
      where: {
        id,
        patientId: patient.id,
      },
      select: {
        id: true,
        status: true,
        startsAt: true,
      },
    });

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 }
      );
    }

    if (appointment.status !== "CONFIRMED") {
      return NextResponse.json(
        { error: "Appointment cannot be cancelled" },
        { status: 409 }
      );
    }

    if (appointment.startsAt.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "Past appointments cannot be cancelled" },
        { status: 409 }
      );
    }

    const result = await prisma.appointment.updateMany({
      where: {
        id,
        patientId: patient.id,
        status: "CONFIRMED",
        startsAt: {
          gt: new Date(),
        },
      },
      data: {
        status: "CANCELLED",
      },
    });

    if (result.count !== 1) {
      return NextResponse.json(
        { error: "Appointment is no longer eligible for cancellation" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        appointment: {
          id,
          status: "CANCELLED",
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Cancellation failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
