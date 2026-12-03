
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ assignmentId: string }>;
  }
) {
  try {
    const { assignmentId } = await params;

    // 1. Validate the invitation ID
    if (!z.string().uuid().safeParse(assignmentId).success) {
      return NextResponse.json(
        { error: "Invalid invitation ID" },
        { status: 400 }
      );
    }

    // 2. Verify the signed-in user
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

    // 3. Find the doctor belonging to this Auth user
    const doctor = await prisma.doctor.findUnique({
      where: { authUserId: user.id },
      select: { id: true },
    });

    if (!doctor) {
      return NextResponse.json(
        { error: "Doctor account required" },
        { status: 403 }
      );
    }

    // 4. Accept only this doctor's pending invitation
    const result =
      await prisma.doctorClinicAssignment.updateMany({
        where: {
          id: assignmentId,
          doctorId: doctor.id,
          status: "PENDING",
          acceptedAt: null,
        },
        data: {
          status: "ACTIVE",
          acceptedAt: new Date(),
        },
      });

    if (result.count !== 1) {
      return NextResponse.json(
        { error: "Pending invitation not found" },
        { status: 404 }
      );
    }

    // 5. Return the accepted assignment
    const assignment =
      await prisma.doctorClinicAssignment.findUnique({
        where: { id: assignmentId },
        select: {
          id: true,
          doctorId: true,
          clinicId: true,
          status: true,
          acceptedAt: true,
        },
      });

    return NextResponse.json(
      { assignment },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Invitation acceptance failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
