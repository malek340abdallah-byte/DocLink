
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function GET() {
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
          message: "User is not authenticated",
        },
        { status: 401 }
      );
    }

    const { data: patient, error: patientError } = await supabase
      .from("patients")
      .select("id, full_name")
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
          message: "No patient profile linked to this account",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Patient authenticated successfully",
      patientId: patient.id,
      fullName: patient.full_name,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication check failed",
      },
      { status: 500 }
    );
  }
}
