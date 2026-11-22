
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 }
      );
    }

    const { data: patient, error: patientError } = await supabase
      .from("patients")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (patientError) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to retrieve patient record",
        },
        { status: 500 }
      );
    }

    if (!patient) {
      return NextResponse.json(
        {
          success: false,
          message: "Patient profile not found",
        },
        { status: 404 }
      );
    }

    const body = await request.json();

    const { doctorId, clinicId, startsAt, endsAt } = body;

    if (
      typeof doctorId !== "string" ||
      typeof clinicId !== "string" ||
      typeof startsAt !== "string" ||
      typeof endsAt !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "All appointment fields are required",
        },
        { status: 400 }
      );
    }

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (
      !uuidPattern.test(doctorId) ||
      !uuidPattern.test(clinicId)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid doctor or clinic ID",
        },
        { status: 400 }
      );
    }

    const start = new Date(startsAt);
    const end = new Date(endsAt);

    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= start ||
      start <= new Date()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid appointment time",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          "Booking is not available until database permissions are configured",
      },
      { status: 503 }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid request",
      },
      { status: 400 }
    );
  }
}

